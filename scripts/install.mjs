// 把 mod 複製到 herdr 的設定資料夾；herdr 會自動熱載入。
import { cpSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const source = fileURLToPath(new URL("../mods/usage-panel", import.meta.url));
const root = process.env.HERDR_APP_HOME ?? join(homedir(), ".config", "herdr-app");
const target = join(root, "mods", "usage-panel");
cpSync(source, target, { recursive: true });
console.log(target);
