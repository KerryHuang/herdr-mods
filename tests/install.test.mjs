import { test } from "node:test";
import assert from "node:assert/strict";
import { applyMods, freeName, parseChoice } from "../scripts/layout.mjs";

const block = (id, mod) => ({ id, type: "block", content: { mod } });
const layout = (files = "files") => ({
  id: "root", type: "row", children: [
    { id: "sidebar", type: "column", children: [
      { id: "sidebar-lists", type: "column", children: [block("spaces", "sheet-side")] },
      block("sidebar-footer", "sheet-side"),
    ] },
    { id: "panel-body", type: "stack", children: [block("files", files), block("changes", "changes")] },
  ],
});
const sidebar = l => l.children[0].children.map(c => c.id);
const filesMod = l => l.children[1].children[0].content.mod;

test("只加選到的 mod，原本的版面物件不動", () => {
  const original = layout();
  const md = applyMods(original, ["files-md"]);
  assert.equal(filesMod(md.layout), "files-md");
  assert.deepEqual(sidebar(md.layout), ["sidebar-lists", "sidebar-footer"]);
  assert.deepEqual(md.added, ["files-md"]);
  const usage = applyMods(original, ["usage-panel"]);
  assert.equal(filesMod(usage.layout), "files");
  assert.deepEqual(sidebar(usage.layout), ["sidebar-lists", "usage-panel", "sidebar-footer"]);
  assert.deepEqual(original, layout());
});

test("兩個都裝；重跑不會重複加入", () => {
  const both = applyMods(layout(), ["files-md", "usage-panel"]);
  assert.deepEqual(both.added, ["files-md", "usage-panel"]);
  const again = applyMods(both.layout, ["files-md", "usage-panel"]);
  assert.deepEqual(again.added, []);
  assert.deepEqual(again.layout, both.layout);
});

test("版面沒有可放的位置就報錯", () => {
  const bare = { id: "root", type: "row", children: [block("x", "terminals-bar")] };
  assert.throws(() => applyMods(bare, ["files-md"]), /Files/);
  assert.throws(() => applyMods(bare, ["usage-panel"]), /左側欄/);
});

test("選單輸入", () => {
  const names = ["files-md", "usage-panel"];
  assert.deepEqual(parseChoice("", names), names);
  assert.deepEqual(parseChoice(" 2 ", names), ["usage-panel"]);
  assert.deepEqual(parseChoice("2,1,2", names), names);
  assert.deepEqual(parseChoice("files-md", names), ["files-md"]);
  assert.throws(() => parseChoice("3", names), /3/);
  assert.throws(() => parseChoice("0", names), /0/);
  assert.throws(() => parseChoice(",", names), /沒有選/);
});

test("新版面取沒用過的名稱", () => {
  assert.equal(freeName(["main"]), "main-mods");
  assert.equal(freeName(["main", "main-mods", "main-mods-2"]), "main-mods-3");
});

test("revive-bar 放在額度面板下面、側欄最底列上面，跟安裝順序無關", () => {
  const want = ["sidebar-lists", "usage-panel", "revive-bar", "sidebar-footer"];
  assert.deepEqual(sidebar(applyMods(layout(), ["usage-panel", "revive-bar"]).layout), want);
  assert.deepEqual(sidebar(applyMods(applyMods(layout(), ["revive-bar"]).layout, ["usage-panel"]).layout), want);
  assert.throws(() => applyMods({ id: "root", children: [] }, ["revive-bar"]), /左側欄/);
});
