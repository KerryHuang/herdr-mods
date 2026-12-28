# herdr-mods

[herdr](https://herdr.dev) 桌面版的 mod 合集，安裝時可以選要哪些。

| mod | 功能 | 平台 | 授權 |
|---|---|---|---|
| [files-md](mods/files-md/README.md) | Files 面板預覽 Markdown，可切換 Preview／Code | Windows（macOS、Linux 未完整測試） | Apache 2.0 |
| [usage-panel](mods/usage-panel/README.md) | 左側欄顯示 AI 已用額度與本機系統狀態 | Windows、macOS | MIT |

![usage-panel：三家 AI 的已用百分比與重置時間，下方是本機系統狀態](docs/images/panel.png)

## 安裝

需要 herdr **桌面版** 0.1.21 以上（終端機版不適用）、Node.js 20 以上，安裝時 herdr 要開著。

```sh
git clone https://github.com/KerryHuang/herdr-mods.git
cd herdr-mods
node scripts/install.mjs
```

程式會列出選單讓你選。也可以直接指定：

```sh
node scripts/install.mjs files-md
node scripts/install.mjs files-md usage-panel
```

它會做三件事：

1. 把選到的 mod 複製到 `~/.config/herdr-app/mods/`；同名的會更新成這一版。
2. 複製一份你目前的版面，命名為 `main-mods`，再把 mod 加進去。原版面不會變動。
3. 切換到新版面，並確認 herdr 沒有回報新的錯誤。

目前的版面已經有選到的 mod 時，只更新檔案，不另建版面。

### 請 AI 幫你裝

把下面整段貼給 Claude Code、Codex 或其他能執行指令的 AI agent：

```text
請幫我安裝 herdr 桌面版的 mod：https://github.com/KerryHuang/herdr-mods

請照順序做，任何一步失敗就停下來告訴我，不要自己繞過：

1. 把 repo clone 到暫存資料夾，讀完 README.md、mods/ 和 scripts/，
   用兩三句話告訴我有哪些 mod、它們會執行哪些外部程式、會不會連網，再問我要裝哪些。
2. 看 herdr 設定資料夾（~/.config/herdr-app）的 mods/ 有沒有同名資料夾；有的話先問我要不要覆蓋。
3. 執行 node scripts/install.mjs <我選的 mod 名稱>。
4. 刪掉暫存資料夾，告訴我改了哪些檔案、怎麼還原，並請我確認畫面。
```

## 更新與移除

- **更新**：`git pull` 後重跑安裝指令。
- **切回原版面**：`herdr-app do layout.switch '{"name":"main"}'`，把 `main` 換成你原本的版面。也可以用切換版面的快速鍵（Windows 是 `Ctrl+Shift+L`）。
- **移除**：先切回原版面，再刪除設定資料夾裡的 `layouts/main-mods.json` 和 `mods/<mod 名稱>`。

herdr 更新只會覆蓋內建的 mod 和版面，不會動到這裡裝的檔案。反過來說，官方之後對內建版面的改進，也不會自動進到 `main-mods`。

## 開發

`npm test` 跑測試。改完重跑安裝指令，herdr 會自動重新載入。

## 授權

[MIT](LICENSE)，但 `mods/files-md` 與 `layouts/main-md.json` 除外：這兩項改自 [herdr](https://github.com/herdrdev/herdr-app) 內建的檔案，採 [Apache License 2.0](mods/files-md/LICENSE)。

這不是 herdr 官方套件。
