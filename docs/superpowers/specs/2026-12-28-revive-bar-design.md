# revive-bar 設計

## 目的

[Revive](https://github.com/dmazlum/herdr-revive) 會在重開機後自動接回 agent 對話，但平常看不到它的狀態，也沒有入口。在左側欄加一列，讓使用者一眼知道對話有沒有被記住、有沒有接回，點一下就能打開 Revive 視窗。

## 不做的事

- 不重做 Revive 的視窗，不修改 Revive 的檔案。
- 不執行接回、補記等動作，那些在 Revive 視窗裡做。
- 不顯示其他機器的對話：從別台看不到行程，狀態會誤判。

## 做法比較

- **獨立 mod（採用）**：可單獨選裝與移除，額度面板不受影響。安裝程式要多登記一項。
- 併進 usage-panel：改動最少，但會讓額度面板依賴 Revive。
- 自製中文視窗：使用者看過 Revive 視窗後認為夠用；重做的話，Revive 每次更新都可能要跟著修。

## 畫面

位於額度面板下方、側欄最底列上方，高 29px（含 1px 分隔線）。

| 狀態 | 文字 | 顏色 |
|---|---|---|
| 有對話沒接回 | `N 個沒接回` | 紅 |
| 有對話沒記住 | `N 個沒記住` | 黃 |
| 都正常 | `已記住 N` | 灰 |
| 沒裝 Revive | `未安裝 Revive` | 灰，不能點 |

- 左邊是接回圖示與「對話接回」，右邊是狀態文字。同時有紅和黃時顯示紅。
- 點整列執行 `mod.open {name: "revive"}`，再點一次關閉。
- 滑鼠停留列出有問題的分頁（位址與名稱）；都正常時顯示「點一下打開 Revive」。
- 側欄收成窄條時隱藏，與額度面板一致。

## 判斷規則

資料只來自 herdr 的 `terminals()`，會即時更新，不啟動外部程式。只看本機（位址不含 `/`）且 `state` 為 `live` 的終端機。

- 正在跑 agent：`program.agent` 為真。
- 有紀錄：標籤有 `revive.session`。
- **已記住**：正在跑 agent，且有紀錄。
- **沒記住**：正在跑 Revive 有支援且已接上的 agent（Claude Code、Codex、Antigravity、pi、Copilot），但沒有紀錄，並持續 30 秒以上。沒有分頁的背景 worker 不算，它本來就不用接回。
- **沒接回**：有紀錄，但沒有在跑 agent，並持續 30 秒以上。30 秒是為了避開重開機後依序接回的空檔。
- 標籤值為 `revive.auto=off` 的終端機是使用者自己關掉自動接回，不算沒接回。

是否安裝 Revive：看 `mods/revive/mod.json` 是否存在。

## 快速鍵

Windows `ctrl-alt-r`（`ctrl-shift-r`、`alt-shift-r` 在使用者的電腦上已被其他程式登記成全域熱鍵）、Mac `cmd-shift-r`，對應 `mod.open:revive`。直接加進兩台的 `keys.json`；安裝程式不改使用者的按鍵，只在 README 寫明怎麼加。

## 安裝

- `scripts/install.mjs` 的 `MODS` 登記 `revive-bar`，`scripts/layout.mjs` 的 `PLACE` 放在 `sidebar-footer` 前。
- 使用者的兩台電腦直接加進目前的 `main-usage` 版面（這個版面是先前為額度面板建立的複本），先備份。

## 驗收

- 自動測試：四種狀態、紅黃並存、30 秒寬限、排除遠端終端機、`auto=off`、版面放置。
- 實機：兩台 `herdr-app check` 通過、`status` 無新增錯誤；Windows 截圖確認畫面；以隔離測試資料確認三種顏色；兩台確認快速鍵已載入，並請使用者各按一次。
