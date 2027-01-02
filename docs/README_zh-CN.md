<div align="center">
  <h1>ASMR.ONE 下载器</h1>
  <p><strong>面向 <a href="https://asmr.one">ASMR.ONE</a> 的本地优先 Web 工作站与异步 CLI/TUI 下载器 — 支持断点续传、多语言与自动更新。</strong></p>

  [![Version](https://img.shields.io/badge/version-2.0.10-blueviolet.svg?style=for-the-badge)](https://github.com/takoyune/asmr.one-downloader/releases)
  [![Python](https://img.shields.io/badge/python-3.10+-blue.svg?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
  [![License](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](../LICENSE)
  [![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20Linux%20%7C%20macOS-lightgrey.svg?style=for-the-badge)](#运行环境)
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

## 界面预览

| 发现页与查询构建器 | 下载管理与实时队列 |
|:---:|:---:|
| ![ASMR.ONE Discover & Query Composer](screenshots/web-discover.png) | ![ASMR.ONE Download & Queue](screenshots/web-download.png) |

| 工具与音频处理 | Translate Web 桥接与设置 |
|:---:|:---:|
| ![ASMR.ONE Tools & Transcoder](screenshots/web-tools.png) | ![Translate Web Extension & Settings](screenshots/web-extension.png) |

---

## 核心功能

- **Web 工作站（`FastAPI` + `React` + `SQLite`）** — 浏览目录、WebSocket 实时进度、管理本地媒体库、同步歌词（`.lrc`/`.vtt`/`.srt`）网页播放，并可从播放栏直接返回当前作品详情。
- **查询构建器与 4 语言界面** — 一键切换 `EN` / `日本語` / `简体中文` / `繁體中文`。可视化拼接 `$tagw:`、`$va:`、`$circle:`、`$rate:`、`$age:` 与 `$-...$` 排除条件，支持 **全部 / 全年龄 (SFW) / R15 / R18** 快捷筛选，悬停标签可查看对应语言的简短说明。
- **DLsite 商店元数据增强** — 自动获取 `RJ` / `VJ` / `BJ` 作品（支持直接粘贴 DLsite 链接）的官方标题、系列、价格/折扣、简介与预览图集。
- **本地库管理与在线对比** — 支持未听 / 在听 / 已听状态与断点续播，可直接将本地文件夹与在线文件树对比补漏，支持多选批量删除与已有文件夹自动导入。
- **高速断点续传引擎** — 基于 `aiohttp` 异步下载与 HTTP `Range` 续传，支持 `aria2c` 加速（Windows 静默运行）、镜像测速、格式优先级去重、限速与压缩包自动解压（`.zip`/`.rar`/`.7z`）。
- **音频处理与终端界面** — 支持可选 FFmpeg 转码与 EBU R128 响度标准化（`-16 LUFS`）、`mutagen` 标签写入，以及交互式 CLI / Textual TUI（`./asmr`）。
- **Translate Web 浏览器桥接** — 可选 Chrome 扩展用于整页与单作品翻译（[`EXTENSION_BRIDGE.md`](EXTENSION_BRIDGE.md)）。

---

## 运行环境

- **Python 3.10+** — [python.org](https://www.python.org/downloads/)
- **Git**（可选，用于克隆与更新）
- **可选工具：** `aria2c`（多线程加速）、`ffmpeg`（转码与响度标准化）、`unrar`/`bsdtar`（`.rar` 解压）

---

## 快速开始

### 1. 选择安装包（Releases）

| 安装包 | 包含内容 | 适用场景 |
|---|---|---|
| **`asmr-one-downloader-*-web.zip`** | Web 工作站（预构建 `web/dist`）+ CLI/TUI | 大多数用户（浏览器界面、播放器与下载） |
| **`cli-only-*.zip`** | 仅 CLI/TUI（不含 `server/` 与 `web/`） | 轻量终端专用或无头服务器 |

从 [GitHub Releases](https://github.com/takoyune/asmr.one-downloader/releases) 下载对应 ZIP 并解压，或直接克隆仓库（完整 Web + CLI 源码）：

```bash
git clone https://github.com/takoyune/asmr.one-downloader.git
cd asmr.one-downloader
```

> `update.bat` / `python main.py update` 会自动识别当前版本类型，并拉取对应的 `-web.zip` 或 `cli-only-*.zip`。

### 2. 安装依赖

- **Windows：**
  ```bat
  setup.bat
  ```
- **Linux / macOS：**
  ```bash
  chmod +x setup.sh launch-web.sh asmr
  ./setup.sh
  ```
- **手动安装（Windows PowerShell）：**
  ```powershell
  python -m venv venv
  .\venv\Scripts\python.exe -m pip install -r requirements.txt
  .\venv\Scripts\python.exe -m pip install -r requirements-optional.txt  # Web UI (fastapi, uvicorn) + 可选工具
  ```
- **手动安装（Linux / macOS）：**
  ```bash
  python3 -m venv venv
  ./venv/bin/python -m pip install -r requirements.txt
  ./venv/bin/python -m pip install -r requirements-optional.txt  # Web UI (fastapi, uvicorn) + 可选工具
  ```

### 3. 启动

- **Web 工作站（推荐）：**
  - Windows：双击 **`launch-web.bat`**
  - Linux / macOS：**`./launch-web.sh`**
  - 通用：**`python main.py web`**（访问 `http://127.0.0.1:8000`）
  - *提示：* 若通过 `git clone` 获取源码，请先执行一次 `cd web && npm ci && npm run build` 构建 `web/dist/`。
- **终端 / TUI：**
  - `./asmr`（交互菜单），Windows CMD 可使用 `asmr.bat`。

### 4. 更新

- **Windows：** 双击 **`update.bat`**（自动备份 `config.json` 与 `history.db` 至 `.update_backup\`）。
- **通用：**
  ```bash
  python main.py update --check
  python main.py update --yes
  ```

---

## 常用 CLI 命令

```bash
./asmr download RJ01234567          # 直接下载指定作品
./asmr download -b queue.txt        # 从文本文件批量下载
./asmr search --tag "耳かき 睡眠"    # 按标签在线搜索
./asmr search --va "本渡楓"          # 按声优在线搜索
./asmr player RJ01234567            # 启动终端播放器
./asmr export library.csv           # 导出媒体库为 CSV
./asmr test                         # 测试 API 镜像延迟
./asmr --check-code                 # 运行校验测试
```

---

## 配置与数据

以下文件位于项目根目录（已加入 `.gitignore`）：

| 文件 | 说明 |
|---|---|
| `config.json` | 配置文件（可从 `config.example.json` 复制或由程序自动生成） |
| `history.db` | 保存媒体库、队列、收藏与播放进度的 SQLite 数据库 |
| `singularity.log` | 运行日志（`--verbose` 开启调试级别） |

常用配置项（可在 **设置** 或 `config.json` 中修改）：
- `output_dir`, `dir_template`, `sort_files` — 输出路径与目录结构
- `max_concurrent`, `bandwidth_limit_mbps`, `use_aria2` — 并发数与限速
- `audio_language_priority`, `tag_language_priority`, `format_priority` — 语言与格式优先级
- `proxy`, `mirror`, `dns`, `timeout` — 网络与镜像设置
- `auto_transcode_enabled`, `normalize_loudness`, `target_lufs` — 下载后音频处理

---

## 故障排查

- **镜像超时或无法连接：** 可达性取决于本地网络与运营商。请在 **设置** 或通过 `./asmr test` 切换镜像，或更换 DNS（`1.1.1.1` / `8.8.8.8`）、配置 `proxy`（HTTP/SOCKS5 或 Cloudflare WARP）。
- **未检测到 Aria2 / FFmpeg：** 安装并加入系统 `PATH`。缺少 `aria2c` 时会自动回退到内置 `aiohttp` 下载引擎。
- **终端播放器无声：** 请确认系统默认音频输出设备已启用。
- **启动报错：** 查看 `singularity.log` 或运行 `python verify.py`。

---

## 更多文档

- [`CHANGELOG.md`](../CHANGELOG.md) — 完整更新日志（含 `v2.0.8` 及历史版本）
- [`docs/WHATS_NEW_V2.0.md`](WHATS_NEW_V2.0.md) — v2.0 指南与查询语法速查
- [`docs/EXTENSION_BRIDGE.md`](EXTENSION_BRIDGE.md) — Translate Web 浏览器扩展说明

---

## 参与贡献

欢迎提交 Issue 与 PR，提交 PR 前请先运行 `python verify.py`。

## 免责声明

本工具仅用于个人访问已合法获取的内容。请遵守 ASMR.ONE 服务条款与当地法律法规。本项目与 ASMR.ONE 及任何创作者无关联。

## 许可证

MIT License — 详见 [LICENSE](../LICENSE)。Created by [Takoyune](https://github.com/takoyune).
