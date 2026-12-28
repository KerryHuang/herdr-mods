# herdr-mods

[herdr](https://herdr.dev) 桌面版的 mod 合集，安裝時可以選要哪些。

| mod | 功能 | 平台 | 授權 |
|---|---|---|---|
| [files-md](mods/files-md/README.md) | Files 面板預覽 Markdown，可切換 Preview／Code | Windows、macOS（Linux 未測試） | Apache 2.0 |
| [usage-panel](mods/usage-panel/README.md) | 左側欄顯示 AI 已用額度與本機系統狀態 | Windows、macOS | MIT |
| [revive-bar](mods/revive-bar/README.md) | 左側欄顯示對話有沒有被 [Revive](https://github.com/dmazlum/herdr-revive) 記住與接回，點一下打開它 | Windows、macOS（Linux 未測試） | MIT |

![上半是 usage-panel：三家 AI 的已用百分比、重置時間與本機系統狀態；最下面一列是 revive-bar](docs/images/panel.png)

## 安裝

需要 herdr **桌面版** 0.1.21 以上（終端機版不適用）、Node.js 20 以上，安裝時 herdr 要開著。

```sh
git clone https://github.com/KerryHuang/herdr-mods.git
cd herdr-mods
node scripts/install.mjs
```

程式會列出選單讓你選，再複製一份你目前的版面，把 mod 加進去。原版面不會變動，隨時可以切回去。

前置準備、更新、移除與疑難排解見**[安裝手冊](docs/install.md)**。

### 請 AI 幫你裝

把下面其中一段貼給 Claude Code、Codex 或其他能執行指令的 AI agent。

安裝：

```text
請幫我安裝 herdr 桌面版的 mod：https://github.com/KerryHuang/herdr-mods
先讀 repo 裡的 docs/install.md，照「給 AI agent 的步驟」的「安裝」做。
安裝前先告訴我有哪些 mod、它們會執行什麼，再問我要裝哪些。
任何一步失敗就停下來告訴我，不要自己繞過。
```

更新：

```text
請幫我更新已安裝的 herdr mod：https://github.com/KerryHuang/herdr-mods
先讀 repo 裡的 docs/install.md，照「給 AI agent 的步驟」的「更新」做。
只更新我已經裝的，完成後告訴我改了什麼。
```

移除：

```text
請幫我移除 herdr mod：https://github.com/KerryHuang/herdr-mods
先讀 repo 裡的 docs/install.md，照「給 AI agent 的步驟」的「移除」做。
刪除任何檔案前，先列出清單讓我確認。
```

## 開發

`npm test` 跑測試。改完重跑安裝指令，herdr 會自動重新載入。

## 授權

[MIT](LICENSE)，但 `mods/files-md` 與 `layouts/main-md.json` 除外：這兩項改自 [herdr](https://github.com/herdrdev/herdr-app) 內建的檔案，採 [Apache License 2.0](mods/files-md/LICENSE)。

這不是 herdr 官方套件。
