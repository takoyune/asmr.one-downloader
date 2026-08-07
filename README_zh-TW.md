<div align="center">
  <h1>🎙️ ASMR.ONE 下載器</h1>
  <p><strong>一個基於終端的 <a href="https://asmr.one">ASMR.ONE</a> 非同步下載器 — 持久化、支援斷點續傳、頻寬限速且完全支援腳本化。</strong></p>

  [![Version](https://img.shields.io/badge/version-1.4.01082036-blueviolet.svg?style=for-the-badge)](https://github.com/takoyune/asmr.one-downloader/releases)
  [![Python](https://img.shields.io/badge/python-3.10+-blue.svg?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
  [![License](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)
  [![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20Linux%20%7C%20macOS-lightgrey.svg?style=for-the-badge)](#-環境要求)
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

<!-- TODO: add a screenshot or asciinema/GIF of the interactive menu,
     an in-progress download with the rich progress bars, and the CLI
     media player. Suggested: docs/screenshot-menu.png,
     docs/screenshot-download.png -->

---

## <img src="docs/assets/icons/clipboard-list.svg" width="20" align="top"> 目錄

<div align="center">

| | | |
|:---:|:---:|:---:|
| [<img src="docs/assets/icons/camera.svg" width="20" align="top"> 預覽](#-預覽) | [<img src="docs/assets/icons/sparkles.svg" width="20" align="top"> 更新說明](#-v1401082036-更新說明-媒體生態系統與音訊處理升級) | [<img src="docs/assets/icons/lock.svg" width="20" align="top"> 歷史更新](#-歷史重大更新) |
| [<img src="docs/assets/icons/sparkles.svg" width="20" align="top"> 特性](#-特性) | [<img src="docs/assets/icons/package.svg" width="20" align="top"> 需求](#-需求) | [<img src="docs/assets/icons/rocket.svg" width="20" align="top"> 安裝](#-安裝) |
| [<img src="docs/assets/icons/play.svg" width="20" align="top"> 執行程式](#️-執行程式) | [<img src="docs/assets/icons/monitor.svg" width="20" align="top"> 互動式選單](#️-使用--互動式選單) | [<img src="docs/assets/icons/wrench.svg" width="20" align="top"> CLI參數](#-使用--cli參數) |
| [<img src="docs/assets/icons/settings.svg" width="20" align="top"> 設定](#️-設定) | [<img src="docs/assets/icons/archive.svg" width="20" align="top"> 資料與檔案](#️-資料與檔案) | [<img src="docs/assets/icons/folder.svg" width="20" align="top"> 專案結構](#-專案結構) |
| [<img src="docs/assets/icons/help-circle.svg" width="20" align="top"> 常見問題與限制](#-常見問題與已知限制) | [<img src="docs/assets/icons/search.svg" width="20" align="top"> 疑難排解](#-疑難排解) | [<img src="docs/assets/icons/handshake.svg" width="20" align="top"> 貢獻](#-貢獻) |
| [<img src="docs/assets/icons/alert-triangle.svg" width="20" align="top"> 免責聲明](#️-免責聲明) | [<img src="docs/assets/icons/heart.svg" width="20" align="top"> 致謝](#-致謝) | [<img src="docs/assets/icons/file-text.svg" width="20" align="top"> 授權條款](#-授權條款) |

</div>

---

## <img src="docs/assets/icons/sparkles.svg" width="20" align="top"> v1.4.01082036 更新說明 (媒體生態系統與音訊處理升級)

這次里程碑式的更新將下載器轉變為一個成熟的媒體生態系統，引入了進階 FFmpeg 音訊處理、智慧庫管理、多執行緒下載以及內建終端媒體播放器。

### <img src="docs/assets/icons/headphones.svg" width="20" align="top"> 音訊處理 & FFmpeg 引擎
- **EBU R128 響度標準化** — 自動將音軌標準化為 -16 LUFS 目標響度，以防止不同作品之間出現震耳欲聾的音量跳躍。
- **自動轉碼器** — 無損格式 (WAV/FLAC) 可以在下載後自動轉碼為節省空間的 MP3 320k 格式。
- **同步 LRC 歌詞嵌入** — 自動解析 `.lrc` 字幕檔案，並將其作為同步的 `USLT` / `LYRICS` ID3 標籤嵌入到音訊檔案中。
- **封面藝術轉碼器** — WebP 和 AVIF 封面圖像會自動轉碼為普遍支援的 JPG 格式。

### <img src="docs/assets/icons/library.svg" width="20" align="top"> 進階庫管理
- **庫健康審查器** — 將實體磁碟與 SQLite 資料庫進行掃描比對，即時檢測遺失的資料夾、損壞的 0 位元組音軌或重複路徑。
- **自動匯入掃描器** — 將應用程式指向您現有的 ASMR 庫目錄。它將掃描 RJ 代碼，獲取官方 ASMR.ONE 中繼資料，並自動將其註冊到資料庫中。
- **智慧播放清單生成器** — 使用基於 SQL 的標籤或聲優過濾器，即時產生標準的 `.m3u` 播放清單。

### <img src="docs/assets/icons/rocket.svg" width="20" align="top"> 新一代下載引擎
- **分段多執行緒** — 大於 5MB 的檔案會自動分割為多個並行 HTTP 區塊請求，大幅提升下載速度。
- **活躍時段頻寬限速** — 根據一天中的時間配置不同的下載速度上限（例如，在工作時間限制為 2MB/s，夜間無限制）。
- **壓縮檔自動提取** — 下載的 `.zip`、`.rar` 和 `.7z` 壓縮檔會自動提取並扁平化到作品根資料夾中。

### <img src="docs/assets/icons/music.svg" width="20" align="top"> 內建 CLI 媒體播放器
- **終端音訊播放器** — 使用由 `pygame-ce` 驅動的全新互動式終端播放器，直接在命令列收聽下載的作品。

---

## <img src="docs/assets/icons/lock.svg" width="20" align="top"> 歷史重大更新

<details>
<summary><strong>v1.3.22072026 (搜尋與語言全面大改)</strong></summary>

一次重大的體驗升級，專注於更智慧的線上搜尋、與官方網站一致的標籤過濾以及完整的多語言標籤/音訊語言設定。

### <img src="docs/assets/icons/search.svg" width="20" align="top"> 線上搜尋 — 全面重構
- **互動式搜尋子選單** — 選項 `[3] Search ASMR.ONE Online` 開啟一個用於關鍵字、標籤、聲優和社團的專用子選單。
- **結果表格新增標籤列** — 搜尋結果現在包含一個 **標籤** 列。

### <img src="docs/assets/icons/tag.svg" width="20" align="top"> 官方網站標籤語法
- 標籤搜尋現在使用與 ASMR.ONE 網站完全相同的過濾格式： **`$tagw:TAG$`**

### <img src="docs/assets/icons/globe.svg" width="20" align="top"> 雙語言優先順序設定
- 獨立的 `audio_language_priority` 和 `tag_language_priority` (例如：`["ja-jp", "en-us"]`)。

</details>

<details>
<summary><strong>v1.2.07072026 (庫與佇列穩定性)</strong></summary>

### <img src="docs/assets/icons/database.svg" width="20" align="top"> 下載引擎
- 具有可配置並行數的 **非同步並行下載** (預設：3個並行檔案)
- 使用 HTTP `Range` 請求標頭的 **斷點續傳支援** — `.tmp` 檔案在會話之間保留
- 每個檔案的 **3次重試迴圈**，並記錄每次失敗原因 (HTTP 狀態碼，例外類型)
- 透過設定檔中的 `bandwidth_limit_mbps` 實現 **權杖桶頻寬限速**
- **啟動時鏡像測速** — 並行 ping 所有鏡像，自動選擇最快的一個

### <img src="docs/assets/icons/library.svg" width="20" align="top"> 庫與佇列
- 追蹤幫次完成下載的 **SQLite 庫** (`history.db`)
- **重複檢測** — 自動跳過已擁有的作品
- **持久化佇列** — 即使中斷也能保留；使用 `--resume` 恢復
- **格式優先順序去重** — 當同一音軌同時存在 WAV 和 MP3 時，僅下載首選格式

### <img src="docs/assets/icons/monitor.svg" width="20" align="top"> CLI 與 UI
- **`--list`** — 列印完整的資料夾/檔案樹而不下載
- **`--dry-run`** — 模擬下載並顯示檔案大小
- **`--all`** — 跳過檔案選擇提示
- **`--batch`** — 載入包含作品代碼 (RJ/VJ) 的 `.txt` 檔案
- **會話報告** — 成功/失敗/跳過計數、經過的時間、平均速度
- 佇列完成時的 **Windows 完成提示音**

### <img src="docs/assets/icons/music.svg" width="20" align="top"> 中繼資料與整理
- 使用 `mutagen` 進行 **音訊標籤寫入** — MP3/FLAC/OGG 的標題、演出者、專輯、封面
- 使用 `{rj_id}`, `{title}`, `{circle}`, `{year}` 透過 `dir_template` 實現 **靈活的資料夾命名**
- 可選將檔案分類整理到 `Audio/`, `Images/`, `Text/` 子目錄

</details>

---

## <img src="docs/assets/icons/sparkles.svg" width="20" align="top"> 特性

### 下載引擎
- 透過 `asyncio` + `aiohttp` 實現 **非同步並行下載**。可配置並行數 (預設：3個並行檔案)。
- **斷點續傳支援** — 下載使用 HTTP `Range` 請求標頭。`.tmp` 暫存檔在會話間保留並在重啟時繼續下載。
- 每個檔案 **3次重試迴圈**。失敗原因會被記錄並顯示在會話報告中。
- **權杖桶頻寬限速** — 設定 `bandwidth_limit_mbps` 以限制全域下載速度。`0` 表示無限制。
- **啟動時鏡像測速** — 並行 ping 所有設定的 API 鏡像，自動選擇最快的一個。

### 庫與佇列
- **SQLite 資料庫** (`history.db`) 追蹤每次完成的下載：作品代碼、標題、本地路徑、檔案大小、日期。
- **重複檢測** — 已擁有的作品會在進入佇列前自動跳過。
- **持久化佇列** — 下載佇列保存在資料庫中。中斷的會話在重啟後依然保留。使用 `--resume` 繼續。
- **格式優先順序去重** — 當作品包含多種格式版本時，僅下載首選格式。

### 線上搜尋
- **關鍵字 / 標題搜尋** — 搜尋 ASMR.ONE 並獲得互動式帶編號的結果表格。
- **標籤搜尋** — 使用 ASMR.ONE 官方網站語法 (`$tagw:TAG$`)，支援多標籤。
- **聲優與社團搜尋** — 透過 CLI 參數或互動式子選單使用專用過濾器。
- **自訂語法過濾器** — 完整支援 `$rate:`, `$duration:`, `$tagw:` 等 ASMR.ONE 查詢運算子。
- **搜尋結果中的標籤列** — 以您設定的語言顯示（日語、英語或中文）。

### CLI 與 UI
- **`--search`** — 從命令列線上搜尋。
- **`--tag`** — 使用官方網站語法的標籤過濾搜尋。
- **`--list`** — 列印完整的資料夾/檔案樹而不下載。
- **`--dry-run`** — 模擬下載；顯示檔案清單及總大小，不寫入任何內容。
- **`--all`** — 跳過檔案選擇提示；下載所有內容。
- **`--batch`** — 載入包含作品代碼的 `.txt` 檔案。
- **會話報告** — 每個任務完成後顯示：成功/失敗/跳過計數、用時、平均速度。
- **Windows 完成提示音** — 整個佇列完成時播放系統聲音。

### 中繼資料與多語言支援
- **音訊標籤寫入** (`mutagen`) — 將標題、演出者、專輯和封面寫入 MP3、FLAC 和 OGG。
- **靈活的資料夾命名** — 使用 `{rj_id}`, `{title}`, `{circle}`, `{year}` 設定 `dir_template`。
- **可選的檔案分類** — 啟用 `sort_files` 將檔案整理到 `Audio/`, `Images/`, `Text/` 中。
- **雙語言優先順序設定** — 分別控制音訊版本和標籤顯示的語言。

---

## <img src="docs/assets/icons/package.svg" width="20" align="top"> 需求

- **Python 3.10 或更高版本** — [python.org](https://www.python.org/downloads/)
- 支援 ANSI 顏色的終端機：
  - Windows: **Windows Terminal** (推薦), VS Code 終端機, 或 PowerShell 7+
  - macOS/Linux: 任何現代終端機模擬器
- **Git** (用於複製程式碼) — [git-scm.com](https://git-scm.com/)

Python 依賴包 (`setup.bat` 或 `pip install -r requirements.txt` 會自動安裝):

| 軟體包 | 用途 |
|---------|---------|
| `aiohttp` | 用於下載和 API 呼叫的非同步 HTTP 用戶端 |
| `aiohttp_socks` | SOCKS4/5 代理支援 (僅在設定中設定了 `socks://` 或 `socks5://` 代理時需要) |
| `aiofiles` | 用於寫入下載分區的非同步檔案 I/O |
| `aiodns` | 自訂 DNS 解析器 (繞過電信業者層級的網域名稱封鎖) |
| `rich` | 終端機 UI — 進度條、表格、面板、彩色輸出 |
| `mutagen` | 音訊中繼資料標籤寫入 (MP3, FLAC, OGG) |
| `pydantic` | 設定驗證和 Schema 約束 |
| `requests` | 同步 GitHub 更新檢查 |
| `packaging` | 版本字串解析與比較 |
| `pygame-ce` | CLI 互動式媒體播放器音訊播放引擎 |
| `pillow` | 封面圖轉碼器 (WebP/AVIF 轉 JPG) |
| `py7zr` | `.7z` 壓縮檔自動提取 |
| `rarfile` | `.rar` 壓縮檔自動提取 |

---

## <img src="docs/assets/icons/rocket.svg" width="20" align="top"> 安裝

### 步驟 1 — 複製儲存庫

```bash
git clone https://github.com/takoyune/asmr.one-downloader.git
cd asmr.one-downloader
```

或直接從 GitHub 下載 ZIP 壓縮檔並解壓到您選擇的資料夾中。

### 步驟 2 — 安裝依賴

**選項 A：自動安裝 (Windows)**

```bat
setup.bat
```

只需執行一次 — 建立虛擬環境並安裝所有依賴項。後續執行 `./asmr` 將自動使用該虛擬環境。

**選項 B：手動安裝 (Windows / Linux / macOS)**

```bash
# (可選但推薦) 建立虛擬環境
python -m venv venv

# 啟用虛擬環境
# Windows (PowerShell):
.\venv\Scripts\Activate.ps1
# Windows (CMD):
venv\Scripts\activate.bat
# macOS / Linux:
source venv/bin/activate

# 安裝核心依賴
pip install -r requirements.txt

# (可選) 安裝進階功能 (音訊標籤, 播放器, 模糊搜尋)
pip install -r requirements-optional.txt
```

### 步驟 3 — 驗證安裝

```bash
python main.py --version
```

---

## <img src="docs/assets/icons/play.svg" width="20" align="top"> 執行程式

### Windows

```powershell
./asmr              # 開啟互動式選單
./asmr RJ123456     # 直接下載作品
./asmr --help       # 檢視所有可用參數
```

> CMD 使用者：`asmr.bat` 用法完全相同。

### Linux / macOS

```bash
chmod +x asmr       # 複製後的首選項設定

./asmr              # 開啟互動式選單
./asmr RJ123456     # 直接下載作品
./asmr --list RJ123456      # 預覽檔案樹
./asmr --dry-run RJ123456   # 模擬下載
./asmr --help               # 檢視所有可用參數
```

---

## <img src="docs/assets/icons/monitor.svg" width="20" align="top"> 使用 — 互動式選單

不帶參數執行 `./asmr`：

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
輸入一個或多個作品代碼（例如 `RJ123456 VJ01002074`）。程式會獲取中繼資料，展示完整檔案樹，並允許按編號或範圍（例如 `1 3-5 7`）選擇指定檔案。直接 Enter 則下載所有檔案。

#### [2] Batch Download from File
輸入包含作品代碼（每行一個 RJ 或 VJ）的 `.txt` 檔案路徑。所有代碼經校驗並與本地庫比對後將被加入佇列。

#### [3] Search ASMR.ONE Online
開啟帶有專用模式的搜尋子選單：
```
[1] General Keyword / Title Search
[2] Tag Search (e.g., 耳かき 睡眠 膝枕)
[3] Voice Actor / CV Search (e.g., 本渡楓)
[4] Circle Search
[5] Custom Syntax Filter ($tagw:, $rate:, $duration:, etc.)
[6] Recent Searches
[B] Back to Main Menu
```

#### [4] Library Browser
按標題或社團名稱搜尋本地下載歷史。可以開啟作品資料夾、切換收藏狀態（`[F <code>]`），或在內建媒體播放器中播放音軌（`[P <code>]`）。

#### [5] Queue Manager
檢視當前佇列中的所有項目（等待 / 進行中 / 錯誤狀態）。可以新增新代碼、修改優先順序、開始處理或清空佇列。

#### [6] Settings
互動式編輯所有設定選項：
- 輸出目錄、代理、鏡像、最大並行數、頻寬限速
- **定時自動限速** — 定義活躍時間視窗（例如 `09:00-18:00`）及速度上限
- **分段分區閾值** — 將大檔案（>50MB）切分為並行分區
- **壓縮檔提取** — 切換 `.zip`、`.rar` 和 `.7z` 的自動解壓
- **語言優先順序** — `audio_language_priority` 與 `tag_language_priority` (`ja-jp`, `en-us`, `zh-cn`)

#### [7] Statistics Dashboard
本地庫概覽：總作品數、磁碟占用總大小、佇列長度、平均作品大小。

#### [8] System Utilities
- **預檢診斷 (Preflight Diagnostic)** — 系統完整性與依賴檢查。
- **資料庫修復與優化** — `PRAGMA integrity_check` 與 `VACUUM`。
- **快取清理器** — 清理 `.tmp` 分區和檔案選擇狀態。
- **網路鏡像測試** — ping 所有 API 鏡像並測試全域連線狀態。
- **GitHub 發行說明與 Issues** — 檢視 GitHub 最新發布日誌和 Open Issues。

#### [9] <img src="docs/assets/icons/star.svg" width="20" align="top"> Favorites
已收藏作品的快速存取清單。使用簡單序號即可重新加入佇列或管理收藏。

#### [10] <img src="docs/assets/icons/music.svg" width="20" align="top"> Media Player
由 `pygame-ce` 驅動的內建 CLI 終端音訊播放器：
- 完整播放控制 (`P` 播放/暫停, `N` 下一首, `B` 上一首, `S` 停止, `+`/`-` 音量)
- `F` 搜尋本地庫並直接載入音訊檔案
- `O` 搜尋線上 ASMR.ONE 音訊試聽流
- `L` 按 RJ 代碼載入指定作品資料夾

#### [11] <img src="docs/assets/icons/library.svg" width="20" align="top"> Library Tools
- **線上中繼資料自動同步** — 更新本地作品的標籤、評分和聲優資訊
- **庫健康審查器** — 掃描磁碟與資料庫，尋找遺失資料夾、0位元組檔案和重複項
- **生成智慧播放清單 (.m3u)** — 按關鍵字、收藏或評分過濾庫並生成 `.m3u` 播放清單
- **本地儲存自動匯入掃描器** — 掃描現有目錄中的 RJ 資料夾並自動註冊到資料庫

#### [12] <img src="docs/assets/icons/sliders.svg" width="20" align="top"> Audio Transcoder & Normalizer
- **作品資料夾批次轉碼** — 批次將作品目錄轉碼為 MP3/AAC/FLAC/WAV
- **EBU R128 響度標準化** — 目標響度標準化（預設 -16 LUFS）
- **單音軌轉碼** — 單個音訊檔案的快速轉換
- **轉碼器設定** — 切換下載後自動轉碼及預設位元率

---

## <img src="docs/assets/icons/wrench.svg" width="20" align="top"> 使用 — CLI 參數

```
usage: ./asmr [-h] [-b FILE] [-s KEYWORD] [-t TAG] [--va NAME] [--circle NAME]
              [-o DIR] [--proxy URL] [-a] [--list] [--no-playlist] [--export FILE]
              [--test] [--dry-run] [--resume] [-u] [--segmented-threshold MB]
              [--segmented-chunks N] [--auto-extract] [--no-auto-extract]
              [--throttle-schedule HH:MM-HH:MM] [--throttle-limit MBPS]
              [-p CODE_OR_PATH] [--transcode-format FORMAT] [--normalize]
              [--lufs TARGET] [--check-code] [--verbose] [-v]
              [rj_codes ...]
```

| 參數 | 簡寫 | 說明 |
|------|-------|-------------|
| `work_codes` | — | 立即下載的一個或多個作品代碼 (RJ/VJ) |
| `--batch FILE` | `-b` | 包含作品代碼的 `.txt` 檔案路徑 |
| `--search QUERY` | `-s` | 按關鍵字線上搜尋 ASMR.ONE |
| `--tag TAGS` | `-t` | 使用官方 `$tagw:TAG$` 語法的標籤搜尋 |
| `--va NAME` | — | 按聲優 / CV 名稱搜尋 |
| `--circle NAME` | — | 按社團名稱搜尋 |
| `--output DIR` | `-o` | 覆蓋下載儲存輸出目錄 |
| `--proxy URL` | — | 指定 HTTP 或 SOCKS5 代理 URL |
| `--all` | `-a` | 跳過檔案選擇提示；下載所有檔案 |
| `--list` | — | 列印完整的音軌樹而不下載 |
| `--no-playlist` | — | 停用自動生成 `.m3u` 播放清單 |
| `--export FILE` | — | 將本地庫匯出為 CSV 或 JSON |
| `--test` | — | 測試所有 API 鏡像並顯示詳細延遲 |
| `--dry-run` | — | 模擬下載；顯示檔案清單及總大小 |
| `--resume` | — | 恢復佇列中掛起的下載任務 |
| `--update` | `-u` | 從 GitHub 檢查並套用更新 |
| `--segmented-threshold MB` | — | 觸發分段多執行緒下載的檔案大小閾值（單位：MB，預設：50） |
| `--segmented-chunks N` | — | 大檔案下載的並行分區數量（預設：4） |
| `--auto-extract` | — | 啟用 `.zip`、`.rar` 和 `.7z` 壓縮檔的自動解壓 |
| `--no-auto-extract` | — | 停用壓縮檔的自動解壓 |
| `--throttle-schedule HH:MM-HH:MM` | — | 頻寬限速的活躍時間視窗（例如 `09:00-18:00`） |
| `--throttle-limit MBPS` | — | 活躍限速時間段內的速度上限（單位：MB/s） |
| `--player CODE_OR_PATH` | `-p` | 為作品代碼或資料夾路徑啟動 CLI 音訊播放器 |
| `--transcode-format FORMAT` | — | 音訊轉碼的目標格式 (`mp3`, `aac`, `flac`, `wav`) |
| `--normalize` | — | 啟用 EBU R128 響度標準化 |
| `--lufs TARGET` | — | 響度標準化的目標 LUFS（預設：`-16.0`） |
| `--check-code` | — | 執行系統自動化測試套件（語法、匯入、資料庫與模組） |
| `--verbose` | — | 啟用詳細的 DEBUG 日誌輸出至 `singularity.log` |
| `--version` | `-v` | 顯示版本資訊並退出 |

**關於 `--update` 的說明：** 該參數會下載 GitHub 最新 Release 並直接覆蓋解壓到當前安裝目錄。您的 `config.json`、`history.db` 和 `singularity.log` 檔案將被保留。強烈建議在開始自我更新前關閉應用程式的其他執行實例，以避免檔案鎖定問題。

### CLI 使用範例

```bash
# 直接下載作品
./asmr RJ01234567

# 為作品代碼或資料夾啟動 CLI 媒體播放器
./asmr -p RJ01234567
./asmr -p "/path/to/ASMR_Folder"

# 使用多執行緒分區下載（大於20MB的檔案切分為8塊並行下載）
./asmr --segmented-threshold 20 --segmented-chunks 8 RJ01234567

# 使用定時限速下載（在09:00至17:00之間限制速度為 2.5 MB/s）
./asmr --throttle-schedule 09:00-17:00 --throttle-limit 2.5 RJ01234567

# 按標籤和聲優線上搜尋
./asmr --tag "耳かき 睡眠"
./asmr --va "本渡楓"

# 執行自動化系統完整性校驗
./asmr --check-code
```

---

## <img src="docs/assets/icons/settings.svg" width="20" align="top"> 設定

`config.json` 會在首次啟動時自動建立。可以直接編輯或透過互動式選單中的 **[6] Settings** 進行變更。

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
<summary><b><img src="docs/assets/icons/settings.svg" width="20" align="top"> 完整設定鍵說明參考（點擊展開 / 折疊）</b></summary>

<br>

| 設定鍵 | 預設值 | 說明 |
|-----|---------|-------------|
| <img src="docs/assets/icons/folder.svg" width="20" align="top"> `output_dir` | `"Downloads"` | 下載作品儲存的資料夾路徑 |
| <img src="docs/assets/icons/zap.svg" width="20" align="top"> `max_concurrent` | `3` | 並行檔案下載數量 (1–20) |
| <img src="docs/assets/icons/globe.svg" width="20" align="top"> `proxy` | `null` | HTTP 或 SOCKS5 代理 URL。注意：SOCKS 代理需要 `aiohttp_socks` |
| <img src="docs/assets/icons/link.svg" width="20" align="top"> `mirror` | auto | API 鏡像 URL — 啟動時自動測速選擇 |
| <img src="docs/assets/icons/music.svg" width="20" align="top"> `tag_audio` | `true` | 將中繼資料標籤寫入 MP3 / FLAC / OGG 檔案 |
| <img src="docs/assets/icons/folder-open.svg" width="20" align="top"> `sort_files` | `false` | 按檔案類型分類到 `Audio/`, `Images/`, `Text/` 子目錄 |
| <img src="docs/assets/icons/tag.svg" width="20" align="top"> `dir_template` | `"{rj_id} {title}"` | 儲存資料夾名稱範本 |
| <img src="docs/assets/icons/clock.svg" width="20" align="top"> `timeout` | `60` | HTTP 請求超時時間（秒） |
| <img src="docs/assets/icons/shield.svg" width="20" align="top"> `dns` | `"1.1.1.1"` | DNS 伺服器 — 使用 `1.1.1.1` 或 `8.8.8.8` 繞過電信業者 DNS 封鎖 |
| <img src="docs/assets/icons/signal.svg" width="20" align="top"> `bandwidth_limit_mbps` | `0.0` | 全域限速 (MB/s) — `0` 表示不限速 |
| <img src="docs/assets/icons/music.svg" width="20" align="top"> `create_playlist` | `true` | 下載完成後自動生成 `.m3u` 播放清單檔案 |
| <img src="docs/assets/icons/globe.svg" width="20" align="top"> `audio_language_priority` | `["ja-jp","en-us","zh-cn"]` | 音訊版本的語言偏好選項 |
| <img src="docs/assets/icons/tag.svg" width="20" align="top"> `tag_language_priority` | `["en-us"]` | 搜尋結果中標籤顯示的語言偏好選項 |
| <img src="docs/assets/icons/sliders.svg" width="20" align="top"> `format_priority` | `["flac","wav","mp3",…]` | 當包含多種格式版本時的首選格式順序 |
| <img src="docs/assets/icons/puzzle.svg" width="20" align="top"> `segmented_download_threshold_mb` | `50` | 觸發多執行緒分區下載的檔案大小閾值 (MB) |
| <img src="docs/assets/icons/zap.svg" width="20" align="top"> `segmented_download_chunks` | `4` | 分段下載時的並行分區連線數 |
| <img src="docs/assets/icons/package.svg" width="20" align="top"> `auto_extract_archives` | `true` | 下載後自動解壓 `.zip`、`.rar` 和 `.7z` 壓縮檔 |
| <img src="docs/assets/icons/clock.svg" width="20" align="top"> `throttle_enabled` | `false` | 啟用基於定時活躍時段的速度限制 |
| <img src="docs/assets/icons/clock.svg" width="20" align="top"> `throttle_active_hours` | `"09:00-18:00"` | 限速生效的活躍時間段 (HH:MM-HH:MM) |
| <img src="docs/assets/icons/trending-down.svg" width="20" align="top"> `throttle_limit_mbps` | `2.0` | 活躍時段內的速度限制上限 (MB/s) |
| <img src="docs/assets/icons/sliders.svg" width="20" align="top"> `auto_transcode_enabled` | `false` | 下載完成後自動對無損音訊進行轉碼 |
| <img src="docs/assets/icons/music.svg" width="20" align="top"> `transcode_format` | `"mp3"` | 音訊轉碼器的目標格式 (`mp3`, `aac`, `flac`, `wav`) |
| <img src="docs/assets/icons/sliders.svg" width="20" align="top"> `transcode_bitrate` | `"320k"` | 有損音訊轉碼的目標位元率 |
| <img src="docs/assets/icons/volume-2.svg" width="20" align="top"> `normalize_loudness` | `true` | 啟用 EBU R128 響度標準化 |
| <img src="docs/assets/icons/target.svg" width="20" align="top"> `target_lufs` | `-16.0` | 響度標準化的目標 LUFS 值為 -16.0 |
| <img src="docs/assets/icons/trash-2.svg" width="20" align="top"> `delete_original_after_transcode` | `false` | 轉碼成功後刪除原始 WAV/FLAC 檔案 |
| <img src="docs/assets/icons/clock.svg" width="20" align="top"> `last_update_check` | `0.0` | 自動管理 — 上次 GitHub 更新檢查的時間戳記 |

</details>

### `dir_template` 範例

| 範本 | 生成的資料夾名稱 |
|----------|--------------------|
| `"{rj_id} {title}"` | `RJ01234567 作品標題` |
| `"{circle} - {title}"` | `社團名稱 - 作品標題` |
| `"{year}/{circle}/{title}"` | `2024/社團名稱/作品標題` |

### 語言偏好選項有效值

| 值 | 語言 |
|-------|----------|
| `ja-jp` | 日語 |
| `en-us` | 英語 |
| `zh-cn` | 中文 (簡體) |

---

## <img src="docs/assets/icons/archive.svg" width="20" align="top"> 資料與檔案

應用程式在根目錄維護了幾個有狀態的檔案。在進行自我更新或重大版本升級之前，建議備份 `config.json` 和 `history.db`。

- `config.json` — 設定檔（參見 [設定](#️-設定)）。
- `history.db` — 追蹤下載歷史、佇列、收藏和搜尋歷史的 SQLite 資料庫檔案。這是一個標準的 SQLite 檔案，可以直接檢視或備份。程式內也提供了資料庫修復工具（參見 [系統工具](#8-system-utilities) 中的 **資料庫修復與優化**）。
- `singularity.log` — 應用程式執行日誌。預設記錄 INFO、WARNING 和 ERROR 級別日誌。使用 `--verbose` 參數可以記錄 DEBUG 調試輸出（參見 [疑難排解](#-疑難排解)）。

---

## <img src="docs/assets/icons/folder.svg" width="20" align="top"> 專案結構

```
asmr.one-downloader/
│
├── main.py                    # 主 CLI 程式入口
├── asmr                       # Linux/macOS 啟動腳本
├── asmr.bat                   # Windows CMD 啟動腳本
├── asmr.ps1                   # Windows PowerShell 啟動腳本
├── setup.bat                  # 依賴安裝腳本
├── verify.py                  # 系統完整性自動化測試套件
├── requirements.txt           # Python 依賴包清單
├── config.json                # 使用者設定檔
├── history.db                 # SQLite 資料庫與佇列
├── singularity.log            # 程式執行日誌檔案
│
└── main/
    ├── app.py                 # UI 與互動式選單邏輯
    ├── orchestrator.py        # 核心下載引擎
    ├── network.py             # HTTP 用戶端與 DNS 解析器
    ├── db.py                  # SQLite 資料庫管理器
    ├── config.py              # 設定管理器
    ├── models.py              # 資料結構與模型
    ├── player.py              # CLI 終端音訊播放器
    ├── library.py             # 庫審查與同步工具
    ├── audio.py               # 音訊及 LRC 歌詞標籤寫入
    ├── constants.py           # 系統常量與鏡像清單
    └── transcoder/
        ├── __init__.py        # 轉碼包初始化
        ├── ffmpeg_engine.py   # FFmpeg 封裝與 R128 引擎
        └── processor.py       # 音訊與封面圖轉碼器
```

---

## <img src="docs/assets/icons/help-circle.svg" width="20" align="top"> 常見問題與已知限制

- **區域封鎖**：ASMR.ONE 積極封鎖了東亞地區以外的連線。如果遇到連線超時或鏡像測試失敗，必須使用代理或 VPN（推薦 Cloudflare WARP）。
- **斷點續傳限制**：斷點續傳依賴於 ASMR.ONE 伺服器支援的 HTTP `Range` 請求。雖然機制穩定，但如果本地分區損壞，會自動重新從該分段開始下載。
- **格式去重**：下載包含多種音訊格式（如同時有 WAV 和 MP3）的作品時，下載器會自動根據設定的 `format_priority` 格式優先順序跳過低優先順序的格式，以節省磁碟空間和頻寬。

---

## <img src="docs/assets/icons/search.svg" width="20" align="top"> 疑難排解

### "All API mirrors are unreachable" (所有 API 鏡像均不可達) 或連線錯誤
**ASMR.ONE 在東亞地區（日本、中國等）以外積極實施區域封鎖。**
如果啟動時的鏡像測試失敗，說明您的連線被封鎖了。請使用 **Cloudflare WARP**：

1. 從 [https://one.one.one.one/](https://one.one.one.one/) 下載安裝
2. 打開 WARP 設定 → 選擇 **Traffic and DNS (UDP)**
3. 開啟連線並重新啟動下載器。

或者在 `config.json` 中設定 `proxy` 代理欄位（例如 `"http://user:pass@ip:port"`）。

### FFmpeg 引擎與響度標準化問題
- **需要系統 FFmpeg**：EBU R128 響度標準化和音訊轉碼功能要求系統中已安裝 `ffmpeg` 並設定在環境變數 `PATH` 中。
- **Windows**：可以透過 `winget install FFmpeg` 安裝，或從 [ffmpeg.org](https://ffmpeg.org/download.html) 下載並將其 `bin` 目錄新增到 PATH。
- **Linux**：使用 `sudo apt install ffmpeg` 或 `sudo dnf install ffmpeg` 安裝。
- **macOS**：使用 `brew install ffmpeg` 安装。

### CLI 媒體播放器與音訊輸出 (`pygame-ce`)
- 如果 CLI 媒體播放器無法播放聲音，請檢查系統音訊輸出裝置是否正常工作且未靜音。
- `pygame-ce` 會自動初始化預設音訊混音器。如果未檢測到音訊裝置，選擇選項 `[10]` 時將輸出警告提示。

### 壓縮檔提取 (.rar, .7z) 支援
- `.zip` 解壓使用 Python 標準庫，原生支援。
- `.7z` 和 `.rar` 自動解壓需要 `py7zr` 和 `rarfile` 依賴包（透過 `pip install -r requirements.txt` 安裝）。對於 `.rar` 壓縮檔，系統還需安裝有 `unrar` 或 `bsdtar`。

### 下載反覆卡住或頻繁超時
- 增加 `config.json` 中的 `timeout` 超時數值（例如 `120`）
- 將 `max_concurrent` 並行數調小至 `1` 或 `2`
- 嘗試更換 DNS 或開啟代理

### 標籤顯示語言不正確
在 `config.json` 中設定 `tag_language_priority` 為您偏好的語言：
```json
"tag_language_priority": ["en-us"]          // 僅英語
"tag_language_priority": ["ja-jp", "en-us"] // 日語，回退為英語
```

### 恢復下載時進度條百分比顯示不對
這是一個已知介面顯示問題。下載依然是從正確的位元組偏移量處正常斷點續傳的 — 隨著資料傳入，進度顯示自然會自我修正。

### `singularity.log` 日誌資訊過多
預設情況下僅記錄 `INFO`、`WARNING` 和 `ERROR` 級別日誌。使用 `--verbose` 參數會開啟 `DEBUG` 輸出（記錄每個 HTTP 請求、位元組偏移、重試次數等）。僅在進行故障排查時建議開啟 `--verbose`。

### 啟動時彈出 "Fatal error" 致命錯誤提示
檢視專案根目錄下的 `singularity.log` 獲取完整的錯誤堆疊追蹤，或執行 `./asmr --check-code` 執行自動化測試套件。

---

## <img src="docs/assets/icons/handshake.svg" width="20" align="top"> 貢獻

非常歡迎提交 Issue 和 Pull Request！

- 提交 Bug 報告（`bug_report.yml`）或功能請求（`feature_request.yml`）前請查閱 Issue 範本。
- Pull Request 請遵循現有的 PR 範本規範。
- 在提交 PR 前，請執行以下命令確保本地通過了自動化完整性測試：

  ```bash
  python verify.py
  ```

---

## <img src="docs/assets/icons/alert-triangle.svg" width="20" align="top"> 免責聲明

- 本工具僅供個人學習使用，以及存取使用者已合法取得權限的內容。
- 使用者有責任遵守 ASMR.ONE 的服務條款及所在國家/地區的法律條規。
- 本專案與 ASMR.ONE 官方或其收錄的社團/創作者無關。
- 嚴禁重新分發下載的付費內容。本工具不得用於繞過付費購買。

---

## <img src="docs/assets/icons/heart.svg" width="20" align="top"> 致謝

- **[ASMR.ONE](https://asmr.one/)** — 本工具互動的平台。
- **[FFmpeg](https://ffmpeg.org/)** — 用於音訊轉碼和 EBU R128 響度標準化。
- 關鍵第三方 Python 庫：`rich`, `pygame-ce`, `mutagen`, `py7zr`, `rarfile`, `aiohttp`。

---

## <img src="docs/assets/icons/file-text.svg" width="20" align="top"> 授權條款

MIT License — 詳見 [LICENSE](LICENSE) 檔案。

*Created by [Takoyune](https://github.com/takoyune)*
