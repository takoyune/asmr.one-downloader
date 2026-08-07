<div align="center">
  <h1>🎙️ ASMR.ONE 下载器</h1>
  <p><strong>一个基于终端的 <a href="https://asmr.one">ASMR.ONE</a> 异步下载器 — 持久化、支持断点续传、带宽限速且完全支持脚本化。</strong></p>

  [![Version](https://img.shields.io/badge/version-1.4.01082036-blueviolet.svg?style=for-the-badge)](https://github.com/takoyune/asmr.one-downloader/releases)
  [![Python](https://img.shields.io/badge/python-3.10+-blue.svg?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
  [![License](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)
  [![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20Linux%20%7C%20macOS-lightgrey.svg?style=for-the-badge)](#-环境要求)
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

<!-- TODO: add a screenshot or asciinema/GIF of the interactive menu,
     an in-progress download with the rich progress bars, and the CLI
     media player. Suggested: docs/screenshot-menu.png,
     docs/screenshot-download.png -->

---

## <img src="docs/assets/icons/clipboard-list.svg" width="20" align="top"> 目录

<div align="center">

| | | |
|:---:|:---:|:---:|
| [<img src="docs/assets/icons/camera.svg" width="20" align="top"> 预览](#-预览) | [<img src="docs/assets/icons/sparkles.svg" width="20" align="top"> 更新说明](#-v1401082036-更新说明-媒体生态系统与音频处理升级) | [<img src="docs/assets/icons/lock.svg" width="20" align="top"> 历史更新](#-历史重大更新) |
| [<img src="docs/assets/icons/sparkles.svg" width="20" align="top"> 特性](#-特性) | [<img src="docs/assets/icons/package.svg" width="20" align="top"> 要求](#-要求) | [<img src="docs/assets/icons/rocket.svg" width="20" align="top"> 安装](#-安装) |
| [<img src="docs/assets/icons/play.svg" width="20" align="top"> 运行程序](#️-运行程序) | [<img src="docs/assets/icons/monitor.svg" width="20" align="top"> 交互式菜单](#️-使用--交互式菜单) | [<img src="docs/assets/icons/wrench.svg" width="20" align="top"> CLI参数](#-使用--cli参数) |
| [<img src="docs/assets/icons/settings.svg" width="20" align="top"> 配置](#️-配置) | [<img src="docs/assets/icons/archive.svg" width="20" align="top"> 数据与文件](#️-数据与文件) | [<img src="docs/assets/icons/folder.svg" width="20" align="top"> 项目结构](#-项目结构) |
| [<img src="docs/assets/icons/help-circle.svg" width="20" align="top"> 常见问题与限制](#-常见问题与已知限制) | [<img src="docs/assets/icons/search.svg" width="20" align="top"> 故障排除](#-故障排除) | [<img src="docs/assets/icons/handshake.svg" width="20" align="top"> 贡献](#-贡献) |
| [<img src="docs/assets/icons/alert-triangle.svg" width="20" align="top"> 免责声明](#️-免责声明) | [<img src="docs/assets/icons/heart.svg" width="20" align="top"> 致谢](#-致谢) | [<img src="docs/assets/icons/file-text.svg" width="20" align="top"> 许可证](#-许可证) |

</div>

---

## <img src="docs/assets/icons/sparkles.svg" width="20" align="top"> v1.4.01082036 更新说明 (媒体生态系统与音频处理升级)

这次里程碑式的更新将下载器转变为一个成熟的媒体生态系统，引入了高级 FFmpeg 音频处理、智能库管理、多线程下载以及内置终端媒体播放器。

### <img src="docs/assets/icons/headphones.svg" width="20" align="top"> 音频处理 & FFmpeg 引擎
- **EBU R128 响度标准化** — 自动将音轨标准化为 -16 LUFS 目标响度，以防止不同作品之间出现震耳欲聋的音量跳跃。
- **自动转码器** — 无损格式 (WAV/FLAC) 可以在下载后自动转码为节省空间的 MP3 320k 格式。
- **同步 LRC 歌词嵌入** — 自动解析 `.lrc` 字幕文件，并将其作为同步的 `USLT` / `LYRICS` ID3 标签嵌入到音频文件中。
- **封面艺术转码器** — WebP 和 AVIF 封面图像会自动转码为普遍支持的 JPG 格式。

### <img src="docs/assets/icons/library.svg" width="20" align="top"> 高级库管理
- **库健康审查器** — 将物理磁盘与 SQLite 数据库进行扫描比对，即时检测丢失的文件夹、损坏的 0 字节音轨或重复路径。
- **自动导入扫描器** — 将应用程序指向您现有的 ASMR 库目录。它将扫描 RJ 代码，获取官方 ASMR.ONE 元数据，并自动将其注册到数据库中。
- **智能播放列表生成器** — 使用基于 SQL 的标签或声优过滤器，即时生成标准的 `.m3u` 播放列表。

### <img src="docs/assets/icons/rocket.svg" width="20" align="top"> 新一代下载引擎
- **分段多线程** — 大于 5MB 的文件会自动分割为多个并发 HTTP 块请求，大幅提升下载速度。
- **活跃时段带宽限速** — 根据一天中的时间配置不同的下载速度上限（例如，在工作时间限制为 2MB/s，夜间无限制）。
- **归档自动提取** — 下载的 `.zip`、`.rar` 和 `.7z` 压缩包会自动提取并扁平化到作品根文件夹中。

### <img src="docs/assets/icons/music.svg" width="20" align="top"> 内置 CLI 媒体播放器
- **终端音频播放器** — 使用由 `pygame-ce` 驱动的全新交互式终端播放器，直接在命令行收听下载的作品。

---

## <img src="docs/assets/icons/lock.svg" width="20" align="top"> 历史重大更新

<details>
<summary><strong>v1.3.22072026 (搜索与语言全面大改)</strong></summary>

一次重大的体验升级，专注于更智能的在线搜索、与官方网站一致的标签过滤以及完整的多语言标签/音频语言配置。

### <img src="docs/assets/icons/search.svg" width="20" align="top"> 在线搜索 — 全面重构
- **交互式搜索子菜单** — 选项 `[3] Search ASMR.ONE Online` 打开一个用于关键字、标签、声优和社团的专用子菜单。
- **结果表格新增标签列** — 搜索结果现在包含一个 **标签** 列。

### <img src="docs/assets/icons/tag.svg" width="20" align="top"> 官方网站标签语法
- 标签搜索现在使用与 ASMR.ONE 网站完全相同的过滤格式： **`$tagw:TAG$`**

### <img src="docs/assets/icons/globe.svg" width="20" align="top"> 双语言优先级设置
- 独立的 `audio_language_priority` 和 `tag_language_priority` (例如：`["ja-jp", "en-us"]`)。

</details>

<details>
<summary><strong>v1.2.07072026 (库与队列稳定性)</strong></summary>

### <img src="docs/assets/icons/database.svg" width="20" align="top"> 下载引擎
- 具有可配置并发数的 **异步并发下载** (默认：3个并行文件)
- 使用 HTTP `Range` 请求头的 **断点续传支持** — `.tmp` 文件在会话之间保留
- 每个文件的 **3次重试循环**，并记录每次失败原因 (HTTP 状态码，异常类型)
- 通过配置文件中的 `bandwidth_limit_mbps` 实现 **令牌桶带宽限速**
- **启动时镜像测速** — 并行 ping 所有镜像，自动选择最快的一个

### <img src="docs/assets/icons/library.svg" width="20" align="top"> 库与队列
- 跟踪每次完成下载的 **SQLite 库** (`history.db`)
- **重复检测** — 自动跳过已拥有的作品
- **持久化队列** — 即使中断也能保留；使用 `--resume` 恢复
- **格式优先级去重** — 当同一音轨同时存在 WAV 和 MP3 时，仅下载首选格式

### <img src="docs/assets/icons/monitor.svg" width="20" align="top"> CLI 与 UI
- **`--list`** — 打印完整的文件夹/文件树而不下载
- **`--dry-run`** — 模拟下载并显示文件大小
- **`--all`** — 跳过文件选择提示
- **`--batch`** — 加载包含作品代码 (RJ/VJ) 的 `.txt` 文件
- **会话报告** — 成功/失败/跳过计数、经过的时间、平均速度
- 队列完成时的 **Windows 完成提示音**

### <img src="docs/assets/icons/music.svg" width="20" align="top"> 元数据与整理
- 使用 `mutagen` 进行 **音频标签写入** — MP3/FLAC/OGG 的标题、艺术家、专辑、封面
- 使用 `{rj_id}`, `{title}`, `{circle}`, `{year}` 通过 `dir_template` 实现 **灵活的文件夹命名**
- 可选将文件分类整理到 `Audio/`, `Images/`, `Text/` 子目录

</details>

---

## <img src="docs/assets/icons/sparkles.svg" width="20" align="top"> 特性

### 下载引擎
- 通过 `asyncio` + `aiohttp` 实现 **异步并发下载**。可配置并发数 (默认：3个并行文件)。
- **断点续传支持** — 下载使用 HTTP `Range` 请求头。`.tmp` 临时文件在会话间保留并在重启时继续下载。
- 每个文件 **3次重试循环**。失败原因会被记录并显示在会话报告中。
- **令牌桶带宽限速** — 设置 `bandwidth_limit_mbps` 以限制全局下载速度。`0` 表示无限制。
- **启动时镜像测速** — 并行 ping 所有配置的 API 镜像，自动选择最快的一个。

### 库与队列
- **SQLite 数据库** (`history.db`) 跟踪每次完成的下载：作品代码、标题、本地路径、文件大小、日期。
- **重复检测** — 已拥有的作品会在进入队列前自动跳过。
- **持久化队列** — 下载队列保存在数据库中。中断的会话在重启后依然保留。使用 `--resume` 继续。
- **格式优先级去重** — 当作品包含多种格式版本时，仅下载首选格式。

### 在线搜索
- **关键字 / 标题搜索** — 搜索 ASMR.ONE 并获得交互式带编号的结果表格。
- **标签搜索** — 使用 ASMR.ONE 官方网站语法 (`$tagw:TAG$`)，支持多标签。
- **声优与社团搜索** — 通过 CLI 参数或交互式子菜单使用专用过滤器。
- **自定义语法过滤器** — 完整支持 `$rate:`, `$duration:`, `$tagw:` 等 ASMR.ONE 查询运算符。
- **搜索结果中的标签列** — 以您配置的语言显示（日语、英语或中文）。

### CLI 与 UI
- **`--search`** — 从命令行在线搜索。
- **`--tag`** — 使用官方网站语法的标签过滤搜索。
- **`--list`** — 打印完整的文件夹/文件树而不下载。
- **`--dry-run`** — 模拟下载；显示文件列表和总大小，不写入任何内容。
- **`--all`** — 跳过文件选择提示；下载所有内容。
- **`--batch`** — 加载包含作品代码的 `.txt` 文件。
- **会话报告** — 每个任务完成后显示：成功/失败/跳过计数、用时、平均速度。
- **Windows 完成提示音** — 整个队列完成时播放系统声音。

### 元数据与多语言支持
- **音频标签写入** (`mutagen`) — 将标题、艺术家、专辑和封面写入 MP3、FLAC 和 OGG。
- **灵活的文件夹命名** — 使用 `{rj_id}`, `{title}`, `{circle}`, `{year}` 配置 `dir_template`。
- **可选的文件分类** — 启用 `sort_files` 将文件整理到 `Audio/`, `Images/`, `Text/` 中。
- **双语言优先级配置** — 分别控制音频版本和标签显示的语言。

---

## <img src="docs/assets/icons/package.svg" width="20" align="top"> 要求

- **Python 3.10 或更高版本** — [python.org](https://www.python.org/downloads/)
- 支持 ANSI 颜色的终端：
  - Windows: **Windows Terminal** (推荐), VS Code 终端, 或 PowerShell 7+
  - macOS/Linux: 任何现代终端模拟器
- **Git** (用于克隆代码) — [git-scm.com](https://git-scm.com/)

Python 依赖包 (`setup.bat` 或 `pip install -r requirements.txt` 会自动安装):

| 软件包 | 用途 |
|---------|---------|
| `aiohttp` | 用于下载和 API 调用的异步 HTTP 客户端 |
| `aiohttp_socks` | SOCKS4/5 代理支持 (仅在配置中设置了 `socks://` 或 `socks5://` 代理时需要) |
| `aiofiles` | 用于写入下载分块的异步文件 I/O |
| `aiodns` | 自定义 DNS 解析器 (绕过运营商级别的域名封锁) |
| `rich` | 终端 UI — 进度条、表格、面板、彩色输出 |
| `mutagen` | 音频元数据标签写入 (MP3, FLAC, OGG) |
| `pydantic` | 配置验证和 Schema 约束 |
| `requests` | 同步 GitHub 更新检查 |
| `packaging` | 版本字符串解析与比较 |
| `pygame-ce` | CLI 交互式媒体播放器音频播放引擎 |
| `pillow` | 封面图转码器 (WebP/AVIF 转 JPG) |
| `py7zr` | `.7z` 压缩包自动提取 |
| `rarfile` | `.rar` 压缩包自动提取 |

---

## <img src="docs/assets/icons/rocket.svg" width="20" align="top"> 安装

### 步骤 1 — 克隆仓库

```bash
git clone https://github.com/takoyune/asmr.one-downloader.git
cd asmr.one-downloader
```

或直接从 GitHub 下载 ZIP 压缩包并解压到您选择的文件夹中。

### 步骤 2 — 安装依赖

**选项 A：自动安装 (Windows)**

```bat
setup.bat
```

只需运行一次 — 创建虚拟环境并安装所有依赖项。后续运行 `./asmr` 将自动使用该虚拟环境。

**选项 B：手动安装 (Windows / Linux / macOS)**

```bash
# (可选但推荐) 创建虚拟环境
python -m venv venv

# 激活虚拟环境
# Windows (PowerShell):
.\venv\Scripts\Activate.ps1
# Windows (CMD):
venv\Scripts\activate.bat
# macOS / Linux:
source venv/bin/activate

# 安装核心依赖
pip install -r requirements.txt

# (可选) 安装高级功能 (音频标签, 播放器, 模糊搜索)
pip install -r requirements-optional.txt
```

### 步骤 3 — 验证安装

```bash
python main.py --version
```

---

## <img src="docs/assets/icons/play.svg" width="20" align="top"> 运行程序

### Windows

```powershell
./asmr              # 打开交互式菜单
./asmr RJ123456     # 直接下载作品
./asmr --help       # 查看所有可用参数
```

> CMD 用户：`asmr.bat` 用法完全相同。

### Linux / macOS

```bash
chmod +x asmr       # 克隆后的首选项设置

./asmr              # 打开交互式菜单
./asmr RJ123456     # 直接下载作品
./asmr --list RJ123456      # 预览文件树
./asmr --dry-run RJ123456   # 模拟下载
./asmr --help               # 查看所有可用参数
```

---

## <img src="docs/assets/icons/monitor.svg" width="20" align="top"> 使用 — 交互式菜单

不带参数运行 `./asmr`：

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
输入一个或多个作品代码（例如 `RJ123456 VJ01002074`）。程序会获取元数据，展示完整文件树，并允许按编号或范围（例如 `1 3-5 7`）选择指定文件。直接回车则下载所有文件。

#### [2] Batch Download from File
输入包含作品代码（每行一个 RJ 或 VJ）的 `.txt` 文件路径。所有代码经校验并与本地库比对后将被加入队列。

#### [3] Search ASMR.ONE Online
打开带有专用模式的搜索子菜单：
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
按标题或社团名称搜索本地下载历史。可以打开作品文件夹、切换收藏状态（`[F <code>]`），或在内置媒体播放器中播放音轨（`[P <code>]`）。

#### [5] Queue Manager
查看当前队列中的所有项目（等待 / 进行中 / 错误状态）。可以添加新代码、修改优先级、开始处理或清空队列。

#### [6] Settings
交互式编辑所有配置选项：
- 输出目录、代理、镜像、最大并发数、带宽限速
- **定时自动限速** — 定义活跃时间窗口（例如 `09:00-18:00`）及速度上限
- **分段分块阈值** — 将大文件（>50MB）切分为并行分块
- **压缩包提取** — 切换 `.zip`、`.rar` 和 `.7z` 的自动解压
- **语言优先级** — `audio_language_priority` 与 `tag_language_priority` (`ja-jp`, `en-us`, `zh-cn`)

#### [7] Statistics Dashboard
本地库概览：总作品数、磁盘占用总大小、队列长度、平均作品大小。

#### [8] System Utilities
- **预检诊断 (Preflight Diagnostic)** — 系统完整性与依赖检查。
- **数据库修复与优化** — `PRAGMA integrity_check` 与 `VACUUM`。
- **缓存清理器** — 清理 `.tmp` 分块和文件选择状态。
- **网络镜像测试** — ping 所有 API 镜像并测试全局连接状态。
- **GitHub 发行说明与 Issues** — 查看 GitHub 最新发布日志和 Open Issues。

#### [9] <img src="docs/assets/icons/star.svg" width="20" align="top"> Favorites
已收藏作品的快速访问列表。使用简单序号即可重新加入队列或管理收藏。

#### [10] <img src="docs/assets/icons/music.svg" width="20" align="top"> Media Player
由 `pygame-ce` 驱动的内置 CLI 终端音频播放器：
- 完整播放控制 (`P` 播放/暂停, `N` 下一首, `B` 上一首, `S` 停止, `+`/`-` 音量)
- `F` 搜索本地库并直接加载音频文件
- `O` 搜索在线 ASMR.ONE 音频试听流
- `L` 按 RJ 代码加载指定作品文件夹

#### [11] <img src="docs/assets/icons/library.svg" width="20" align="top"> Library Tools
- **在线元数据自动同步** — 更新本地作品的标签、评分和声优信息
- **库健康审查器** — 扫描磁盘与数据库，查找丢失文件夹、0字节文件和重复项
- **生成智能播放列表 (.m3u)** — 按关键字、收藏或评分过滤库并生成 `.m3u` 播放列表
- **本地存储自动导入扫描器** — 扫描现有目录中的 RJ 文件夹并自动注册到数据库

#### [12] <img src="docs/assets/icons/sliders.svg" width="20" align="top"> Audio Transcoder & Normalizer
- **作品文件夹批量转码** — 批量将作品目录转码为 MP3/AAC/FLAC/WAV
- **EBU R128 响度标准化** — 目标响度标准化（默认 -16 LUFS）
- **单音轨转码** — 单个音频文件的快速转换
- **转码器配置** — 切换下载后自动转码及默认比特率

---

## <img src="docs/assets/icons/wrench.svg" width="20" align="top"> 使用 — CLI 参数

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

| 参数 | 简写 | 说明 |
|------|-------|-------------|
| `work_codes` | — | 立即下载的一个或多个作品代码 (RJ/VJ) |
| `--batch FILE` | `-b` | 包含作品代码的 `.txt` 文件路径 |
| `--search QUERY` | `-s` | 按关键字在线搜索 ASMR.ONE |
| `--tag TAGS` | `-t` | 使用官方 `$tagw:TAG$` 语法的标签搜索 |
| `--va NAME` | — | 按声优 / CV 名称搜索 |
| `--circle NAME` | — | 按社团名称搜索 |
| `--output DIR` | `-o` | 覆盖下载保存输出目录 |
| `--proxy URL` | — | 指定 HTTP 或 SOCKS5 代理 URL |
| `--all` | `-a` | 跳过文件选择提示；下载所有文件 |
| `--list` | — | 打印完整的音轨树而不下载 |
| `--no-playlist` | — | 禁用自动生成 `.m3u` 播放列表 |
| `--export FILE` | — | 将本地库导出为 CSV 或 JSON |
| `--test` | — | 测试所有 API 镜像并显示详细延迟 |
| `--dry-run` | — | 模拟下载；显示文件列表及总大小 |
| `--resume` | — | 恢复队列中挂起的下载任务 |
| `--update` | `-u` | 从 GitHub 检查并应用更新 |
| `--segmented-threshold MB` | — | 触发分段多线程下载的文件大小阈值（单位：MB，默认：50） |
| `--segmented-chunks N` | — | 大文件下载的并行分块数量（默认：4） |
| `--auto-extract` | — | 启用 `.zip`、`.rar` 和 `.7z` 压缩包的自动解压 |
| `--no-auto-extract` | — | 禁用压缩包的自动解压 |
| `--throttle-schedule HH:MM-HH:MM` | — | 带宽限速的活跃时间窗口（例如 `09:00-18:00`） |
| `--throttle-limit MBPS` | — | 活跃限速时间段内的速度上限（单位：MB/s） |
| `--player CODE_OR_PATH` | `-p` | 为作品代码或文件夹路径启动 CLI 音频播放器 |
| `--transcode-format FORMAT` | — | 音频转码的目标格式 (`mp3`, `aac`, `flac`, `wav`) |
| `--normalize` | — | 启用 EBU R128 响度标准化 |
| `--lufs TARGET` | — | 响度标准化的目标 LUFS（默认：`-16.0`） |
| `--check-code` | — | 运行系统自动化测试套件（语法、导入、数据库与模块） |
| `--verbose` | — | 启用详细的 DEBUG 日志输出至 `singularity.log` |
| `--version` | `-v` | 显示版本信息并退出 |

**关于 `--update` 的说明：** 该参数会下载 GitHub 最新 Release 并直接覆盖解压到当前安装目录。您的 `config.json`、`history.db` 和 `singularity.log` 文件将被保留。强烈建议在开始自我更新前关闭应用程序的其他运行实例，以避免文件锁定问题。

### CLI 使用示例

```bash
# 直接下载作品
./asmr RJ01234567

# 为作品代码或文件夹启动 CLI 媒体播放器
./asmr -p RJ01234567
./asmr -p "/path/to/ASMR_Folder"

# 使用多线程分块下载（大于20MB的文件切分为8块并行下载）
./asmr --segmented-threshold 20 --segmented-chunks 8 RJ01234567

# 使用定时限速下载（在09:00至17:00之间限制速度为 2.5 MB/s）
./asmr --throttle-schedule 09:00-17:00 --throttle-limit 2.5 RJ01234567

# 按标签和声优在线搜索
./asmr --tag "耳かき 睡眠"
./asmr --va "本渡楓"

# 运行自动化系统完整性校验
./asmr --check-code
```

---

## <img src="docs/assets/icons/settings.svg" width="20" align="top"> 配置

`config.json` 会在首次启动时自动创建。可以直接编辑或通过交互式菜单中的 **[6] Settings** 进行更改。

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
<summary><b><img src="docs/assets/icons/settings.svg" width="20" align="top"> 完整配置键说明参考（点击展开 / 折叠）</b></summary>

<br>

| 配置键 | 默认值 | 说明 |
|-----|---------|-------------|
| <img src="docs/assets/icons/folder.svg" width="20" align="top"> `output_dir` | `"Downloads"` | 下载作品保存的文件夹路径 |
| <img src="docs/assets/icons/zap.svg" width="20" align="top"> `max_concurrent` | `3` | 并行文件下载数量 (1–20) |
| <img src="docs/assets/icons/globe.svg" width="20" align="top"> `proxy` | `null` | HTTP 或 SOCKS5 代理 URL。注意：SOCKS 代理需要 `aiohttp_socks` |
| <img src="docs/assets/icons/link.svg" width="20" align="top"> `mirror` | auto | API 镜像 URL — 启动时自动测速选择 |
| <img src="docs/assets/icons/music.svg" width="20" align="top"> `tag_audio` | `true` | 将元数据标签写入 MP3 / FLAC / OGG 文件 |
| <img src="docs/assets/icons/folder-open.svg" width="20" align="top"> `sort_files` | `false` | 按文件类型分类到 `Audio/`, `Images/`, `Text/` 子目录 |
| <img src="docs/assets/icons/tag.svg" width="20" align="top"> `dir_template` | `"{rj_id} {title}"` | 保存文件夹名称模板 |
| <img src="docs/assets/icons/clock.svg" width="20" align="top"> `timeout` | `60` | HTTP 请求超时时间（秒） |
| <img src="docs/assets/icons/shield.svg" width="20" align="top"> `dns` | `"1.1.1.1"` | DNS 服务器 — 使用 `1.1.1.1` 或 `8.8.8.8` 绕过运营商 DNS 封锁 |
| <img src="docs/assets/icons/signal.svg" width="20" align="top"> `bandwidth_limit_mbps` | `0.0` | 全局限速 (MB/s) — `0` 表示不限速 |
| <img src="docs/assets/icons/music.svg" width="20" align="top"> `create_playlist` | `true` | 下载完成后自动生成 `.m3u` 播放列表文件 |
| <img src="docs/assets/icons/globe.svg" width="20" align="top"> `audio_language_priority` | `["ja-jp","en-us","zh-cn"]` | 音频版本的语言首选项 |
| <img src="docs/assets/icons/tag.svg" width="20" align="top"> `tag_language_priority` | `["en-us"]` | 搜索结果中标签显示的语言首选项 |
| <img src="docs/assets/icons/sliders.svg" width="20" align="top"> `format_priority` | `["flac","wav","mp3",…]` | 当包含多种格式版本时的首选格式顺序 |
| <img src="docs/assets/icons/puzzle.svg" width="20" align="top"> `segmented_download_threshold_mb` | `50` | 触发多线程分块下载的文件大小阈值 (MB) |
| <img src="docs/assets/icons/zap.svg" width="20" align="top"> `segmented_download_chunks` | `4` | 分段下载时的并行分块连接数 |
| <img src="docs/assets/icons/package.svg" width="20" align="top"> `auto_extract_archives` | `true` | 下载后自动解压 `.zip`、`.rar` 和 `.7z` 压缩包 |
| <img src="docs/assets/icons/clock.svg" width="20" align="top"> `throttle_enabled` | `false` | 启用基于定时活跃时段的速度限制 |
| <img src="docs/assets/icons/clock.svg" width="20" align="top"> `throttle_active_hours` | `"09:00-18:00"` | 限速生效的活跃时间段 (HH:MM-HH:MM) |
| <img src="docs/assets/icons/trending-down.svg" width="20" align="top"> `throttle_limit_mbps` | `2.0` | 活跃时段内的速度限制上限 (MB/s) |
| <img src="docs/assets/icons/sliders.svg" width="20" align="top"> `auto_transcode_enabled` | `false` | 下载完成后自动对无损音频进行转码 |
| <img src="docs/assets/icons/music.svg" width="20" align="top"> `transcode_format` | `"mp3"` | 音频转码器的目标格式 (`mp3`, `aac`, `flac`, `wav`) |
| <img src="docs/assets/icons/sliders.svg" width="20" align="top"> `transcode_bitrate` | `"320k"` | 有损音频转码的目标比特率 |
| <img src="docs/assets/icons/volume-2.svg" width="20" align="top"> `normalize_loudness` | `true` | 启用 EBU R128 响度标准化 |
| <img src="docs/assets/icons/target.svg" width="20" align="top"> `target_lufs` | `-16.0` | 响度标准化的目标 LUFS 值为 -16.0 |
| <img src="docs/assets/icons/trash-2.svg" width="20" align="top"> `delete_original_after_transcode` | `false` | 转码成功后删除原始 WAV/FLAC 文件 |
| <img src="docs/assets/icons/clock.svg" width="20" align="top"> `last_update_check` | `0.0` | 自动管理 — 上次 GitHub 更新检查的时间戳 |

</details>

### `dir_template` 示例

| 模板 | 生成的文件夹名称 |
|----------|--------------------|
| `"{rj_id} {title}"` | `RJ01234567 作品标题` |
| `"{circle} - {title}"` | `社团名称 - 作品标题` |
| `"{year}/{circle}/{title}"` | `2024/社团名称/作品标题` |

### 语言首选项有效值

| 值 | 语言 |
|-------|----------|
| `ja-jp` | 日语 |
| `en-us` | 英语 |
| `zh-cn` | 中文 (简体) |

---

## <img src="docs/assets/icons/archive.svg" width="20" align="top"> 数据与文件

应用程序在根目录维护了几个有状态的文件。在进行自我更新或重大版本升级之前，建议备份 `config.json` 和 `history.db`。

- `config.json` — 配置文件（参见 [配置](#️-配置)）。
- `history.db` — 跟踪下载历史、队列、收藏和搜索历史的 SQLite 数据库文件。这是一个标准的 SQLite 文件，可以直接查看或备份。程序内也提供了数据库修复工具（参见 [系统工具](#8-system-utilities) 中的 **数据库修复与优化**）。
- `singularity.log` — 应用程序运行日志。默认记录 INFO、WARNING 和 ERROR 级别日志。使用 `--verbose` 参数可以记录 DEBUG 调试输出（参见 [故障排除](#-故障排除)）。

---

## <img src="docs/assets/icons/folder.svg" width="20" align="top"> 项目结构

```
asmr.one-downloader/
│
├── main.py                    # 主 CLI 程序入口
├── asmr                       # Linux/macOS 启动脚本
├── asmr.bat                   # Windows CMD 启动脚本
├── asmr.ps1                   # Windows PowerShell 启动脚本
├── setup.bat                  # 依赖安装脚本
├── verify.py                  # 系统完整性自动化测试套件
├── requirements.txt           # Python 依赖包列表
├── config.json                # 用户设置配置文件
├── history.db                 # SQLite 数据库与队列
├── singularity.log            # 程序运行日志文件
│
└── main/
    ├── app.py                 # UI 与交互式菜单逻辑
    ├── orchestrator.py        # 核心下载引擎
    ├── network.py             # HTTP 客户端与 DNS 解析器
    ├── db.py                  # SQLite 数据库管理器
    ├── config.py              # 配置管理器
    ├── models.py              # 数据结构与模型
    ├── player.py              # CLI 终端音频播放器
    ├── library.py             # 库审查与同步工具
    ├── audio.py               # 音频及 LRC 歌词标签写入
    ├── constants.py           # 系统常量与镜像列表
    └── transcoder/
        ├── __init__.py        # 转码包初始化
        ├── ffmpeg_engine.py   # FFmpeg 封装与 R128 引擎
        └── processor.py       # 音频与封面图转码器
```

---

## <img src="docs/assets/icons/help-circle.svg" width="20" align="top"> 常见问题与已知限制

- **区域封锁**：ASMR.ONE 积极封锁了东亚地区以外的连接。如果遇到连接超时或镜像测试失败，必须使用代理或 VPN（推荐 Cloudflare WARP）。
- **断点续传限制**：断点续传依赖于 ASMR.ONE 服务器支持的 HTTP `Range` 请求。虽然机制稳定，但如果本地分块损坏，会自动重新从该分段开始下载。
- **格式去重**：下载包含多种音频格式（如同时有 WAV 和 MP3）的作品时，下载器会自动根据配置的 `format_priority` 格式优先级跳过低优先级的格式，以节省磁盘空间和带宽。

---

## <img src="docs/assets/icons/search.svg" width="20" align="top"> 故障排除

### "All API mirrors are unreachable" (所有 API 镜像均不可达) 或连接错误
**ASMR.ONE 在东亚地区（日本、中国等）以外积极实施区域封锁。**
如果启动时的镜像测试失败，说明您的连接被封锁了。请使用 **Cloudflare WARP**：

1. 从 [https://one.one.one.one/](https://one.one.one.one/) 下载安装
2. 打开 WARP 设置 → 选择 **Traffic and DNS (UDP)**
3. 开启连接并重新启动下载器。

或者在 `config.json` 中配置 `proxy` 代理字段（例如 `"http://user:pass@ip:port"`）。

### FFmpeg 引擎与响度标准化问题
- **需要系统 FFmpeg**：EBU R128 响度标准化和音频转码功能要求系统中已安装 `ffmpeg` 并配置在环境变量 `PATH` 中。
- **Windows**：可以通过 `winget install FFmpeg` 安装，或从 [ffmpeg.org](https://ffmpeg.org/download.html) 下载并将其 `bin` 目录添加到 PATH。
- **Linux**：使用 `sudo apt install ffmpeg` 或 `sudo dnf install ffmpeg` 安装。
- **macOS**：使用 `brew install ffmpeg` 安装。

### CLI 媒体播放器与音频输出 (`pygame-ce`)
- 如果 CLI 媒体播放器无法播放声音，请检查系统音频输出设备是否正常工作且未静音。
- `pygame-ce` 会自动初始化默认音频混音器。如果未检测到音频设备，选择选项 `[10]` 时将输出警告提示。

### 压缩包提取 (.rar, .7z) 支持
- `.zip` 解压使用 Python 标准库，原生支持。
- `.7z` 和 `.rar` 自动解压需要 `py7zr` 和 `rarfile` 依赖包（通过 `pip install -r requirements.txt` 安装）。对于 `.rar` 压缩包，系统还需安装有 `unrar` 或 `bsdtar`。

### 下载反复卡住或频繁超时
- 增加 `config.json` 中的 `timeout` 超时数值（例如 `120`）
- 将 `max_concurrent` 并发数调小至 `1` 或 `2`
- 尝试更换 DNS 或开启代理

### 标签显示语言不正确
在 `config.json` 中设置 `tag_language_priority` 为您偏好的语言：
```json
"tag_language_priority": ["en-us"]          // 仅英语
"tag_language_priority": ["ja-jp", "en-us"] // 日语，回退为英语
```

### 恢复下载时进度条百分比显示不对
这是一个已知界面显示问题。下载依然是从正确的字节偏移量处正常断点续传的 — 随着数据传入，进度显示会自动自我修正。

### `singularity.log` 日志信息过多
默认情况下仅记录 `INFO`、`WARNING` 和 `ERROR` 级别日志。使用 `--verbose` 参数会开启 `DEBUG` 输出（记录每个 HTTP 请求、字节偏移、重试次数等）。仅在进行故障排查时建议开启 `--verbose`。

### 启动时弹出 "Fatal error" 致命错误提示
查看项目根目录下的 `singularity.log` 获取完整的错误堆栈追踪，或运行 `./asmr --check-code` 执行自动化测试套件。

---

## <img src="docs/assets/icons/handshake.svg" width="20" align="top"> 贡献

非常欢迎提交 Issue 和 Pull Request！

- 提交 Bug 报告（`bug_report.yml`）或功能请求（`feature_request.yml`）前请查阅 Issue 模板。
- Pull Request 请遵循现有的 PR 模板规范。
- 在提交 PR 前，请运行以下命令确保本地通过了自动化完整性测试：

  ```bash
  python verify.py
  ```

---

## <img src="docs/assets/icons/alert-triangle.svg" width="20" align="top"> 免责声明

- 本工具仅供个人学习使用，以及访问用户已合法取得权限的内容。
- 用户有责任遵守 ASMR.ONE 的服务条款及所在国家/地区的法律法规。
- 本项目与 ASMR.ONE 官方或其收录的社团/创作者无关。
- 严禁重新分发下载的付费内容。本工具不得用于绕过付费购买。

---

## <img src="docs/assets/icons/heart.svg" width="20" align="top"> 致谢

- **[ASMR.ONE](https://asmr.one/)** — 本工具交互的平台。
- **[FFmpeg](https://ffmpeg.org/)** — 用于音频转码和 EBU R128 响度标准化。
- 关键第三方 Python 库：`rich`, `pygame-ce`, `mutagen`, `py7zr`, `rarfile`, `aiohttp`。

---

## <img src="docs/assets/icons/file-text.svg" width="20" align="top"> 许可证

MIT License — 详见 [LICENSE](LICENSE) 文件。

*Created by [Takoyune](https://github.com/takoyune)*
