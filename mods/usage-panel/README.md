# usage-panel

herdr 桌面版左側欄的面板：顯示 Claude、Codex、Antigravity 的已用額度，以及本機 CPU、GPU、記憶體、硬碟與電池。支援 Windows 與 macOS（Apple 晶片）。安裝見 [herdr-mods](https://github.com/KerryHuang/herdr-mods)。

額度資料來自 [ai-usage-bar](https://github.com/KerryHuang/ai-usage-bar)，要先安裝並保持執行；沒有它時額度顯示 `--`，系統狀態照常。

## 顯示規則

- 平常綠色，80% 以上變黃，95% 以上變紅；額度超過 15 分鐘沒更新會變淡，標題旁寫出是多久前的資料，查不到顯示 `--`。
- 每 30 秒更新，視窗隱藏時不讀系統狀態。
- `⟳` 立即重讀，但不會叫 ai-usage-bar 重新查詢。
- 兩區可各自收合；側欄收成窄條時，面板會隱藏。
- Windows 的 GPU 只支援 NVIDIA；CPU 是忙碌時間比例，會比工作管理員的數字低。

## 它會做什麼

讀取 `~/.ai-usage-bar/quota.json`，並執行本資料夾的取數腳本（Windows 另外執行 `nvidia-smi`）。不寫入其他檔案、不連網、不讀登入憑證。

設計見[設計文件](https://github.com/KerryHuang/herdr-mods/blob/main/docs/superpowers/specs/2026-12-28-herdr-usage-panel-design.md)。

## 授權

[MIT](LICENSE)。
