import { test } from "node:test";
import assert from "node:assert/strict";
import { classify, summary } from "../mods/revive-bar/state.js";

const MIN = 60000;
const term = (address, { agent = "claude", saved = true, labels = {}, ...rest } = {}) => ({
  address, state: "live",
  program: agent ? { agent: true, icon: `icons/${agent}.svg` } : { agent: false, shell: true, icon: null },
  labels: { "herdr.tab": "tb1", where: `專案 / ${address}`, ...(saved ? { "revive.session": "abc" } : {}), ...labels },
  ...rest,
});
/** 先看一次，再過 later 毫秒看第二次。 */
const after = (terminals, later) => classify(terminals, classify(terminals, new Map(), 0).seen, later);
const ids = list => list.map(t => t.address);

test("已記住、沒記住、沒接回", () => {
  const r = after([term("t1"), term("t2", { saved: false }), term("t3", { agent: null }), term("t4", { agent: null, saved: false })], MIN);
  assert.deepEqual([ids(r.saved), ids(r.unsaved), ids(r.lost)], [["t1"], ["t2"], ["t3"]]);
});

test("30 秒內不算問題；中途恢復就重新計時", () => {
  const lost = [term("t1", { agent: null })];
  assert.deepEqual(ids(after(lost, 29999).lost), []);
  assert.deepEqual(ids(after(lost, 30000).lost), ["t1"]);
  const back = classify([term("t1")], classify(lost, new Map(), 0).seen, 20000);
  assert.deepEqual(ids(classify(lost, back.seen, 40000).lost), []);
});

test("不算遠端、已結束、Revive 不支援的 agent，使用者關掉或忘記的，以及沒有視窗的背景 worker", () => {
  const r = after([
    term("mac/t1", { agent: null }),
    term("t2", { agent: null, state: "finished" }),
    term("t3", { agent: "goose", saved: false }),
    term("t4", { agent: null, labels: { "revive.auto": "off" } }),
    term("t5", { agent: null, labels: { "revive.forgotten.abc": "1" } }),
    term("t6", { saved: false, labels: { "herdr.tab": undefined } }),
  ], MIN);
  assert.deepEqual([r.saved, r.unsaved, r.lost], [[], [], []]);
});

test("文字：沒接回優先於沒記住，沒裝時不能點", () => {
  const saved = term("t1"), unsaved = term("t2", { saved: false }), lost = term("t3", { agent: null });
  assert.deepEqual(summary(after([saved, unsaved, lost], MIN), true),
    { text: "1 個沒接回", level: "critical", tooltip: "沒接回：\n專案 / t3\n沒記住：\n專案 / t2" });
  assert.deepEqual(summary(after([saved, unsaved], MIN), true), { text: "1 個沒記住", level: "warning", tooltip: "沒記住：\n專案 / t2" });
  assert.deepEqual(summary(after([saved], MIN), true), { text: "已記住 1", level: "normal", tooltip: "點一下打開 Revive" });
  assert.equal(summary(after([saved], MIN), false).text, "未安裝 Revive");
});

test("分頁名稱已經有代號時，提示不重複寫", () => {
  const lost = term("t3", { agent: null, labels: { where: "專案 / t3 登入頁修正" } });
  const other = term("t4", { agent: null, labels: { where: "專案 / 結帳" } });
  assert.equal(summary(after([lost, other], MIN), true).tooltip, "沒接回：\n專案 / t3 登入頁修正\nt4  專案 / 結帳");
});
