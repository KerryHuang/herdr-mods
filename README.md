# herdr-files-md

讓 [herdr](https://herdr.dev) 桌面版的 Files 面板能預覽 Markdown。點 `.md` 檔後，右上角會出現 **`Preview｜Code`** 切換鈕：

- **Preview**（預設）：排版後的內容，含標題、表格、清單、程式碼區塊。
- **Code**：有語法上色的原始碼，跟內建面板一樣。

兩種模式都是唯讀。其他檔案類型的行為跟內建 Files 面板相同。

## 需求

- herdr **桌面版** 0.1.21 以上。終端機版（TUI）不適用。
- 在 Windows 11 製作與檢查；macOS、Linux 尚未測試。

## 安裝

### 方法一：請 AI 幫你裝

把下面整段貼給 Claude Code、Codex 或其他能執行指令的 AI agent：

```text
請幫我安裝 herdr 桌面版的 Markdown 預覽面板：https://github.com/KerryHuang/herdr-files-md

請照順序做，任何一步失敗就停下來告訴我，不要自己繞過：

1. 確認 herdr 桌面版已安裝且版本在 0.1.21 以上（herdr-app --version）。
   Windows 找不到 herdr-app 指令時，試 %LOCALAPPDATA%\Programs\herdr-app\herdr-app.exe。
   版本太舊就請我先更新。
2. 把 repo clone 到暫存資料夾，先讀完 README.md、mods/files-md 和 layouts/main-md.json，
   用兩三句話告訴我它會執行哪些外部程式、會不會連網，再繼續。
3. 讀 herdr 設定資料夾裡的 AGENTS.md，照它的規則安裝。設定資料夾：
   Windows 是 %USERPROFILE%\.config\herdr-app，macOS／Linux 是 ~/.config/herdr-app。
4. 把 mods/files-md 複製到設定資料夾的 mods/。
   如果已經有同名的 mod 或版面，先問我要不要覆蓋。
   不要修改 herdr 內建的 mod 和版面（files、main 等）。
5. 執行 herdr-app check <設定資料夾>/mods/files-md，必須顯示 check passed。
6. 執行 herdr-app status 看我目前用的版面（layout）：
   - 是 main：把 layouts/main-md.json 複製到設定資料夾的 layouts/，再執行 layout.switch 切到 main-md。
   - 是我自己的版面：先備份該版面檔，再把裡面的 "mod": "files" 改成 "mod": "files-md"，其他不要動。
   - 是其他內建版面：先問我要怎麼做。
7. 再執行一次 herdr-app status，確認 errors 是空的。
8. 刪掉暫存資料夾，告訴我改了哪些檔案、怎麼還原，並請我打開 Files 面板點一個 .md 檔確認。
```

### 方法二：自己裝

**Windows（PowerShell）**

```powershell
git clone https://github.com/KerryHuang/herdr-files-md.git "$env:TEMP\herdr-files-md"
Copy-Item "$env:TEMP\herdr-files-md\mods","$env:TEMP\herdr-files-md\layouts" "$env:USERPROFILE\.config\herdr-app" -Recurse -Force
```

**macOS／Linux**

```sh
git clone https://github.com/KerryHuang/herdr-files-md.git /tmp/herdr-files-md
cp -R /tmp/herdr-files-md/mods /tmp/herdr-files-md/layouts ~/.config/herdr-app/
```

沒有 git 的話，按 GitHub 頁面的 **Code → Download ZIP**，解壓縮後把 `mods` 和 `layouts` 複製到 herdr 設定資料夾，選「合併」。

複製完，在 herdr 按 `Ctrl+Shift+L` 切換版面，切到 `main-md`（macOS 的按鍵可能不同）。打開 Files 點一個 `.md`，看到 `Preview｜Code` 就完成了。

**已經有自己的版面？** 不用換成 `main-md`，把自己版面檔裡的 `"mod": "files"` 改成 `"mod": "files-md"` 即可。

## 更新與移除

- **更新**：刪掉暫存資料夾裡的舊 `herdr-files-md`，重做一次安裝步驟。
- **還原**：按 `Ctrl+Shift+L` 切回 `main`。
- **移除**：切回 `main` 後，刪除設定資料夾裡的 `mods/files-md` 和 `layouts/main-md.json`。

## herdr 更新後會不會不見

不會。herdr 更新只會覆蓋內建的 mod 和版面，這個套件是另外新增的檔案。反過來說，官方之後對 Files 面板和 `main` 版面的改進，也不會自動進到這裡。

## 它會做什麼

跟內建 Files 面板一樣，它會：

- 讀取目前 pane 所在資料夾的檔案清單和你點開的檔案；
- 執行 `git status`、`git rev-parse` 顯示檔案的修改狀態；
- 用 PowerShell（Windows）或 `sh`（其他系統與遠端機器）列出資料夾內容。

mod 本身不寫入檔案，也沒有連網的程式碼。

## 已知限制

- 檔案開著時內容有變，要按 `←` 再點一次才會更新。
- 文件裡的本機圖片顯示不出來，這是 [herdr 的已知問題](https://github.com/herdrdev/herdr-app/issues/1767)。
- 超過 40 萬字元的檔案會截斷。

## 授權與來源

[Apache License 2.0](LICENSE)。`files-md` 改自 herdr 0.1.21 內建的 `files` mod，`main-md` 複製自內建的 `main` 版面，原始碼見 [herdrdev/herdr-app](https://github.com/herdrdev/herdr-app)。這不是 herdr 官方套件。
