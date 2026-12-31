// 測 main.js 用的假 herdr：檔案放在記憶體，讀寫可以暫停或失敗。
export const fake = { reset() {
  Object.assign(this, { files: new Map(), machine: null, folder: "/w", readGate: null, writeGate: null, writeError: null, changed: null });
} };
fake.reset();
export const spaces = () => [{ id: "s", active: true, folder: fake.folder, machine: fake.machine }];
export const panes = () => [];
export const focused = () => null;
export const exec = async cmd => ({ code: cmd === "sh" ? 0 : 1, stdout: "", stderr: "" });
export async function readTextFile(path) {
  const text = fake.files.get(path) ?? null; // 開始讀的當下就定案，跟真的一樣可能晚到
  await fake.readGate?.(path);
  return text;
}
export async function writeTextFile(path, text, expected) {
  await fake.writeGate;
  if (fake.writeError) throw new Error(fake.writeError);
  if ((fake.files.get(path) ?? null) !== expected) throw new Error("The file changed outside Herdr.");
  fake.files.set(path, text);
  return null;
}
export function watchFolder() {
  let done;
  const pending = new Promise(resolve => { done = resolve; });
  fake.changed = () => done(["x"]);
  pending.cancel = () => done([]);
  return pending;
}
export const theme = () => ({});
export const settings = () => ({});
export const window = () => ({ active: true, platform: "linux" });
export const props = () => ({});
