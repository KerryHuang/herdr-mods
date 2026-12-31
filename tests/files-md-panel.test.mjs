import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { fake } from "./stubs/herdr.mjs";

const stubs = { herdr: "herdr", "gpui-kit": "gpui", "gpui-base": "gpui" };
registerHooks({ resolve: (name, context, next) =>
  stubs[name] ? { url: new URL(`./stubs/${stubs[name]}.mjs`, import.meta.url).href, shortCircuit: true } : next(name, context) });
const { default: Files } = await import("../mods/files-md/main.js");

const cx = { notify() {}, sleep: () => tick(), timer: { every() {} }, focus_handle: () => ({}), stop_propagation() {}, spawn(fn) { const p = fn(cx); return { is_done: () => false, promise: p }; } };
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
