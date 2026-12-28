# revive-bar

herdr 桌面版左側欄的一列，顯示這台電腦的 agent 對話有沒有被 [Revive](https://github.com/dmazlum/herdr-revive) 記住、重開機後有沒有接回。點一下打開 Revive 視窗。安裝見 [herdr-mods](https://github.com/KerryHuang/herdr-mods)。

要先安裝 Revive（以 0.23.1 測試），接回對話是它做的；沒裝時這一列顯示「未安裝 Revive」。

## 顯示規則

| 文字 | 意思 |
|---|---|
| `N 個沒接回`（紅） | 終端機有對話紀錄，但 agent 沒在跑 |
| `N 個沒記住`（黃） | agent 正在跑，但 Revive 沒有紀錄，重開機後不會自動接回 |
| `已記住 N`（灰） | 都正常 |

- 持續 30 秒才算問題，避開剛啟動和依序接回的空檔。紅黃都有時顯示紅色。
- 滑鼠停留列出是哪些分頁。
- 只算這台電腦的對話，以及 Claude Code、Codex、Antigravity、pi、Copilot。沒有分頁的背景 worker 不算沒記住。
- 側欄收成窄條時會隱藏。

## 快速鍵

安裝程式不會改你的按鍵。要用快速鍵打開 Revive，在設定資料夾的 `keys.json` 的 `global` 裡加一行，先確認那組鍵沒被用掉：

```json
"ctrl-alt-r": "mod.open:revive"
```

macOS 用 `"cmd-shift-r"`。Windows 上按了沒反應，多半是別的程式先登記了同一組全域熱鍵，換一組就好。設了之後，終端機裡的程式就收不到這組鍵。

## 它會做什麼

讀取 herdr 的終端機清單，以及 Revive 的 `mod.json`（只看有沒有安裝）。不執行外部程式、不寫入檔案、不連網。

設計見[設計文件](https://github.com/KerryHuang/herdr-mods/blob/main/docs/superpowers/specs/2026-12-28-revive-bar-design.md)。

## 授權

[MIT](LICENSE)。
