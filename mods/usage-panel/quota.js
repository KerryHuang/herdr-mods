// 顯示規則與 ai-usage-bar 的 QuotaStatus.cs 一致。
const PROVIDERS = [{ id: 2, key: "claude", label: "Claude" }, { id: 1, key: "codex", label: "Codex" }, { id: 0, key: "agy", label: "agy" }];
const STALE_MS = 15 * 60 * 1000;
const HINT = "請確認 AiUsageBar 是否在執行";

// .NET 寫 7 位小數秒，只留到毫秒。
const parseTime = text => typeof text === "string" ? new Date(text.replace(/(\.\d{3})\d+/, "$1")) : null;
const validTime = text => { const d = parseTime(text); return d !== null && !Number.isNaN(d.getTime()); };
const validWindow = w => w !== null && typeof w === "object" && Number.isFinite(w.UsedPercent)
  && w.Name !== undefined && w.Length !== undefined
  && (w.ResetsAt === null || validTime(w.ResetsAt)) && validTime(w.ReadAt);
const validEntry = e => e !== null && typeof e === "object" && Number.isInteger(e.Provider)
  && Array.isArray(e.Windows) && e.Windows.every(validWindow) && e.Error !== undefined;

export function parseQuota(text) {
  const fail = reason => ({ rows: null, error: `${reason}，${HINT}` });
  if (text === null || text === undefined) return fail("找不到 ~/.ai-usage-bar/quota.json");
  let data;
  try { data = JSON.parse(text.replace(/^﻿/, "")); } catch { return fail("quota.json 解析失敗"); }
  if (!Array.isArray(data) || !data.every(validEntry)) return fail("quota.json 缺欄位或格式不符");
  return { rows: data, error: null };
}

export const severityOf = p => p >= 95 ? "critical" : p >= 80 ? "warning" : "normal";

export function summarize(entries, now) {
  return PROVIDERS.map(({ id, key, label }) => {
    const entry = entries?.find(e => e.Provider === id);
    const blank = { key, label, percent: null, resetsAt: null, readAt: null, tooOld: false, stale: true, severity: "normal" };
    if (!entry) return { ...blank, note: "沒有資料" };
    const live = entry.Windows
      .map(w => ({ ...w, reset: w.ResetsAt === null ? null : parseTime(w.ResetsAt) }))
      .filter(w => w.reset === null || w.reset > now)
      .sort((a, b) => b.UsedPercent - a.UsedPercent || (b.reset?.getTime() ?? -Infinity) - (a.reset?.getTime() ?? -Infinity));
    const top = live[0];
    if (!top) return { ...blank, note: entry.Error ?? (entry.Windows.length ? "已重置，等待 AiUsageBar 更新" : "沒有資料") };
    const readAt = parseTime(top.ReadAt);
    const tooOld = now - readAt > STALE_MS;
    const p = top.UsedPercent;
    return {
      key, label, percent: p, resetsAt: top.reset, readAt, tooOld,
      stale: entry.Error !== null || tooOld,
      severity: severityOf(p),
      note: entry.Error ?? (tooOld ? `資料超過 15 分鐘沒更新，${HINT}` : top.Name ?? ""),
    };
  });
}

export function staleLabel(rows, now) {
  const old = rows.filter(r => r.tooOld).map(r => now - r.readAt);
  if (!old.length) return "";
  const minutes = Math.floor(Math.max(...old) / 60000);
  return minutes < 60 ? `${minutes} 分前的資料` : `${Math.floor(minutes / 60)} 小時前的資料`;
}

const two = n => String(n).padStart(2, "0");
const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export function formatReset(at, now) {
  if (!at) return "";
  const time = `${two(at.getHours())}:${two(at.getMinutes())}`;
  if (sameDay(at, now)) return time;
  if (sameDay(at, new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1))) return `明天 ${time}`;
  return `${at.getMonth() + 1}/${at.getDate()} ${time}`;
}

export const barFraction = percent => Math.min(1, Math.max(0, (percent ?? 0) / 100));
