# AGENTS.md

herdr 桌面版的 mod 合集。每個 mod 一個資料夾（`mods/<名稱>/`，含自己的 README 與 LICENSE），由 `scripts/install.mjs` 選擇安裝。

- mod API 以 `~/.config/herdr-app/` 的 `AGENTS.md`、`herdr.d.ts`、`gpui-kit.d.ts` 為準，不憑記憶寫。
- 不修改 herdr 內建的 mod 與版面，也不修改使用者的既有版面；安裝程式只改自己新建的複本。
- 新增 mod：在 `scripts/install.mjs` 的 `MODS` 登記、在 `scripts/layout.mjs` 的 `PLACE` 寫放置規則並補測試，再更新 README 的表格。
- `files-md` 改自 herdr 內建檔案，採 Apache 2.0，`main.js` 開頭的來源註記要保留。
- `usage-panel` 的額度顯示規則要與 ai-usage-bar 的 `QuotaStatus.cs` 一致；不讀登入憑證，不連網。
- 截圖可能拍到其他工作內容；只有裁到剩面板本身的才放進版控（`docs/images/`）。
- 測試 `npm test`；改完重跑安裝程式，它會執行 `herdr-app check`。
