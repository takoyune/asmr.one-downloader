<div align="center">
  <h1>🎙️ ASMR.ONE 下載器</h1>
  <p><strong>面向 <a href="https://asmr.one">ASMR.ONE</a> 的全端 Web 工作台與非同步終端下載器 — 持久化、可斷點續傳、四語介面與動態標籤翻譯、支援一鍵更新。</strong></p>

  [![Version](https://img.shields.io/badge/version-2.0.4-blueviolet.svg?style=for-the-badge)](https://github.com/takoyune/asmr.one-downloader/releases)
  [![Python](https://img.shields.io/badge/python-3.10+-blue.svg?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
  [![License](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)
  [![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20Linux%20%7C%20macOS-lightgrey.svg?style=for-the-badge)](#-要求)
  [![CI](https://github.com/takoyune/asmr.one-downloader/actions/workflows/ci.yml/badge.svg?style=for-the-badge)](https://github.com/takoyune/asmr.one-downloader/actions/workflows/ci.yml)
</div>

<p align="center">
  <a href="README.md">English</a> •
  <a href="README_ja.md">日本語</a> •
  <a href="README_zh-CN.md">简体中文</a> •
  <a href="README_zh-TW.md">繁體中文</a> •
  <a href="README_ko.md">한국어</a>
</p>

---

## <img src="docs/assets/icons/camera.svg" width="20" align="top"> 預覽

> **v2.0.4 — 全端 Web 工作台現已整合 DLsite 官方商店資訊增強、四語介面與動態標籤翻譯、年齡分級快速篩選及即時診斷日誌！**

| Discover 與查詢建構器 | 下載與即時隊列 |
|:---:|:---:|
| ![ASMR.ONE Discover & Query Composer](docs/screenshots/web-discover.png) | ![ASMR.ONE Download & Queue](docs/screenshots/web-download.png) |

| 工具箱與音訊處理 | Translate Web 瀏覽器擴充功能與偏好設定 |
|:---:|:---:|
| ![ASMR.ONE Tools & Transcoder](docs/screenshots/web-tools.png) | ![Translate Web Extension & Settings](docs/screenshots/web-extension.png) |

---

## <img src="docs/assets/icons/clipboard-list.svg" width="20" align="top"> 目錄

<div align="center">

| | | |
|:---:|:---:|:---:|
| [<img src="docs/assets/icons/camera.svg" width="20" align="top"> 預覽](#-預覽) | [<img src="docs/assets/icons/sparkles.svg" width="20" align="top"> 重大更新 (v2.0.4)](#-重大更新-web-工作台正式發布-v204) | [<img src="docs/assets/icons/lock.svg" width="20" align="top"> 歷史更新](#-歷史重大更新) |
| [<img src="docs/assets/icons/sparkles.svg" width="20" align="top"> 特性](#-特性) | [<img src="docs/assets/icons/package.svg" width="20" align="top"> 要求](#-要求) | [<img src="docs/assets/icons/rocket.svg" width="20" align="top"> 安裝](#-安裝) |
| [<img src="docs/assets/icons/play.svg" width="20" align="top"> 執行應用程式](#-執行應用程式) | [<img src="docs/assets/icons/monitor.svg" width="20" align="top"> 互動選單](#-使用--互動式選單) | [<img src="docs/assets/icons/wrench.svg" width="20" align="top"> CLI 標誌](#-使用--cli-標誌) |
| [<img src="docs/assets/icons/settings.svg" width="20" align="top"> 設定](#-設定) | [<img src="docs/assets/icons/archive.svg" width="20" align="top"> 資料與檔案](#-資料與檔案) | [<img src="docs/assets/icons/folder.svg" width="20" align="top"> 專案結構](#-專案結構) |
| [<img src="docs/assets/icons/help-circle.svg" width="20" align="top"> 常見問題 / 已知限制](#-常見問題--已知限制) | [<img src="docs/assets/icons/search.svg" width="20" align="top"> 疑難排解](#-疑難排解) | [<img src="docs/assets/icons/handshake.svg" width="20" align="top"> 貢獻](#-貢獻) |
| [<img src="docs/assets/icons/alert-triangle.svg" width="20" align="top"> 免責聲明](#-免責聲明) | [<img src="docs/assets/icons/heart.svg" width="20" align="top"> 致謝](#-致謝) | [<img src="docs/assets/icons/file-text.svg" width="20" align="top"> 授權條款](#-授權條款) |

</div>

---

## <img src="docs/assets/icons/sparkles.svg" width="20" align="top"> 重大更新: Web 工作台正式發布 (`v2.0.4`)

**v2.0 系列正式將完整的全端 Web 工作台（`FastAPI` + `React` + `TypeScript` + `SQLite`）帶到 GitHub！** 執行 **`launch-web.bat`**（或 `python main.py web`）即可在 `http://127.0.0.1:8000` 開啟桌面 Web 工作室，隨時執行 **`update.bat`** 安全升級。

完整版本說明與查詢語法參考請查看 **[`WHATS_NEW_V2.0.md`](WHATS_NEW_V2.0.md)** 和 **[`CHANGELOG.md`](CHANGELOG.md)**。

### <img src="docs/assets/icons/monitor.svg" width="20" align="top"> 全端 Web 控制台亮點
- **Discover、媒體庫與作品檢查器 UI** — 瀏覽 ASMR.ONE 線上鏡像、高解析度封面燈箱大圖預覽、**已聽 (Heard)** 標記、多目錄選擇入隊、SQLite 級別 `未聽 / 收聽中 / 已聽` 篩選、**繼續收聽**快捷列、本地標籤/聲優/社團抽屜篩選、頂層 **`Root`** 總目錄折疊樹、同步 `.lrc`/`.vtt`/`.srt` 歌詞以及單作品 **Last Used** 音軌版本記憶。
- **ASMR.ONE 查詢建構器與多語標籤** — 視覺化拼接 `$tag:`、`$tagw:`、`$va:`、`$circle:`、`$rate:`、`$sell:`、`$duration:`、`$age:`、`$lang:`、`$price:` 與 `$-...$` 排除篩選，內建 **Search Recipes**、**社團 (`$circle:`)** 瀏覽及 110+ 條日/中/英對照標籤解析。

### <img src="docs/assets/icons/globe.svg" width="20" align="top"> DLsite 商店增強、四語本地化與系統診斷 (`v2.0.4`)
- **DLsite 官方商店中繼資料 (`RJ` / `VJ` / `BJ`)** — 在作品檢查器與下載預覽卡片中顯示 DLsite 官方本地化標題、系列、折扣售價、純文字簡介、樣圖燈箱畫廊與官方直達連結（支援直接貼上 `dlsite.com/.../product_id/...` 網址解析）。
- **四語介面、年齡分級快速篩選與動態標籤翻譯（`EN` / `日本語` / `简体中文` / `繁體中文`）** — 在側邊欄或設定中一鍵切換全介面與標籤語言，並在 Discover 篩選列新增 **全部 / 全年齡 (SFW) / R15 / R18** 一鍵快速切換。
- **Translate Web Chrome 擴充橋接** — 直接在 Web UI 中設定翻譯引擎、切換僅翻譯中日文、選擇目標語言（`en` / `ja` / `zh-CN` / `zh-TW`）、直接下載 `Translate-Web.zip`，並執行整頁或單作品翻譯（[`docs/EXTENSION_BRIDGE.md`](docs/EXTENSION_BRIDGE.md)）。
- **應用內服務控制、版本更新列表與即時日誌檢視器** — 支援重啟/停止服務、在可捲動的主從版本列表中瀏覽最多 20 個發布版本說明、準確顯示鏡像 **UP / DOWN** 狀態，並修復了 `singularity.log` 即時日誌輪詢自洗頻與過濾視窗問題。
- **Windows 一鍵自動更新** — 執行 **`update.bat`**（或 `python main.py update`），在將 `config.json` 與 `history.db` 備份至 `.update_backup\` 後安全更新至最新版。

---

## <img src="docs/assets/icons/lock.svg" width="20" align="top"> 歷史重大更新

<details>
<summary><strong>v1.6.x (Web 工作台 UI 基礎版本)</strong></summary>

引入 FastAPI + React/Tailwind Web 工作台 (`python main.py web`)、Discover / Library 檢視、帶 LRC 歌詞抽屜的網頁播放器以及 WebSocket 即時下載進度 (`WHATS_NEW_V1.6.md`)。
</details>

<details>
<summary><strong>v1.5.06082026 (TUI 與系統重構)</strong></summary>

此重大版本將傳統的命令列選單替換為由 `Textual` 驅動的美觀、響應式的全螢幕終端使用者介面 (TUI)，並升級了核心系統架構。

### <img src="docs/assets/icons/monitor.svg" width="20" align="top"> 終端 UI 重構
- **任務控制 TUI** — 批次處理現在會開啟一個即時儀表板，其中包含隊列管理、滾動事件流和即時 ASCII 火花線頻寬圖表。
- **搜尋 TUI** — 線上搜尋現在在全螢幕應用程式中進行，具有互動式搜尋列、模式選擇器和帶有分頁的可滾動 ASMR.ONE 結果 `DataTable`。
- **媒體播放器 TUI** — 音訊播放器被重構為一個帶有播放清單 `Tree`、即時播放 `ProgressBar` 和動態狀態列的視覺介面。

### <img src="docs/assets/icons/zap.svg" width="20" align="top"> 系統與架構升級
- **Typer CLI** — 使用 `Typer` 替換 `argparse`，獲得強大、嚴格且帶有優美文件說明的子命令介面。
- **模糊搜尋整合** — 新增 `rapidfuzz` 以實現容錯的本地資料庫查詢。
- **企業級日誌記錄** — 將背景日誌遷移至 `Loguru`，以便在 `singularity.log` 中記錄強大的堆疊追蹤。
- **公平頻寬整形** — 並行活動流現在在數學上平均分配全域頻寬限制，防止下載速度不均勻。
</details>

<details>
<summary><strong>v1.4.01082036 (媒體生態與音訊處理升級)</strong></summary>

將下載器轉換為完整的媒體生態系統，引入高級 FFmpeg 音訊處理、智慧庫管理、多執行緒下載和內建終端媒體播放器。

### <img src="docs/assets/icons/headphones.svg" width="20" align="top"> 音訊處理與 FFmpeg 引擎
- **EBU R128 響度標準化** — 自動將音訊軌道標準化為 -16 LUFS 目標響度，防止不同作品之間聲音過大或過小。
- **自動轉碼器** — 無損格式 (WAV/FLAC) 可在下載後自動轉碼為節省空間的 MP3 320k。
- **同步 LRC 歌詞嵌入** — 自動解析 `.lrc` 字幕檔案並將其嵌入為音訊檔案內部同步的 `USLT` / `LYRICS` ID3 標籤。
- **封面圖轉碼器** — WebP 和 AVIF 封面圖像會自動轉碼為通用支援的 JPG 格式。

### <img src="docs/assets/icons/library.svg" width="20" align="top"> 高級媒體庫管理
- **媒體庫健康審計器** — 將實體磁碟與 SQLite 資料庫進行比對掃描，立即檢測缺失資料夾、損壞的 0 位元組軌道或重複路徑。
- **自動匯入掃描器** — 指定現有的 ASMR 庫目錄，自動掃描 RJ 碼，獲取官方 ASMR.ONE 元資料並註冊到資料庫中。
- **智慧播放清單生成器** — 使用基於 SQL 的標籤或聲優過濾器即時生成標準 `.m3u` 播放清單。

### <img src="docs/assets/icons/rocket.svg" width="20" align="top"> 下一代下載引擎
- **分段多執行緒** — 大於 5MB 的檔案會自動拆分為多個並列 HTTP 分塊請求，大幅提升下載速度。
- **活躍時間段頻寬限制** — 根據一天中的時間設定不同的下載速度上限（例如工作時間限制為 2MB/s，夜間不限速）。
- **封存自動解壓縮** — 下載的 `.zip`、`.rar` 和 `.7z` 壓縮包會自動解壓縮並展開到根作品資料夾中。

### <img src="docs/assets/icons/music.svg" width="20" align="top"> 內建 CLI 媒體播放器
- **終端音訊播放器** — 使用由 `pygame-ce` 驅動的新型互動式終端播放器，直接在命令列中收聽下載的作品。
</details>

<details>
<summary><strong>v1.3.22072026 (搜尋與語言重構)</strong></summary>

針對更智慧的線上搜尋、還原官方網站的標籤過濾以及全多語言標籤/音訊語言設定進行了重大改進。

### <img src="docs/assets/icons/search.svg" width="20" align="top"> 線上搜尋 — 全面重構
- **互動式搜尋子選單** — 選項 `[3] Search ASMR.ONE Online` 開啟關鍵字、標籤、聲優和社團的專用子選單。
- **結果表中的標籤欄** — 搜尋結果現在包含 **標籤** 欄。

### <img src="docs/assets/icons/tag.svg" width="20" align="top"> 官方網站標籤語法
- 標籤搜尋現在使用與 ASMR.ONE 網站完全相同的過濾器格式：**`$tagw:TAG$`**。

### <img src="docs/assets/icons/globe.svg" width="20" align="top"> 雙語言優先順序設定
- `audio_language_priority` 和 `tag_language_priority` (例如 `["ja-jp", "en-us"]`)。

</details>

<details>
<summary><strong>v1.2.07072026 (媒體庫與隊列穩定性)</strong></summary>

### <img src="docs/assets/icons/database.svg" width="20" align="top"> 下載引擎
- **非同步並行下載**（預設：3 個並行檔案）
- **斷點續傳**使用 HTTP `Range` 請求標頭 — `.tmp` 檔案在會話間保留
- **3 次重試迴圈**（附帶失敗原因日誌）
- **權杖桶頻寬限制器** (`bandwidth_limit_mbps`)
- **啟動時鏡像測速** — 自動選擇最快的鏡像

### <img src="docs/assets/icons/library.svg" width="20" align="top"> 媒體庫與隊列
- **SQLite 資料庫** (`history.db`) 追蹤每次完成的下載
- **重複檢測** — 自動跳過已擁有的作品
- **持久化隊列** — 重啟後繼續 (`--resume`)
- **格式優先順序去重** — 當同一軌道存在 WAV 和 MP3 時，僅下載首選格式

### <img src="docs/assets/icons/monitor.svg" width="20" align="top"> CLI 與 UI
- **`--list`** — 僅列印檔案樹
- **`--dry-run`** — 模擬下載
- **`--all`** — 跳過檔案選擇提示
- **`--batch`** — 載入作品代碼 `.txt` 檔案
- **會話報告** — 成功/失敗/跳過計數、耗時、平均速度
- **Windows 提示音**

### <img src="docs/assets/icons/music.svg" width="20" align="top"> 元資料與組織
- **`mutagen` 音訊標籤**
- **靈活的資料夾命名** (`dir_template`)
- **可選檔案歸類** (`Audio/`, `Images/`, `Text/` 子目錄)

</details>

---

## <img src="docs/assets/icons/sparkles.svg" width="20" align="top"> 特性

### 下載引擎
- **`asyncio` + `aiohttp` 非同步並行下載**。可設定並行數（預設：3 個並行檔案）。
- **斷點續传** — 下載使用 HTTP `Range` 請求標頭。會話之間保留 `.tmp` 檔案，並在重啟時繼續下載。
- **3 次重試迴圈** — 記錄失敗原因波在會話報告中顯示。
- **權杖桶頻寬限制器** — 設定 `bandwidth_limit_mbps` 以限制全域下載速度。`0` = 不限制。
- **啟動時鏡像測速** — 並行 Ping 所有設定的 API 鏡像，並自動選擇最快的鏡像。

### 媒體庫與隊列
- **SQLite 資料庫** (`history.db`) 追蹤每個完成的下載：作品代碼、標題、本地路徑、檔案大小、日期。
- **重複檢測** — 已擁有的作品在入隊前會被自動跳過。
- **持久化隊列** — 下載隊列保存在資料庫中。中斷的會話在重啟後依然保留。使用 `--resume` 繼續。
- **格式優先順序去重** — 當作品包含多種格式版本時，僅下載首選格式。

### 線上搜尋
- **關鍵字 / 標題搜尋** — 搜尋 ASMR.ONE 並獲取帶編號的互動式結果表。
- **標籤搜尋** — 使用官方 ASMR.ONE 網站語法 (`$tagw:TAG$`)，支援多個標籤。
- **聲優 & 社團搜尋** — 透過 CLI 標誌或互動式子選單進行專用過濾。
- **自訂語法過濾器** — 完全支援 `$rate:`, `$duration:`, `$tagw:` 和其他 ASMR.ONE 查詢運算子。
- **結果表中的標籤欄** — 按您設定的語言顯示（日語、英語或中文）。

### CLI 與 UI
- **`--search`** — 從命令列進行線上搜尋。
- **`--tag`** — 使用官方網站語法的標籤過濾搜尋。
- **`--list`** — 僅列印資料夾/檔案樹，不下載。
- **`--dry-run`** — 模擬下載；顯示檔案和總大小，不寫入磁碟。
- **`--all`** — 跳過檔案選擇提示；下載全部內容。
- **`--batch`** — 載入包含作品代碼的 `.txt` 檔案。
- **會話報告** — 任務完成後顯示：成功/失敗/跳過計數、耗時、平均速度。
- **Windows 提示音** — 整個隊列完成時播放系統音。

### 元資料與多語言支援
- **音訊標籤** (`mutagen`) — 將標題、演出者、專輯和封面圖寫入 MP3、FLAC 和 OGG。
- **靈活的資料夾命名** — 可設定 `dir_template`，使用 `{rj_id}`, `{title}`, `{circle}`, `{year}`。
- **可選檔案排序** — 啟用 `sort_files` 可將其組織到 `Audio/`, `Images/`, `Text/` 中。
- **雙語言優先順序設定** — 分別控制音訊版本和標籤顯示的語言。

---

## <img src="docs/assets/icons/package.svg" width="20" align="top"> 要求

- **Python 3.10 或更高版本** — [python.org](https://www.python.org/downloads/)
- 支援 ANSI 顏色的終端：
  - Windows: **Windows Terminal**（推薦）、VS Code 終端或 PowerShell 7+
  - macOS/Linux: 任何現代終端模擬器
- **Git**（用於複製）— [git-scm.com](https://git-scm.com/)

可透過 `setup.bat` 或 `pip install -r requirements.txt` 自動安裝。
對於可選功能（如解壓縮、播放器或文件），請執行 `pip install -r requirements-optional.txt`。

<details>
<summary><strong>Python 依賴項與系統套件表格</strong></summary>

| 套件 / 工具 | 用途 | 是否必需？ |
|----------------|---------|-----------|
| `aiohttp` | 用於下載和 API 呼叫的非同步 HTTP 用戶端 | **是** |
| `aiofiles` | 用於寫入下載區塊的非同步檔案 I/O | **是** |
| `rich` | 終端 UI — 進度條、表格、面板、顏色 | **是** |
| `pydantic` | 設定驗證和 Schema 強制 | **是** |
| `packaging` | 版本字串解析 | **是** |
| `textual` | 全螢幕終端使用者介面 (TUI) | **是** |
| `typer` | 強大且帶類型的 CLI 子命令 | **是** |
| `loguru` | 企業級背景日誌記錄 | **是** |
| `aiohttp_socks` | SOCKS4/5 代理支援 | *可選* |
| `aiodns` | 自訂 DNS 解析器（繞過 ISP 級別封鎖） | *可選* |
| `mutagen` | 音訊元資料標籤（MP3、FLAC、OGG） | *可選* |
| `requests` | 同步 GitHub 更新檢查 | *可選* |
| `pygame-ce` | 媒體播放器音訊播放引擎 | *可選* |
| `pillow` | 封面圖轉碼器（WebP/AVIF 轉 JPG） | *可選* |
| `py7zr` | `.7z` 封存自動解壓縮 | *可選* |
| `rarfile` | `.rar` 封存自動解壓縮 | *可選* |
| `rapidfuzz` | 容錯的本地資料庫查詢 | *可選* |
| `ffmpeg` | **系統工具**: 音訊響度標準化與轉碼 | *可選* |

</details>

---

## <img src="docs/assets/icons/rocket.svg" width="20" align="top"> 安裝

### 步驟 1 — 複製儲存庫

```bash
git clone https://github.com/takoyune/asmr.one-downloader.git
cd asmr.one-downloader
```

或直接從 GitHub 下載 ZIP 並解壓縮到您選擇的資料夾。

### 步驟 2 — 安裝依賴項

**選項 A: 自動安裝 (Windows)**

```bat
setup.bat
```

執行一次 — 建立虛擬環境並安裝所有依賴項。以後所有 `./asmr` 啟動都會自動使用 venv。

**選項 B: 手動安裝 (Windows / Linux / macOS)**

```bash
# (推薦) 建立虛擬環境
python -m venv venv

# 啟用虛擬環境
# Windows (PowerShell):
.\venv\Scripts\Activate.ps1
# Windows (CMD):
venv\Scripts\activate.bat
# macOS / Linux:
source venv/bin/activate

# 安裝核心依賴項
pip install -r requirements.txt

# (可選) 安裝進階功能 (音訊標籤, 播放器, 模糊搜尋)
pip install -r requirements-optional.txt
```

### 步驟 3 — 驗證與升級

```bash
python main.py --version
```

- **Windows 一鍵更新：** 雙擊 **`update.bat`**（或執行 `update.bat --yes`），自動將 `config.json` 和 `history.db` 備份到 `.update_backup\` 後更新至最新發布版本。
- **CLI 更新：** `python main.py update --check` / `python main.py update --yes`

---

## <img src="docs/assets/icons/play.svg" width="20" align="top"> 執行應用程式

### Web 工作台（推薦）

- **Windows:** 雙擊 **`launch-web.bat`**
- **命令列 (全平台):**
  ```bash
  python main.py web
  ```
  > 若直接透過 `git clone` 而非 GitHub Release ZIP 執行，請先執行一次 `cd web && npm ci && npm run build` 建置前端產物 `web/dist/`。

### Windows (CLI / TUI)

```powershell
./asmr              # 開啟互動式選單
./asmr RJ123456     # 直接下載
./asmr --help       # 檢視所有可用標誌
```

> CMD 使用者: `asmr.bat` 用法相同。

### Linux / macOS

```bash
chmod +x asmr       # 複製後的首個步驟

./asmr              # 開啟互動式選單
./asmr RJ123456     # 直接下載
./asmr --list RJ123456      # 預覽檔案樹
./asmr --dry-run RJ123456   # 模擬下載
./asmr --help               # 檢視所有可用標誌
```

---

## <img src="docs/assets/icons/monitor.svg" width="20" align="top"> 使用 — 互動式選單

不帶引數啟動 `./asmr`：

```
┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓
┃                    ASMR.ONE DOWNLOADER                        ┃
┃                       by Takoyune                             ┃
┃               https://github.com/takoyune                     ┃
┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ 📚 Library: 11 works ━┛

  [1] Download (Work Codes)
  [2] Batch Download from File
  [3] Search ASMR.ONE Online
  ─────────────────────────
  [4] Library Browser
  [5] Queue Manager
  [6] Settings
  [7] Statistics Dashboard
  [8] System Utilities
  [9] ⭐ Favorites
  [10] 🎵 Media Player
  [11] 📚 Library Tools
  [12] 🎛️ Audio Transcoder & Normalizer
  ─────────────────────────
  [X] Exit
```

#### [1] Download (Work Codes)
輸入一個或多個作品代碼（例如 `RJ123456 VJ01002074`）。應用程式獲取元資料，顯示完整的檔案樹，並允許您按數字或範圍選擇特定檔案（例如 `1 3-5 7`）。留空則下載全部。

#### [2] Batch Download from File
輸入每行包含一個作品代碼（RJ 或 VJ）的 `.txt` 檔案路徑。驗證並入隊後，將啟動全螢幕 **任務控制 TUI** 來管理批次下載。

#### [3] Search ASMR.ONE Online
啟動全螢幕 **搜尋 TUI**，具有：
- 用於關鍵字、標籤、聲優和社團的互動式搜尋列。
- 從 ASMR.ONE API 填充結果的可滾動 `DataTable`。
- 無縫分頁和整合，以便入隊下載或原生預覽音訊。

#### [4] Library Browser
按標題或社團名稱搜尋本地下載歷史記錄。開啟作品資料夾、切換收藏 (`[F <code>]`) 或在內建播放器中播放軌道 (`[P <code>]`)。

#### [5] Queue Manager
檢視當前在隊列中的所有項目（待處理 / 活動 / 錯誤狀態）。新增新代碼、變更優先順序、開始處理或清除項目。

#### [6] Settings
互動式編輯所有設定選項：
- 輸出目錄、代理、鏡像、最大並行下載數、頻寬限制
- **計畫自動限速** — 定義活躍時間視窗（例如 `09:00-18:00`）和限制
- **分段區塊閾值** — 將大檔案 (>50MB) 拆分為並行區塊
- **封存解壓縮** — 切換 `.zip`、`.rar` 和 `.7z` 的自動解壓縮
- **語言優先順序** — `audio_language_priority` 與 `tag_language_priority` (`ja-jp`, `en-us`, `zh-cn`)

#### [7] Statistics Dashboard
媒體庫概覽：作品總數、磁碟總大小、隊列長度、平均作品大小。

#### [8] System Utilities
- **預檢診斷** — 系統完整性和依賴項檢查。
- **資料庫修復與最佳化** — `PRAGMA integrity_check` & `VACUUM`。
- **快取清理器** — 清理 `.tmp` 區塊和選擇狀態。
- **網路鏡像測試** — Ping 所有 API 鏡像進行全域狀態檢查。
- **GitHub 發行說明與 Issue** — 檢視最新的 GitHub 發行說明和未解決的 Issue。

#### [9] <img src="docs/assets/icons/star.svg" width="20" align="top"> Favorites
已收藏作品的快速存取清單。使用簡單索引重新入隊或管理收藏。

#### [10] <img src="docs/assets/icons/music.svg" width="20" align="top"> Media Player
啟動由 `pygame-ce` 和 `Textual` 驅動的全螢幕 **媒體播放器 TUI**：
- 用於管理本地軌道或線上預覽流當前播放清單的視覺 `Tree` 檢視。
- 即時 `ProgressBar` 和播放狀態儀表板。
- 完整的鍵盤控制（`[Space]` 播放/暫停, `[N]` 下一首, `[R]` 自動循環, `[+]`/`[-]` 音量）。

#### [11] <img src="docs/assets/icons/library.svg" width="20" align="top"> Library Tools
- **自動同步線上元資料** — 更新本地作品的標籤、評分和聲優資訊
- **媒體庫健康審計器** — 掃描磁碟與資料庫，尋找缺失資料夾、0 位元組軌道和重複項
- **智慧播放清單生成 (.m3u)** — 按關鍵字、收藏或評分過濾媒體庫以生成 `.m3u` 播放清單
- **本地儲存自動匯入掃描器** — 掃描現有目錄中的 RJ 資料夾並註冊到資料庫中

#### [12] <img src="docs/assets/icons/sliders.svg" width="20" align="top"> Audio Transcoder & Normalizer
- **作品資料夾轉碼** — 批次將作品目錄轉碼為 MP3/AAC/FLAC/WAV
- **EBU R128 響度標準化** — 目標響度標準化（預設 -16 LUFS）
- **單軌道轉碼** — 單個音訊軌道的快速轉換
- **轉碼器設定** — 切換下載後自動轉碼和預設位元率

---

## <img src="docs/assets/icons/wrench.svg" width="20" align="top"> 使用 — CLI 標誌

```bash
Usage: asmr [OPTIONS] COMMAND [ARGS]...
```

**全域選項:**
| 選項 | 描述 |
|--------|-------------|
| `--verbose` | 啟用詳細 (DEBUG) 日誌記錄 |
| `-u, --update` | 從 GitHub 檢查並套用更新 |
| `--check-code` | 執行自動化測試套件 |
| `-v, --version` | 顯示版本資訊 |
| `--resume` | 從隊列中恢復待處理的下載 |

**命令:**
| 命令 | 描述 |
|---------|-------------|
| `download` | 下載特定 ASMR 作品或從檔案 (`-b`) 批次下載 |
| `search` | 在線上 ASMR.ONE 中搜尋作品 (`--tag`, `--va`, `--circle`) |
| `player` | 為作品代碼或資料夾路徑啟動媒體播放器 TUI |
| `export` | 將媒體庫匯出為 CSV 或 JSON 檔案 |
| `test` | 測試所有 API 鏡像並顯示詳細延遲 |

**關於 `--update` 的說明:** 此標誌下載最新的 GitHub Release 並直接覆蓋解壓縮到您當前的安裝目錄中。您的 `config.json`、`history.db` 和 `singularity.log` 檔案將被保留。強烈建議在開始自我更新之前關閉應用程式的其他執行執行個體，以避免檔案鎖定問題。

### CLI 範例

```bash
# 直接下載作品
./asmr download RJ01234567

# 從文字檔案批次下載
./asmr download -b queue.txt

# 為特定作品啟動媒體播放器 TUI
./asmr player RJ01234567
./asmr player "/path/to/ASMR_Folder"

# 按標籤或聲優進行線上搜尋
./asmr search --tag "耳かき 睡眠"
./asmr search --va "本渡楓"

# 將本地媒體庫匯出為 CSV
./asmr export library.csv

# 執行自動化系統完整性驗證
./asmr --check-code
```

---

## <img src="docs/assets/icons/settings.svg" width="20" align="top"> 設定

首次啟動時會自動建立 `config.json`。直接編輯它或透過互動選單中的 **[6] Settings** 進行編輯。

```json
{
    "output_dir": "Downloads",
    "max_concurrent": 3,
    "proxy": null,
    "mirror": "https://api.asmr-200.com",
    "tag_audio": true,
    "sort_files": false,
    "dir_template": "{rj_id} {title}",
    "timeout": 60,
    "dns": "1.1.1.1",
    "bandwidth_limit_mbps": 0.0,
    "create_playlist": true,
    "audio_language_priority": ["ja-jp", "en-us", "zh-cn"],
    "tag_language_priority": ["en-us"],
    "format_priority": ["flac", "wav", "mp3", "m4a", "ogg"],
    "segmented_download_threshold_mb": 50,
    "segmented_download_chunks": 4,
    "auto_extract_archives": true,
    "throttle_enabled": false,
    "throttle_active_hours": "09:00-18:00",
    "throttle_limit_mbps": 2.0,
    "auto_transcode_enabled": false,
    "transcode_format": "mp3",
    "transcode_bitrate": "320k",
    "normalize_loudness": true,
    "target_lufs": -16.0,
    "delete_original_after_transcode": false,
    "last_update_check": 0.0
}
```

<details>
<summary><b><img src="docs/assets/icons/settings.svg" width="20" align="top"> 完整設定鍵參考（點擊展開 / 折疊）</b></summary>

<br>

| 鍵 | 預設值 | 描述 |
|-----|---------|-------------|
| <img src="docs/assets/icons/folder.svg" width="20" align="top"> `output_dir` | `"Downloads"` | 下載作品的儲存位置 |
| <img src="docs/assets/icons/zap.svg" width="20" align="top"> `max_concurrent` | `3` | 並行檔案下載數 (1–20) |
| <img src="docs/assets/icons/globe.svg" width="20" align="top"> `proxy` | `null` | HTTP 或 SOCKS5 代理 URL |
| <img src="docs/assets/icons/link.svg" width="20" align="top"> `mirror` | auto | API 鏡像 URL — 啟動時自動設定 |
| <img src="docs/assets/icons/music.svg" width="20" align="top"> `tag_audio` | `true` | 為 MP3 / FLAC / OGG 寫入元資料標籤 |
| <img src="docs/assets/icons/folder-open.svg" width="20" align="top"> `sort_files` | `false` | 組織到 `Audio/`, `Images/`, `Text/` 子資料夾中 |
| <img src="docs/assets/icons/tag.svg" width="20" align="top"> `dir_template` | `"{rj_id} {title}"` | 資料夾名稱範本 |
| <img src="docs/assets/icons/clock.svg" width="20" align="top"> `timeout` | `60` | HTTP 請求逾時時間（秒） |
| <img src="docs/assets/icons/shield.svg" width="20" align="top"> `dns` | `"1.1.1.1"` | DNS 伺服器 — 使用 `1.1.1.1` 或 `8.8.8.8` |
| <img src="docs/assets/icons/signal.svg" width="20" align="top"> `bandwidth_limit_mbps` | `0.0` | 全域限速 (MB/s) — `0` = 不限制 |
| <img src="docs/assets/icons/music.svg" width="20" align="top"> `create_playlist` | `true` | 下載後生成 `.m3u` 播放清單檔案 |
| <img src="docs/assets/icons/globe.svg" width="20" align="top"> `audio_language_priority` | `["ja-jp","en-us","zh-cn"]` | 音訊版本的首選語言 |
| <img src="docs/assets/icons/tag.svg" width="20" align="top"> `tag_language_priority` | `["en-us"]` | 搜尋結果中顯示標籤的語言 |
| <img src="docs/assets/icons/sliders.svg" width="20" align="top"> `format_priority` | `["flac","wav","mp3",…]` | 當軌存在多個版本時的首選格式 |
| <img src="docs/assets/icons/puzzle.svg" width="20" align="top"> `segmented_download_threshold_mb` | `50` | 觸發多執行緒分塊下載的檔案大小閾值 (MB) |
| <img src="docs/assets/icons/zap.svg" width="20" align="top"> `segmented_download_chunks` | `4` | 分段下載的並行區塊連線數 |
| <img src="docs/assets/icons/package.svg" width="20" align="top"> `auto_extract_archives` | `true` | 下載後自動解壓縮 `.zip`、`.rar` 和 `.7z` 封存 |
| <img src="docs/assets/icons/clock.svg" width="20" align="top"> `throttle_enabled` | `false` | 啟用基於計畫的活躍時間限速 |
| <img src="docs/assets/icons/clock.svg" width="20" align="top"> `throttle_active_hours` | `"09:00-18:00"` | 限速的活躍時間視窗 (HH:MM-HH:MM) |
| <img src="docs/assets/icons/trending-down.svg" width="20" align="top"> `throttle_limit_mbps` | `2.0` | 活躍限速時間內的速度上限 (MB/s) |
| <img src="docs/assets/icons/sliders.svg" width="20" align="top"> `auto_transcode_enabled` | `false` | 下載後自動轉碼無損音訊 |
| <img src="docs/assets/icons/music.svg" width="20" align="top"> `transcode_format` | `"mp3"` | 音訊轉碼的目標格式 (`mp3`, `aac`, `flac`, `wav`) |
| <img src="docs/assets/icons/sliders.svg" width="20" align="top"> `transcode_bitrate` | `"320k"` | 有損音訊轉碼的目標位元率 |
| <img src="docs/assets/icons/volume-2.svg" width="20" align="top"> `normalize_loudness` | `true` | 啟用 EBU R128 響度標準化 |
| <img src="docs/assets/icons/target.svg" width="20" align="top"> `target_lufs` | `-16.0` | 響度標準化的目標 LUFS |
| <img src="docs/assets/icons/trash-2.svg" width="20" align="top"> `delete_original_after_transcode` | `false` | 轉碼成功後刪除原始 WAV/FLAC 檔案 |
| <img src="docs/assets/icons/clock.svg" width="20" align="top"> `last_update_check` | `0.0` | 自動管理 — 上次 GitHub 更新檢查的時間戳記 |

</details>

### `dir_template` 範例

| 範本 | 結果資料夾名稱 |
|----------|--------------------|
| `"{rj_id} {title}"` | `RJ01234567 作品標題` |
| `"{circle} - {title}"` | `社團名稱 - 作品標題` |
| `"{year}/{circle}/{title}"` | `2024/社團名稱/作品標題` |

### 語言優先順序值

| 值 | 語言 |
|-------|----------|
| `ja-jp` | 日語 |
| `en-us` | 英語 |
| `zh-cn` | 中文 (簡體) |

---

## <img src="docs/assets/icons/archive.svg" width="20" align="top"> 資料與檔案

應用程式在其根目錄中保留多個有狀態檔案。在自我更新或重大版本跨越之前，建議備份 `config.json` 和 `history.db`。

- `config.json` — 使用者設定（參見 [設定](#-設定)）。
- `history.db` — 追蹤您的下載歷史記錄、隊列、收藏夾和搜尋歷史記錄的 SQLite 資料庫。這是一個標準的 SQLite 檔案。應用程式還帶有修復工具（參見 [系統實用工具](#8-系統實用工具)）。
- `singularity.log` — 應用程式日誌檔案。預設記錄 INFO、WARNING 和 ERROR。使用 `--verbose` 標誌會新增 DEBUG 輸出。

---

## <img src="docs/assets/icons/folder.svg" width="20" align="top"> 專案結構

```
asmr.one-downloader/
│
├── main.py                    # 主 CLI 入口點
├── asmr                       # Linux/macOS 腳本啟動器
├── asmr.bat                   # Windows CMD 啟動器
├── asmr.ps1                   # Windows PowerShell 啟動器
├── setup.bat                  # 依賴安裝腳本
├── verify.py                  # 系統完整性測試套件
├── requirements.txt           # Python 套件需求 (核心)
├── requirements-optional.txt  # 擴充套件需求 (可選)
├── requirements-dev.txt       # 開發套件需求
├── config.json                # 使用者設定配置
├── history.db                 # SQLite 資料庫與隊列
├── singularity.log            # 應用執行階段日誌
│
└── main/
    ├── app.py                 # UI 與互動式選單
    ├── orchestrator.py        # 核心下載引擎
    ├── network.py             # HTTP 用戶端與 DNS 解析器
    ├── db.py                  # SQLite 資料庫管理器
    ├── config.py              # 配置管理器
    ├── models.py              # 資料結構與模型
    ├── player.py              # 音訊播放後端
    ├── library.py             # 媒體庫審計與同步工具
    ├── audio.py               # 音訊與 LRC 元資料標籤器
    ├── constants.py           # 系統常數與鏡像
    ├── tui/                   # Textual 終端 UI
    │   ├── __init__.py
    │   ├── mission_control.py # 批次處理儀表板
    │   ├── search_app.py      # 互動式線上搜尋 TUI
    │   └── player_app.py      # 媒體播放器視覺介面
    └── transcoder/
        ├── __init__.py        # 轉碼器套件初始化
        ├── ffmpeg_engine.py   # FFmpeg 包裝器與 R128 引擎
        └── processor.py       # 音訊與封面圖轉碼器
```

---

## <img src="docs/assets/icons/help-circle.svg" width="20" align="top"> 常見問題 / 已知限制

- **地區封鎖**: ASMR.ONE 積極封鎖東亞以外的連線。如果您遇到連線逾時或鏡像測試失敗，必須使用代理或 VPN（推薦使用 Cloudflare WARP）。
- **斷點續傳限制**: 續傳功能依賴於 ASMR.ONE 伺服器支援的 HTTP `Range` 請求。如果本地檔案區塊損壞，它會自動重新開始該段。
- **格式去重**: 下載具有多種音訊格式的作品時，下載器將根據您的 `format_priority` 設定自動跳過較低優先順序的格式。

---

## <img src="docs/assets/icons/search.svg" width="20" align="top"> 疑難排解

### "All API mirrors are unreachable" 或連線錯誤
**ASMR.ONE 在東亞（日本、中國等）以外地區受到積極的地區封鎖。**
如果啟動鏡像測試失敗，則表示您的連線被封鎖。請使用 **Cloudflare WARP**：

1. 從 [https://one.one.one.one/](https://one.one.one.one/) 下載
2. 開啟 WARP 設定 → 選擇 **Traffic and DNS (UDP)**
3. 開啟連線並重新啟動下載器。

或在 `config.json` 中設定 `proxy` 欄位（例如 `"http://user:pass@ip:port"`）。

### FFmpeg 引擎與響度標準化問題
- **需要系統 FFmpeg**: EBU R128 響度標準化和音訊轉碼需要安裝 `ffmpeg` 並將其新增到系統 `PATH` 中。
- **Windows**: 透過 `winget install FFmpeg` 安裝，或從 [ffmpeg.org](https://ffmpeg.org/download.html) 下載並將 `bin` 新增到 PATH。
- **Linux**: 透過 `sudo apt install ffmpeg` 或 `sudo dnf install ffmpeg` 安裝。
- **macOS**: 透過 `brew install ffmpeg` 安裝。

### 媒體播放器 TUI 與音訊輸出 (`pygame-ce`)
- 如果媒體播放器 TUI 無法播放音訊，請驗證您的系統音訊輸出裝置是否活動且未靜音。
- `pygame-ce` 會自動初始化預設混音器。如果未檢測到音訊裝置，將列印警告訊息。

### 封存解壓縮 (.rar, .7z) 支援
- 使用 Python 標準庫即可直接解壓縮 `.zip`。
- `.7z` 和 `.rar` 自動解壓縮需要 `py7zr` 和 `rarfile` 套件（透過 `pip install -r requirements-optional.txt` 安裝）。

### 下載重複卡頓或逾時
- 增加 `config.json` 中的 `timeout`（例如 `120`）
- 將 `max_concurrent` 減少為 `1` 或 `2`
- 嘗試不同的 DNS 或啟用代理

### 標籤顯示為錯誤的語言
在 `config.json` 中將 `tag_language_priority` 設定為您的首選語言：
```json
"tag_language_priority": ["en-us"]          // 僅英語
"tag_language_priority": ["ja-jp", "en-us"] // 日語，回退到英語
```

### 恢復下載時進度條從錯誤的百分比開始
這是一個已知顯示問題。下載仍從正確的位元組偏移量正確恢復 — 資料流入時顯示會自動糾正。

### `singularity.log` 太嘈雜
預設情況下僅記錄 `INFO`、`WARNING` 和 `ERROR` 訊息。`--verbose` 標誌會新增 `DEBUG` 輸出。

### 啟動時出現未知錯誤的 "Fatal error"
檢視專案根目錄中的 `singularity.log` 獲取完整堆疊追蹤，或執行 `./asmr --check-code` 執行自動化測試套件。

---

## <img src="docs/assets/icons/handshake.svg" width="20" align="top"> 貢獻

我們歡迎 Issue 和 Pull Request！

- 請檢查 Issue 範本以提交 Bug 報告 (`bug_report.yml`) 或功能請求 (`feature_request.yml`)。
- 在提交 PR 之前，請透過執行以下命令確保本地自動化驗證套件通過：

  ```bash
  python verify.py
  ```

---

## <img src="docs/assets/icons/alert-triangle.svg" width="20" align="top"> 免責聲明

- 本工具旨在供個人使用，以及用於存取使用者合法獲得存取權限的內容。
- 使用者有責任遵守 ASMR.ONE 的服務條款以及其所在司法管轄區的適用法律。
- 本專案不隸屬於 ASMR.ONE 或在該網站上索引的作品社團/創作者。
- 不鼓勵重新分發下載的付費內容。不應使用本工具規避購買。

---

## <img src="docs/assets/icons/heart.svg" width="20" align="top"> 致謝

- **[ASMR.ONE](https://asmr.one/)** — 本工具互動的平台。
- **[FFmpeg](https://ffmpeg.org/)** — 用於音訊轉碼和 EBU R128 標準化。
- 關鍵第三方 Python 庫: `rich`, `pygame-ce`, `mutagen`, `py7zr`, `rarfile`, `aiohttp`, `textual`, `typer`, `loguru`。

---

## <img src="docs/assets/icons/file-text.svg" width="20" align="top"> 授權條款

MIT 授權條款 — 詳情請參閱 [LICENSE](LICENSE)。

*Created by [Takoyune](https://github.com/takoyune)*
