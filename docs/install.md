# 安裝手冊

- [安裝前準備](#安裝前準備)
- [安裝](#安裝)
- [確認結果](#確認結果)
- [更新](#更新)
- [還原與移除](#還原與移除)
- [疑難排解](#疑難排解)
- [給 AI agent 的步驟](#給-ai-agent-的步驟)

不想自己動手，就把 [README 的提示詞](../README.md#請-ai-幫你裝)貼給 AI。

## 安裝前準備

| 需要 | 說明 |
|---|---|
| herdr **桌面版** 0.1.21 以上 | 終端機版不適用。安裝時要開著 |
| [Node.js](https://nodejs.org) 20 以上 | 只有安裝程式用到。用 `node --version` 確認 |
| Git | 用來下載。沒有的話，在 GitHub 頁面按 **Code → Download ZIP** 再解壓縮 |

各 mod 另外需要：

| mod | 平台 | 需要 |
|---|---|---|
| `files-md` | Windows、macOS（Linux 未測試） | 無 |
| `usage-panel` | Windows、macOS（Apple 晶片） | [ai-usage-bar](https://github.com/KerryHuang/ai-usage-bar) 保持執行，額度才有數字。Claude 要多做一步，見它的「[Claude 額度設定](https://github.com/KerryHuang/ai-usage-bar/blob/main/docs/manual.md#claude-額度設定)」。沒有它也能裝，系統狀態照常顯示 |
| `revive-bar` | Windows、macOS（Linux 未測試） | [Revive](https://github.com/dmazlum/herdr-revive)，要另外安裝。沒有它時只會顯示「未安裝 Revive」 |

`usage-panel` 在 Windows 上只讀得到 NVIDIA 顯示卡的用量，其他顯示卡會顯示 `--`。

## 安裝

Windows（PowerShell）與 macOS（終端機）的指令相同：

```sh
git clone https://github.com/KerryHuang/herdr-mods.git
cd herdr-mods
node scripts/install.mjs
```

選單出現後，輸入編號再按 Enter：

```text
可安裝的 mod：
  1. files-md     Files 面板預覽 Markdown、編輯與尋找取代
  2. usage-panel  左側欄顯示 AI 額度與本機系統狀態（只支援 Windows、macOS）
  3. revive-bar   左側欄顯示對話有沒有被 Revive 記住與接回（要先裝 Revive）
要裝哪些？（例如 1,2；直接按 Enter 全裝）
```

要跳過選單，就直接指定名稱：

```sh
node scripts/install.mjs files-md
node scripts/install.mjs files-md usage-panel
```

安裝程式會做這些事：

1. 把選到的 mod 複製到設定資料夾的 `mods/`，同名的更新成這一版，再用 herdr 檢查一次。
2. 複製你目前的版面，加入選到的 mod，存成 `main-mods`（已經有同名版面時是 `main-mods-2`，依此類推）。原版面不變。
3. 切換到新版面，確認 herdr 沒有回報新的錯誤。

目前的版面已經有選到的 mod 時，只做第 1 步。

設定資料夾：Windows 是 `%USERPROFILE%\.config\herdr-app`，macOS 是 `~/.config/herdr-app`。

## 確認結果

- 最後一行是「已切換到新版面 …」或「只更新檔案」，就是成功；失敗會顯示「安裝失敗：」和原因。
- `files-md`：打開 Files 面板，點一個 `.md` 檔，右上角有放大鏡與 `Preview｜Code`。
- `usage-panel`：左側欄底部有「AI 額度（已用）」和「本機」兩區。剛裝好時數字會先顯示 `--`，幾秒內更新。
- `revive-bar`：左側欄底部有「對話接回」一列，點一下會打開 Revive 視窗。快速鍵要自己加，見[它的說明](../mods/revive-bar/README.md#快速鍵)。

## 更新

在 `herdr-mods` 資料夾執行：

```sh
git pull
node scripts/install.mjs
```

選已經裝過的 mod 就好，版面不會重複建立。

## 還原與移除

**切回原本的版面**：按 `Ctrl+Shift+L`（macOS 是 `Cmd+Shift+L`）輪流切換，直到回到原本的畫面。mod 還留著，隨時可以切回來。

**完全移除**：

1. 先切回原本的版面。
2. 刪除設定資料夾裡的 `layouts/main-mods.json`。
3. 刪除 `mods/files-md`、`mods/usage-panel`、`mods/revive-bar`，只刪你要移除的。其他版面還在用的 mod 不要刪。
4. 刪除下載的 `herdr-mods` 資料夾。

**只移除其中一個**：切回原本的版面，照上面刪掉 `main-mods.json` 和不要的 mod，再重跑安裝程式選要留的。

畫面壞掉、切不回去時，按 `Ctrl+Alt+Shift+Esc`，herdr 會回到預設版面。目前的版面檔和快速鍵設定會改名成 `*.reset-<時間>` 保留，不會刪除。

## 疑難排解

| 狀況 | 處理 |
|---|---|
| `spawnSync herdr-app ENOENT` | 找不到 herdr 桌面版。確認已安裝，而且不是終端機版 |
| 找不到 herdr 設定資料夾 | 先開一次 herdr 桌面版，它會自動建立 |
| 訊息有 `no Herdr window` | 先開啟 herdr 桌面版，再重跑 |
| 目前的版面沒有 Files 面板／沒有左側欄 | `Terminals`、`Herdr 98` 這類版面放不下這些 mod。切到 `main` 再重跑 |
| 額度全部是 `--` | ai-usage-bar 沒安裝或沒執行。滑鼠停在該列會顯示原因 |
| 額度變淡，或標題旁出現「N 分前的資料」 | 資料超過 15 分鐘沒更新，或該家查詢失敗。確認 ai-usage-bar 還在執行 |
| 只有 Claude 是 `--` | 還沒做「Claude 額度設定」，見[安裝前準備](#安裝前準備) |
| Windows 的 CPU 比工作管理員低 | 正常。面板算的是忙碌時間比例，工作管理員會把 CPU 加速也算進去 |
| 對話接回顯示「沒記住」 | 那個對話是裝 Revive 之前開的，或 Codex 還沒信任它的 hook。結束後重新接回一次就會記住 |
| 面板不見了 | 側欄收成窄條時會隱藏，展開側欄就會出現；也可能是切到了其他版面 |
| Preview 沒有更新 | 按 `←` 再點一次檔案 |

## 給 AI agent 的步驟

使用者要你安裝、更新或移除時照這裡做。任何一步失敗就停下來回報，不要自己繞過。

共通規則：

- 只動這裡列出的檔案，不修改 herdr 內建的 mod 和版面，也不改使用者的其他版面。
- 不替使用者安裝或更新 herdr、Node.js、ai-usage-bar；缺了就告訴他。
- `herdr-app` 不在 PATH 時，Windows 用 `%LOCALAPPDATA%\Programs\herdr-app\herdr-app.exe`，macOS 用 `~/.local/bin/herdr-app`。
- 切換版面用 `herdr-app do layout.switch '{"name":"<版面名稱>"}'`。Windows PowerShell 5.1 會吃掉雙引號，改用 Git Bash 或 PowerShell 7。

### 安裝

1. 確認 `herdr-app --version` 是 0.1.21 以上、`node --version` 是 20 以上，並執行 `herdr-app status`，記下目前的 `layout` 和 `errors`。
2. 把 repo clone 到暫存資料夾，讀 `README.md`、`mods/` 和 `scripts/`，用兩三句話告訴使用者：有哪些 mod、會執行哪些外部程式、會不會連網。
3. 問使用者要裝哪些 mod。設定資料夾的 `mods/` 已經有同名資料夾時，一併問能不能覆蓋。
4. 執行 `node scripts/install.mjs <mod 名稱...>`，一定要帶名稱，因為選單需要真人輸入。exit code 必須是 0。
5. 再執行 `herdr-app status`，確認 `errors` 沒有比第 1 步多。
6. 選了 `usage-panel` 時，檢查 `~/.ai-usage-bar/quota.json` 在不在；不在就說明額度會顯示 `--`，並附上 ai-usage-bar 的網址。選了 `revive-bar` 時，檢查設定資料夾的 `mods/revive` 在不在；不在就說明要另外安裝 Revive，不要替使用者裝。
7. 刪除你建立的暫存資料夾。回報新增或更新了哪些檔案、原本的版面名稱、怎麼切回去，並請使用者看畫面確認。

### 更新

1. 看設定資料夾的 `mods/` 裡有 `files-md`、`usage-panel`、`revive-bar` 哪幾個，只更新這些。
2. 照安裝的第 1、2、4、5、7 步做。使用者已經要求更新，不用再問能不能覆蓋。

### 移除

1. 問使用者要移除哪些 mod，以及要切回哪個版面；從 `layouts/` 列出可選的名稱。
2. 切到那個版面，用 `herdr-app status` 確認 `layout` 已經改變。
3. 在 `layouts/*.json` 搜尋 `"mod": "<名稱>"`，列出用到該 mod 的版面。安裝程式建立的是 `main-mods`、`main-mods-2` 這類名稱，其他是使用者自己的。
4. 把要刪的檔案列給使用者，同意後才刪：安裝程式建立的版面檔，以及 `mods/<名稱>`。使用者自己的版面還在用的 mod 不刪，並說明原因。
5. 再執行 `herdr-app status`，確認沒有新的錯誤，回報刪了哪些檔案。
