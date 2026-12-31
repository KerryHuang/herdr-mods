import { test } from "node:test";
import assert from "node:assert/strict";
import { decode, diskState, encode, findMatches, nextMatch, noticeText, readonlyReason, replaceMatches, snippet } from "../mods/files-md/edit.js";

test("換行與 BOM 讀寫後不變", () => {
  for (const raw of ["", "a", "a\nb\n", "a\r\nb\r\n", "\uFEFFa\r\nb", "a\r\nb\nc", "A\r\r\nB\r\n", "a\rb\r\n"]) {
    const { text, eol, bom } = decode(raw);
    assert.equal(encode(text, { eol, bom }), raw);
  }
  assert.deepEqual(decode("\uFEFFa\r\nb"), { text: "a\nb", eol: "\r\n", bom: true });
  assert.equal(decode("a\r\nb\nc").eol, "mixed");
});

test("尋找：中文、大小寫、不重疊、零筆", () => {
  assert.deepEqual(findMatches("安裝與安裝", "安裝", false), [{ start: 0, end: 2 }, { start: 3, end: 5 }]);
  assert.equal(findMatches("Foo foo", "foo", false).length, 2);
  assert.deepEqual(findMatches("Foo foo", "foo", true), [{ start: 4, end: 7 }]);
  assert.equal(findMatches("aaa", "aa", true).length, 1);
  assert.deepEqual(findMatches("abc", "x", false), []);
  assert.deepEqual(findMatches("abc", "", false), []);
});

test("尋找：特殊符號當純文字，位置不受大小寫轉換影響", () => {
  assert.deepEqual(findMatches("a.b axb", "a.b", false), [{ start: 0, end: 3 }]);
  assert.equal(findMatches("f(*)", "(*)", false).length, 1);
  assert.deepEqual(findMatches("İİ foo", "FOO", false), [{ start: 3, end: 6 }]);
});

test("上一筆／下一筆會繞回", () => {
  const m = [{ start: 2, end: 4 }, { start: 8, end: 10 }];
  assert.equal(nextMatch(m, 4, false), 1);
  assert.equal(nextMatch(m, 10, false), 0);
  assert.equal(nextMatch(m, 8, true), 0);
  assert.equal(nextMatch(m, 2, true), 1);
  assert.equal(nextMatch([], 0, false), -1);
});

test("取代：$& 當純文字，可取代成空字串", () => {
  const text = "a-a";
  const m = findMatches(text, "a", true);
  assert.equal(replaceMatches(text, m, "$&"), "$&-$&");
  assert.equal(replaceMatches(text, m, ""), "-");
  assert.equal(replaceMatches(text, m.slice(0, 1), "bb"), "bb-a");
});

test("唯讀判斷", () => {
  assert.equal(readonlyReason({ on: null, length: 400000 }), null);
  assert.match(readonlyReason({ on: "server", length: 1 }), /遠端/);
  assert.match(readonlyReason({ on: null, length: 400001 }), /太大/);
});

test("外部修改判斷", () => {
  assert.equal(diskState({ disk: "a", base: "a", dirty: true }), "same");
  assert.equal(diskState({ disk: "b", base: "a", dirty: false }), "reload");
  assert.equal(diskState({ disk: "b", base: "a", dirty: true }), "conflict");
  assert.equal(diskState({ disk: null, base: "a", dirty: false }), "deleted");
});

test("預覽目前這一筆：行號與前後文", () => {
  const text = "第一行\n執行舊名稱的程式\n第三行";
  const [m] = findMatches(text, "舊名稱", false);
  assert.deepEqual(snippet(text, m), { line: 2, before: "執行", hit: "舊名稱", after: "的程式" });
  const long = "a".repeat(50) + "X" + "b".repeat(100);
  const s = snippet(long, { start: 50, end: 51 });
  assert.equal(s.before, "…" + "a".repeat(12));
  assert.equal(s.after, "b".repeat(60));
  assert.deepEqual(snippet("X", { start: 0, end: 1 }), { line: 1, before: "", hit: "X", after: "" });
});

test("多一個 CR 的行，改別行時不變", () => {
  const { text, ...format } = decode("A\r\r\nB\r\n");
  assert.equal(encode(text.replace("B", "C"), format), "A\r\r\nC\r\n");
});

test("提示文字：存檔失敗優先於刪除，唯讀檔不叫人按儲存", () => {
  assert.match(noticeText({ notice: "deleted", error: null, readonly: null }), /按儲存/);
  assert.match(noticeText({ notice: "deleted", error: "無法存檔：拒絕", readonly: null }), /拒絕/);
  assert.doesNotMatch(noticeText({ notice: "deleted", error: null, readonly: "檔案太大" }), /儲存/);
  assert.match(noticeText({ notice: "conflict", error: null, readonly: null }), /外部修改/);
  assert.equal(noticeText({ notice: null, error: null, readonly: null }), null);
});
