# files-md

讓 herdr 桌面版的 Files 面板能預覽 Markdown，也能直接改檔、尋找與取代。點 `.md` 檔後，右上角會出現 **`Preview｜Code`** 切換鈕：

- **Preview**（預設）：排版後的內容，含標題、表格、清單、程式碼區塊。
- **Code**：有語法上色的原始碼，可以直接打字修改。其他檔案類型一律是這個模式。

| 功能 | Windows | Mac |
|---|---|---|
| 存檔 | Ctrl+S | Cmd+S |
| 尋找 | Ctrl+F | Cmd+F |
| 尋找並取代 | Ctrl+H | Cmd+Alt+F |
| 下一筆／上一筆（在尋找框） | Enter／Shift+Enter | Enter／Shift+Enter |
| 取代這一筆（在取代框） | Enter | Enter |
| 關閉尋找列 | Esc | Esc |

快捷鍵要等鍵盤焦點在面板裡才有作用：點一下內容，或按 `Preview｜Code` 都可以。只點開檔案時，鍵盤仍在終端機。也可以改按右上角的放大鏡與「儲存」。

- **不會自動存檔**：有未存的修改時，檔名旁與檔案清單會顯示 `●`。切換檔案或 space，內容還在，檔案清單最上方的「未存的修改」可以找回來，檔案被刪除了也一樣。
- **檔案被其他程式改了**：沒有未存的修改就自動更新；有的話會讓你選「保留我的」或「載入新的」。選「保留我的」後，下次存檔會蓋過對方的版本，換行格式則跟著對方。對方的版本太大或是二進位檔時，只能選「載入新的」。
- **尋找**：純文字比對，`Aa` 切換大小寫。尋找列下方會顯示目前這一筆在第幾行與前後文。

安裝見 [herdr-mods](https://github.com/KerryHuang/herdr-mods)。

## 手動安裝

不想用安裝程式時，把 `mods/files-md` 複製到 herdr 設定資料夾的 `mods/`，再把自己版面檔裡的 `"mod": "files"` 改成 `"mod": "files-md"`。也可以直接用 repo 附的 `layouts/main-md.json`，它是內建 `main` 版面改好的版本。

## 它會做什麼

跟內建 Files 面板一樣，它會：

- 讀取目前 pane 所在資料夾的檔案清單和你點開的檔案；
- 在你按下存檔時，寫入你改過的那個檔案；
- 執行 `git status`、`git rev-parse` 顯示檔案的修改狀態；
- 用 PowerShell（Windows）或 `sh`（其他系統與遠端機器）列出資料夾內容。

除了你按下存檔的檔案，mod 不寫入其他檔案，也沒有連網的程式碼。

## 已知限制

- 還沒存的內容只在記憶體裡，關閉 herdr 或更新這個 mod 就會遺失。
- 只有本機檔案能存，遠端機器上的檔案是唯讀。
- Code 模式只標出目前這一筆；Preview 會標出符合處（最多 1000 筆），但不會自動捲過去。
- 文件裡的本機圖片顯示不出來，這是 [herdr 的已知問題](https://github.com/herdrdev/herdr-app/issues/1767)。
- 超過 40 萬字元的檔案是唯讀，只顯示前 40 萬字元；超過 1 MiB 的檔案 herdr 讀不到（中文大約 35 萬字）。

## 授權與來源

[Apache License 2.0](LICENSE)。改自 herdr 0.1.21 內建的 `files` mod，原始碼見 [herdrdev/herdr-app](https://github.com/herdrdev/herdr-app)。
