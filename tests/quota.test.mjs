import { test } from "node:test";
import assert from "node:assert/strict";
import { barFraction, formatReset, parseQuota, severityOf, staleLabel, summarize } from "../mods/usage-panel/quota.js";

const now = new Date("2026-12-28T04:30:00Z");
const win = (UsedPercent, ResetsAt = "2027-01-04T00:00:00+00:00", ReadAt = "2026-12-28T04:28:00+00:00") =>
  ({ Name: "w", UsedPercent, ResetsAt, Length: null, ReadAt });
const claude = (windows, Error = null) => [{ Provider: 2, Windows: windows, Error }];
const row = (entries, key = "claude") => summarize(entries, now).find(r => r.key === key);

test("固定三列：Claude、Codex、agy", () => {
  assert.deepEqual(summarize([], now).map(r => r.label), ["Claude", "Codex", "agy"]);
});

test("取已用最高的額度，同分取重置較晚的", () => {
  assert.equal(row(claude([win(12), win(56)])).percent, 56);
  const tie = row(claude([win(50, "2026-12-29T00:00:00Z"), win(50, "2026-12-30T00:00:00Z"), win(50, null)]));
  assert.equal(tie.resetsAt.toISOString(), "2026-12-30T00:00:00.000Z");
});

test("排除已過重置時間的額度；ResetsAt 為 null 不算過期", () => {
  assert.equal(row(claude([win(99, "2026-12-28T04:30:00Z"), win(10)])).percent, 10);
  assert.equal(row(claude([win(33, null)])).percent, 33);
});

test("全部過期、沒有視窗、沒有該家資料都不是 0", () => {
  assert.equal(row(claude([win(99, "2026-12-27T00:00:00Z")])).percent, null);
  assert.equal(row(claude([], "查詢失敗")).percent, null);
  assert.match(row(claude([], "查詢失敗")).note, /查詢失敗/);
  assert.equal(row([], "codex").percent, null);
});

test("ReadAt 超過 15 分鐘或有 Error 變灰", () => {
  assert.equal(row(claude([win(1, undefined, "2026-12-28T04:15:00+00:00")])).stale, false);
  assert.equal(row(claude([win(1, undefined, "2026-12-28T04:14:59+00:00")])).stale, true);
  assert.equal(row(claude([win(1)], "壞了")).stale, true);
  assert.equal(row(claude([win(1)])).stale, false);
});

test("門檻顏色", () => {
  const severity = p => row(claude([win(p)])).severity;
  assert.deepEqual([79.9, 80, 94.9, 95].map(severity), ["normal", "warning", "warning", "critical"]);
});

test(".NET 的 7 位小數秒可解析", () => {
  const r = row(claude([win(5, "2027-01-04T00:00:00.1234567+00:00", "2026-12-28T04:23:54.6628275+00:00")]));
  assert.equal(r.percent, 5);
  assert.equal(r.stale, false);
});

test("重置時間格式（本地時區）", () => {
  const base = new Date(2026, 11, 31, 10, 0);
  assert.equal(formatReset(new Date(2026, 11, 31, 22, 5), base), "22:05");
  assert.equal(formatReset(new Date(2027, 0, 1, 8, 0), base), "明天 08:00");
  assert.equal(formatReset(new Date(2027, 0, 4, 8, 22), base), "1/4 08:22");
  assert.equal(formatReset(null, base), "");
});

test("正常檔案解析，忽略多出的 provider", () => {
  const text = JSON.stringify([...claude([win(5)]), { Provider: 3, Windows: [], Error: "x" }]);
  const parsed = parseQuota("﻿" + text);
  assert.equal(parsed.error, null);
  assert.equal(row(parsed.rows).percent, 5);
});

test("檔案不存在、壞掉或缺欄位：回報原因，三列皆 --", () => {
  const { UsedPercent, ...noPercent } = win(5);
  const { ResetsAt, ...noReset } = win(5);
  const { Name, ...noName } = win(5);
  const { Length, ...noLength } = win(5);
  const bad = [null, "", "[{", "{}", "[{\"Provider\":2,\"Error\":null}]",
    JSON.stringify(claude([noPercent])), JSON.stringify(claude([noReset])),
    JSON.stringify(claude([noName])), JSON.stringify(claude([noLength])),
    JSON.stringify(claude([win(5, "不是時間")])), JSON.stringify(claude([win(5, null, null)]))];
  for (const text of bad) {
    const parsed = parseQuota(text);
    assert.equal(parsed.rows, null, String(text));
    assert.match(parsed.error, /AiUsageBar/);
    assert.deepEqual(summarize(parsed.rows, now).map(r => r.percent), [null, null, null]);
  }
});

test("進度條比例不超框", () => {
  assert.deepEqual([120, -1, 50, null].map(barFraction), [1, 0, 0.5, 0]);
});

test("severityOf：門檻與沒有數值", () => {
  assert.deepEqual([null, 0, 79.9, 80, 95].map(severityOf), ["normal", "normal", "normal", "warning", "critical"]);
});

test("過期的資料保留嚴重度，並標出最舊一筆是多久前", () => {
  const rows = summarize([
    { Provider: 2, Windows: [win(100, undefined, "2026-12-28T03:42:00+00:00")], Error: null },
    { Provider: 1, Windows: [win(10, undefined, "2026-12-28T04:00:00+00:00")], Error: null },
  ], now);
  assert.equal(rows[0].severity, "critical");
  assert.equal(staleLabel(rows, now), "48 分前的資料");
});

test("staleLabel：沒過期不顯示，超過一小時用小時", () => {
  assert.equal(staleLabel(summarize(claude([win(1)]), now), now), "");
  assert.equal(staleLabel(summarize([], now), now), "");
  assert.equal(staleLabel(summarize(claude([win(1, undefined, "2026-12-28T01:20:00+00:00")]), now), now), "3 小時前的資料");
});
