# AGENTS.md

herdr 桌面版的 mod，在左側欄顯示 AI 額度與本機系統狀態。設計見 `docs/superpowers/specs/`。

- mod API 以 `~/.config/herdr-app/` 的 `AGENTS.md`、`herdr.d.ts`、`gpui-kit.d.ts` 為準，不憑記憶寫。
- 不修改 herdr 內建的 mod 與版面，也不修改使用者的 `main-md`。
- 額度顯示規則要與 ai-usage-bar 的 `QuotaStatus.cs` 一致。
- 不讀登入憑證，不連網。
- 截圖可能拍到其他工作內容；只有裁到剩面板本身的才放進版控（`docs/images/`）。
- 測試 `npm test`；改完 `node scripts/install.mjs`，再跑 `herdr-app check ~/.config/herdr-app/mods/usage-panel`。
