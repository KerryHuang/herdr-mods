import { test } from "node:test";
import assert from "node:assert/strict";
import { panelHeight, parseGpu, parseSystem } from "../mods/usage-panel/system.js";

const ok = stdout => ({ stdout, code: 0 });
const none = { cpu: null, mem: null, disk: null, battery: null, gpu: null };

test("解析腳本輸出", () => {
  assert.deepEqual(parseSystem(ok('{"cpu":99,"mem":54,"disk":17,"battery":95}\r\n')),
    { cpu: 99, mem: 54, disk: 17, battery: 95, gpu: null });
});

test("macOS 腳本輸出含 GPU", () => {
  assert.deepEqual(parseSystem(ok('{"cpu":9,"mem":49,"disk":67,"battery":100,"gpu":0}\n')),
    { cpu: 9, mem: 49, disk: 67, battery: 100, gpu: 0 });
});

test("前面有警告或 BOM 仍取得到", () => {
  assert.equal(parseSystem(ok('﻿WARNING: x\r\n{"cpu":1,"mem":2,"disk":3,"battery":false}')).cpu, 1);
});

test("單項失敗只影響該項；沒有電池是 false", () => {
  assert.deepEqual(parseSystem(ok('{"cpu":null,"mem":54,"disk":17,"battery":false}')),
    { cpu: null, mem: 54, disk: 17, battery: false, gpu: null });
});

test("整支失敗全部 null，不沿用舊值", () => {
  assert.deepEqual(parseSystem({ stdout: '{"cpu":1}', code: 1 }), none);
  assert.deepEqual(parseSystem(null), none);
  assert.deepEqual(parseSystem(ok("garbage")), none);
});

test("GPU 取第一張卡", () => {
  assert.equal(parseGpu(ok("17\r\n80\r\n")), 17);
  assert.equal(parseGpu(ok("0\n")), 0);
  assert.equal(parseGpu(ok("[N/A]\n")), null);
  assert.equal(parseGpu(ok("")), null);
  assert.equal(parseGpu({ stdout: "17", code: 9 }), null);
  assert.equal(parseGpu(null), null);
});

test("收合越多面板越矮；窄條幾乎不佔高度", () => {
  const h = (quota, system) => panelHeight({ quota, system }, false);
  assert.ok(h(false, false) > h(true, false));
  assert.ok(h(false, false) > h(false, true));
  assert.ok(h(true, false) > h(true, true));
  assert.equal(panelHeight({ quota: false, system: false }, true), 1);
});
