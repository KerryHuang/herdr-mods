// 判斷每個終端機的對話有沒有被 Revive 記住、有沒有接回。只讀 herdr 給的資料。
const SUPPORTED = ["claude", "codex", "antigravity", "pi", "copilot"];
// 剛開的 agent 要幾秒才會被記住，重開機後也是依序接回，所以持續一段時間才算問題。
const GRACE_MS = 30000;

const isSupported = t => SUPPORTED.some(name => t.program.icon === `icons/${name}.svg`);

function kindOf(t) {
  const labels = t.labels ?? {};
  const session = labels["revive.session"];
  const kept = Boolean(session) && !labels[`revive.forgotten.${session}`];
  if (t.program?.agent) {
    if (kept) return "saved";
    // 沒有分頁的是別的 agent 派出去的背景 worker，本來就不用接回。
    return labels["herdr.tab"] && isSupported(t) ? "unsaved" : null;
  }
  return kept && labels["revive.auto"] !== "off" ? "lost" : null;
}

/** seen 記著每個問題第一次出現的時間，下次呼叫要傳回來。 */
export function classify(terminals, seen, now) {
  const result = { saved: [], unsaved: [], lost: [], seen: new Map() };
  for (const t of terminals) {
    if (t.state !== "live" || t.address.includes("/")) continue;
    const kind = kindOf(t);
    if (kind === "saved") result.saved.push(t);
    else if (kind) {
      const key = `${kind} ${t.address}`;
      const first = seen.get(key) ?? now;
      result.seen.set(key, first);
      if (now - first >= GRACE_MS) result[kind].push(t);
    }
  }
  return result;
}

/** 分頁名稱可能已經帶著代號（t14x），就不重複寫。 */
function describe(t) {
  const where = t.labels?.where ?? t.name ?? "";
  return where.split(" ").includes(t.address) ? where : `${t.address}  ${where}`.trimEnd();
}
const lines = (title, list) => list.length ? [`${title}：`, ...list.map(describe)] : [];

export function summary({ saved, unsaved, lost }, installed) {
  if (!installed) return { text: "未安裝 Revive", level: "off", tooltip: "這一列需要 Revive mod，見 herdr-mods 的說明" };
  const tooltip = [...lines("沒接回", lost), ...lines("沒記住", unsaved)].join("\n") || "點一下打開 Revive";
  if (lost.length) return { text: `${lost.length} 個沒接回`, level: "critical", tooltip };
  if (unsaved.length) return { text: `${unsaved.length} 個沒記住`, level: "warning", tooltip };
  return { text: `已記住 ${saved.length}`, level: "normal", tooltip };
}
