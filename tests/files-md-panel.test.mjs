import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { fake } from "./stubs/herdr.mjs";

const stubs = { herdr: "herdr", "gpui-kit": "gpui", "gpui-base": "gpui" };
registerHooks({ resolve: (name, context, next) =>
  stubs[name] ? { url: new URL(`./stubs/${stubs[name]}.mjs`, import.meta.url).href, shortCircuit: true } : next(name, context) });
const { default: Files } = await import("../mods/files-md/main.js");

const bound = [];
const cx = { notify() {}, bind_keys: keys => bound.push(...keys), sleep: () => tick(), timer: { every() {} }, focus_handle: () => ({}), stop_propagation() {}, spawn(fn) { const p = fn(cx); return { is_done: () => false, promise: p }; } };
const tick = async () => { for (let i = 0; i < 5; i++) await new Promise(setImmediate); };
const gate = () => { let open; const wait = new Promise(r => { open = r; }); return { wait, open }; };

async function panel(files, options = {}) {
  Object.assign(fake, options);
  for (const [name, text] of Object.entries(files)) fake.files.set(`/w/${name}`, text);
  const p = new Files();
  p.init({}, cx);
  await tick();
  return p;
}
const open = async (p, name) => { p.show(name, cx); await tick(); };
const type = (p, text) => { p.code.set_selected_range({ start: 0, end: 0 }); p.code.replace(text); };
const disk = name => fake.files.get(`/w/${name}`);
const outside = async (p, name, text) => {
  if (text === null) fake.files.delete(`/w/${name}`); else fake.files.set(`/w/${name}`, text);
  fake.changed();
  await tick();
};

beforeEach(() => fake.reset());

test("改字存檔，保留 CRLF 與 BOM", async () => {
  const p = await panel({ "a.md": "\uFEFF一\r\n二\r\n" });
  await open(p, "a.md");
  assert.equal(p.code.value(), "一\n二\n");
  type(p, "新\n");
  assert.equal(p.dirty(p.doc), true);
  await p.save(cx);
  assert.equal(disk("a.md"), "\uFEFF新\r\n一\r\n二\r\n");
  assert.equal(p.dirty(p.doc), false);
});

test("存檔途中打的字留著，仍算未存", async () => {
  const p = await panel({ "a.md": "x" });
  await open(p, "a.md");
  type(p, "1");
  const g = gate(); fake.writeGate = g.wait;
  const saving = p.save(cx);
  type(p, "2");
  g.open(); await saving;
  assert.equal(disk("a.md"), "1x");
  assert.equal(p.code.value(), "21x");
  assert.equal(p.dirty(p.doc), true);
  await p.save(cx);
  assert.equal(disk("a.md"), "21x");
});

test("外部改檔：沒有未存修改就更新", async () => {
  const p = await panel({ "a.md": "舊內容" });
  await open(p, "a.md");
  p.code.set_selected_range({ start: 3, end: 3 });
  await outside(p, "a.md", "新");
  assert.equal(p.code.value(), "新");
  assert.deepEqual(p.code.selected_range(), { start: 1, end: 1 });
  assert.equal(p.doc.notice, null);
});

test("外部改檔：有未存修改就提示，兩邊都不動", async () => {
  const p = await panel({ "a.md": "x" });
  await open(p, "a.md");
  type(p, "我");
  await outside(p, "a.md", "別人");
  assert.equal(p.doc.notice, "conflict");
  await p.save(cx);
  assert.equal(disk("a.md"), "別人");
  assert.equal(p.code.value(), "我x");
  assert.equal(p.doc.notice, "conflict");
});

test("衝突時保留我的，存檔才蓋過", async () => {
  const p = await panel({ "a.md": "x" });
  await open(p, "a.md");
  type(p, "我");
  await outside(p, "a.md", "別人");
  p.keepMine(cx);
  assert.equal(p.doc.notice, null);
  assert.equal(disk("a.md"), "別人");
  await p.save(cx);
  assert.equal(disk("a.md"), "我x");
});

test("衝突時載入新的", async () => {
  const p = await panel({ "a.md": "x" });
  await open(p, "a.md");
  type(p, "我");
  await outside(p, "a.md", "別人");
  p.takeDisk(cx);
  assert.equal(p.code.value(), "別人");
  assert.equal(p.dirty(p.doc), false);
});

test("存檔時才發現被改過，也顯示提示", async () => {
  const p = await panel({ "a.md": "x" });
  await open(p, "a.md");
  type(p, "我");
  fake.files.set("/w/a.md", "別人");
  await p.save(cx);
  assert.equal(p.doc.notice, "conflict");
  assert.equal(disk("a.md"), "別人");
});

test("寫入失敗但磁碟沒變：顯示錯誤，不當成外部修改", async () => {
  const p = await panel({ "a.md": "x" });
  await open(p, "a.md");
  type(p, "我");
  fake.writeError = "Access denied";
  await p.save(cx);
  assert.match(p.doc.error, /Access denied/);
  assert.equal(p.doc.notice, null);
  assert.equal(p.code.value(), "我x");
  assert.equal(p.dirty(p.doc), true);
});

test("檔案被刪除：內容留著，按儲存會重新建立", async () => {
  const p = await panel({ "a.md": "x" });
  await open(p, "a.md");
  await outside(p, "a.md", null);
  assert.equal(p.doc.notice, "deleted");
  await p.checkDisk(cx);
  assert.equal(p.doc.notice, "deleted");
  await p.save(cx);
  assert.equal(disk("a.md"), "x");
  assert.equal(p.doc.notice, null);
});

test("晚到的內容不會蓋掉後來點的檔案", async () => {
  const p = await panel({ "a.md": "A", "b.md": "B" });
  const g = gate();
  fake.readGate = path => path === "/w/a.md" ? g.wait : null;
  await open(p, "a.md");
  await open(p, "b.md");
  type(p, "1");
  g.open(); await tick();
  assert.equal(p.code.value(), "1B");
});

test("同一個檔連點兩次，晚到的讀取不會清掉剛打的字", async () => {
  const p = await panel({ "a.md": "A" });
  const g = gate(); let first = true;
  fake.readGate = () => { if (first) { first = false; return g.wait; } };
  await open(p, "a.md");
  await open(p, "a.md");
  type(p, "1");
  g.open(); await tick();
  assert.equal(p.code.value(), "1A");
});

test("未存內容在切換檔案與資料夾後還在", async () => {
  const p = await panel({ "a.md": "A", "b.md": "B" });
  await open(p, "a.md");
  type(p, "1");
  await open(p, "b.md");
  await open(p, "a.md");
  assert.equal(p.code.value(), "1A");
  fake.folder = "/other"; p.refresh(cx); await tick();
  assert.equal(p.file, null);
  fake.folder = "/w"; p.refresh(cx); await tick();
  assert.equal(p.code.value(), "1A");
  assert.equal(p.dirty(p.doc), true);
});

test("離開後才被外部改過的草稿，回來時提示", async () => {
  const p = await panel({ "a.md": "A", "b.md": "B" });
  await open(p, "a.md");
  type(p, "1");
  await open(p, "b.md");
  fake.files.set("/w/a.md", "別人");
  await open(p, "a.md");
  assert.equal(p.doc.notice, "conflict");
  assert.equal(p.code.value(), "1A");
});

test("沒改過的檔案離開後不留舊內容", async () => {
  const p = await panel({ "a.md": "A", "b.md": "B" });
  await open(p, "a.md");
  await open(p, "b.md");
  fake.files.set("/w/a.md", "新");
  await open(p, "a.md");
  assert.equal(p.code.value(), "新");
});

test("遠端與太大的檔案唯讀，不會寫入", async () => {
  const remote = await panel({ "a.md": "A" }, { machine: "server" });
  await open(remote, "a.md");
  assert.equal(remote.code.options.readonly, true);
  type(remote, "1");
  await remote.save(cx);
  assert.equal(disk("a.md"), "A");
  fake.reset();
  const big = "x".repeat(400001), p = await panel({ "b.md": big });
  await open(p, "b.md");
  assert.equal(p.code.options.readonly, true);
  await p.save(cx);
  assert.equal(disk("b.md"), big);
});

const press = (p, key, mods = {}) => p.key({ key, modifiers: { control: false, alt: false, shift: false, platform: false, ...mods } }, cx);
const query = (p, text) => { const q = p.find.query; q.set_selected_range({ start: 0, end: q.value().length }); q.replace(text); }; // 像使用者打字
const place = p => `${p.find.index + 1}/${p.find.matches.length}`;

test("Ctrl+F 帶入選取的字，前後跳轉會繞回，Esc 關閉", async () => {
  const p = await panel({ "a.js": "foo 安裝 Foo\n安裝" });
  await open(p, "a.js");
  p.code.set_selected_range({ start: 0, end: 3 });
  press(p, "f", { control: true });
  assert.equal(p.find.open, true);
  assert.equal(p.find.query.value(), "foo");
  assert.equal(place(p), "1/2");
  p.step(false, cx);
  assert.deepEqual(p.code.selected_range(), { start: 7, end: 10 });
  p.step(false, cx);
  assert.equal(place(p), "1/2");
  p.step(true, cx);
  assert.equal(place(p), "2/2");
  query(p, "安裝");
  assert.equal(p.find.matches.length, 2);
  query(p, "沒有");
  assert.equal(place(p), "0/0");
  press(p, "escape");
  assert.equal(p.find.open, false);
});

test("區分大小寫", async () => {
  const p = await panel({ "a.js": "foo Foo" });
  await open(p, "a.js");
  p.openFind(false, cx); query(p, "Foo");
  assert.equal(p.find.matches.length, 2);
  p.toggleCase(cx);
  assert.equal(place(p), "1/1");
});

test("取代一筆後跳到下一筆；取代字含有原字也不會重複取代", async () => {
  const p = await panel({ "a.js": "a a a" });
  await open(p, "a.js");
  p.openFind(true, cx); query(p, "a"); p.find.with.set_value("aa");
  p.replaceOne(cx);
  assert.equal(p.code.value(), "aa a a");
  p.replaceOne(cx);
  assert.equal(p.code.value(), "aa aa a");
  assert.equal(p.dirty(p.doc), true);
});

test("在 Preview 全部取代：先切到 Code，一次換完", async () => {
  const p = await panel({ "a.md": "舊 舊\r\n舊" });
  await open(p, "a.md");
  p.openFind(true, cx); query(p, "舊"); p.find.with.set_value("$&新");
  p.replaceAll(cx);
  assert.equal(p.source, true);
  assert.equal(p.code.value(), "$&新 $&新\n$&新");
  assert.equal(place(p), "0/0");
  await p.save(cx);
  assert.equal(disk("a.md"), "$&新 $&新\r\n$&新");
});

test("唯讀檔案能尋找，不能取代", async () => {
  const p = await panel({ "a.js": "foo" }, { machine: "server" });
  await open(p, "a.js");
  press(p, "h", { control: true });
  assert.equal(p.find.open, true);
  query(p, "foo"); p.find.with.set_value("x");
  p.replaceOne(cx); p.replaceAll(cx);
  assert.equal(p.code.value(), "foo");
  assert.equal(place(p), "1/1");
});

test("打字、外部更新、換檔後，符合處跟著更新", async () => {
  const p = await panel({ "a.js": "foo", "b.js": "foo foo foo" });
  await open(p, "a.js");
  p.openFind(false, cx); query(p, "foo");
  type(p, "foo ");
  assert.equal(p.find.matches.length, 2);
  await open(p, "b.js");
  assert.equal(p.find.matches.length, 3);
  await outside(p, "b.js", "foo");
  assert.equal(p.find.matches.length, 1);
});

test("Ctrl+S 存檔", async () => {
  const p = await panel({ "a.js": "x" });
  await open(p, "a.js");
  type(p, "1");
  press(p, "s", { control: true }); await tick();
  assert.equal(disk("a.js"), "1x");
});

test("檔案被刪除後離開，草稿仍列得出來、打得開、能重建", async () => {
  const p = await panel({ "a.md": "A" });
  await open(p, "a.md");
  type(p, "1");
  await outside(p, "a.md", null);
  p.show(null, cx);
  assert.deepEqual(p.drafts().map(d => d.label), ["a.md"]);
  await open(p, p.drafts()[0].label);
  assert.equal(p.code.value(), "1A");
  assert.equal(p.doc.notice, "deleted");
  await p.save(cx);
  assert.equal(disk("a.md"), "1A");
  p.show(null, cx);
  assert.deepEqual(p.drafts(), []);
});

test("換到別的資料夾，草稿仍打得開", async () => {
  const p = await panel({ "a.md": "A" });
  await open(p, "a.md");
  type(p, "1");
  fake.folder = "/w/sub"; p.refresh(cx); await tick();
  await open(p, p.drafts()[0].label);
  assert.equal(p.code.value(), "1A");
});

test("Windows 路徑寫法不同，仍是同一份草稿", async () => {
  const p = await panel({}, { folder: "C:\\w" });
  fake.files.set("C:/w/sub/a.js", "A");
  await open(p, "sub/a.js");
  type(p, "1");
  fake.folder = "C:\\w\\sub"; p.refresh(cx); await tick();
  await open(p, "a.js");
  assert.equal(p.code.value(), "1A");
});

test("沒改過的檔案重建失敗後，內容不會不見；放棄後才消失", async () => {
  const p = await panel({ "a.md": "A" });
  await open(p, "a.md");
  await outside(p, "a.md", null);
  const g = gate(); fake.writeGate = g.wait; fake.writeError = "Access denied";
  const saving = p.save(cx);
  p.show(null, cx);
  g.open(); await saving;
  assert.equal(p.drafts().length, 1);
  await open(p, "a.md");
  assert.equal(p.code.value(), "A");
  p.discard(cx);
  assert.deepEqual(p.drafts(), []);
  assert.equal(p.file, null);
});

test("外部換成太大或二進位的檔案：不能用保留我的蓋過去", async () => {
  for (const other of ["x".repeat(400001), "a\0b", "a\r\n".repeat(150000)]) {
    fake.reset();
    const p = await panel({ "a.md": "x" });
    await open(p, "a.md");
    type(p, "我");
    await outside(p, "a.md", other);
    assert.equal(p.canKeep(p.doc), false);
    p.keepMine(cx);
    await p.save(cx);
    assert.equal(disk("a.md"), other);
    assert.equal(p.code.value(), "我x");
  }
});

test("原文超過 40 萬字元就唯讀，不看解碼後的長度", async () => {
  const p = await panel({ "a.md": "a\r\n".repeat(150000) });
  await open(p, "a.md");
  assert.equal(p.code.options.readonly, true);
});

test("晚到的舊檢查不會蓋掉新的衝突內容", async () => {
  const p = await panel({ "a.md": "A" });
  await open(p, "a.md");
  type(p, "我");
  const g = gate(); let first = true;
  fake.readGate = () => { if (first) { first = false; return g.wait; } };
  fake.files.set("/w/a.md", "B");
  const old = p.checkDisk(cx);
  fake.files.set("/w/a.md", "C");
  await p.checkDisk(cx);
  g.open(); await old;
  p.takeDisk(cx);
  assert.equal(p.code.value(), "C");
});

test("有衝突時不能直接存檔；存檔途中不能處理衝突", async () => {
  const p = await panel({ "a.md": "A" });
  await open(p, "a.md");
  type(p, "我");
  await outside(p, "a.md", "B");
  fake.files.set("/w/a.md", "A");
  await p.save(cx);
  assert.equal(disk("a.md"), "A");
  p.keepMine(cx);
  fake.files.set("/w/a.md", "B");
  const g = gate(); fake.writeGate = g.wait;
  const saving = p.save(cx);
  p.takeDisk(cx); p.keepMine(cx);
  assert.equal(p.code.value(), "我A");
  g.open(); await saving;
  assert.equal(disk("a.md"), "我A");
});

test("保留我的：採用外部版本的換行與 BOM", async () => {
  const p = await panel({ "a.md": "x\n" });
  await open(p, "a.md");
  type(p, "1");
  await outside(p, "a.md", "\uFEFF1x\r\n");
  p.keepMine(cx);
  assert.equal(p.dirty(p.doc), false);
  type(p, "2");
  await p.save(cx);
  assert.equal(disk("a.md"), "\uFEFF21x\r\n");
});

test("取代目前選取的那一筆；沒選到符合處就先選取、不取代", async () => {
  const p = await panel({ "a.js": "foo foo" });
  await open(p, "a.js");
  p.openFind(true, cx); query(p, "foo"); p.find.with.set_value("X");
  p.code.set_selected_range({ start: 4, end: 7 });
  p.replaceOne(cx);
  assert.equal(p.code.value(), "foo X");
  p.code.set_selected_range({ start: 1, end: 1 });
  p.replaceOne(cx);
  assert.equal(p.code.value(), "foo X");
  assert.deepEqual(p.code.selected_range(), { start: 0, end: 3 });
});

test("編輯器會吃掉的 Ctrl+F／H，另外綁在面板底下的編輯器範圍", async () => {
  bound.length = 0;
  await panel({});
  assert.deepEqual(bound.map(b => [b.keystroke, b.action, b.context]), [
    ["ctrl-f", "files-md.find", "FilesMd > Input"],
    ["ctrl-h", "files-md.replace", "FilesMd > Input"],
  ]);
});

test("點 Code 就能直接打字與用快捷鍵；只點開檔案不搶焦點", async () => {
  const p = await panel({ "a.md": "A" });
  await open(p, "a.md");
  assert.equal(p.code.focused, undefined);
  p.setMode(true, cx);
  assert.equal(p.source, true);
  assert.equal(p.code.focused, true);
});
