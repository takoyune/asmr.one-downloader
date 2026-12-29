<div align="center">
  <h1>🎙️ ASMR.ONE 下载器</h1>
  <p><strong>面向 <a href="https://asmr.one">ASMR.ONE</a> 的全栈 Web 工作台与异步终端下载器 — 持久化、可断点续传、四语界面与动态标签翻译、支持一键更新。</strong></p>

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

## <img src="docs/assets/icons/camera.svg" width="20" align="top"> 预览

> **v2.0.4 — 全栈 Web 工作台现已集成 DLsite 官方商店信息增强、四语界面与动态标签翻译、年龄分级快捷筛选及实时诊断日志！**

| Discover 与查询构建器 | 下载与实时队列 |
|:---:|:---:|
| ![ASMR.ONE Discover & Query Composer](docs/screenshots/web-discover.png) | ![ASMR.ONE Download & Queue](docs/screenshots/web-download.png) |

| 工具箱与音频处理 | Translate Web 浏览器扩展与偏好设置 |
|:---:|:---:|
| ![ASMR.ONE Tools & Transcoder](docs/screenshots/web-tools.png) | ![Translate Web Extension & Settings](docs/screenshots/web-extension.png) |

---

## <img src="docs/assets/icons/clipboard-list.svg" width="20" align="top"> 目录

<div align="center">

| | | |
|:---:|:---:|:---:|
| [<img src="docs/assets/icons/camera.svg" width="20" align="top"> 预览](#-预览) | [<img src="docs/assets/icons/sparkles.svg" width="20" align="top"> 重大更新 (v2.0.4)](#-重大更新-web-工作台正式发布-v204) | [<img src="docs/assets/icons/lock.svg" width="20" align="top"> 历史更新](#-历史重大更新) |
| [<img src="docs/assets/icons/sparkles.svg" width="20" align="top"> 特性](#-特性) | [<img src="docs/assets/icons/package.svg" width="20" align="top"> 要求](#-要求) | [<img src="docs/assets/icons/rocket.svg" width="20" align="top"> 安装](#-安装) |
| [<img src="docs/assets/icons/play.svg" width="20" align="top"> 运行应用](#-运行应用) | [<img src="docs/assets/icons/monitor.svg" width="20" align="top"> 交互菜单](#-使用--交互式菜单) | [<img src="docs/assets/icons/wrench.svg" width="20" align="top"> CLI 标志](#-使用--cli-标志) |
| [<img src="docs/assets/icons/settings.svg" width="20" align="top"> 配置](#-配置) | [<img src="docs/assets/icons/archive.svg" width="20" align="top"> 数据与文件](#-数据与文件) | [<img src="docs/assets/icons/folder.svg" width="20" align="top"> 项目结构](#-项目结构) |
| [<img src="docs/assets/icons/help-circle.svg" width="20" align="top"> 常见问题 / 已知限制](#-常见问题--已知限制) | [<img src="docs/assets/icons/search.svg" width="20" align="top"> 故障排除](#-故障排除) | [<img src="docs/assets/icons/handshake.svg" width="20" align="top"> 贡献](#-贡献) |
| [<img src="docs/assets/icons/alert-triangle.svg" width="20" align="top"> 免责声明](#-免责声明) | [<img src="docs/assets/icons/heart.svg" width="20" align="top"> 致谢](#-致谢) | [<img src="docs/assets/icons/file-text.svg" width="20" align="top"> 许可证](#-许可证) |

</div>

---

## <img src="docs/assets/icons/sparkles.svg" width="20" align="top"> 重大更新: Web 工作台正式发布 (`v2.0.4`)

**v2.0 系列正式将完整的全栈 Web 工作台（`FastAPI` + `React` + `TypeScript` + `SQLite`）带到 GitHub！** 运行 **`launch-web.bat`**（或 `python main.py web`）即可在 `http://127.0.0.1:8000` 打开桌面 Web 工作室，随时运行 **`update.bat`** 安全升级。

完整版本说明与查询语法参考请查看 **[`WHATS_NEW_V2.0.md`](WHATS_NEW_V2.0.md)** 和 **[`CHANGELOG.md`](CHANGELOG.md)**。

### <img src="docs/assets/icons/monitor.svg" width="20" align="top"> 全栈 Web 控制台亮点
- **Discover、媒体库与作品检查器 UI** — 浏览 ASMR.ONE 在线镜像、高分辨率封面灯箱大图预览、**已听 (Heard)** 标记、多目录选择入队、SQLite 级别 `未听 / 收听中 / 已听` 筛选、**继续收听**快捷栏、本地标签/声优/社团抽屉筛选、顶层 **`Root`** 总目录折叠树、同步 `.lrc`/`.vtt`/`.srt` 歌词以及单作品 **Last Used** 音轨版本记忆。
- **ASMR.ONE 查询构建器与多语标签** — 可视化拼接 `$tag:`、`$tagw:`、`$va:`、`$circle:`、`$rate:`、`$sell:`、`$duration:`、`$age:`、`$lang:`、`$price:` 与 `$-...$` 排除筛选，内置 **Search Recipes**、**社团 (`$circle:`)** 浏览及 110+ 条日/中/英对照标签解析。

### <img src="docs/assets/icons/globe.svg" width="20" align="top"> DLsite 商店增强、四语本地化与系统诊断 (`v2.0.4`)
- **DLsite 官方商店元数据 (`RJ` / `VJ` / `BJ`)** — 在作品检查器与下载预览卡片中展示 DLsite 官方本地化标题、系列、折扣售价、纯文本简介、样图灯箱画廊与官方直达链接（支持直接粘贴 `dlsite.com/.../product_id/...` 网址解析）。
- **四语界面、年龄分级快捷筛选与动态标签翻译（`EN` / `日本語` / `简体中文` / `繁體中文`）** — 在侧边栏或设置中一键切换全界面与标签语言，并在 Discover 筛选栏新增 **全部 / 全年龄 (SFW) / R15 / R18** 一键快捷切换。
- **Translate Web Chrome 扩展桥接** — 直接在 Web UI 中配置翻译引擎、切换仅翻译中日文、选择目标语言（`en` / `ja` / `zh-CN` / `zh-TW`）、直接下载 `Translate-Web.zip`，并执行整页或单作品翻译（[`docs/EXTENSION_BRIDGE.md`](docs/EXTENSION_BRIDGE.md)）。
- **应用内服务控制、版本更新列表与实时日志视图** — 支持重启/停止服务、在可滚动的主从版本列表中浏览最多 20 个发布版本说明、准确显示镜像 **UP / DOWN** 状态，并修复了 `singularity.log` 实时日志轮询自刷屏与过滤窗口问题。
- **Windows 一键自动更新** — 运行 **`update.bat`**（或 `python main.py update`），在将 `config.json` 与 `history.db` 备份至 `.update_backup\` 后安全更新至最新版。

---

## <img src="docs/assets/icons/lock.svg" width="20" align="top"> 历史重大更新

<details>
<summary><strong>v1.6.x (Web 工作台 UI 基础版本)</strong></summary>

引入 FastAPI + React/Tailwind Web 工作台 (`python main.py web`)、Discover / Library 视图、带 LRC 歌词抽屉的网页播放器以及 WebSocket 实时下载进度 (`WHATS_NEW_V1.6.md`)。
</details>

<details>
<summary><strong>v1.5.06082026 (TUI 与系统重构)</strong></summary>

此重大版本将传统的命令行菜单替换为由 `Textual` 驱动的美观、响应式的全屏终端用户界面 (TUI)，并升级了核心系统架构。

### <img src="docs/assets/icons/monitor.svg" width="20" align="top"> 终端 UI 重构
- **任务控制 TUI** — 批量处理现在会打开一个实时仪表板，其中包含队列管理、滚动事件流和实时 ASCII 火花线带宽图表。
- **搜索 TUI** — 在线搜索现在在全屏应用中进行，具有交互式搜索栏、模式选择器和带有分页的可滚动 ASMR.ONE 结果 `DataTable`。
- **媒体播放器 TUI** — 音频播放器被重构为一个带有播放列表 `Tree`、实时播放 `ProgressBar` 和动态状态栏的视觉界面。

### <img src="docs/assets/icons/zap.svg" width="20" align="top"> 系统与架构升级
- **Typer CLI** — 使用 `Typer` 替换 `argparse`，获得强大、严格且带有优美文档的子命令接口。
- **模糊搜索集成** — 添加 `rapidfuzz` 以实现容错的本地数据库查询。
- **企业级日志记录** — 将后台日志迁移至 `Loguru`，以便在 `singularity.log` 中记录强大的堆栈跟踪。
- **公平带宽整形** — 并发活动流现在在数学上平均分配全局带宽限制，防止下载速度不均匀。
</details>

<details>
<summary><strong>v1.4.01082036 (媒体生态与音频处理升级)</strong></summary>

将下载器转换为完整的媒体生态系统，引入高级 FFmpeg 音频处理、智能库管理、多线程下载和内置终端媒体播放器。

### <img src="docs/assets/icons/headphones.svg" width="20" align="top"> 音频处理与 FFmpeg 引擎
- **EBU R128 响度标准化** — 自动将音频轨道标准化为 -16 LUFS 目标响度，防止不同作品之间声音过大或过小。
- **自动转码器** — 无损格式 (WAV/FLAC) 可在下载后自动转码为节省空间的 MP3 320k。
- **同步 LRC 歌词嵌入** — 自动解析 `.lrc` 字幕文件并将其嵌入为音频文件内部同步的 `USLT` / `LYRICS` ID3 标签。
- **封面图转码器** — WebP 和 AVIF 封面图像会自动转码为通用支持的 JPG 格式。

### <img src="docs/assets/icons/library.svg" width="20" align="top"> 高级媒体库管理
- **媒体库健康审计器** — 将物理磁盘与 SQLite 数据库进行比对扫描，立即检测缺失文件夹、损坏的 0 字节轨道或重复路径。
- **自动导入扫描器** — 指定现有的 ASMR 库目录，自动扫描 RJ 码，获取官方 ASMR.ONE 元数据并注册到数据库中。
- **智能播放列表生成器** — 使用基于 SQL 的标签或声优过滤器即时生成标准 `.m3u` 播放列表。

### <img src="docs/assets/icons/rocket.svg" width="20" align="top"> 下一代下载引擎
- **分段多线程** — 大于 5MB 的文件会自动拆分为多个并发 HTTP 分块请求，大幅提升下载速度。
- **活跃时间段带宽限制** — 根据一天中的时间配置不同的下载速度上限（例如工作时间限制为 2MB/s，夜间不限速）。
- **归档自动解压** — 下载的 `.zip`、`.rar` 和 `.7z` 压缩包会自动解压并展开到根作品文件夹中。

### <img src="docs/assets/icons/music.svg" width="20" align="top"> 内置 CLI 媒体播放器
- **终端音频播放器** — 使用由 `pygame-ce` 驱动的新型交互式终端播放器，直接在命令行中收听下载的作品。
</details>

<details>
<summary><strong>v1.3.22072026 (搜索与语言重构)</strong></summary>

针对更智能的在线搜索、还原官方网站的标签过滤以及全多语言标签/音频语言配置进行了重大改进。

### <img src="docs/assets/icons/search.svg" width="20" align="top"> 在线搜索 — 全面重构
- **交互式搜索子菜单** — 选项 `[3] Search ASMR.ONE Online` 打开关键字、标签、声优和社团的专用子菜单。
- **结果表中的标签列** — 搜索结果现在包含 **标签** 列。

### <img src="docs/assets/icons/tag.svg" width="20" align="top"> 官方网站标签语法
- 标签搜索现在使用与 ASMR.ONE 网站完全相同的过滤器格式：**`$tagw:TAG$`**。

### <img src="docs/assets/icons/globe.svg" width="20" align="top"> 双语言优先级设置
- `audio_language_priority` 和 `tag_language_priority` (例如 `["ja-jp", "en-us"]`)。

</details>

<details>
<summary><strong>v1.2.07072026 (媒体库与队列稳定性)</strong></summary>

### <img src="docs/assets/icons/database.svg" width="20" align="top"> 下载引擎
- **异步并发下载**（默认：3 个并行文件）
- **断点续传**使用 HTTP `Range` 请求头 — `.tmp` 文件在会话间保留
- **3 次重试循环**（附带失败原因日志）
- **令牌桶带宽限制器** (`bandwidth_limit_mbps`)
- **启动时镜像测速** — 自动选择最快的镜像

### <img src="docs/assets/icons/library.svg" width="20" align="top"> 媒体库与队列
- **SQLite 数据库** (`history.db`) 跟踪每次完成的下载
- **重复检测** — 自动跳过已拥有的作品
- **持久化队列** — 重启后继续 (`--resume`)
- **格式优先级去重** — 当同一轨道存在 WAV 和 MP3 时，仅下载首选格式

### <img src="docs/assets/icons/monitor.svg" width="20" align="top"> CLI 与 UI
- **`--list`** — 仅打印文件树
- **`--dry-run`** — 模拟下载
- **`--all`** — 跳过文件选择提示
- **`--batch`** — 加载作品代码 `.txt` 文件
- **会话报告** — 成功/失败/跳过计数、耗时、平均速度
- **Windows 提示音**

### <img src="docs/assets/icons/music.svg" width="20" align="top"> 元数据与组织
- **`mutagen` 音频标签**
- **灵活的文件夹命名** (`dir_template`)
- **可选文件归类** (`Audio/`, `Images/`, `Text/` 子目录)

</details>

---

## <img src="docs/assets/icons/sparkles.svg" width="20" align="top"> 特性

### 下载引擎
- **`asyncio` + `aiohttp` 异步并发下载**。可配置并发数（默认：3 个并行文件）。
- **断点续传** — 下载使用 HTTP `Range` 请求头。会话之间保留 `.tmp` 文件，并在重启时继续下载。
- **3 次重试循环** — 记录失败原因并在会话报告中显示。
- **令牌桶带宽限制器** — 设置 `bandwidth_limit_mbps` 以限制全局下载速度。`0` = 不限制。
- **启动时镜像测速** — 并行 Ping 所有配置的 API 镜像，并自动选择最快的镜像。

### 媒体库与队列
- **SQLite 数据库** (`history.db`) 跟踪每个完成的下载：作品代码、标题、本地路径、文件大小、日期。
- **重复检测** — 已拥有的作品在入队前会被自动跳过。
- **持久化队列** — 下载队列保存在数据库中。中断的会话在重启后依然保留。使用 `--resume` 继续。
- **格式优先级去重** — 当作品包含多种格式版本时，仅下载首选格式。

### 在线搜索
- **关键字 / 标题搜索** — 搜索 ASMR.ONE 并获取带编号的交互式结果表。
- **标签搜索** — 使用官方 ASMR.ONE 网站语法 (`$tagw:TAG$`)，支持多个标签。
- **声优 & 社团搜索** — 通过 CLI 标志或交互式子菜单进行专用过滤。
- **自定义语法过滤器** — 完全支持 `$rate:`, `$duration:`, `$tagw:` 和其他 ASMR.ONE 查询运算符。
- **结果表中的标签列** — 按您配置的语言显示（日语、英语或中文）。

### CLI 与 UI
- **`--search`** — 从命令行进行在线搜索。
- **`--tag`** — 使用官方网站语法的标签过滤搜索。
- **`--list`** — 仅打印文件夹/文件树，不下载。
- **`--dry-run`** — 模拟下载；显示文件和总大小，不写入磁盘。
- **`--all`** — 跳过文件选择提示；下载全部内容。
- **`--batch`** — 加载包含作品代码的 `.txt` 文件。
- **会话报告** — 任务完成后显示：成功/失败/跳过计数、耗时、平均速度。
- **Windows 提示音** — 整个队列完成时播放系统音。

### 元数据与多语言支持
- **音频标签** (`mutagen`) — 将标题、艺术家、专辑和封面图写入 MP3、FLAC 和 OGG。
- **灵活的文件夹命名** — 可配置 `dir_template`，使用 `{rj_id}`, `{title}`, `{circle}`, `{year}`。
- **可选文件排序** — 启用 `sort_files` 可将其组织到 `Audio/`, `Images/`, `Text/` 中。
- **双语言优先级配置** — 分别控制音频版本和标签显示的语言。

---

## <img src="docs/assets/icons/package.svg" width="20" align="top"> 要求

- **Python 3.10 或更高版本** — [python.org](https://www.python.org/downloads/)
- 支持 ANSI 颜色的终端：
  - Windows: **Windows Terminal**（推荐）、VS Code 终端或 PowerShell 7+
  - macOS/Linux: 任何现代终端模拟器
- **Git**（用于克隆）— [git-scm.com](https://git-scm.com/)

可通过 `setup.bat` 或 `pip install -r requirements.txt` 自动安装。
对于可选功能（如解压、播放器或文档），请运行 `pip install -r requirements-optional.txt`。

<details>
<summary><strong>Python 依赖项与系统包表格</strong></summary>

| 包 / 工具 | 用途 | 是否必需？ |
|----------------|---------|-----------|
| `aiohttp` | 用于下载和 API 调用的异步 HTTP 客户端 | **是** |
| `aiofiles` | 用于写入下载块的异步文件 I/O | **是** |
| `rich` | 终端 UI — 进度条、表格、面板、颜色 | **是** |
| `pydantic` | 配置验证和 Schema 强制 | **是** |
| `packaging` | 版本字符串解析 | **是** |
| `textual` | 全屏终端用户界面 (TUI) | **是** |
| `typer` | 强大且带类型的 CLI 子命令 | **是** |
| `loguru` | 企业级后台日志记录 | **是** |
| `aiohttp_socks` | SOCKS4/5 代理支持 | *可选* |
| `aiodns` | 自定义 DNS 解析器（绕过 ISP 级别封锁） | *可选* |
| `mutagen` | 音频元数据标签（MP3、FLAC、OGG） | *可选* |
| `requests` | 同步 GitHub 更新检查 | *可选* |
| `pygame-ce` | 媒体播放器音频播放引擎 | *可选* |
| `pillow` | 封面图转码器（WebP/AVIF 转 JPG） | *可选* |
| `py7zr` | `.7z` 归档自动解压 | *可选* |
| `rarfile` | `.rar` 归档自动解压 | *可选* |
| `rapidfuzz` | 容错的本地数据库查询 | *可选* |
| `ffmpeg` | **系统工具**: 音频响度标准化与转码 | *可选* |

</details>

---

## <img src="docs/assets/icons/rocket.svg" width="20" align="top"> 安装

### 步骤 1 — 克隆存储库

```bash
git clone https://github.com/takoyune/asmr.one-downloader.git
cd asmr.one-downloader
```

或直接从 GitHub 下载 ZIP 并解压到您选择的文件夹。

### 步骤 2 — 安装依赖项

**选项 A: 自动安装 (Windows)**

```bat
setup.bat
```

运行一次 — 创建虚拟环境并安装所有依赖项。以后所有 `./asmr` 启动都会自动使用 venv。

**选项 B: 手动安装 (Windows / Linux / macOS)**

```bash
# (推荐) 创建虚拟环境
python -m venv venv

# 激活虚拟环境
# Windows (PowerShell):
.\venv\Scripts\Activate.ps1
# Windows (CMD):
venv\Scripts\activate.bat
# macOS / Linux:
source venv/bin/activate

# 安装核心依赖项
pip install -r requirements.txt

# (可选) 安装高级功能 (音频标签, 播放器, 模糊搜索)
pip install -r requirements-optional.txt
```

### 步骤 3 — 验证与升级

```bash
python main.py --version
```

- **Windows 一键更新：** 双击 **`update.bat`**（或运行 `update.bat --yes`），自动将 `config.json` 和 `history.db` 备份到 `.update_backup\` 后更新至最新发布版本。
- **CLI 更新：** `python main.py update --check` / `python main.py update --yes`

---

## <img src="docs/assets/icons/play.svg" width="20" align="top"> 运行应用

### Web 工作台（推荐）

- **Windows:** 双击 **`launch-web.bat`**
- **命令行 (全平台):**
  ```bash
  python main.py web
  ```
  > 若直接通过 `git clone` 而非 GitHub Release ZIP 运行，请先执行一次 `cd web && npm ci && npm run build` 生成前端构建产物 `web/dist/`。

### Windows (CLI / TUI)

```powershell
./asmr              # 打开交互式菜单
./asmr RJ123456     # 直接下载
./asmr --help       # 查看所有可用标志
```

> CMD 用户: `asmr.bat` 用法相同。

### Linux / macOS

```bash
chmod +x asmr       # 克隆后的首个步骤

./asmr              # 打开交互式菜单
./asmr RJ123456     # 直接下载
./asmr --list RJ123456      # 预览文件树
./asmr --dry-run RJ123456   # 模拟下载
./asmr --help               # 查看所有可用标志
```

---

## <img src="docs/assets/icons/monitor.svg" width="20" align="top"> 使用 — 交互式菜单

不带参数启动 `./asmr`：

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
输入一个或多个作品代码（例如 `RJ123456 VJ01002074`）。应用获取元数据，显示完整的文件树，并允许您按数字或范围选择特定文件（例如 `1 3-5 7`）。留空则下载全部。

#### [2] Batch Download from File
输入每行包含一个作品代码（RJ 或 VJ）的 `.txt` 文件路径。验证并入队后，将启动全屏 **任务控制 TUI** 来管理批量下载。

#### [3] Search ASMR.ONE Online
启动全屏 **搜索 TUI**，具有：
- 用于关键字、标签、声优和社团的交互式搜索栏。
- 从 ASMR.ONE API 填充结果的可滚动 `DataTable`。
- 无缝分页和集成，以便入队下载或原生预览音频。

#### [4] Library Browser
按标题或社团名称搜索本地下载历史记录。打开作品文件夹、切换收藏 (`[F <code>]`) 或在内置播放器中播放轨道 (`[P <code>]`)。

#### [5] Queue Manager
查看当前在队列中的所有项目（待处理 / 活动 / 错误状态）。添加新代码、更改优先级、开始处理或清除项目。

#### [6] Settings
交互式编辑所有配置选项：
- 输出目录、代理、镜像、最大并发下载数、带宽限制
- **计划自动限速** — 定义活跃时间窗口（例如 `09:00-18:00`）和限制
- **分段块阈值** — 将大文件 (>50MB) 拆分为并行块
- **归档解压** — 切换 `.zip`、`.rar` 和 `.7z` 的自动解压
- **语言优先级** — `audio_language_priority` 与 `tag_language_priority` (`ja-jp`, `en-us`, `zh-cn`)

#### [7] Statistics Dashboard
媒体库概览：作品总数、磁盘总大小、队列长度、平均作品大小。

#### [8] System Utilities
- **预检诊断** — 系统完整性和依赖项检查。
- **数据库修复与优化** — `PRAGMA integrity_check` & `VACUUM`。
- **缓存清理器** — 清理 `.tmp` 块和选择状态。
- **网络镜像测试** — Ping 所有 API 镜像进行全局状态检查。
- **GitHub 发行说明与 Issue** — 查看最新的 GitHub 发行说明和未解决的 Issue。

#### [9] <img src="docs/assets/icons/star.svg" width="20" align="top"> Favorites
已收藏作品的快速访问列表。使用简单索引重新入队或管理收藏。

#### [10] <img src="docs/assets/icons/music.svg" width="20" align="top"> Media Player
启动由 `pygame-ce` 和 `Textual` 驱动的全屏 **媒体播放器 TUI**：
- 用于管理本地轨道或在线预览流当前播放列表的视觉 `Tree` 视图。
- 实时 `ProgressBar` 和播放状态仪表板。
- 完整的键盘控制（`[Space]` 播放/暂停, `[N]` 下一首, `[R]` 自动循环, `[+]`/`[-]` 音量）。

#### [11] <img src="docs/assets/icons/library.svg" width="20" align="top"> Library Tools
- **自动同步在线元数据** — 更新本地作品的标签、评分和声优信息
- **媒体库健康审计器** — 扫描磁盘与数据库，查找缺失文件夹、0 字节轨道和重复项
- **智能播放列表生成 (.m3u)** — 按关键字、收藏或评分过滤媒体库以生成 `.m3u` 播放列表
- **本地存储自动导入扫描器** — 扫描现有目录中的 RJ 文件夹并注册到数据库中

#### [12] <img src="docs/assets/icons/sliders.svg" width="20" align="top"> Audio Transcoder & Normalizer
- **作品文件夹转码** — 批量将作品目录转码为 MP3/AAC/FLAC/WAV
- **EBU R128 响度标准化** — 目标响度标准化（默认 -16 LUFS）
- **单轨道转码** — 单个音频轨道的快速转换
- **转码器配置** — 切换下载后自动转码和默认比特率

---

## <img src="docs/assets/icons/wrench.svg" width="20" align="top"> 使用 — CLI 标志

```bash
Usage: asmr [OPTIONS] COMMAND [ARGS]...
```

**全局选项:**
| 选项 | 描述 |
|--------|-------------|
| `--verbose` | 启用详细 (DEBUG) 日志记录 |
| `-u, --update` | 从 GitHub 检查并应用更新 |
| `--check-code` | 运行自动化测试套件 |
| `-v, --version` | 显示版本信息 |
| `--resume` | 从队列中恢复待处理的下载 |

**命令:**
| 命令 | 描述 |
|---------|-------------|
| `download` | 下载特定 ASMR 作品或从文件 (`-b`) 批量下载 |
| `search` | 在在线 ASMR.ONE 中搜索作品 (`--tag`, `--va`, `--circle`) |
| `player` | 为作品代码或文件夹路径启动媒体播放器 TUI |
| `export` | 将媒体库导出为 CSV 或 JSON 文件 |
| `test` | 测试所有 API 镜像并显示详细延迟 |

**关于 `--update` 的说明:** 此标志下载最新的 GitHub Release 并直接覆盖解压到您当前的安装目录中。您的 `config.json`、`history.db` 和 `singularity.log` 文件将被保留。强烈建议在开始自我更新之前关闭应用的其他运行实例，以避免文件锁定问题。

### CLI 示例

```bash
# 直接下载作品
./asmr download RJ01234567

# 从文本文件批量下载
./asmr download -b queue.txt

# 为特定作品启动媒体播放器 TUI
./asmr player RJ01234567
./asmr player "/path/to/ASMR_Folder"

# 按标签或声优进行在线搜索
./asmr search --tag "耳かき 睡眠"
./asmr search --va "本渡枫"

# 将本地媒体库导出为 CSV
./asmr export library.csv

# 运行自动化系统完整性验证
./asmr --check-code
```

---

## <img src="docs/assets/icons/settings.svg" width="20" align="top"> 配置

首次启动时会自动创建 `config.json`。直接编辑它或通过交互菜单中的 **[6] Settings** 进行编辑。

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
<summary><b><img src="docs/assets/icons/settings.svg" width="20" align="top"> 完整配置键参考（点击展开 / 折叠）</b></summary>

<br>

| 键 | 默认值 | 描述 |
|-----|---------|-------------|
| <img src="docs/assets/icons/folder.svg" width="20" align="top"> `output_dir` | `"Downloads"` | 下载作品的保存位置 |
| <img src="docs/assets/icons/zap.svg" width="20" align="top"> `max_concurrent` | `3` | 并行文件下载数 (1–20) |
| <img src="docs/assets/icons/globe.svg" width="20" align="top"> `proxy` | `null` | HTTP 或 SOCKS5 代理 URL |
| <img src="docs/assets/icons/link.svg" width="20" align="top"> `mirror` | auto | API 镜像 URL — 启动时自动设置 |
| <img src="docs/assets/icons/music.svg" width="20" align="top"> `tag_audio` | `true` | 为 MP3 / FLAC / OGG 写入元数据标签 |
| <img src="docs/assets/icons/folder-open.svg" width="20" align="top"> `sort_files` | `false` | 组织到 `Audio/`, `Images/`, `Text/` 子文件夹中 |
| <img src="docs/assets/icons/tag.svg" width="20" align="top"> `dir_template` | `"{rj_id} {title}"` | 文件夹名称模板 |
| <img src="docs/assets/icons/clock.svg" width="20" align="top"> `timeout` | `60` | HTTP 请求超时时间（秒） |
| <img src="docs/assets/icons/shield.svg" width="20" align="top"> `dns` | `"1.1.1.1"` | DNS 服务器 — 使用 `1.1.1.1` 或 `8.8.8.8` |
| <img src="docs/assets/icons/signal.svg" width="20" align="top"> `bandwidth_limit_mbps` | `0.0` | 全局限速 (MB/s) — `0` = 不限制 |
| <img src="docs/assets/icons/music.svg" width="20" align="top"> `create_playlist` | `true` | 下载后生成 `.m3u` 播放列表文件 |
| <img src="docs/assets/icons/globe.svg" width="20" align="top"> `audio_language_priority` | `["ja-jp","en-us","zh-cn"]` | 音频版本的首选语言 |
| <img src="docs/assets/icons/tag.svg" width="20" align="top"> `tag_language_priority` | `["en-us"]` | 搜索结果中显示标签的语言 |
| <img src="docs/assets/icons/sliders.svg" width="20" align="top"> `format_priority` | `["flac","wav","mp3",…]` | 当轨存在多个版本时的首选格式 |
| <img src="docs/assets/icons/puzzle.svg" width="20" align="top"> `segmented_download_threshold_mb` | `50` | 触发多线程分块下载的文件大小阈值 (MB) |
| <img src="docs/assets/icons/zap.svg" width="20" align="top"> `segmented_download_chunks` | `4` | 分段下载的并行块连接数 |
| <img src="docs/assets/icons/package.svg" width="20" align="top"> `auto_extract_archives` | `true` | 下载后自动解压 `.zip`、`.rar` 和 `.7z` 归档 |
| <img src="docs/assets/icons/clock.svg" width="20" align="top"> `throttle_enabled` | `false` | 启用基于计划的活跃时间限速 |
| <img src="docs/assets/icons/clock.svg" width="20" align="top"> `throttle_active_hours` | `"09:00-18:00"` | 限速的活跃时间窗口 (HH:MM-HH:MM) |
| <img src="docs/assets/icons/trending-down.svg" width="20" align="top"> `throttle_limit_mbps` | `2.0` | 活跃限速时间内的速度上限 (MB/s) |
| <img src="docs/assets/icons/sliders.svg" width="20" align="top"> `auto_transcode_enabled` | `false` | 下载后自动转码无损音频 |
| <img src="docs/assets/icons/music.svg" width="20" align="top"> `transcode_format` | `"mp3"` | 音频转码的目标格式 (`mp3`, `aac`, `flac`, `wav`) |
| <img src="docs/assets/icons/sliders.svg" width="20" align="top"> `transcode_bitrate` | `"320k"` | 有损音频转码的目标比特率 |
| <img src="docs/assets/icons/volume-2.svg" width="20" align="top"> `normalize_loudness` | `true` | 启用 EBU R128 响度标准化 |
| <img src="docs/assets/icons/target.svg" width="20" align="top"> `target_lufs` | `-16.0` | 响度标准化的目标 LUFS |
| <img src="docs/assets/icons/trash-2.svg" width="20" align="top"> `delete_original_after_transcode` | `false` | 转码成功后删除原始 WAV/FLAC 文件 |
| <img src="docs/assets/icons/clock.svg" width="20" align="top"> `last_update_check` | `0.0` | 自动管理 — 上次 GitHub 更新检查的时间戳 |

</details>

### `dir_template` 示例

| 模板 | 结果文件夹名称 |
|----------|--------------------|
| `"{rj_id} {title}"` | `RJ01234567 作品标题` |
| `"{circle} - {title}"` | `社团名称 - 作品标题` |
| `"{year}/{circle}/{title}"` | `2024/社团名称/作品标题` |

### 语言优先级值

| 值 | 语言 |
|-------|----------|
| `ja-jp` | 日语 |
| `en-us` | 英语 |
| `zh-cn` | 中文 (简体) |

---

## <img src="docs/assets/icons/archive.svg" width="20" align="top"> 数据与文件

应用程序在其根目录中保留多个有状态文件。在自我更新或重大版本跨越之前，建议备份 `config.json` 和 `history.db`。

- `config.json` — 用户设置（参见 [配置](#-配置)）。
- `history.db` — 跟踪您的下载历史记录、队列、收藏夹和搜索历史记录的 SQLite 数据库。这是一个标准的 SQLite 文件。应用程序还带有修复工具（参见 [系统实用工具](#8-系统实用工具)）。
- `singularity.log` — 应用程序日志文件。默认记录 INFO、WARNING 和 ERROR。使用 `--verbose` 标志会添加 DEBUG 输出。

---

## <img src="docs/assets/icons/folder.svg" width="20" align="top"> 项目结构

```
asmr.one-downloader/
│
├── main.py                    # 主 CLI 入口点
├── asmr                       # Linux/macOS 脚本启动器
├── asmr.bat                   # Windows CMD 启动器
├── asmr.ps1                   # Windows PowerShell 启动器
├── setup.bat                  # 依赖安装脚本
├── verify.py                  # 系统完整性测试套件
├── requirements.txt           # Python 包需求 (核心)
├── requirements-optional.txt  # 扩展包需求 (可选)
├── requirements-dev.txt       # 开发包需求
├── config.json                # 用户设置配置
├── history.db                 # SQLite 数据库与队列
├── singularity.log            # 应用运行时日志
│
└── main/
    ├── app.py                 # UI 与交互式菜单
    ├── orchestrator.py        # 核心下载引擎
    ├── network.py             # HTTP 客户端与 DNS 解析器
    ├── db.py                  # SQLite 数据库管理器
    ├── config.py              # 配置管理器
    ├── models.py              # 数据结构与模型
    ├── player.py              # 音频播放后端
    ├── library.py             # 媒体库审计与同步工具
    ├── audio.py               # 音频与 LRC 元数据标签器
    ├── constants.py           # 系统常量与镜像
    ├── tui/                   # Textual 终端 UI
    │   ├── __init__.py
    │   ├── mission_control.py # 批量处理仪表板
    │   ├── search_app.py      # 交互式在线搜索 TUI
    │   └── player_app.py      # 媒体播放器视觉界面
    └── transcoder/
        ├── __init__.py        # 转码器包初始化
        ├── ffmpeg_engine.py   # FFmpeg 包装器与 R128 引擎
        └── processor.py       # 音频与封面图转码器
```

---

## <img src="docs/assets/icons/help-circle.svg" width="20" align="top"> 常见问题 / 已知限制

- **地区封锁**: ASMR.ONE 积极封锁东亚以外的连接。如果您遇到连接超时或镜像测试失败，必须使用代理或 VPN（推荐使用 Cloudflare WARP）。
- **断点续传限制**: 续传功能依赖于 ASMR.ONE 服务器支持的 HTTP `Range` 请求。如果本地文件块损坏，它会自动重新开始该段。
- **格式去重**: 下载具有多种音频格式的作品时，下载器将根据您的 `format_priority` 配置自动跳过较低优先级的格式。

---

## <img src="docs/assets/icons/search.svg" width="20" align="top"> 故障排除

### "All API mirrors are unreachable" 或连接错误
**ASMR.ONE 在东亚（日本、中国等）以外地区受到积极的地区封锁。**
如果启动镜像测试失败，则表示您的连接被封锁。请使用 **Cloudflare WARP**：

1. 从 [https://one.one.one.one/](https://one.one.one.one/) 下载
2. 打开 WARP 设置 → 选择 **Traffic and DNS (UDP)**
3. 开启连接并重新启动下载器。

或在 `config.json` 中设置 `proxy` 字段（例如 `"http://user:pass@ip:port"`）。

### FFmpeg 引擎与响度标准化问题
- **需要系统 FFmpeg**: EBU R128 响度标准化和音频转码需要安装 `ffmpeg` 并将其添加到系统 `PATH` 中。
- **Windows**: 通过 `winget install FFmpeg` 安装，或从 [ffmpeg.org](https://ffmpeg.org/download.html) 下载并将 `bin` 添加到 PATH。
- **Linux**: 通过 `sudo apt install ffmpeg` 或 `sudo dnf install ffmpeg` 安装。
- **macOS**: 通过 `brew install ffmpeg` 安装。

### 媒体播放器 TUI 与音频输出 (`pygame-ce`)
- 如果媒体播放器 TUI 无法播放音频，请验证您的系统音频输出设备是否活动且未静音。
- `pygame-ce` 会自动初始化默认混音器。如果未检测到音频设备，将打印警告消息。

### 归档解压 (.rar, .7z) 支持
- 使用 Python 标准库即可直接解压 `.zip`。
- `.7z` 和 `.rar` 自动解压需要 `py7zr` 和 `rarfile` 包（通过 `pip install -r requirements-optional.txt` 安装）。

### 下载重复卡顿或超时
- 增加 `config.json` 中的 `timeout`（例如 `120`）
- 将 `max_concurrent` 减少为 `1` 或 `2`
- 尝试不同的 DNS 或启用代理

### 标签显示为错误的语言
在 `config.json` 中将 `tag_language_priority` 设置为您的首选语言：
```json
"tag_language_priority": ["en-us"]          // 仅英语
"tag_language_priority": ["ja-jp", "en-us"] // 日语，回退到英语
```

### 恢复下载时进度条从错误的百分比开始
这是一个已知显示问题。下载仍从正确的字节偏移量正确恢复 — 数据流入时显示会自动纠正。

### `singularity.log` 太嘈杂
默认情况下仅记录 `INFO`、`WARNING` 和 `ERROR` 消息。`--verbose` 标志会添加 `DEBUG` 输出。

### 启动时出现未知错误的 "Fatal error"
查看项目根目录中的 `singularity.log` 获取完整堆栈跟踪，或运行 `./asmr --check-code` 执行自动化测试套件。

---

## <img src="docs/assets/icons/handshake.svg" width="20" align="top"> 贡献

我们欢迎 Issue 和 Pull Request！

- 请检查 Issue 模板以提交 Bug 报告 (`bug_report.yml`) 或功能请求 (`feature_request.yml`)。
- 在提交 PR 之前，请通过运行以下命令确保本地自动化验证套件通过：

  ```bash
  python verify.py
  ```

---

## <img src="docs/assets/icons/alert-triangle.svg" width="20" align="top"> 免责声明

- 本工具旨在供个人使用，以及用于访问用户合法获得访问权限的内容。
- 用户有责任遵守 ASMR.ONE 的服务条款以及其所在司法管辖区的适用法律。
- 本项目不隶属于 ASMR.ONE 或在该网站上索引的作品社团/创作者。
- 不鼓励重新分发下载的付费内容。不应使用本工具规避购买。

---

## <img src="docs/assets/icons/heart.svg" width="20" align="top"> 致谢

- **[ASMR.ONE](https://asmr.one/)** — 本工具交互的平台。
- **[FFmpeg](https://ffmpeg.org/)** — 用于音频转码和 EBU R128 标准化。
- 关键第三方 Python 库: `rich`, `pygame-ce`, `mutagen`, `py7zr`, `rarfile`, `aiohttp`, `textual`, `typer`, `loguru`。

---

## <img src="docs/assets/icons/file-text.svg" width="20" align="top"> 许可证

MIT 许可证 — 详情请参阅 [LICENSE](LICENSE)。

*Created by [Takoyune](https://github.com/takoyune)*
