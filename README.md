# herdr-usage-panel

herdr 桌面版左側欄的面板：顯示 Claude、Codex、Antigravity 的已用額度，以及本機 CPU、GPU、記憶體、硬碟與電池。

![面板：三家 AI 的已用百分比與重置時間，下方是本機系統狀態](docs/images/panel.png)

額度資料來自 [ai-usage-bar](https://github.com/KerryHuang/ai-usage-bar)，它要保持執行。

設計見[設計文件](docs/superpowers/specs/2026-12-28-herdr-usage-panel-design.md)。支援 Windows 與 macOS（Apple 晶片）。

## 安裝

需要 herdr 桌面版 0.1.21 以上與 Node.js。先 clone 本 repo，在 repo 目錄執行；下面的 `main-md` 換成你目前的版面名稱（`herdr-app status` 的 `layout`，預設是 `main`）。

```sh
node scripts/install.mjs
herdr-app do layout.clone '{"name":"main-md","as":"main-usage"}'
```

接著在 `~/.config/herdr-app/layouts/main-usage.json` 的 `sidebar-lists` 與 `sidebar-footer` 之間加一個區塊：

```json
{ "id": "usage-panel", "type": "block", "content": { "mod": "usage-panel" }, "size": { "px": 137 } }
```

區塊高度由 mod 依收合狀態與側欄寬度自己調整。

## 切換版面

- 用面板：`herdr-app do layout.switch '{"name":"main-usage"}'`
- 切回原本：`herdr-app do layout.switch '{"name":"main-md"}'`

## 授權

[MIT](LICENSE)。這不是 herdr 官方套件。
