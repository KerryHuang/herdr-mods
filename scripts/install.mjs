// 安裝選到的 mod，並複製一份目前的版面加進去；原版面不動。
// 用法：node scripts/install.mjs [mod 名稱...]，沒給名稱就用選單問。
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, readFileSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { applyMods, freeName, parseChoice } from "./layout.mjs";

const MODS = {
  "files-md": "Files 面板預覽 Markdown、編輯與尋找取代",
  "usage-panel": "左側欄顯示 AI 額度與本機系統狀態（只支援 Windows、macOS）",
  "revive-bar": "左側欄顯示對話有沒有被 Revive 記住與接回（要先裝 Revive）",
};
const names = Object.keys(MODS);
const source = fileURLToPath(new URL("../mods", import.meta.url));
const root = process.env.HERDR_APP_HOME ?? join(homedir(), ".config", "herdr-app");
const layoutFile = name => join(root, "layouts", `${name}.json`);
const readJson = path => JSON.parse(readFileSync(path, "utf8"));

const app = [
  join(process.env.LOCALAPPDATA ?? "", "Programs", "herdr-app", "herdr-app.exe"),
  join(homedir(), ".local", "bin", "herdr-app"),
].find(path => existsSync(path)) ?? "herdr-app";
const herdr = (...args) => execFileSync(app, args, { encoding: "utf8", windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });

async function choose() {
  const args = process.argv.slice(2);
  if (args.length) return parseChoice(args.join(" "), names);
  if (!process.stdin.isTTY) throw new Error(`請指定要裝的 mod，例如：node scripts/install.mjs ${names.join(" ")}`);
  console.log("可安裝的 mod：");
  names.forEach((name, i) => console.log(`  ${i + 1}. ${name.padEnd(12)} ${MODS[name]}`));
  const ask = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return parseChoice(await ask.question("要裝哪些？（例如 1,2；直接按 Enter 全裝）"), names);
  } finally {
    ask.close();
  }
}

async function main() {
  const picked = await choose();
  if (!existsSync(root)) throw new Error(`找不到 herdr 設定資料夾：${root}`);
  const before = JSON.parse(herdr("status"));
  // 先算好新版面：版面不合時，在動任何檔案之前就停。
  const { added } = applyMods(readJson(layoutFile(before.layout)), picked);

  for (const name of picked) {
    cpSync(join(source, name), join(root, "mods", name), { recursive: true });
    herdr("check", join(root, "mods", name));
    console.log(`已安裝 ${name}`);
  }
  if (added.length === 0) {
    console.log(`目前的版面 ${before.layout} 已經有選到的 mod，只更新檔案。`);
    return;
  }

  const existing = readdirSync(join(root, "layouts")).filter(f => f.endsWith(".json")).map(f => f.slice(0, -5));
  const name = freeName(existing);
  herdr("do", "layout.clone", JSON.stringify({ name: before.layout, as: name }));
  const file = layoutFile(name);
  for (let i = 0; !existsSync(file); i++) {
    if (i === 20) throw new Error(`herdr 沒有建立版面 ${name}`);
    await sleep(250);
  }
  // 改 herdr 剛複製出來的檔，保留它寫的 cloned_from。
  writeFileSync(`${file}.tmp`, `${JSON.stringify(applyMods(readJson(file), picked).layout, null, 2)}\n`);
  renameSync(`${file}.tmp`, file);

  await sleep(2000);
  const after = JSON.parse(herdr("status"));
  const errors = after.errors.filter(e => !before.errors.includes(e));
  if (errors.length) throw new Error(`herdr 回報新的錯誤：\n${errors.join("\n")}`);
  if (after.layout !== name) throw new Error(`版面 ${name} 已建立，但 herdr 目前停在 ${after.layout}`);
  console.log(`已切換到新版面 ${name}（加入 ${added.join("、")}）。原版面 ${before.layout} 沒有變動，可在 herdr 切換版面切回去。`);
}

main().catch(error => {
  console.error(`安裝失敗：${error.stderr?.toString().trim() || error.message}`);
  process.exitCode = 1;
});
