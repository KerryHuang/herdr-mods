# files-md

讓 herdr 桌面版的 Files 面板能預覽 Markdown。點 `.md` 檔後，右上角會出現 **`Preview｜Code`** 切換鈕：

- **Preview**（預設）：排版後的內容，含標題、表格、清單、程式碼區塊。
- **Code**：有語法上色的原始碼，跟內建面板一樣。

兩種模式都是唯讀。其他檔案類型的行為跟內建 Files 面板相同。安裝見 [herdr-mods](https://github.com/KerryHuang/herdr-mods)。

## 手動安裝

不想用安裝程式時，把 `mods/files-md` 複製到 herdr 設定資料夾的 `mods/`，再把自己版面檔裡的 `"mod": "files"` 改成 `"mod": "files-md"`。也可以直接用 repo 附的 `layouts/main-md.json`，它是內建 `main` 版面改好的版本。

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

[Apache License 2.0](LICENSE)。改自 herdr 0.1.21 內建的 `files` mod，原始碼見 [herdrdev/herdr-app](https://github.com/herdrdev/herdr-app)。
