<div align="center">
  <h1>ASMR.ONE 下載器</h1>
  <p><strong>專為 <a href="https://asmr.one">ASMR.ONE</a> 打造的本機優先 Web 工作站與非同步 CLI/TUI 下載器 — 支援斷點續傳、多語言與自動更新。</strong></p>

  [![Version](https://img.shields.io/badge/version-2.0.10-blueviolet.svg?style=for-the-badge)](https://github.com/takoyune/asmr.one-downloader/releases)
  [![Python](https://img.shields.io/badge/python-3.10+-blue.svg?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
  [![License](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](../LICENSE)
  [![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20Linux%20%7C%20macOS-lightgrey.svg?style=for-the-badge)](#執行環境)
  [![CI](https://github.com/takoyune/asmr.one-downloader/actions/workflows/ci.yml/badge.svg?style=for-the-badge)](https://github.com/takoyune/asmr.one-downloader/actions/workflows/ci.yml)

  <p>
    <a href="https://ko-fi.com/takoyune"><img src="assets/kofi-badge.svg" alt="Support on Ko-fi" height="36"></a>
    &nbsp;
    <a href="https://github.com/sponsors/takoyune"><img src="assets/github-sponsors-badge.svg" alt="Sponsor on GitHub" height="36"></a>
  </p>
</div>

<p align="center">
  <a href="../README.md">English</a> •
  <a href="README_ja.md">日本語</a> •
  <a href="README_zh-CN.md">简体中文</a> •
  <a href="README_zh-TW.md">繁體中文</a> •
  <a href="README_ko.md">한국어</a>
</p>

---

## 介面預覽

| 探索頁與查詢建構器 | 下載管理與即時佇列 |
|:---:|:---:|
| ![ASMR.ONE Discover & Query Composer](screenshots/web-discover.png) | ![ASMR.ONE Download & Queue](screenshots/web-download.png) |

| 工具與音訊處理 | Translate Web 橋接與設定 |
|:---:|:---:|
| ![ASMR.ONE Tools & Transcoder](screenshots/web-tools.png) | ![Translate Web Extension & Settings](screenshots/web-extension.png) |

---

## 核心功能

- **Web 工作站（`FastAPI` + `React` + `SQLite`）** — 瀏覽目錄、WebSocket 即時進度、管理本機媒體庫、同步歌詞（`.lrc`/`.vtt`/`.srt`）網頁播放，並可從播放列直接返回目前作品詳情。
- **查詢建構器與 4 語言介面** — 一鍵切換 `EN` / `日本語` / `简体中文` / `繁體中文`。視覺化組合 `$tagw:`、`$va:`、`$circle:`、`$rate:`、`$age:` 與 `$-...$` 排除條件，支援 **全部 / 全年齡 (SFW) / R15 / R18** 快速篩選，滑鼠懸停標籤可顯示對應語言的簡短說明。
- **DLsite 商店中繼資料增強** — 自動擷取 `RJ` / `VJ` / `BJ` 作品（支援直接貼上 DLsite 連結）的官方標題、系列、價格/折扣、簡介與預覽圖集。
- **本機庫管理與線上比對** — 支援未聽 / 聆聽中 / 已聽狀態與斷點續播，可直接將本機資料夾與線上檔案樹比對補齊缺漏檔案，並支援多選批次刪除與既有資料夾自動匯入。
- **高速斷點續傳引擎** — 基於 `aiohttp` 非同步下載與 HTTP `Range` 續傳，支援 `aria2c` 加速（Windows 靜默執行）、鏡像測速、格式優先級去重、限速與壓縮檔自動解壓（`.zip`/`.rar`/`.7z`）。
- **音訊處理與終端介面** — 支援選用 FFmpeg 轉檔與 EBU R128 響度標準化（`-16 LUFS`）、`mutagen` 標籤寫入，以及互動式 CLI / Textual TUI（`./asmr`）。
- **Translate Web 瀏覽器橋接** — 選用 Chrome 擴充功能進行整頁與單一作品翻譯（[`EXTENSION_BRIDGE.md`](EXTENSION_BRIDGE.md)）。

---

## 執行環境

- **Python 3.10+** — [python.org](https://www.python.org/downloads/)
- **Git**（選用，用於複製與更新）
- **選用工具：** `aria2c`（多執行緒加速）、`ffmpeg`（轉檔與響度標準化）、`unrar`/`bsdtar`（`.rar` 解壓）

---

## 快速開始

### 1. 選擇安裝包（Releases）

| 安裝包 | 包含內容 | 適用情境 |
|---|---|---|
| **`asmr-one-downloader-*-web.zip`** | Web 工作站（預建置 `web/dist`）+ CLI/TUI | 大多數使用者（瀏覽器介面、播放器與下載） |
| **`cli-only-*.zip`** | 僅 CLI/TUI（不含 `server/` 與 `web/`） | 輕量終端專用或無頭伺服器 |

從 [GitHub Releases](https://github.com/takoyune/asmr.one-downloader/releases) 下載對應 ZIP 並解壓縮，或直接複製儲存庫（完整 Web + CLI 原始碼）：

```bash
git clone https://github.com/takoyune/asmr.one-downloader.git
cd asmr.one-downloader
```

> `update.bat` / `python main.py update` 會自動辨識目前版本類型，並更新至對應的 `-web.zip` 或 `cli-only-*.zip`。

### 2. 安裝相依套件

- **Windows：**
  ```bat
  setup.bat
  ```
- **Linux / macOS：**
  ```bash
  chmod +x setup.sh launch-web.sh asmr
  ./setup.sh
  ```
- **手動安裝（Windows PowerShell）：**
  ```powershell
  python -m venv venv
  .\venv\Scripts\python.exe -m pip install -r requirements.txt
  .\venv\Scripts\python.exe -m pip install -r requirements-optional.txt  # Web UI (fastapi, uvicorn) + 選用工具
  ```
- **手動安裝（Linux / macOS）：**
  ```bash
  python3 -m venv venv
  ./venv/bin/python -m pip install -r requirements.txt
  ./venv/bin/python -m pip install -r requirements-optional.txt  # Web UI (fastapi, uvicorn) + 選用工具
  ```

### 3. 啟動

- **Web 工作站（推薦）：**
  - Windows：連按兩下 **`launch-web.bat`**
  - Linux / macOS：**`./launch-web.sh`**
  - 通用：**`python main.py web`**（開啟 `http://127.0.0.1:8000`）
  - *提示：* 若透過 `git clone` 取得原始碼，請先執行一次 `cd web && npm ci && npm run build` 建置 `web/dist/`。
- **終端機 / TUI：**
  - `./asmr`（互動選單），Windows CMD 可使用 `asmr.bat`。

### 4. 更新

- **Windows：** 連按兩下 **`update.bat`**（自動備份 `config.json` 與 `history.db` 至 `.update_backup\`）。
- **通用：**
  ```bash
  python main.py update --check
  python main.py update --yes
  ```

---

## 常用 CLI 指令

```bash
./asmr download RJ01234567          # 直接下載指定作品
./asmr download -b queue.txt        # 從文字檔批次下載
./asmr search --tag "耳かき 睡眠"    # 依標籤線上搜尋
./asmr search --va "本渡楓"          # 依聲優線上搜尋
./asmr player RJ01234567            # 啟動終端播放器
./asmr export library.csv           # 匯出媒體庫為 CSV
./asmr test                         # 測試 API 鏡像延遲
./asmr --check-code                 # 執行驗證測試
```

---

## 設定與資料

以下檔案位於專案根目錄（已加入 `.gitignore`）：

| 檔案 | 說明 |
|---|---|
| `config.json` | 設定檔（可從 `config.example.json` 複製或由程式自動建立） |
| `history.db` | 儲存媒體庫、佇列、最愛與播放進度的 SQLite 資料庫 |
| `singularity.log` | 執行日誌（`--verbose` 開啟除錯層級） |

常用設定項目（可在 **設定** 或 `config.json` 中調整）：
- `output_dir`, `dir_template`, `sort_files` — 輸出路徑與資料夾整理
- `max_concurrent`, `bandwidth_limit_mbps`, `use_aria2` — 並行數與限速
- `audio_language_priority`, `tag_language_priority`, `format_priority` — 語言與格式優先順序
- `proxy`, `mirror`, `dns`, `timeout` — 網路與鏡像設定
- `auto_transcode_enabled`, `normalize_loudness`, `target_lufs` — 下載後音訊處理

---

## 疑難排解

- **鏡像逾時或無法連線：** 連線狀況取決於本機網路與 ISP。請在 **設定** 或透過 `./asmr test` 切換鏡像，或更換 DNS（`1.1.1.1` / `8.8.8.8`）、設定 `proxy`（HTTP/SOCKS5 或 Cloudflare WARP）。
- **找不到 Aria2 / FFmpeg：** 安裝並加入系統 `PATH`。缺少 `aria2c` 時會自動退回內建 `aiohttp` 下載引擎。
- **終端播放器沒有聲音：** 請確認系統預設音訊輸出裝置已啟用。
- **啟動錯誤：** 查看 `singularity.log` 或執行 `python verify.py`。

---

## 更多文件

- [`CHANGELOG.md`](../CHANGELOG.md) — 完整更新記錄（含 `v2.0.8` 與歷來版本）
- [`docs/WHATS_NEW_V2.0.md`](WHATS_NEW_V2.0.md) — v2.0 指南與查詢語法速查
- [`docs/EXTENSION_BRIDGE.md`](EXTENSION_BRIDGE.md) — Translate Web 瀏覽器擴充功能說明

---

## 參與貢獻

歡迎提交 Issue 與 PR，送出 PR 前請先執行 `python verify.py`。

## 免責聲明

本工具僅供個人存取已合法取得的內容。請遵守 ASMR.ONE 服務條款與當地法規。本專案與 ASMR.ONE 及任何創作者無關。

## 授權

MIT License — 詳見 [LICENSE](../LICENSE)。Created by [Takoyune](https://github.com/takoyune).
