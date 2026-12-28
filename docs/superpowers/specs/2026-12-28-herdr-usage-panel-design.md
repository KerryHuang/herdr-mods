# herdr 額度與系統狀態面板：設計

狀態：使用者 2026-12-28 核准。

## 目的

在 herdr 桌面版左側欄底部，一眼看到 Claude、Codex、Antigravity 的帳號額度，以及本機系統狀態，不必切到別的視窗。

使用者以一張參考圖（另一套工具的左側欄）提出需求，要的是「額度與系統狀態整合在同一個畫面」。

## 範圍

做：

- 三家的已用額度與重置時間。
- 本機 CPU、GPU、記憶體、C 槽、電池。

第一版不做：多帳號與帳號切換、Grok、Copilot、遠端機器、通知。

## 做法比較

| 做法 | 取捨 | 結論 |
|---|---|---|
| mod 讀 AiUsageBar 落檔的額度 | 改動最小、數字同源；AiUsageBar 要開著 | 採用 |
| mod 自己查各家 CLI | 可獨立運作，但要重寫一套，且重複查詢 | 不採用 |
| 把系統狀態加進 AiUsageBar | 不受 herdr 限制，但不在左側欄裡 | 不採用 |

## 畫面

```
 AI 額度（已用）             ⟳  ⌄
 Claude  ████░░░░  56%  明天 22:00
 Codex   █░░░░░░░  12%  1/4 08:22
 agy     ████████ 100%  1/4 08:55
────────────────────────────────
 本機                    電池 95% ⌄
 CPU 99%  GPU 17%  MEM 54%  DISK 17%
```

- 顏色用 herdr 的 `theme()`，跟著使用者的主題走。
- 兩區各自可收合，狀態要記住。收合後面板跟著變矮，把空間還給上方清單。
- 側欄收成窄條（44 px）時不顯示內容。
- ⟳ 立即重讀額度檔與系統狀態，不會叫 AiUsageBar 重新查詢；tooltip 要寫明。
- 沒有電池的機器不顯示電池。

## 額度

- 來源：`~/.ai-usage-bar/quota.json`，AiUsageBar 每 5 分鐘更新。唯讀，不寫入。
- 格式是陣列，每筆有 `Provider`（0 Antigravity、1 Codex、2 Claude、3 Copilot）、`Windows`、`Error`；window 有 `Name`、`UsedPercent`、`ResetsAt`（可為 null）、`Length`、`ReadAt`。型別正本在 ai-usage-bar 的 `src/AiUsageBar.Core/Quota/QuotaModels.cs`。
- 每 30 秒重讀。
- 顯示規則與 AiUsageBar 的 `QuotaStatus.cs` 一致：
  - 排除已過重置時間的額度，取已用百分比最高的一個；同分取重置時間較晚的。
  - 全部過期或沒有資料顯示 `--`，不寫成 0%。
  - 80% 以上黃色，95% 以上紅色。
  - `ReadAt` 超過 15 分鐘，或該筆有 `Error`，整列變淡但保留門檻顏色；標題旁寫出是多久前的資料。
- 檔案不存在、解析失敗或缺欄位：三列都顯示 `--`，tooltip 說明原因並提示確認 AiUsageBar 是否在執行。
- 重置時間以本地時區顯示：今天只寫時間，明天寫「明天 HH:mm」，其他寫「M/D HH:mm」。

## 系統狀態

- 每 30 秒取一次；視窗隱藏（`window()?.visible` 為 false）時停止，再次顯示時立即補一次。上一次還沒結束就不重疊執行。
- 2026-12-28 在本機實測（當時 CPU 滿載）：
  - `Win32_PerfFormattedData_PerfOS_Processor` 首次查詢 8.5 秒，不採用。
  - `powershell.exe` 腳本呼叫 `GetSystemTimes`（間隔 500 ms 取兩次）、`GlobalMemoryStatusEx`、`DriveInfo`：共 1.6～1.8 秒。`pwsh` 為 2.1～2.4 秒，所以用 `powershell.exe`。
  - `nvidia-smi --query-gpu=utilization.gpu --format=csv,noheader,nounits`：70～265 ms。
  - 電池：`Win32_Battery` 的 `EstimatedChargeRemaining` 可讀到值。
- GPU 只顯示 NVIDIA 獨立顯示卡；沒有 `nvidia-smi` 顯示 `--`。
- 任一項失敗只影響該項，顯示 `--`，不沿用舊值假裝正常。
- 子程序不得跳出視窗或搶焦點。

## 版面

- mod 名稱 `usage-panel`，`mod.json` 用 `"place": "none"`。
- 新增版面 `main-usage`，從 `main-md` 複製，在 `sidebar-lists` 與 `sidebar-footer` 之間加一個固定高度的區塊。
- 不修改 `main-md`、`main` 或任何 herdr 內建的 mod 與版面。

## 限制

- herdr 桌面版 0.1.21，Windows 11。API 以 `~/.config/herdr-app/AGENTS.md`、`herdr.d.ts`、`gpui-kit.d.ts` 為準。
- mod 沒有 DOM、Node API、`setTimeout`；計時用 `cx.timer`，外部程式用 `exec`。
- 本專案的程式不連網，不讀任何登入憑證。

## 驗收

- 自動測試涵蓋：額度選取、過期、變灰、門檻顏色、時間格式、檔案損毀與缺欄位、系統狀態輸出解析。
- `herdr-app check` 顯示通過，`herdr-app status` 沒有新增錯誤。
- `herdr-app shot` 截圖確認：展開、各自收合、側欄窄條三種狀態。
- 額度與 AiUsageBar 核對，系統狀態與工作管理員核對。

## 留給實作決定

模組拆分、測試工具、進度條畫法、收合狀態的儲存位置、面板確切高度。
