# files-md 編輯與尋找／取代 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 讓 herdr 右側 Files 面板能編輯、存檔、尋找／取代，並在檔案被外部修改時安全更新。

**Architecture:** 尋找、取代、換行還原、外部修改判斷放在不依賴 herdr 的 `edit.js`，用 `node --test` 測；`main.js` 只管畫面、編輯器狀態與檔案讀寫。動工前先用拋棄式 mod 實測編輯器行為，結果可能改變 Task 3、4 的做法。

**Tech Stack:** herdr 0.1.21 mod（gpui-kit、gpui-base）、Node test runner。

**Spec:** `docs/superpowers/specs/2026-12-31-files-md-edit-design.md`

## Global Constraints

- mod API 以 `~/.config/herdr-app/` 的 `AGENTS.md`、`herdr.d.ts`、`gpui-kit.d.ts` 為準。
- `mods/files-md/main.js` 第一行的來源註記要保留。
- 不修改 herdr 內建 mod、使用者既有版面與 `keys.json`；不新增相依套件。
- 只在按 Ctrl+S（Mac 為 Cmd+S）或「儲存」時寫檔，一律經 `writeTextFile(path, text, expected)`。
- 遠端檔案、超過 400000 字元的檔案唯讀；混用換行且編輯器無法原樣保留的檔案唯讀。
- 實機測試只用 scratchpad 裡的測試檔，不拿真實專案檔案試寫。
- 截圖可能拍到其他工作內容，不進版控。
- 在分支 `feat/files-md-edit` 工作。

## Review Focus

1. 存檔途中繼續打字：新打的字不能不見，存完仍顯示 `●`（Task 3）。
2. 尋找字串含 `.`、`*`、`(`，取代字串含 `$&`：一律當純文字（Task 2）。
3. 不分大小寫尋找時，內文有轉小寫後長度會變的字（如 `İ`）：後面的位置不能偏移（Task 2）。
4. 檔案還在讀取時就點了別的檔案，或讀取中又切換 space：晚到的內容不能蓋掉目前的檔案（Task 3）。
5. 寫入因權限等原因失敗、磁碟內容其實沒變：顯示錯誤並保留修改，不能誤報為外部修改（Task 3）。

---

### Task 1: 實測編輯器行為（拋棄式）

**Files:**
- Create（暫時）: `~/.config/herdr-app/mods/files-probe/main.js`、`mod.json`
- Modify: `docs/superpowers/specs/2026-12-31-files-md-edit-design.md`（實測結果）

**Interfaces:**
- Produces: 設計文件「動工前先實測」表格新增「結果」欄，五項都有結論。Task 2 至 4 照結果選做法。

- [ ] **Step 1: 建立 `files-probe`**：畫面有一個可編輯的 `EditorState`（`language: "markdown"`、`soft_wrap: true`、300 行內容）和一個 `InputState`。外層 `div` 用 `on_key_down` 把收到的 `key` 與 modifiers 顯示在畫面上。按鈕：「選到第 280 行」（`set_selected_range`）、「全選後 replace」、「讀寫測試」。
- [ ] **Step 2: 檢查並開啟**。Run: `herdr-app check <mod 資料夾>`，再 `herdr-app do mod.open:files-probe`。Expected: check 的 exit code 為 0，畫面出現編輯器。
- [ ] **Step 3: 測換行與 BOM**：在 scratchpad 準備 CRLF、LF、混用換行、含 BOM 四個檔，各做 `readTextFile` → `set_value` → `value()` → `writeTextFile`，用雜湊比對前後。另記錄 `readTextFile` 的結果是否含 `\uFEFF`，以及 `expected` 過期時 `writeTextFile` 的錯誤訊息。
- [ ] **Step 4: 測捲動**：按「選到第 280 行」後用 `herdr-app shot` 截圖。Expected: 看得到第 280 行，且選取有顏色。
- [ ] **Step 5: 請使用者在 probe 裡操作並回報**：用中文輸入法打一句話；在編輯器與輸入框內各按 Ctrl+S、Ctrl+F、Ctrl+H、Esc；按「全選後 replace」再按一次 Ctrl+Z。
- [ ] **Step 6: 記錄並清除**：結果寫回設計文件，刪除 `mods/files-probe`。中文輸入法不正常就停止整個計畫並回報；捲動不正常就先與使用者確認跳轉方式。
- [ ] **Step 7: Commit** `docs(files-md): 記錄編輯器實測結果`

### Task 2: 純邏輯 `edit.js`

**Files:**
- Create: `mods/files-md/edit.js`
- Test: `tests/files-md.test.mjs`

**Interfaces:**
- Produces:
  - `decode(raw: string) → { text: string, eol: "\n" | "\r\n" | "mixed", bom: boolean }`：`text` 去掉 BOM；`eol` 為 `"\r\n"` 時 `text` 全部換成 `\n`，`"mixed"` 時不轉換；沒有換行時為 `"\n"`。
  - `encode(text: string, { eol, bom }) → string`
  - `findMatches(text, query, caseSensitive: boolean) → { start, end }[]`：UTF-16 位置，不重疊。
  - `nextMatch(matches, from: number, backwards: boolean) → number`：回傳索引；往後找第一個 `start >= from`，往前找最後一個 `end <= from`，到底就繞回；沒有符合處為 `-1`。
  - `replaceMatches(text, matches, replacement) → string`
  - `readonlyReason({ on, length, eol }) → string | null`
  - `diskState({ disk: string | null, base: string, dirty: boolean }) → "same" | "reload" | "conflict" | "deleted"`

- [ ] **Step 1: 寫失敗的測試**

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { decode, diskState, encode, findMatches, nextMatch, readonlyReason, replaceMatches } from "../mods/files-md/edit.js";

test("換行與 BOM 讀寫後不變", () => {
  for (const raw of ["", "a", "a\nb\n", "a\r\nb\r\n", "\uFEFFa\r\nb", "a\r\nb\nc"]) {
    const { text, eol, bom } = decode(raw);
    assert.equal(encode(text, { eol, bom }), raw);
  }
  assert.deepEqual(decode("\uFEFFa\r\nb"), { text: "a\nb", eol: "\r\n", bom: true });
  assert.equal(decode("a\r\nb\nc").eol, "mixed");
});

test("尋找：中文、大小寫、不重疊、零筆", () => {
  assert.deepEqual(findMatches("安裝與安裝", "安裝", false), [{ start: 0, end: 2 }, { start: 3, end: 5 }]);
  assert.equal(findMatches("Foo foo", "foo", false).length, 2);
  assert.deepEqual(findMatches("Foo foo", "foo", true), [{ start: 4, end: 7 }]);
  assert.equal(findMatches("aaa", "aa", true).length, 1);
  assert.deepEqual(findMatches("abc", "x", false), []);
  assert.deepEqual(findMatches("abc", "", false), []);
});

test("尋找：特殊符號當純文字，位置不受大小寫轉換影響", () => {
  assert.deepEqual(findMatches("a.b axb", "a.b", false), [{ start: 0, end: 3 }]);
  assert.equal(findMatches("f(*)", "(*)", false).length, 1);
  assert.deepEqual(findMatches("İİ foo", "FOO", false), [{ start: 3, end: 6 }]);
});

test("上一筆／下一筆會繞回", () => {
  const m = [{ start: 2, end: 4 }, { start: 8, end: 10 }];
  assert.equal(nextMatch(m, 4, false), 1);
  assert.equal(nextMatch(m, 10, false), 0);
  assert.equal(nextMatch(m, 8, true), 0);
  assert.equal(nextMatch(m, 2, true), 1);
  assert.equal(nextMatch([], 0, false), -1);
});

test("取代：$& 當純文字，可取代成空字串", () => {
  const text = "a-a";
  const m = findMatches(text, "a", true);
  assert.equal(replaceMatches(text, m, "$&"), "$&-$&");
  assert.equal(replaceMatches(text, m, ""), "-");
  assert.equal(replaceMatches(text, m.slice(0, 1), "bb"), "bb-a");
});

test("唯讀判斷", () => {
  assert.equal(readonlyReason({ on: null, length: 400000, eol: "\n" }), null);
  assert.match(readonlyReason({ on: "server", length: 1, eol: "\n" }), /遠端/);
  assert.match(readonlyReason({ on: null, length: 400001, eol: "\n" }), /太大/);
  assert.match(readonlyReason({ on: null, length: 1, eol: "mixed" }), /換行/);
});

test("外部修改判斷", () => {
  assert.equal(diskState({ disk: "a", base: "a", dirty: true }), "same");
  assert.equal(diskState({ disk: "b", base: "a", dirty: false }), "reload");
  assert.equal(diskState({ disk: "b", base: "a", dirty: true }), "conflict");
  assert.equal(diskState({ disk: null, base: "a", dirty: false }), "deleted");
});
```

- [ ] **Step 2: 確認失敗**。Run: `npm test`。Expected: `files-md.test.mjs` 因找不到 `edit.js` 失敗，其餘測試通過。
- [ ] **Step 3: 實作 `edit.js`**：尋找用跳脫後的 `RegExp`，旗標 `gu`，不分大小寫時加 `i`，不用 `toLowerCase()`。若 Task 1 證實編輯器會原樣保留混用換行，`readonlyReason` 拿掉 `mixed` 判斷，並同步改測試與設計文件。
- [ ] **Step 4: 確認通過**。Run: `npm test`。Expected: 全部通過，exit code 0。
- [ ] **Step 5: Commit** `feat(files-md): 加入尋找取代與換行還原邏輯`

### Task 3: 編輯、存檔與外部修改

**Files:**
- Modify: `mods/files-md/main.js`（`show`、`refresh`、`watch`、`rows`、`modes`、`body`、`render`）

**Interfaces:**
- Consumes: Task 2 的 `decode`、`encode`、`readonlyReason`、`diskState`。
- Produces:
  - `this.docs: Map<string, Doc>`，鍵為 `JSON.stringify([on, 絕對路徑])`；`Doc = { path, on, base: string | null, text: string, saved: string, eol, bom, selection, readonly: string | null, notice: null | "conflict" | "deleted", disk: string | null, error: string | null, saving: boolean }`。`base` 是磁碟原文，`saved` 是解碼後的已存內容，`text` 是目前內容，`text !== saved` 即為未存。
  - `this.doc: Doc | null`：目前的檔案。
  - `edit(text: string, selection?: {start, end})`：用全選加 `replace` 改內容，保留復原紀錄（Task 4 使用）。
  - `save(cx)`、`checkDisk(cx)`。

- [ ] **Step 1: 改 `show`**：讀檔後建立或取回 `Doc`，`EditorState` 依 `readonly` 設定，並開啟 `soft_wrap`。`change` 事件更新 `doc.text`。離開檔案時記下游標位置；沒有未存修改的 `Doc` 從 `docs` 移除。非同步讀取回來後，先確認檔案與 context 都沒變才套用。太大的檔案照舊截斷顯示。
- [ ] **Step 2: 實作 `save`**：唯讀、沒有修改或 `saving` 時不動作。先記下送出的 `text`，成功後只把 `saved`、`base` 設成送出的版本，所以存檔途中打的字仍算未存。失敗時重讀磁碟：內容與 `base` 不同就設 `notice`，相同就把原因寫進 `error`。
- [ ] **Step 3: 實作 `checkDisk`**：監看到變動、每次 `refresh`、開啟有未存內容的檔案時執行；`saving` 時略過。照 `diskState` 處理：`reload` 用 `set_value` 更新並還原游標（超出長度就放到結尾）；`conflict`、`deleted` 設 `notice`。
- [ ] **Step 4: 提示列**：衝突時顯示「檔案已在外部修改」與「保留我的」「載入新的」；「保留我的」把 `base` 設成 `disk`。刪除時顯示「檔案已被刪除，按儲存會重新建立」，並把 `base` 設成 `null`、允許存檔。`error` 顯示在同一位置。
- [ ] **Step 5: 標題列與清單**：未存時顯示 `●` 與「儲存」，唯讀時顯示「唯讀」及原因；檔案清單裡未存的檔案標 `●`。Preview 改用 `doc.text`。外層 `on_key_down` 處理 Ctrl+S（Mac 用 Cmd）；Task 1 證實收不到時，改由 `nextCommand()` 接 `files-md.save`。
- [ ] **Step 6: 安裝並檢查**。Run: `npm test`，再 `node scripts/install.mjs files-md`、`herdr-app status`。Expected: 都是 exit code 0，`errors` 沒有新增。
- [ ] **Step 7: 實機驗證**，全部用 scratchpad 的測試 repo：
  - CRLF 檔改一個字存檔，`git diff --stat` 為 1 行。
  - 未存時由外部改檔，出現提示，磁碟內容不變；兩個按鈕各試一次。
  - 沒有未存修改時由外部改檔，畫面自動更新。
  - 檔案設為唯讀屬性後存檔，顯示錯誤而非「外部修改」，修改還在。
  - 按下儲存後立刻繼續打字，字還在且顯示 `●`。
  - 快速連點兩個檔案，標題與內容一致；切換檔案與 space 再回來，未存內容還在。
  - 有遠端機器可用時確認遠端檔案唯讀，沒有就標「未驗證」。
- [ ] **Step 8: Commit** `feat(files-md): Files 面板可編輯與存檔`

### Task 4: 尋找／取代列與文件

**Files:**
- Modify: `mods/files-md/main.js`、`mods/files-md/README.md`、`README.md`、`docs/install.md`、`scripts/install.mjs`（`MODS` 說明）

**Interfaces:**
- Consumes: Task 2 的 `findMatches`、`nextMatch`、`replaceMatches`；Task 3 的 `this.doc`、`edit`。

- [ ] **Step 1: 尋找列**：Ctrl+F 開啟並聚焦，編輯器有單行選取時帶入該文字。輸入框改變時重新計算並顯示「第幾筆/共幾筆」，零筆顯示 `0/0`。Enter 與 `↓` 下一筆，Shift+Enter 與 `↑` 上一筆，`Aa` 切換大小寫，Esc 與 `✕` 關閉並把焦點還給編輯器。標題列放一個尋找按鈕。Mac 用 Cmd+F。
- [ ] **Step 2: 跳到符合處**：Code 模式用 `set_selected_range` 選取，焦點留在尋找框。Preview 對每筆用 `highlight_range`，目前這筆用不同顏色。
- [ ] **Step 3: 取代列**：Ctrl+H（Mac 為 Cmd+Alt+F）開啟，唯讀時不顯示。「取代」換掉目前這筆並跳到下一筆；「全部取代」呼叫一次 `edit(replaceMatches(...))`。在 Preview 按下時先切到 Code。
- [ ] **Step 4: 更新文件**：`mods/files-md/README.md` 改寫唯讀說明、「它會做什麼」與已知限制（未存內容在關閉或重新載入時遺失、只有本機檔案能存、Code 模式不會標出全部符合處），並列出快捷鍵；刪掉「要按 `←` 再點一次才會更新」。根目錄 README 表格、`docs/install.md` 與 `MODS` 的說明改為「Files 面板預覽 Markdown、編輯與尋找／取代」。
- [ ] **Step 5: 安裝並檢查**。Run: `npm test`，再 `node scripts/install.mjs files-md`、`herdr-app status`。Expected: 都是 exit code 0，`errors` 沒有新增。
- [ ] **Step 6: 實機驗證**：中文尋找、前後跳轉與繞回、大小寫切換、單筆取代、全部取代後按一次 Ctrl+Z 還原、Preview 標色、唯讀檔不顯示取代。請使用者用中文輸入法在編輯器與尋找框各打一次。
- [ ] **Step 7: Commit** `feat(files-md): 加入尋找與取代`
