// Modified from the "files" mod shipped with Herdr 0.1.21 (Apache-2.0): adds a Preview | Code switch for Markdown, editing, saving, find and replace.
// A lazy file browser for the focused pane's folder, with bounded previews.
import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex, Editor, EditorState, Input, InputState, TextView } from "gpui-base";
import { spaces, panes, focused, exec, readTextFile, writeTextFile, watchFolder, theme, settings, window, props } from "herdr";
import { MAX_LENGTH, decode, diskState, encode, findMatches, nextMatch, noticeText, readonlyReason, replaceMatches, snippet } from "./edit.js";

// The panels share data in one VM, but their host tasks belong to separate copies.
const scans = globalThis[Symbol.for("herdr.repoStatus.v2")] ??= new Map();

async function repoStatus(root, on, { after, visiting, urgent, allowInactive }, cx, current) {
  const repo = JSON.stringify([on, root]), now = Date.now();
  for (const [key, scan] of scans) {
    if (scan.pollAt <= now || (!scan.pollAt && scan.task.is_done())) scans.delete(key);
  }
  while (current()) {
    let scan = scans.get(repo);
    const pending = scan && !scan.pollAt && !scan.task.is_done();
    const reusable = scan?.status?.code === 0 && Date.now() < scan.pollAt
      && (scan.started >= after || (!urgent && Date.now() < scan.watchAt));
    if (!reusable && (!pending || (visiting && scan.started !== undefined && scan.started < after))) {
      if (!allowInactive && window()?.active === false) return null;
      const next = {};
      next.task = cx.spawn(async cx => {
        await cx.sleep(25); // Let both listeners for a watch batch join before starting Git.
        if (!allowInactive && window()?.active === false) return;
        next.started = Date.now();
        try {
          next.status = await exec("git", ["--no-optional-locks", "-c", "core.fsmonitor=false", "status", "--porcelain=v1", "-z", "--no-renames", "--untracked-files=all"], { cwd: root, on });
        } catch (error) {
          next.error = error;
        } finally {
          const finished = Date.now(), duration = finished - next.started;
          const delay = duration < 500 ? 0 : Math.min(60000, 5 * duration);
          next.watchAt = finished + delay;
          next.pollAt = finished + Math.max(10000, delay);
          if (next.status?.code !== 0 && scans.get(repo) === next) scans.delete(repo);
        }
      });
      scans.set(repo, next);
      scan = next;
    }
    // Resume through our own host task, so another copy's close cannot cancel our follow-up work.
    while (current() && !scan.pollAt && !scan.task.is_done()) await cx.sleep(50);
    if (!current()) return null;
    if (!scan.pollAt) continue; // The scanning copy closed or reloaded.
    return scan;
  }
  return null;
}

function location() {
  const space = spaces().find(s => s.active), f = focused();
  const pane = f?.pane ? panes().find(p => p.pane === f.pane) : null;
  const on = f?.pane === null ? (f.terminal?.includes("/") ? f.terminal.split("/")[0] : null) : space?.machine ?? null;
  return { cwd: pane?.cwd || f?.cwd || space?.folder, on, space: space?.id };
}
const key = () => JSON.stringify(location());
const under = (root, path) => `${root.endsWith("/") ? root : root + "/"}${path}`;
const LANG = { ts: "js", tsx: "js", mts: "js", cts: "js", jsx: "js", mjs: "js", toml: "yaml", jsonc: "json", svelte: "html", vue: "html" };
const PER_FOLDER = 500, TOTAL = 5000;
const MARKDOWN = /\.(md|markdown)$/i;
const docKey = (on, path) => JSON.stringify([on, path]);
// 完整路徑。磁碟機代號開頭的統一用 /，同一個檔案才不會變成兩份草稿。
function fullPath(root, path) {
  const full = /^([A-Za-z]:)?[\\/]/.test(path) ? path : under(root, path);
  return /^[A-Za-z]:/.test(full) ? full.replaceAll("\\", "/") : full;
}

// 從磁碟原文算出文件的欄位。base 是磁碟原文，saved 是解碼後的已存內容，text 是目前內容。
function contents(raw, on) {
  const { text, eol, bom } = decode(raw);
  const value = text.length > MAX_LENGTH ? text.slice(0, MAX_LENGTH) + "\n… (file truncated)" : text;
  return { base: raw, text: value, saved: value, eol, bom, readonly: readonlyReason({ on, length: raw.length }), notice: null, disk: null, error: null };
}

async function directory(path, on) {
  const windowsDirectory = async () => {
    // Windows PowerShell otherwise uses the console code page; exec decodes UTF-8.
    // Links keep directory attributes even when dangling; check their target.
    // Other reparse points (OneDrive's folders) have no LinkType and are folders.
    // PowerShell reads curly single quotes as quotes too, so they're doubled like '.
    const r = await exec("powershell", ["-NoProfile", "-Command", "[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false); & { param($p) @(Get-ChildItem -LiteralPath $p -Force -ErrorAction Stop | Where-Object Name -ne '.git' | Select-Object -First 501 | ForEach-Object { @{ name=$_.Name; dir=($_.PSIsContainer -and (-not ($_.Attributes -band [IO.FileAttributes]::ReparsePoint) -or -not $_.LinkType -or ($_.Target -and [IO.Directory]::Exists(([IO.Path]::Combine([IO.Path]::GetDirectoryName($_.FullName), $_.Target[0])))))) } }) | ConvertTo-Json -Compress } '" + path.replace(/['‘’‚‛]/g, "$&$&") + "'"], { on });
    if (r.code !== 0) throw new Error(r.stderr || "Cannot list this folder");
    const result = JSON.parse(r.stdout || "[]");
    return Array.isArray(result) ? result : [result];
  };
  if (!on && window()?.platform === "windows" && !settings()?.wsl) return windowsDirectory();
  const script = 'n=0; for p in "$1"/* "$1"/.[!.]* "$1"/..?*; do [ -e "$p" ] || [ -L "$p" ] || continue; name=${p##*/}; [ "$name" = .git ] && continue; if [ -d "$p" ]; then kind=d; else kind=f; fi; printf "%s\\0%s\\0" "$kind" "$name"; n=$((n+1)); [ "$n" -gt 500 ] && break; done; test -d "$1"';
  let r;
  try { r = await exec("sh", ["-c", script, "files", path], { on }); }
  catch (e) {
    if (on && String(e).includes("cannot start sh: program not found")) return windowsDirectory();
    throw e;
  }
  if (r.code !== 0) throw new Error(r.stderr || "Cannot list this folder");
  const fields = r.stdout.split("\0"), out = [];
  for (let i = 0; i + 1 < fields.length; i += 2) out.push({ name: fields[i + 1], dir: fields[i] === "d" });
  return out;
}

export default class Files extends View {
  init(_props, cx) {
    this.saved = new Map();
    this.docs = new Map(); // 開著的檔案，以及離開後還沒存的內容
    this.handle = cx.focus_handle();
    this.find = { open: false, replace: false, caseSensitive: false, matches: [], index: -1 };
    this.entries = new Map(); this.folders = new Set(); this.pending = new Set(); this.marks = {};
    // 編輯器自己綁了 Ctrl+F／H，on_key_down 收不到；綁在更明確的範圍才輪得到這裡。
    const mac = window()?.platform === "macos", context = "FilesMd > Input";
    cx.bind_keys([
      { keystroke: mac ? "cmd-f" : "ctrl-f", action: "files-md.find", context },
      { keystroke: mac ? "cmd-alt-f" : "ctrl-h", action: "files-md.replace", context },
    ]);
    this.refresh(cx);
    cx.timer.every(500, cx => this.refreshIfDue(cx));
  }

  refreshIfDue(cx) {
    const active = window()?.active !== false, context = this.context;
    const refocused = active && this.windowActive === false;
    this.windowActive = active;
    if (!context) return;
    if (refocused && (context.dirtyAt || !context.watch)) context.catchUp = true;
    if (!active || this.loading) return;
    const now = Date.now();
    if (context.catchUp || (context.dirtyAt && now >= context.watchAt) || now >= context.pollAt) this.refresh(cx);
  }

  watch(root, context, cx) {
    if (context.on || context.watch?.root === root) return;
    context.watch?.pending?.cancel();
    const watch = { root };
    context.watch = watch;
    cx.spawn(async cx => {
      try {
        while (this.context === context && context.watch === watch) {
          watch.pending = watchFolder(root);
          const paths = await watch.pending;
          if (paths.length && context.watch === watch && this.current(context)) {
            context.dirtyAt = Date.now() + 1;
            this.refreshIfDue(cx);
            this.checkDisk(cx);
          }
        }
      } catch {
        if (context.watch === watch) context.watch = null;
      }
    });
  }

  current(context) {
    return this.context === context && key() === context.key;
  }

  async loadFolder(path, context) {
    const { on, cwd: root } = context;
    const entries = await directory(path ? under(root, path) : root, on);
    if (!this.current(context) || (path && !this.folders.has(path))) return;
    const used = [...this.entries.entries()].filter(([p]) => p !== path).reduce((n, [, e]) => n + e.length, 0);
    this.entries.set(path, entries.slice(0, Math.max(0, Math.min(PER_FOLDER, TOTAL - used))).sort((a, b) => Number(b.dir) - Number(a.dir) || a.name.localeCompare(b.name)));
    if (entries.length > PER_FOLDER || used + entries.length > TOTAL) this.limited = true;
  }

  refresh(cx) {
    const { cwd, on } = location(), next = key();
    const visiting = next !== this.context?.key;
    if (visiting) {
      if (this.context) {
        this.saved.set(this.context.key, { folders: this.folders, file: this.file });
        this.context.watch?.pending?.cancel();
      }
      const saved = this.saved.get(next);
      this.context = { key: next, cwd, on, dirtyAt: 0 }; this.root = cwd; this.on = on; this.entries = new Map(); this.folders = new Set(saved?.folders);
      this.pending = new Set(); this.marks = {}; this.show(null); this.error = null; this.limited = false;
      this.loading = false;
      if (saved?.file) this.show(saved.file, cx);
    }
    const context = this.context;
    const now = Date.now();
    if (!cwd) {
      context.catchUp = false;
      context.dirtyAt = 0;
      context.pollAt = now + 10000;
      return;
    }
    if (this.loading) return;
    if (context.catchUp && !context.dirtyAt) context.dirtyAt = now + 1;
    const request = {
      after: visiting ? now + 1 : context.dirtyAt || (context.lastStatus ?? -1) + 1,
      visiting,
      urgent: visiting || context.catchUp,
      allowInactive: visiting,
    };
    context.catchUp = false;
    context.pollAt = context.watchAt = now + 10000;
    this.loading = true;
    this.limited = false;
    cx.spawn(async cx => {
      try {
        this.watch(cwd, context, cx);
        const dirtyAtListing = context.dirtyAt;
        for (const path of ["", ...this.folders]) {
          if (!this.current(context)) return;
          await this.loadFolder(path, context);
        }
        const top = await exec("git", ["rev-parse", "--show-toplevel"], { cwd, on }).catch(() => null);
        if (!this.current(context)) return;
        const marks = {};
        let covered = dirtyAtListing;
        if (top?.code === 0) {
          const root = top.stdout.trim();
          const scan = await repoStatus(root, on, request, cx, () => this.context === context);
          if (!scan || !this.current(context)) return;
          const { status, started, pollAt, watchAt } = scan;
          context.lastStatus = started;
          context.pollAt = pollAt;
          context.watchAt = watchAt;
          covered = Math.min(dirtyAtListing, started);
          if (request.urgent && request.after > started) context.catchUp = true;
          if (status?.code === 0) for (const entry of status.stdout.split("\0").filter(Boolean).slice(0, TOTAL)) {
            const xy = entry.slice(0, 2);
            marks[under(root, entry.slice(3))] = xy === "??" || xy.includes("A") ? "A" : xy.includes("U") ? "U" : xy.includes("D") ? "D" : "M";
          }
        } else {
          context.watchAt = Date.now();
        }
        if (!this.current(context)) return;
        if (context.dirtyAt <= covered) context.dirtyAt = 0;
        this.marks = marks; this.error = null;
      } catch (e) { if (this.current(context)) this.error = String(e); }
      finally {
        if (this.context === context) this.loading = false;
        cx.notify();
      }
      if (this.current(context)) await this.checkDisk(cx);
    });
  }

  toggle(path, cx) {
    if (this.folders.has(path)) {
      for (const folder of [...this.folders]) if (folder === path || folder.startsWith(path + "/")) {
        this.folders.delete(folder);
        this.entries.delete(folder);
      }
    } else {
      this.folders.add(path);
      if (!this.entries.has(path) && !this.pending.has(path)) {
        const context = this.context;
        this.pending.add(path);
        cx.spawn(async cx => {
          try { await this.loadFolder(path, context); }
          catch (e) { if (this.current(context)) this.error = String(e); }
          finally { if (this.context === context) this.pending.delete(path); cx.notify(); }
        });
      }
    }
    cx.notify();
  }

  dirty(doc) {
    return doc.text !== doc.saved;
  }

  savable(doc) {
    return Boolean(doc) && !doc.readonly && !doc.saving && doc.notice !== "conflict" && (this.dirty(doc) || doc.notice === "deleted");
  }

  // 離開後還要留著的：有未存修改，或按過儲存想重建卻還沒成功。
  held(doc) {
    return this.dirty(doc) || doc.rebuild;
  }

  // 這台機器上還沒存的檔案，不管檔案還在不在、是不是在目前的資料夾。
  drafts() {
    const base = fullPath(this.root ?? "/", "");
    return [...this.docs.values()].filter(doc => doc.on === this.on && this.held(doc))
      .map(doc => ({ doc, label: doc.path.startsWith(base) ? doc.path.slice(base.length) : doc.path }));
  }

  // 離開目前的檔案；有未存修改的留在 docs，回來時接著改。
  leave() {
    const doc = this.doc;
    if (doc) {
      doc.selection = this.code.selected_range();
      doc.check = null;
      if (!this.held(doc) && !doc.saving) this.docs.delete(doc.key);
    }
    this.code?.release(); this.code = null; this.doc = null;
  }

  show(path, cx) {
    this.leave();
    this.file = path; this.fileError = null;
    const turn = this.turn = {}; // 之後又點了別的檔案，這次讀到的就不算
    if (!path || !cx) return;
    const context = this.context, on = this.on, full = fullPath(this.root, path);
    cx.spawn(async cx => {
      const stale = () => this.turn !== turn || !this.current(context);
      try {
        const id = docKey(on, full);
        let doc = this.docs.get(id);
        if (doc) {
          await cx.sleep(1); // 切換 space 時是從 render 進來的，離開 render 才能建編輯器
          if (stale()) return;
          this.open(doc);
          await this.checkDisk(cx);
          return;
        }
        const raw = await readTextFile(full, { on });
        if (stale()) return;
        if (raw === null) { this.fileError = "This file is no longer available"; return; }
        if (raw.includes("\0")) { this.fileError = "Binary file · no text preview"; return; }
        doc = { key: id, path: full, on, markdown: MARKDOWN.test(path), saving: false, rebuild: false, check: null, selection: null, ...contents(raw, on) };
        this.docs.set(id, doc);
        this.open(doc);
      } catch { if (!stale()) this.fileError = "Cannot preview this file (binary, too large, or unreadable)"; }
      finally { cx.notify(); }
    });
  }

  open(doc) {
    const t = theme(), ext = this.file.includes(".") ? this.file.split(".").pop() : "txt";
    const code = EditorState.new({ language: LANG[ext] ?? ext, readonly: Boolean(doc.readonly), soft_wrap: true,
      value: doc.text,
      syntax: { keyword: t.ansi5, string: t.ansi2, comment: t.dim, function: t.ansi4, type: t.ansi3, number: t.ansi1, constant: t.ansi6 } });
    if (doc.selection) code.set_selected_range(doc.selection);
    code.on("change", (_e, cx) => {
      if (this.code !== code || doc.readonly) return;
      doc.text = code.value();
      this.rematch();
      cx.notify();
    });
    this.doc = doc; this.code = code;
    this.rematch();
  }

  async save(cx) {
    const doc = this.doc;
    if (!this.savable(doc)) return;
    // 存檔途中還能打字，所以只把送出的版本記成已存。
    const text = doc.text, raw = encode(text, doc), expected = doc.notice === "deleted" ? null : doc.base;
    doc.saving = true; doc.error = null; doc.check = null;
    doc.rebuild = expected === null;
    cx.notify();
    try {
      await writeTextFile(doc.path, raw, expected);
      Object.assign(doc, { base: raw, saved: text, notice: null, disk: null, rebuild: false });
    } catch (e) {
      const disk = await readTextFile(doc.path).catch(() => undefined);
      if (disk === undefined || disk === expected) doc.error = `無法存檔：${e?.message ?? e}`;
      else this.settle(doc, disk, cx);
    } finally {
      doc.saving = false;
      if (this.doc !== doc && !this.held(doc)) this.docs.delete(doc.key);
      cx.notify();
    }
  }

  // 看目前的檔案有沒有被外部改過。讀不到就等下一次，存檔時還會再比對一次。
  async checkDisk(cx) {
    const doc = this.doc;
    if (!doc || doc.saving) return;
    const check = doc.check = {}; // 只採用最後一次檢查；存檔、處理衝突、離開都會讓它作廢
    let disk;
    try { disk = await readTextFile(doc.path, { on: doc.on }); } catch { return; }
    if (this.doc !== doc || doc.check !== check) return;
    this.settle(doc, disk, cx);
    cx.notify();
  }

  settle(doc, disk, cx) {
    const state = diskState({ disk, base: doc.base, dirty: this.dirty(doc) });
    if (state === "reload") return this.reload(doc, disk, cx);
    if (state !== "deleted") doc.rebuild = false;
    if (state === "conflict") doc.error = null;
    doc.notice = state === "same" ? null : state;
    doc.disk = disk;
  }

  reload(doc, raw, cx) {
    const next = contents(raw, doc.on);
    doc.rebuild = false;
    if (this.doc !== doc) { this.docs.delete(doc.key); return; }
    if (raw.includes("\0") || Boolean(next.readonly) !== Boolean(doc.readonly)) {
      doc.text = doc.saved; // 編輯器的唯讀設定不能改，重開一次
      return this.show(this.file, cx);
    }
    const { start, end } = this.code.selected_range(), clamp = n => Math.min(n, next.text.length);
    Object.assign(doc, next);
    this.code.set_value(doc.text);
    this.code.set_selected_range({ start: clamp(start), end: clamp(end) });
    this.rematch();
  }

  // 外部換成太大或二進位的內容時，不讓人用小檔案的草稿蓋過去。
  canKeep(doc) {
    return !doc.disk.includes("\0") && !readonlyReason({ on: doc.on, length: doc.disk.length });
  }

  // 內容用我的，換行與 BOM 跟著外部版本；對方混用換行時沿用我的換行。
  keepMine(cx) {
    const doc = this.doc;
    if (doc?.notice !== "conflict" || doc.saving || !this.canKeep(doc)) return;
    const { text, eol, bom } = decode(doc.disk);
    Object.assign(doc, { base: doc.disk, saved: text, eol: eol === "mixed" ? doc.eol : eol, bom, notice: null, disk: null, check: null });
    cx.notify();
  }

  takeDisk(cx) {
    const doc = this.doc;
    if (doc?.notice !== "conflict" || doc.saving) return;
    doc.check = null;
    this.reload(doc, doc.disk, cx);
    cx.notify();
  }

  // 檔案已被刪除，連草稿也不要了。
  discard(cx) {
    const doc = this.doc;
    if (doc?.notice !== "deleted" || doc.saving) return;
    doc.text = doc.saved; doc.rebuild = false;
    this.show(null, cx);
    cx.notify();
  }

  // 換掉整份內容，一次 Ctrl+Z 就能復原。
  edit(text, cursor) {
    this.code.set_selected_range({ start: 0, end: this.code.value().length });
    this.code.replace(text);
    this.code.set_selected_range({ start: cursor, end: cursor });
    this.doc.text = this.code.value();
  }

  openFind(replace, cx) {
    if (!this.doc) return;
    const find = this.find;
    if (!find.query) {
      find.query = InputState.new({ placeholder: "尋找" });
      find.with = InputState.new({ placeholder: "取代為" });
      find.query.on("change", (_e, cx) => { this.search(); cx.notify(); });
      find.query.on("submit", (e, cx) => this.step(Boolean(e?.shift), cx));
      find.with.on("submit", (_e, cx) => this.replaceOne(cx));
    }
    find.open = true; find.replace = replace && !this.doc.readonly;
    const { start, end } = this.code.selected_range(), picked = this.doc.text.slice(start, end);
    if (picked && !picked.includes("\n")) find.query.set_value(picked);
    find.query.set_selected_range({ start: 0, end: find.query.value().length });
    find.query.focus();
    this.search();
    cx.notify();
  }

  closeFind(cx) {
    this.find.open = false;
    this.focusCode();
    cx.notify();
  }

  // 點了 Preview｜Code 就把鍵盤帶進來，快捷鍵才不會跑到終端機。
  setMode(source, cx) {
    this.source = source;
    this.focusCode();
    cx.notify();
  }

  // 焦點回到編輯器，內文才看得到選取底色。
  focusCode() {
    if (this.doc && (this.source || !this.doc.markdown)) this.code.focus();
    else this.handle.focus?.();
  }

  // 內容變了就重算，不移動游標。
  rematch() {
    const find = this.find;
    if (!find.open || !this.doc) return;
    find.matches = findMatches(this.doc.text, find.query.value(), find.caseSensitive);
    find.index = nextMatch(find.matches, this.code.selected_range().start, false);
  }

  search(from = this.code?.selected_range().start) {
    if (!this.find.open || !this.doc) return;
    this.rematch();
    this.select(nextMatch(this.find.matches, from, false));
  }

  select(index) {
    this.find.index = index;
    if (index >= 0) this.code.set_selected_range(this.find.matches[index]);
  }

  step(backwards, cx) {
    if (!this.doc) return;
    const { start, end } = this.code.selected_range();
    this.select(nextMatch(this.find.matches, backwards ? start : end, backwards));
    cx.notify();
  }

  toggleCase(cx) {
    this.find.caseSensitive = !this.find.caseSensitive;
    this.search();
    cx.notify();
  }

  replaceOne(cx) {
    const { find, doc } = this;
    if (!doc || doc.readonly) return;
    doc.text = this.code.value();
    this.rematch();
    const { start, end } = this.code.selected_range(), match = find.matches[find.index];
    if (!match) return;
    this.source = true;
    if (match.start !== start || match.end !== end) { // 選取的不是符合處：先選到下一筆，看清楚再取代
      this.select(find.index);
      cx.notify();
      return;
    }
    const text = find.with.value();
    this.code.replace(text);
    doc.text = this.code.value();
    this.search(match.start + text.length);
    cx.notify();
  }

  replaceAll(cx) {
    const { find, doc } = this;
    if (!doc || doc.readonly) return;
    doc.text = this.code.value();
    this.rematch();
    if (!find.matches.length) return;
    this.source = true;
    this.edit(replaceMatches(doc.text, find.matches, find.with.value()), find.matches[0].start);
    this.rematch();
    cx.notify();
  }

  key(e, cx) {
    if (!this.doc) return;
    const mac = window()?.platform === "macos", m = e.modifiers;
    const mod = mac ? m.platform && !m.control : m.control && !m.platform;
    const plain = mod && !m.alt && !m.shift;
    if (plain && e.key === "s") cx.spawn(cx => this.save(cx));
    else if (plain && e.key === "f") this.openFind(false, cx);
    else if (mac ? mod && m.alt && !m.shift && e.key === "f" : plain && e.key === "h") this.openFind(true, cx);
    else if (e.key === "escape" && this.find.open) this.closeFind(cx);
    else return;
    cx.stop_propagation();
  }

  rows(prefix, depth, out, t) {
    if (out.length >= TOTAL || depth > 40) return out;
    for (const entry of this.entries.get(prefix) ?? []) {
      if (out.length >= TOTAL) break;
      const path = prefix ? `${prefix}/${entry.name}` : entry.name, open = this.folders.has(path), mark = this.marks[under(this.root, path)];
      out.push(h_flex().id(`file-${path}`).h(28).flex_none().pl(8 + depth * 18).pr(8).gap(7).items_center().rounded(7).cursor_pointer().hover(s => s.bg(t.hover))
        .on_click((_e, cx) => entry.dir ? this.toggle(path, cx) : this.show(path, cx))
        .child(entry.dir ? svg(`mods/files-md/chevron-${open ? "down" : "right"}.svg`).size(12).flex_none().text_color(t.dim) : div().w(12).flex_none())
        .child(svg(`mods/files-md/${entry.dir ? "folder" : "file"}.svg`).size(14).flex_none().text_color(t.muted))
        .child(div().flex_1().min_w(0).truncate().child(entry.name))
        .when(!entry.dir && this.unsaved(path), el => el.child(div().text_size(11).text_color(t.accent).child("●")))
        .when(Boolean(mark), el => el.child(div().text_size(11).text_color(mark === "A" ? t.ansi2 : mark === "D" || mark === "U" ? t.ansi1 : t.blocked).child(mark))));
      if (entry.dir && open) this.rows(path, depth + 1, out, t);
    }
    return out;
  }

  unsaved(path) {
    const doc = this.docs.get(docKey(this.on, fullPath(this.root, path)));
    return Boolean(doc) && this.dirty(doc);
  }

  // Preview | Code, shown while a Markdown file is open. The choice stays for the next file.
  modes(t) {
    const mode = (label, source) => {
      const on = Boolean(this.source) === source;
      return div().id(`files-mode-${label}`).px(8).py(2).rounded(5).cursor_pointer().text_size(11.5)
        .text_color(on ? t.foreground : t.muted).when(on, el => el.bg(t.selected)).when(!on, el => el.hover(s => s.bg(t.hover)))
        .on_click((_e, cx) => this.setMode(source, cx)).child(label);
    };
    return h_flex().flex_none().gap(2).p(1).rounded(6).border_1().border_color(t.border).child(mode("Preview", false)).child(mode("Code", true));
  }

  button(t, id, label, action) {
    return div().id(id).flex_none().px(8).py(2).rounded(5).border_1().border_color(t.border).cursor_pointer().text_size(11.5)
      .hover(s => s.bg(t.hover)).on_click((_e, cx) => action(cx)).child(label);
  }

  findBar(t) {
    const { find, doc } = this, match = find.matches[find.index];
    const field = state => div().flex_1().min_w(0).h(26).px(8).py(3).rounded(5).border_1().border_color(t.border).child(Input.new(state));
    const go = backwards => cx => { this.step(backwards, cx); this.focusCode(); };
    const row = () => h_flex().gap(6).items_center();
    const seen = match && snippet(doc.text, match);
    return v_flex().flex_none().px(12).py(6).gap(6).border_b(1).border_color(t.border).text_size(12)
      .child(row().child(field(find.query))
        .child(div().flex_none().text_color(t.dim).child(`${find.index + 1}/${find.matches.length}`))
        .child(this.button(t, "files-case", "Aa", cx => this.toggleCase(cx)).when(find.caseSensitive, el => el.bg(t.selected)))
        .child(this.button(t, "files-prev", "↑", go(true)))
        .child(this.button(t, "files-next", "↓", go(false)))
        .child(this.button(t, "files-find-close", "✕", cx => this.closeFind(cx))))
      .when(find.replace && !doc.readonly, el => el.child(row().child(field(find.with))
        .child(this.button(t, "files-replace", "取代", cx => { this.replaceOne(cx); this.focusCode(); }))
        .child(this.button(t, "files-replace-all", "全部取代", cx => { this.replaceAll(cx); this.focusCode(); }))))
      .when(Boolean(seen), el => el.child(h_flex().overflow_hidden().whitespace_nowrap().text_color(t.muted)
        .child(div().flex_none().text_color(t.dim).child(`第 ${seen.line} 行：`))
        .child(div().flex_none().child(seen.before))
        .child(div().flex_none().rounded(3).bg(t.selected).text_color(t.accent).child(seen.hit))
        .child(div().flex_1().min_w(0).truncate().child(seen.after))));
  }

  // Preview 標出全部符合處；太多時只標前 1000 筆，避免拖慢畫面。
  marked(view, t) {
    const { find } = this;
    if (find.open) find.matches.slice(0, 1000).forEach(({ start, end }, i) => { view = view.highlight_range(start, end, i === find.index ? t.accent : t.selected); });
    return view;
  }

  // 外部修改、刪除與存檔失敗的提示列。
  notice(t) {
    const doc = this.doc, conflict = doc.notice === "conflict", keep = conflict && this.canKeep(doc);
    const text = noticeText(doc) + (conflict && !keep ? "，新版本無法在這裡編輯" : "");
    return h_flex().flex_none().px(12).py(6).gap(8).items_center().border_b(1).border_color(t.border).text_size(12)
      .child(div().flex_1().min_w(0).text_color(t.blocked).child(text))
      .when(keep, el => el.child(this.button(t, "files-keep", "保留我的", cx => this.keepMine(cx))))
      .when(conflict, el => el.child(this.button(t, "files-take", "載入新的", cx => this.takeDisk(cx))))
      .when(doc.notice === "deleted" && this.held(doc), el => el.child(this.button(t, "files-discard", "放棄", cx => this.discard(cx))));
  }

  // 清單最上方的未存檔案；檔案被刪除或不在這個資料夾時，也從這裡打開。
  draftRows(t) {
    return this.drafts().map(({ label }) => h_flex().id(`draft-${label}`).h(28).flex_none().px(8).gap(7).items_center().rounded(7).cursor_pointer().hover(s => s.bg(t.hover))
      .on_click((_e, cx) => this.show(label, cx))
      .child(div().text_size(11).text_color(t.accent).child("●"))
      .child(div().flex_1().min_w(0).truncate().child(label)));
  }

  body(t, font) {
    if (!this.code) return div().p(12).text_color(t.dim).child(this.fileError || "Loading file…");
    if (this.doc.markdown && !this.source)
      return div().id(`files-preview-${this.file}`).track_focus(this.handle).flex_1().min_h(0).overflow_y_scrollbar().px(16).py(12).text_size(font.ui_font_size ?? 14)
        .child(this.marked(TextView.markdown(`files-markdown-${this.file}`, this.doc.text).selectable(true), t));
    return Editor.new(this.code).font_family(font.font_family).text_size(font.font_size).flex_1().min_h(0);
  }

  render(cx) {
    if (key() !== this.context?.key) this.refresh(cx);
    else this.refreshIfDue(cx);
    const t = theme();
    const font = this.code ? settings() : null;
    const bare = props()?.bare === true, doc = this.doc;
    return v_flex().id("files").size_full().min_h(0).overflow_hidden().text_color(t.foreground).text_size(13)
      .key_context("FilesMd")
      .on_key_down((e, cx) => this.key(e, cx))
      .on_action("files-md.find", (_e, cx) => this.openFind(false, cx))
      .on_action("files-md.replace", (_e, cx) => this.openFind(true, cx))
      .when(!bare, el => el.rounded(10).bg(t.background).border_1().border_color(t.border))
      .child(h_flex().h(bare ? 32 : 42).flex_none().px(14).gap(8).items_center()
        .when(bare, el => el.text_size(12.5))
        .when(!bare, el => el.border_b(1).border_color(t.border))
        .when(Boolean(this.file), el => el.child(div().id("files-back").w(20).cursor_pointer().text_color(t.muted).on_click((_e, cx) => { this.show(null); cx.notify(); }).child("←")))
        .child((bare ? div().font_medium() : div().font_semibold()).child("Files"))
        .child(div().flex_1().min_w(0).truncate().text_right().text_size(bare ? 12.5 : 12).text_color(t.dim).child(this.file ?? this.root?.split(/[\\/]/).pop() ?? ""))
        .when(Boolean(doc) && this.dirty(doc), el => el.child(div().flex_none().text_size(11).text_color(t.accent).child("●")))
        .when(Boolean(doc?.readonly), el => el.child(div().flex_none().text_size(11.5).text_color(t.dim).child(`唯讀 · ${doc.readonly}`)))
        .when(Boolean(doc), el => el.child(div().id("files-find").flex_none().p(3).rounded(5).cursor_pointer().hover(s => s.bg(t.hover))
          .on_click((_e, cx) => this.find.open ? this.closeFind(cx) : this.openFind(true, cx)).child(svg("mods/files-md/search.svg").size(13).text_color(t.muted))))
        .when(Boolean(doc?.markdown), el => el.child(this.modes(t)))
        .when(this.savable(doc), el => el.child(this.button(t, "files-save", "儲存", cx => cx.spawn(cx => this.save(cx))))))
      .when(Boolean(doc?.notice || doc?.error), el => el.child(this.notice(t)))
      .when(Boolean(doc) && this.find.open, el => el.child(this.findBar(t)))
      .when(!this.file, el => el.child(v_flex().id("files-tree").flex_1().min_h(0).overflow_y_scrollbar().p(6)
        .when(this.drafts().length > 0, el => el.child(div().px(8).py(4).text_size(11).text_color(t.dim).child("未存的修改")).children(this.draftRows(t))
          .child(div().h(1).flex_none().my(6).bg(t.border)))
        .children(this.rows("", 0, [], t))
        .when(Boolean(this.error) || !this.entries.get("")?.length, el => el.child(div().p(8).text_size(12).text_color(t.dim).child(this.error || (this.loading ? "Loading files…" : this.root ? "No files" : "No folder"))))
        .when(this.limited, el => el.child(div().p(8).text_size(11).text_color(t.dim).child("File list limited to 500 entries per folder and 5,000 total")))))
      .when(Boolean(this.file), el => el.child(this.body(t, font)));
  }
}
