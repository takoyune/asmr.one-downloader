<div align="center">
  <h1>🎙️ ASMR.ONE 下載器</h1>
  <p><strong>一個基於終端的 <a href="https://asmr.one">ASMR.ONE</a> 非同步下載器 — 持久化、支援斷點續傳、頻寬限速且完全支援腳本化。</strong></p>

  ![Version](https://img.shields.io/badge/version-1.4.01082036-blueviolet.svg?style=for-the-badge)
  ![Python](https://img.shields.io/badge/python-3.10+-blue.svg?style=for-the-badge&logo=python&logoColor=white)
  ![License](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)
  ![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20Linux%20%7C%20macOS-lightgrey.svg?style=for-the-badge)
</div>

<p align="center">
  <a href="README.md">English</a> •
  <a href="README_ja.md">日本語</a> •
  <a href="README_zh-CN.md">简体中文</a> •
  <a href="README_zh-TW.md">繁體中文</a> •
  <a href="README_ko.md">한국어</a>
</p>

---

## 📋 目錄

<div align="center">

| | | |
|:---:|:---:|:---:|
| [✨ 特性](#-特性) | [📦 需求](#-需求) | [🚀 安裝](#-安裝) |
| [▶️ 執行程式](#️-執行程式) | [🖥️ 互動式選單](#️-使用--互動式選單) | [🔧 CLI參數](#-使用--cli參數) |
| [⚙️ 設定](#️-設定) | [📁 專案結構](#-專案結構) | [🔍 疑難排解](#-疑難排解) |

</div>

---

## 🆕 v1.4.01082036 更新說明 (媒體生態系統與音訊處理升級)

這次里程碑式的更新將下載器轉變為一個成熟的媒體生態系統，引入了進階 FFmpeg 音訊處理、智慧庫管理、多執行緒下載以及內建終端媒體播放器。

### 🎧 音訊處理 & FFmpeg 引擎
- **EBU R128 響度標準化** — 自動將音軌標準化為 -16 LUFS 目標響度，以防止不同作品之間出現震耳欲聾的音量跳躍。
- **自動轉碼器** — 無損格式 (WAV/FLAC) 可以在下載後自動轉碼為節省空間的 MP3 320k 格式。
- **同步 LRC 歌詞嵌入** — 自動解析 `.lrc` 字幕檔案，並將其作為同步的 `USLT` / `LYRICS` ID3 標籤嵌入到音訊檔案中。
- **封面藝術轉碼器** — WebP 和 AVIF 封面圖像會自動轉碼為普遍支援的 JPG 格式。

### 📚 進階庫管理
- **庫健康審查器** — 將實體磁碟與 SQLite 資料庫進行掃描比對，即時檢測遺失的資料夾、損壞的 0 位元組音軌或重複路徑。
- **自動匯入掃描器** — 將應用程式指向您現有的 ASMR 庫目錄。它將掃描 RJ 代碼，獲取官方 ASMR.ONE 中繼資料，並自動將其註冊到資料庫中。
- **智慧播放清單生成器** — 使用基於 SQL 的標籤或聲優過濾器，即時產生標準的 `.m3u` 播放清單。

### 🚀 新一代下載引擎
- **分段多執行緒** — 大於 5MB 的檔案會自動分割為多個並行 HTTP 區塊請求，大幅提升下載速度。
- **活躍時段頻寬限速** — 根據一天中的時間配置不同的下載速度上限（例如，在工作時間限制為 2MB/s，夜間無限制）。
- **壓縮檔自動提取** — 下載的 `.zip`、`.rar` 和 `.7z` 壓縮檔會自動提取並扁平化到作品根資料夾中。

### 🎶 內建 CLI 媒體播放器
- **終端音訊播放器** — 使用由 `pygame-ce` 驅動的全新互動式終端播放器，直接在命令列收聽下載的作品。

---

## 🔒 歷史重大更新

<details>
<summary><strong>v1.3.22072026 (搜尋與語言全面大改)</strong></summary>

一次重大的體驗升級，專注於更智慧的線上搜尋、與官方網站一致的標籤過濾以及完整的多語言標籤/音訊語言設定。

### 🔍 線上搜尋 — 全面重構
- **互動式搜尋子選單** — 選項 `[3] Search ASMR.ONE Online` 開啟一個用於關鍵字、標籤、聲優和社團的專用子選單。
- **結果表格新增標籤列** — 搜尋結果現在包含一個 **標籤** 列。

### 🏷️ 官方網站標籤語法
- 標籤搜尋現在使用與 ASMR.ONE 網站完全相同的過濾格式： **`$tagw:TAG$`**

### 🌐 雙語言優先順序設定
- 獨立的 `audio_language_priority` 和 `tag_language_priority` (例如：`["ja-jp", "en-us"]`)。

</details>

<details>
<summary><strong>v1.2.07072026 (庫與佇列穩定性)</strong></summary>

### 🗄️ 下載引擎
- 具有可配置並行數的 **非同步並行下載** (預設：3個並行檔案)
- 使用 HTTP `Range` 請求標頭的 **斷點續傳支援** — `.tmp` 檔案在會話之間保留
- 每個檔案的 **3次重試迴圈**，並記錄每次失敗原因 (HTTP 狀態碼，例外類型)
- 透過設定檔中的 `bandwidth_limit_mbps` 實現 **權杖桶頻寬限速**
- **啟動時鏡像測速** — 並行 ping 所有鏡像，自動選擇最快的一個

### 📚 庫與佇列
- 追蹤每次完成下載的 **SQLite 庫** (`history.db`)
- **重複檢測** — 自動跳過已擁有的作品
- **持久化佇列** — 即使中斷也能保留；使用 `--resume` 恢復
- **格式優先順序去重** — 當同一音軌同時存在 WAV 和 MP3 時，僅下載首選格式

### 🖥️ CLI 與 UI
- **`--list`** — 列印完整的資料夾/檔案樹而不下載
- **`--dry-run`** — 模擬下載並顯示檔案大小
- **`--all`** — 跳過檔案選擇提示
- **`--batch`** — 載入包含作品代碼 (RJ/VJ) 的 `.txt` 檔案
- **會話報告** — 成功/失敗/跳過計數、經過的時間、平均速度
- 佇列完成時的 **Windows 提示音**

### 🎵 中繼資料與整理
- 透過 `mutagen` 加上 **音訊標籤** — MP3/FLAC/OGG 的標題、藝術家、專輯、封面
- 使用 `{rj_id}`, `{title}`, `{circle}`, `{year}` 的 `dir_template` 進行 **靈活的資料夾命名**
- 將檔案整理到 `Audio/`, `Images/`, `Text/` 子目錄的 **可選檔案分類**

</details>

---

## ✨ 特性

### 下載引擎
- **非同步並行下載** (基於 `asyncio` + `aiohttp`)。並行數可配置 (預設：3個並行檔案)。
- **斷點續傳支援** — 下載使用 HTTP `Range` 請求標頭。保留 `.tmp` 檔案，並在重新啟動時擴展。
- 每個檔案的 **3次重試迴圈**。故障與原因會被記錄，並顯示在會話報告中。
- **權杖桶頻寬限速** — 設定 `bandwidth_limit_mbps` 全域限制下載速度。`0` = 無限制。
- **啟動時鏡像測速** — 並行 ping 所有配置的 API 鏡像，自動選擇最快的鏡像。

### 庫與佇列
- **SQLite 庫** (`history.db`) 追蹤每次完成的下載：作品代碼，標題，本地路徑，檔案大小，日期。
- **重複檢測** — 在加入佇列前跳過已擁有的作品。
- **持久化佇列** — 下載佇列存在於資料庫中。中斷的會話重啟後仍然有效。使用 `--resume` 繼續。
- **格式優先順序去重** — 當作品包含多個格式版本時，僅下載首選格式。

### 線上搜尋
- **關鍵字 / 標題搜尋** — 搜尋 ASMR.ONE 並獲取帶編號的互動式結果表格。
- **標籤搜尋** — 使用官方 ASMR.ONE 網站語法 (`$tagw:TAG$`)，支援多個標籤。
- **聲優與社團搜尋** — 透過 CLI 參數或互動式子選單進行專用過濾。
- **自訂語法過濾** — 完全支援 `$rate:`, `$duration:`, `$tagw:` 等 ASMR.ONE 查詢運算子。
- **搜尋結果的標籤列** — 以您配置的語言 (日語，英語或中文) 顯示。

### CLI 與 UI
- **`--search`** — 從命令列進行線上搜尋。
- **`--tag`** — 使用官方網站語法進行標籤過濾搜尋。
- **`--list`** — 列印完整的資料夾/檔案樹而不下載。
- **`--dry-run`** — 模擬下載；顯示檔案和總大小，不寫入任何內容。
- **`--all`** — 跳過檔案選擇提示；下載全部。
- **`--batch`** — 載入包含作品代碼的 `.txt` 檔案。
- **會話報告** — 每個作業完成後：成功/失敗/跳過計數、經過的時間、平均速度。
- **Windows 提示音** — 完整佇列結束時播放系統聲音。

### 中繼資料與多語言支援
- **音訊標籤** (`mutagen`) — 寫入 MP3、FLAC 和 OGG 的標題、藝術家、專輯和封面。
- **靈活的資料夾命名** — 使用 `{rj_id}`, `{title}`, `{circle}`, `{year}` 可配置的 `dir_template`。
- **可選檔案分類** — 啟用 `sort_files` 可分類為 `Audio/`, `Images/`, `Text/`。
- **雙語言優先順序配置** — 分別控制音訊版本和標籤顯示的語言。

---

## 📦 需求

- **Python 3.10 或更高版本** — [python.org](https://www.python.org/downloads/)
- 支援 ANSI 顏色的終端機：
  - Windows：**Windows Terminal** (推薦)、VS Code 終端機或 PowerShell 7+
  - macOS/Linux：任何現代終端機模擬器
- **Git** (用於複製) — [git-scm.com](https://git-scm.com/)

Python 套件 (透過 `setup.bat` 或 `pip install -r requirements.txt` 自動安裝)：

| 套件 | 用途 |
|---------|---------|
| `aiohttp` | 用於下載和 API 呼叫的非同步 HTTP 用戶端 |
| `aiofiles` | 寫入下載區塊的非同步檔案 I/O |
| `aiodns` | 自訂 DNS 解析器 (繞過 ISP 級封鎖) |
| `rich` | 終端 UI — 進度條，表格，面板，顏色 |
| `mutagen` | 音訊中繼資料標籤 (MP3, FLAC, OGG) |
| `pydantic` | 配置驗證和模式執行 |
| `requests` | 同步 GitHub 更新檢查 |
| `packaging` | 解析版本字串進行更新對比 |
| `pygame-ce` | CLI 互動式媒體播放器音訊回放引擎 |
| `pillow` | 封面藝術轉碼器 (WebP/AVIF 轉 JPG) |
| `py7zr` | `.7z` 壓縮檔自動提取 |
| `rarfile` | `.rar` 壓縮檔自動提取 |

---

## 🚀 安裝

### 第一步 — 複製存放庫

```bash
git clone https://github.com/takoyune/asmr.one-downloader.git
cd asmr.one-downloader
```

或直接從 GitHub 下載 ZIP 壓縮檔並解壓到您選擇的資料夾中。

### 第二步 — 安裝依賴

**選項 A: 自動化 (Windows)**

```bat
setup.bat
```

只執行一次 — 建立虛擬環境並安裝所有依賴。以後啟動 `./asmr` 將自動使用該 venv。

**選項 B: 手動 (Windows / Linux / macOS)**

```bash
# (可選但推薦) 建立一個虛擬環境
python -m venv venv

# 啟動它
# Windows (PowerShell):
.\venv\Scripts\Activate.ps1
# Windows (CMD):
venv\Scripts\activate.bat
# macOS / Linux:
source venv/bin/activate

# 安裝依賴
pip install -r requirements.txt
```

### 第三步 — 驗證安裝

```bash
python main.py --version
```

---

## ▶️ 執行程式

### Windows

```powershell
./asmr              # 開啟互動式選單
./asmr RJ123456     # 直接下載
./asmr --help       # 所有可用的參數
```

> CMD 使用者: `asmr.bat` 用法相同。

### Linux / macOS

```bash
chmod +x asmr       # 複製後的一次性操作

./asmr              # 開啟互動式選單
./asmr RJ123456     # 直接下載
./asmr --list RJ123456      # 預覽檔案樹
./asmr --dry-run RJ123456   # 模擬下載
./asmr --help               # 所有可用的參數
```

---

## 🖥️ 使用 — 互動式選單

不帶任何參數啟動 `./asmr`：

```
┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓
┃                    ASMR.ONE DOWNLOADER                        ┃
┃                       by Takoyune                             ┃
┃               https://github.com/takoyune                     ┃
┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ 📚 Library: 11 works ━┛

  [1] Download (Work Codes) [下載 (作品代碼)]
  [2] Batch Download from File [從檔案批次下載]
  [3] Search ASMR.ONE Online [線上搜尋 ASMR.ONE]
  ─────────────────────────
  [4] Library Browser [庫瀏覽器]
  [5] Queue Manager [佇列管理器]
  [6] Settings [設定]
  [7] Statistics Dashboard [統計儀表板]
  [8] System Utilities [系統實用工具]
  [9] ★ Favorites [最愛]
  [10] 🎵 Media Player [媒體播放器]
  [11] 📚 Library Tools [庫管理工具]
  [12] 🎛️ Audio Transcoder & Normalizer [音訊轉碼與標準化]
  ─────────────────────────
  [X] Exit [退出]
```

#### [1] Download (Work Codes)
輸入一個或多個作品代碼 (例如：`RJ123456 VJ01002074`)。程式獲取中繼資料，顯示完整的檔案樹，並讓您透過數字或範圍 (例如：`1 3-5 7`) 選擇特定檔案。留空則下載全部內容。

#### [2] Batch Download from File
輸入一個包含作品代碼 (RJ 或 VJ) 的 `.txt` 檔案的路徑，每行一個。所有代碼都將被驗證，與您的庫核對並進入佇列。

#### [3] Search ASMR.ONE Online
開啟具有專用模式的搜尋子選單：
```
[1] 通用關鍵字 / 標題搜尋
[2] 標籤搜尋 (例如：耳かき 睡眠 膝枕)
[3] 聲優 / CV 搜尋 (例如：本渡楓)
[4] 社團搜尋
[5] 自訂語法過濾 ($tagw:, $rate:, $duration:, 等等)
[6] 最近搜尋歷史
[B] 返回主選單
```

#### [4] Library Browser
按標題或社團名稱搜尋您的本地下載歷史記錄。開啟作品資料夾，切換最愛狀態 (`[F <code>]`)，或在內建播放器中播放 (`[P <code>]`)。

#### [5] Queue Manager
查看佇列中當前的所有項目 (待處理 / 活躍 / 錯誤狀態)。添加新代碼、變更優先順序、開始處理或清空佇列。

#### [6] Settings
互動式編輯所有設定選項，包括：
- 下載目錄、代理、鏡像、最大並行數、頻寬限制
- **定時頻寬限速** — 設定活躍時間段 (如 `09:00-18:00`) 與速度上限
- **分段下載閾值** — 將大檔案 (>50MB) 拆分為並行區塊下載
- **壓縮檔自動提取** — 開啟 `.zip`, `.rar`, `.7z` 自動提取
- **語言優先順序** — `audio_language_priority` 與 `tag_language_priority` (`ja-jp`, `en-us`, `zh-cn`)

#### [7] Statistics Dashboard
您的庫的概覽：作品總數、磁碟總大小、佇列長度、平均作品大小。

#### [8] System Utilities
- **預檢診斷 (Preflight Diagnostic)** — 檢查系統完整性與依賴項。
- **資料庫修復與優化** — `PRAGMA integrity_check` 與 `VACUUM`。
- **快取清理** — 清理 `.tmp` 分區和選擇狀態檔案。
- **網路鏡像測試** — 測試所有 API 鏡像並顯示全域狀態。
- **GitHub 發行說明與 Issue** — 查看最新的 GitHub Release 與 Open Issues。

#### [9] ★ Favorites [最愛]
快速存取最愛的作品列表。使用簡單索引重新加入佇列或管理最愛。

#### [10] 🎵 Media Player [媒體播放器]
基於 `pygame-ce` 的內建 CLI 終端音訊播放器：
- 完整播放控制 (`P` 播放/暫停, `N` 下曲, `B` 上曲, `S` 停止, `+`/`-` 音量)
- `F` 搜尋本地庫並直接載入音訊
- `O` 搜尋線上 ASMR.ONE 試聽流音訊並播放
- `L` 輸入 RJ 代碼載入本地作品資料夾

#### [11] 📚 Library Tools [庫管理工具]
- **線上中繼資料自動同步** — 更新本地作品的標籤、評分和 CV 資訊
- **庫健康審查器** — 掃描磁碟與資料庫，尋找遺失資料夾、0位元組音軌和重複路徑
- **產生智慧播放清單 (.m3u)** — 按關鍵字、最愛或評分篩選庫並產生 `.m3u`
- **本地儲存自動匯入掃描器** — 自動掃描現有 RJ 資料夾並註冊到資料庫

#### [12] 🎛️ Audio Transcoder & Normalizer [音訊轉碼與標準化]
- **作品資料夾批次轉碼** — 批次轉碼作品目錄至 MP3/AAC/FLAC/WAV
- **EBU R128 響度標準化** — 目標響度標準化 (預設 -16 LUFS)
- **單音軌轉碼** — 單個音訊檔案的快速轉換
- **轉碼器配置** — 切換下載後自動轉碼與預設碼率設定

---

## 🔧 使用 — CLI參數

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

| 參數 | 縮寫 | 說明 |
|------|-------|-------------|
| `work_codes` | — | 一個或多個要立即下載的作品代碼 (RJ 或 VJ) |
| `--batch FILE` | `-b` | 包含作品代碼的 `.txt` 檔案路徑 |
| `--search QUERY` | `-s` | 按關鍵字線上搜尋 ASMR.ONE |
| `--tag TAGS` | `-t` | 使用官方 `$tagw:TAG$` 語法的標籤搜尋 |
| `--va NAME` | — | 按聲優 / CV 名稱搜尋 |
| `--circle NAME` | — | 按社團名稱搜尋 |
| `--output DIR` | `-o` | 覆蓋下載儲存輸出目錄 |
| `--proxy URL` | — | 指定 HTTP 或 SOCKS5 代理 URL |
| `--all` | `-a` | 跳過檔案選擇提示；下載所有檔案 |
| `--list` | — | 列印完整音軌樹而不下載 |
| `--no-playlist` | — | 禁用自動產生 `.m3u` 播放清單 |
| `--export FILE` | — | 將庫匯出為 CSV 或 JSON |
| `--test` | — | 測試所有 API 鏡像並顯示詳細延遲 |
| `--dry-run` | — | 模擬下載；顯示檔案列表和總大小 |
| `--resume` | — | 恢復佇列中待處理的下載 |
| `--update` | `-u` | 從 GitHub 檢查並套用更新 |
| `--segmented-threshold MB` | — | 觸發分段下載的檔案大小閾值 (MB, 預設: 50) |
| `--segmented-chunks N` | — | 大檔案下載的並行分段數 (預設: 4) |
| `--auto-extract` | — | 開啟 `.zip`, `.rar`, `.7z` 壓縮檔自動提取 |
| `--no-auto-extract` | — | 禁用壓縮檔自動提取 |
| `--throttle-schedule HH:MM-HH:MM` | — | 頻寬限速的活躍時間段 (如 `09:00-18:00`) |
| `--throttle-limit MBPS` | — | 活躍時間段內的限速值 (MB/s) |
| `--player CODE_OR_PATH` | `-p` | 透過作品代碼或資料夾路徑啟動 CLI 媒體播放器 |
| `--transcode-format FORMAT` | — | 音訊轉碼的目標格式 (`mp3`, `aac`, `flac`, `wav`) |
| `--normalize` | — | 開啟 EBU R128 響度標準化 |
| `--lufs TARGET` | — | 響度標準化的目標 LUFS (預設: `-16.0`) |
| `--check-code` | — | 執行系統測試套件 (語法、匯入、資料庫與模組) |
| `--verbose` | — | 在 `singularity.log` 中啟用詳細的 DEBUG 日誌 |
| `--version` | `-v` | 顯示版本資訊並退出 |

### CLI 範例

```bash
# 直接下載作品
./asmr RJ01234567

# 指定作品代碼或資料夾啟動 CLI 媒體播放器
./asmr -p RJ01234567
./asmr -p "/path/to/ASMR_Folder"

# 多執行緒分段下載 (大於 20MB 的檔案拆分為 8 個分段)
./asmr --segmented-threshold 20 --segmented-chunks 8 RJ01234567

# 帶定時限速下載 (在 09:00 至 17:00 期間限制為 2.5 MB/s)
./asmr --throttle-schedule 09:00-17:00 --throttle-limit 2.5 RJ01234567

# 按標籤和聲優線上搜尋
./asmr --tag "耳かき 睡眠"
./asmr --va "本渡楓"

# 執行自動化系統完整性測試
./asmr --check-code
```

---

## ⚙️ 設定

第一次啟動時自動建立 `config.json`。直接編輯它或透過互動式選單中的 **[6] Settings** 進行編輯。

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

<details open>
<summary><b>⚙️ 配置參數詳細說明 (點擊展開 / 折疊)</b></summary>

<br>

| 鍵 | 預設值 | 說明 |
|-----|---------|-------------|
| 📁 `output_dir` | `"Downloads"` | 下載作品保存的位置 |
| ⚡ `max_concurrent` | `3` | 並行下載的檔案數 (1–20) |
| 🌐 `proxy` | `null` | HTTP 或 SOCKS5 代理 URL |
| 🔗 `mirror` | auto | API 鏡像 URL — 啟動時自動設定 |
| 🎵 `tag_audio` | `true` | 將中繼資料標籤寫入 MP3 / FLAC / OGG |
| 📂 `sort_files` | `false` | 整理到 `Audio/`, `Images/`, `Text/` 子資料夾 |
| 🏷️ `dir_template` | `"{rj_id} {title}"` | 資料夾名稱模板 |
| ⏱️ `timeout` | `60` | HTTP 請求超時 (秒) |
| 🛡️ `dns` | `"1.1.1.1"` | DNS 伺服器 — 使用 `1.1.1.1` 或 `8.8.8.8` 繞過 ISP 封鎖 |
| 📶 `bandwidth_limit_mbps` | `0.0` | 全局速度上限 (MB/s) — `0` = 無限制 |
| 🎵 `create_playlist` | `true` | 下載後生成 `.m3u` 播放清單檔案 |
| 🌍 `audio_language_priority` | `["ja-jp","en-us","zh-cn"]` | 音訊版本的首選語言 |
| 🏷️ `tag_language_priority` | `["en-us"]` | 搜尋結果中顯示標籤的語言 |
| 🎚️ `format_priority` | `["flac","wav","mp3",…]` | 當某音軌有多個版本時的首選格式 |
| 🧩 `segmented_download_threshold_mb` | `50` | 觸發多執行緒分段下載的檔案大小閾值 (MB) |
| ⚡ `segmented_download_chunks` | `4` | 分段下載時的並行分段連線數 |
| 📦 `auto_extract_archives` | `true` | 下載後自動解壓 `.zip`, `.rar`, `.7z` 壓縮檔 |
| ⏰ `throttle_enabled` | `false` | 啟用基於定時調度的活躍時段頻寬限速 |
| 🕒 `throttle_active_hours` | `"09:00-18:00"` | 套用限速的活躍時間段 (HH:MM-HH:MM) |
| 📉 `throttle_limit_mbps` | `2.0` | 活躍時間段內的限制速度 (MB/s) |
| 🎛️ `auto_transcode_enabled` | `false` | 下載後自動轉碼無損音訊 |
| 🎵 `transcode_format` | `"mp3"` | 音訊轉碼的目標格式 (`mp3`, `aac`, `flac`, `wav`) |
| 🎚️ `transcode_bitrate` | `"320k"` | 有損音訊轉碼的目標碼率 |
| 🔊 `normalize_loudness` | `true` | 啟用 EBU R128 響度標準化 |
| 🎯 `target_lufs` | `-16.0` | 響度標準化的目標 LUFS |
| 🗑️ `delete_original_after_transcode` | `false` | 轉碼成功後刪除原始 WAV/FLAC 檔案 |
| 🕐 `last_update_check` | `0.0` | 自動管理 — 上次 GitHub 更新檢查的時間戳記 |

</details>

### `dir_template` 範例

| 模板 | 結果資料夾名 |
|----------|--------------------|
| `"{rj_id} {title}"` | `RJ01234567 Some Work Title` |
| `"{circle} - {title}"` | `SomeCircle - Some Work Title` |
| `"{year}/{circle}/{title}"` | `2024/SomeCircle/Some Work Title` |

### 語言優先順序的值

| 值 | 語言 |
|-------|----------|
| `ja-jp` | 日語 |
| `en-us` | 英語 |
| `zh-cn` | 簡體中文 |

---

## 📁 專案結構

```
asmr.one-downloader/
│
├── main.py                    # 主 CLI 入口點
├── asmr                       # Linux/macOS 啟動指令稿
├── asmr.bat                   # Windows CMD 啟動指令稿
├── asmr.ps1                   # Windows PowerShell 啟動指令稿
├── setup.bat                  # 依賴項安裝指令稿
├── verify.py                  # 系統測試與驗證套件
├── requirements.txt           # Python 依賴包清單
├── config.json                # 使用者設定檔
├── history.db                 # SQLite 資料庫與佇列
├── singularity.log            # 程式執行日誌
│
└── main/
    ├── app.py                 # UI 與互動選單
    ├── orchestrator.py        # 核心下載引擎
    ├── network.py             # HTTP 用戶端與 DNS
    ├── db.py                  # 資料庫管理器
    ├── config.py              # 配置管理器
    ├── models.py              # 資料結構與模型
    ├── player.py              # CLI 終端媒體播放器
    ├── library.py             # 庫審計與同步工具
    ├── audio.py               # 音訊與 LRC 歌詞標記
    ├── constants.py           # 常數與鏡像定義
    └── transcoder/
        ├── __init__.py        # 包初始化檔案
        ├── ffmpeg_engine.py   # FFmpeg 包裝與 R128
        └── processor.py       # 音訊與封面圖轉碼器
```

---

## 🔍 疑難排解

### "All API mirrors are unreachable" (所有API鏡像不可達) 或 連線錯誤
**ASMR.ONE 在東亞 (日本，中國等) 之外被主動限制區域。**
如果啟動時的鏡像測試失敗，您的連線可能已被封鎖。請使用 **Cloudflare WARP**：

1. 從 [https://one.one.one.one/](https://one.one.one.one/) 下載
2. 開啟 WARP 設定 → 選擇 **Traffic and DNS (UDP)**
3. 開啟連線，然後重啟下載器。

或在 `config.json` 中設定 `proxy` 欄位 (例如：`"http://user:pass@ip:port"`)。

### FFmpeg 引擎與響度標準化問題
- **需要系統 FFmpeg**：EBU R128 響度標準化與音訊轉碼需要安裝 `ffmpeg` 並將其新增至系統的 `PATH`。
- **Windows**：透過 `winget install FFmpeg` 安裝或從 [ffmpeg.org](https://ffmpeg.org/download.html) 下載並將 `bin` 新增至 PATH。
- **Linux**：透過 `sudo apt install ffmpeg` 或 `sudo dnf install ffmpeg` 安裝。
- **macOS**：透過 `brew install ffmpeg` 安裝。

### CLI 媒體播放器與音訊輸出 (`pygame-ce`)
- 如果 CLI 媒體播放器無法播放音訊，請檢查系統音訊輸出裝置是否活動且未靜音。
- `pygame-ce` 會自動初始化預設混音器。若未檢測到音訊裝置，選項 `[10]` 將輸出警告訊息。

### 壓縮檔解壓 (.rar, .7z) 支援
- `.zip` 解壓透過 Python 標準庫開箱即用。
- `.7z` 與 `.rar` 自動解壓需要 `py7zr` 和 `rarfile` 包 (透過 `pip install -r requirements.txt` 安裝)。對於 `.rar` 歸檔包，系統需存在 `unrar` 或 `bsdtar`。

### 下載反覆掛起或超時
- 增加 `config.json` 中的 `timeout` (例如：`120`)
- 減少 `max_concurrent` 至 `1` 或 `2`
- 嘗試更換 DNS 或啟用代理

### 標籤顯示語言錯誤
將 `config.json` 中的 `tag_language_priority` 設定為您首選的語言：
```json
"tag_language_priority": ["en-us"]          // 僅英語
"tag_language_priority": ["ja-jp", "en-us"] // 日語，失敗則回退到英語
```

### 恢復下載時進度條百分比起點錯誤
這是一個已知的顯示問題。下載實際上是從正確的位元組偏移量正確恢復的 — 隨著資料的流入，顯示會自動修正。

### `singularity.log` 噪音太大
預設情況下，僅記錄 `INFO`, `WARNING` 和 `ERROR` 訊息。`--verbose` 參數會加入 `DEBUG` 輸出 (每個 HTTP 請求，位元組偏移量，重試嘗試次數)。僅在積極除錯時使用 `--verbose`。

### 啟動時出現含糊訊息的 "Fatal error" (致命錯誤)
請檢查專案根目錄中的 `singularity.log` 以獲取完整的追蹤日誌，或執行 `./asmr --check-code` 執行自動化測試套件。

---

## 📝 授權條款

MIT 授權條款 — 詳見 [LICENSE](LICENSE)。

*由 [Takoyune](https://github.com/takoyune) 建立*
