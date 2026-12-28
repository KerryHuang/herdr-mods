// 版面修改與選單規則，不碰檔案，方便測試。
const walk = (node, visit) => { visit(node); (node.children ?? []).forEach(child => walk(child, visit)); };
const find = (layout, match) => {
  let found = null;
  walk(layout, node => { if (!found && match(node)) found = node; });
  return found;
};
const hasMod = (layout, name) => find(layout, node => node.content?.mod === name) !== null;

/** 放進左側欄，插在 before 裡第一個找得到的區塊前面。 */
function addToSidebar(layout, name, px, before) {
  const side = find(layout, node => node.children?.some(child => child.id === "sidebar-footer"));
  if (!side) throw new Error(`目前的版面沒有左側欄（sidebar-footer），無法加入 ${name}`);
  const next = before.find(id => side.children.some(child => child.id === id));
  const at = side.children.findIndex(child => child.id === next);
  side.children.splice(at, 0, { id: name, type: "block", content: { mod: name }, size: { px } });
}

const PLACE = {
  "files-md"(layout) {
    if (!hasMod(layout, "files")) throw new Error("目前的版面沒有 Files 面板，無法加入 files-md");
    walk(layout, node => { if (node.content?.mod === "files") node.content.mod = "files-md"; });
  },
  "usage-panel": layout => addToSidebar(layout, "usage-panel", 137, ["revive-bar", "sidebar-footer"]),
  "revive-bar": layout => addToSidebar(layout, "revive-bar", 29, ["sidebar-footer"]),
};

/** 回傳加好 mod 的新版面；版面裡已經有的跳過，added 是這次真的加入的。 */
export function applyMods(original, names) {
  const layout = structuredClone(original);
  const added = names.filter(name => !hasMod(layout, name));
  added.forEach(name => PLACE[name](layout));
  return { layout, added };
}

/** 接受編號或名稱，用逗號或空白分隔；空字串代表全部。 */
export function parseChoice(text, names) {
  if (text.trim() === "") return names;
  const picked = text.split(/[\s,，、]+/).filter(Boolean).map(token => {
    const name = names.includes(token) ? token : /^\d+$/.test(token) ? names[Number(token) - 1] : undefined;
    if (!name) throw new Error(`沒有這個選項：${token}`);
    return name;
  });
  if (picked.length === 0) throw new Error("沒有選任何 mod");
  return names.filter(name => picked.includes(name));
}

export function freeName(existing) {
  let name = "main-mods";
  for (let i = 2; existing.includes(name); i++) name = `main-mods-${i}`;
  return name;
}
