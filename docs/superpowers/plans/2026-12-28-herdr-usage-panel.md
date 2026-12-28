# herdr 額度與系統狀態面板 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans。

**Goal:** 在 herdr 左側欄底部顯示 Claude／Codex／agy 已用額度與本機系統狀態。

**Architecture:** 解析與顯示規則放在不依賴 herdr 的 `quota.js`、`system.js`（`node --test` 可測）；`main.js` 只做取數與畫面。版面 `main-usage` 由 `layout.clone` 從 `main-md` 複製後插入一個區塊。

**Tech Stack:** herdr mod（gpui-kit）、Windows PowerShell 5.1、Node 22 test runner。

**Spec:** `docs/superpowers/specs/2026-12-28-herdr-usage-panel-design.md`

## Global Constraints

- 不修改 `main-md`、`main` 與任何內建 mod；不連網、不讀登入憑證；`quota.json` 唯讀。
- 子程序不跳視窗；視窗隱藏時不取系統狀態；上一次未結束不重疊。
- 額度規則同 `QuotaStatus.cs`：排除 `ResetsAt <= now`；取 `UsedPercent` 最高，同分取重置較晚；`>=80` 黃、`>=95` 紅；`now - ReadAt > 15 分` 或有 `Error` 變灰。
- 只做本機 commit，不推送。

## Review Focus

1. `quota.json` 寫到一半或空檔：三列 `--` 加原因，不丟例外。
2. .NET 的 7 位小數秒時間字串：要能解析。
3. PowerShell 輸出前面夾雜警告或 BOM：取得到 JSON。
4. `UsedPercent` 超過 100 或小於 0：進度條不超框。
5. 多張 NVIDIA 卡或 `nvidia-smi` 輸出 `[N/A]`：取第一行，非數字顯示 `--`。

---

### Task 1: 額度規則 `quota.js`

**Files:** Create `mods/usage-panel/quota.js`、`tests/quota.test.mjs`、`package.json`（`{"type":"module"}`）

**Produces:**
- `parseQuota(text: string|null) -> { rows: Entry[]|null, error: string|null }`
- `summarize(entries, now: Date) -> { key, label, percent: number|null, resetsAt: Date|null, stale: boolean, severity: "normal"|"warning"|"critical", note: string }[]`，固定順序 Claude(2)、Codex(1)、agy(0)；`entries` 為 null 時三列皆 `percent: null`
- `formatReset(at: Date|null, now: Date) -> string`：今天 `HH:mm`、明天 `明天 HH:mm`、其他 `M/D HH:mm`、null 回空字串
- `barFraction(percent: number|null) -> number`（0～1）

- [ ] 寫測試：最高者與同分取晚、過期排除、全過期／缺 provider 為 `null`、`ResetsAt` null 不算過期、`ReadAt` 超過 15 分與 `Error` 變灰、79.9／80／94.9／95 的 severity、7 位小數秒、三種時間格式與跨月、null 檔／空字串／壞 JSON／非陣列／缺 `Windows`／缺 `UsedPercent`／缺 `ResetsAt` 鍵 → `error` 非空、`barFraction(120)=1`、`barFraction(-1)=0`
- [ ] `node --test tests/` 看到失敗
- [ ] 實作
- [ ] `node --test tests/` 通過
- [ ] commit `feat: 額度選取與格式規則`

### Task 2: 系統狀態 `system.js` 與 `sysinfo.ps1`

**Files:** Create `mods/usage-panel/system.js`、`mods/usage-panel/sysinfo.ps1`、`tests/system.test.mjs`

**Produces:**
- `parseSystem(result: {stdout, code}|null) -> { cpu: number|null, mem: number|null, disk: number|null, battery: number|null|false }`（`false`＝沒有電池，`null`＝讀取失敗）
- `parseGpu(result) -> number|null`
- `panelHeight({quota: boolean, system: boolean}, narrow: boolean) -> number`（值為收合旗標）

`sysinfo.ps1` 只用 ASCII，輸出一行 JSON `{"cpu":..,"mem":..,"disk":..,"battery":..}`，每項各自 try：CPU 用 `GetSystemTimes` 間隔 500 ms、記憶體用 `GlobalMemoryStatusEx`、C 槽用 `DriveInfo`、電池用 `Win32_Battery`。

- [ ] 寫測試：正常、前置雜訊與 BOM、非 0 exit、null、單項 null、`battery:false`、GPU 多行／`[N/A]`／失敗；`panelHeight` 收合越多越矮、`narrow` 回 1
- [ ] 看到失敗 → 實作 → 通過
- [ ] 實跑 `powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File mods/usage-panel/sysinfo.ps1`，確認 JSON 與耗時
- [ ] commit `feat: 系統狀態取數與解析`

### Task 3: mod 畫面 `main.js`

**Files:** Create `mods/usage-panel/main.js`、`mods/usage-panel/mod.json`（`{"place":"none"}`）、`scripts/install.mjs`（複製 `mods/usage-panel` 到 `~/.config/herdr-app/mods/`）

**Consumes:** Task 1、2 全部。

- 版面區塊 id `usage-panel`；收合狀態 `shared("usage-panel.collapsed")`。
- 每 30 秒重讀；`⟳` 立即重讀（tooltip 寫明不會叫 AiUsageBar 重查）。
- 寬度（視窗 px ÷ zoom）`< 160` 不畫內容；高度變動用 `run("layout.resize", {id, px})`。
- `checking()` 時不跑子程序。

- [ ] 實作、`node scripts/install.mjs`
- [ ] `herdr-app check ~/.config/herdr-app/mods/usage-panel` 通過
- [ ] commit `feat: usage-panel mod`

### Task 4: 版面與驗收

- [ ] 記下目前版面（`main-md`），`herdr-app do layout.clone '{"name":"main-md","as":"main-usage"}'`，在 `sidebar-lists` 與 `sidebar-footer` 之間插入 `{"id":"usage-panel","type":"block","content":{"mod":"usage-panel"},"size":{"px":...}}`
- [ ] `herdr-app status` 與基準比對，沒有新增錯誤；`main-md.json` 雜湊不變
- [ ] `herdr-app shot` 截圖：展開、各自收合、窄條（截圖只放 scratchpad）
- [ ] 額度對 `quota.json`、系統狀態對同時段的系統查詢
- [ ] README 補安裝與切換方式，commit
