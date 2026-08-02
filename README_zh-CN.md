<div align="center">
  <h1>🎙️ ASMR.ONE 下载器</h1>
  <p><strong>一个基于终端的 <a href="https://asmr.one">ASMR.ONE</a> 异步下载器 — 持久化、支持断点续传、带宽限速且完全支持脚本化。</strong></p>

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

## 📋 目录

<div align="center">

| | | |
|:---:|:---:|:---:|
| [✨ 特性](#-特性) | [📦 要求](#-要求) | [🚀 安装](#-安装) |
| [▶️ 运行程序](#️-运行程序) | [🖥️ 交互式菜单](#️-使用--交互式菜单) | [🔧 CLI参数](#-使用--cli参数) |
| [⚙️ 配置](#️-配置) | [📁 项目结构](#-项目结构) | [🔍 故障排除](#-故障排除) |

</div>

---

## 🆕 v1.4.01082036 更新说明 (媒体生态系统与音频处理升级)

这次里程碑式的更新将下载器转变为一个成熟的媒体生态系统，引入了高级 FFmpeg 音频处理、智能库管理、多线程下载以及内置终端媒体播放器。

### 🎧 音频处理 & FFmpeg 引擎
- **EBU R128 响度标准化** — 自动将音轨标准化为 -16 LUFS 目标响度，以防止不同作品之间出现震耳欲聋的音量跳跃。
- **自动转码器** — 无损格式 (WAV/FLAC) 可以在下载后自动转码为节省空间的 MP3 320k 格式。
- **同步 LRC 歌词嵌入** — 自动解析 `.lrc` 字幕文件，并将其作为同步的 `USLT` / `LYRICS` ID3 标签嵌入到音频文件中。
- **封面艺术转码器** — WebP 和 AVIF 封面图像会自动转码为普遍支持的 JPG 格式。

### 📚 高级库管理
- **库健康审查器** — 将物理磁盘与 SQLite 数据库进行扫描比对，即时检测丢失的文件夹、损坏的 0 字节音轨或重复路径。
- **自动导入扫描器** — 将应用程序指向您现有的 ASMR 库目录。它将扫描 RJ 代码，获取官方 ASMR.ONE 元数据，并自动将其注册到数据库中。
- **智能播放列表生成器** — 使用基于 SQL 的标签或声优过滤器，即时生成标准的 `.m3u` 播放列表。

### 🚀 新一代下载引擎
- **分段多线程** — 大于 5MB 的文件会自动分割为多个并发 HTTP 块请求，大幅提升下载速度。
- **活跃时段带宽限速** — 根据一天中的时间配置不同的下载速度上限（例如，在工作时间限制为 2MB/s，夜间无限制）。
- **归档自动提取** — 下载的 `.zip`、`.rar` 和 `.7z` 压缩包会自动提取并扁平化到作品根文件夹中。

### 🎶 内置 CLI 媒体播放器
- **终端音频播放器** — 使用由 `pygame-ce` 驱动的全新交互式终端播放器，直接在命令行收听下载的作品。

---

## 🔒 历史重大更新

<details>
<summary><strong>v1.3.22072026 (搜索与语言全面大改)</strong></summary>

一次重大的体验升级，专注于更智能的在线搜索、与官方网站一致的标签过滤以及完整的多语言标签/音频语言配置。

### 🔍 在线搜索 — 全面重构
- **交互式搜索子菜单** — 选项 `[3] Search ASMR.ONE Online` 打开一个用于关键字、标签、声优和社团的专用子菜单。
- **结果表格新增标签列** — 搜索结果现在包含一个 **标签** 列。

### 🏷️ 官方网站标签语法
- 标签搜索现在使用与 ASMR.ONE 网站完全相同的过滤格式： **`$tagw:TAG$`**

### 🌐 双语言优先级设置
- 独立的 `audio_language_priority` 和 `tag_language_priority` (例如：`["ja-jp", "en-us"]`)。

</details>

<details>
<summary><strong>v1.2.07072026 (库与队列稳定性)</strong></summary>

### 🗄️ 下载引擎
- 具有可配置并发数的 **异步并发下载** (默认：3个并行文件)
- 使用 HTTP `Range` 请求头的 **断点续传支持** — `.tmp` 文件在会话之间保留
- 每个文件的 **3次重试循环**，并记录每次失败原因 (HTTP 状态码，异常类型)
- 通过配置文件中的 `bandwidth_limit_mbps` 实现 **令牌桶带宽限速**
- **启动时镜像测速** — 并行 ping 所有镜像，自动选择最快的一个

### 📚 库与队列
- 跟踪每次完成下载的 **SQLite 库** (`history.db`)
- **重复检测** — 自动跳过已拥有的作品
- **持久化队列** — 即使中断也能保留；使用 `--resume` 恢复
- **格式优先级去重** — 当同一音轨同时存在 WAV 和 MP3 时，仅下载首选格式

### 🖥️ CLI 与 UI
- **`--list`** — 打印完整的文件夹/文件树而不下载
- **`--dry-run`** — 模拟下载并显示文件大小
- **`--all`** — 跳过文件选择提示
- **`--batch`** — 加载包含作品代码 (RJ/VJ) 的 `.txt` 文件
- **会话报告** — 成功/失败/跳过计数、经过的时间、平均速度
- 队列完成时的 **Windows 提示音**

### 🎵 元数据与整理
- 通过 `mutagen` 添加 **音频标签** — MP3/FLAC/OGG 的标题、艺术家、专辑、封面
- 使用 `{rj_id}`, `{title}`, `{circle}`, `{year}` 的 `dir_template` 进行 **灵活的文件夹命名**
- 将文件整理到 `Audio/`, `Images/`, `Text/` 子目录的 **可选文件分类**

</details>

---

## ✨ 特性

### 下载引擎
- **异步并发下载** (基于 `asyncio` + `aiohttp`)。并发数可配置 (默认：3个并行文件)。
- **断点续传支持** — 下载使用 HTTP `Range` 请求头。保留 `.tmp` 文件，并在重新启动时扩展。
- 每个文件的 **3次重试循环**。故障与原因会被记录，并显示在会话报告中。
- **令牌桶带宽限速** — 设置 `bandwidth_limit_mbps` 全局限制下载速度。`0` = 无限制。
- **启动时镜像测速** — 并行 ping 所有配置的 API 镜像，自动选择最快的镜像。

### 库与队列
- **SQLite 库** (`history.db`) 追踪每次完成的下载：作品代码，标题，本地路径，文件大小，日期。
- **重复检测** — 在加入队列前跳过已拥有的作品。
- **持久化队列** — 下载队列存在于数据库中。中断的会话重启后仍然有效。使用 `--resume` 继续。
- **格式优先级去重** — 当作品包含多个格式版本时，仅下载首选格式。

### 在线搜索
- **关键字 / 标题搜索** — 搜索 ASMR.ONE 并获取带编号的交互式结果表格。
- **标签搜索** — 使用官方 ASMR.ONE 网站语法 (`$tagw:TAG$`)，支持多个标签。
- **声优与社团搜索** — 通过 CLI 参数或交互式子菜单进行专用过滤。
- **自定义语法过滤** — 完全支持 `$rate:`, `$duration:`, `$tagw:` 等 ASMR.ONE 查询运算符。
- **搜索结果的标签列** — 以您配置的语言 (日语，英语或中文) 显示。

### CLI 与 UI
- **`--search`** — 从命令行进行在线搜索。
- **`--tag`** — 使用官方网站语法进行标签过滤搜索。
- **`--list`** — 打印完整的文件夹/文件树而不下载。
- **`--dry-run`** — 模拟下载；显示文件和总大小，不写入任何内容。
- **`--all`** — 跳过文件选择提示；下载全部。
- **`--batch`** — 加载包含作品代码的 `.txt` 文件。
- **会话报告** — 每个作业完成后：成功/失败/跳过计数、经过的时间、平均速度。
- **Windows 提示音** — 完整队列结束时播放系统声音。

### 元数据与多语言支持
- **音频标签** (`mutagen`) — 写入 MP3、FLAC 和 OGG 的标题、艺术家、专辑和封面。
- **灵活的文件夹命名** — 使用 `{rj_id}`, `{title}`, `{circle}`, `{year}` 可配置的 ## 🔧 使用 — CLI参数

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

| 参数 | 缩写 | 说明 |
|------|-------|-------------|
| `work_codes` | — | 一个或多个要立即下载的作品代码 (RJ 或 VJ) |
| `--batch FILE` | `-b` | 包含作品代码的 `.txt` 文件路径 |
| `--search QUERY` | `-s` | 按关键字在线搜索 ASMR.ONE |
| `--tag TAGS` | `-t` | 使用官方 `$tagw:TAG$` 语法的标签搜索 |
| `--va NAME` | — | 按声优 / CV 名称搜索 |
| `--circle NAME` | — | 按社团名称搜索 |
| `--output DIR` | `-o` | 覆盖下载保存输出目录 |
| `--proxy URL` | — | 指定 HTTP 或 SOCKS5 代理 URL |
| `--all` | `-a` | 跳过文件选择提示；下载所有文件 |
| `--list` | — | 打印完整音轨树而不下载 |
| `--no-playlist` | — | 禁用自动生成 `.m3u` 播放列表 |
| `--export FILE` | — | 将库导出为 CSV 或 JSON |
| `--test` | — | 测试所有 API 镜像并显示详细延迟 |
| `--dry-run` | — | 模拟下载；显示文件列表和总大小 |
| `--resume` | — | 恢复队列中待处理的下载 |
| `--update` | `-u` | 从 GitHub 检查并应用更新 |
| `--segmented-threshold MB` | — | 触发分段下载的文件大小阈值 (MB, 默认: 50) |
| `--segmented-chunks N` | — | 大文件下载的并行分段数 (默认: 4) |
| `--auto-extract` | — | 开启 `.zip`, `.rar`, `.7z` 压缩包自动提取 |
| `--no-auto-extract` | — | 禁用压缩包自动提取 |
| `--throttle-schedule HH:MM-HH:MM` | — | 带宽限速的活跃时间段 (如 `09:00-18:00`) |
| `--throttle-limit MBPS` | — | 活跃时间段内的限速值 (MB/s) |
| `--player CODE_OR_PATH` | `-p` | 通过作品代码或文件夹路径启动 CLI 媒体播放器 |
| `--transcode-format FORMAT` | — | 音频转码的目标格式 (`mp3`, `aac`, `flac`, `wav`) |
| `--normalize` | — | 开启 EBU R128 响度标准化 |
| `--lufs TARGET` | — | 响度标准化的目标 LUFS (默认: `-16.0`) |
| `--check-code` | — | 运行系统测试套件 (语法、导入、数据库与模块) |
| `--verbose` | — | 在 `singularity.log` 中启用详细的 DEBUG 日志 |
| `--version` | `-v` | 显示版本信息并退出 |

### CLI 示例

```bash
# 直接下载作品
./asmr RJ01234567

# 指定作品代码或文件夹启动 CLI 媒体播放器
./asmr -p RJ01234567
./asmr -p "/path/to/ASMR_Folder"

# 多线程分段下载 (大于 20MB 的文件拆分为 8 个分段)
./asmr --segmented-threshold 20 --segmented-chunks 8 RJ01234567

# 带定时限速下载 (在 09:00 至 17:00 期间限制为 2.5 MB/s)
./asmr --throttle-schedule 09:00-17:00 --throttle-limit 2.5 RJ01234567

# 按标签和声优在线搜索
./asmr --tag "耳かき 睡眠"
./asmr --va "本渡楓"

# 运行自动化系统完整性测试
./asmr --check-code
```二步 — 安装依赖

**选项 A: 自动化 (Windows)**

```bat
setup.bat
```

只运行一次 — 创建虚拟环境并安装所有依赖。以后启动 `./asmr` 将自动使用该 venv。

**选项 B: 手动 (Windows / Linux / macOS)**

```bash
# (可选但推荐) 创建一个虚拟环境
python -m venv venv

# 激活它
# Windows (PowerShell):
.\venv\Scripts\Activate.ps1
# Windows (CMD):
venv\Scripts\activate.bat
# macOS / Linux:
source venv/bin/activate

# 安装依赖
pip install -r requirements.txt
```

### 第三步 — 验证安装

```bash
python main.py --version
```

---

## ▶️ 运行程序

### Windows

```powershell
./asmr              # 打开交互式菜单
./asmr RJ123456     # 直接下载
./asmr --help       # 所有可用的参数
```

> CMD 用户: `asmr.bat` 用法相同。

### Linux / macOS

```bash
chmod +x asmr       # 克隆后的一次性操作

./asmr              # 打开交互式菜单
./asmr RJ123456     # 直接下载
./asmr --list RJ123456      # 预览文件树
./asmr --dry-run RJ123456   # 模拟下载
./asmr --help               # 所有可用的参数
```

---

## 🖥️ 使用 — 交互式菜单

不带任何参数启动 `./asmr`：

```
┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓
┃                    ASMR.ONE DOWNLOADER                        ┃
┃                       by Takoyune                             ┃
┃               https://github.com/takoyune                     ┃
┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ 📚 Library: 11 works ━┛

  [1] Download (Work Codes) [下载 (作品代码)]
  [2] Batch Download from File [从文件批量下载]
  [3] Search ASMR.ONE Online [在线搜索 ASMR.ONE]
  ─────────────────────────
  [4] Library Browser [库浏览器]
  [5] Queue Manager [队列管理器]
  [6] Settings [设置]
  [7] Statistics Dashboard [统计仪表板]
  [8] System Utilities [系统实用工具]
  [9] ★ Favorites [收藏夹]
  [10] 🎵 Media Player [媒体播放器]
  [11] 📚 Library Tools [库管理工具]
  [12] 🎛️ Audio Transcoder & Normalizer [音频转码与标准化]
  ─────────────────────────
  [X] Exit [退出]
```

#### [1] Download (Work Codes)
输入一个或多个作品代码 (例如：`RJ123456 VJ01002074`)。程序获取元数据，显示完整的文件树，并让您通过数字或范围 (例如：`1 3-5 7`) 选择特定文件。留空则下载全部内容。

#### [2] Batch Download from File
输入一个包含作品代码 (RJ 或 VJ) 的 `.txt` 文件的路径，每行一个。所有代码都将被验证，与您的库核对并进入队列。

#### [3] Search ASMR.ONE Online
打开具有专用模式的搜索子菜单：
```
[1] 通用关键字 / 标题搜索
[2] 标签搜索 (例如：耳かき 睡眠 膝枕)
[3] 声优 / CV 搜索 (例如：本渡楓)
[4] 社团搜索
[5] 自定义语法过滤 ($tagw:, $rate:, $duration:, 等等)
[6] 最近搜索历史
[B] 返回主菜单
```

#### [4] Library Browser
按标题或社团名称搜索您的本地下载历史记录。打开作品文件夹，切换收藏状态 (`[F <code>]`)，或在内置播放器中播放 (`[P <code>]`)。

#### [5] Queue Manager
查看队列中当前的所有项目 (待处理 / 活跃 / 错误状态)。添加新代码、更改优先级、开始处理或清空队列。

#### [6] Settings
交互式编辑所有配置选项，包括：
- 下载目录、代理、镜像、最大并发数、带宽限制
- **定时带宽限速** — 设置活跃时间段 (如 `09:00-18:00`) 与速度上限
- **分段下载阈值** — 将大文件 (>50MB) 拆分为并行块下载
- **压缩包自动提取** — 开启 `.zip`, `.rar`, `.7z` 自动提取
- **语言优先级** — `audio_language_priority` 与 `tag_language_priority` (`ja-jp`, `en-us`, `zh-cn`)

#### [7] Statistics Dashboard
您的库的概览：作品总数、磁盘总大小、队列长度、平均作品大小。

#### [8] System Utilities
- **预检诊断 (Preflight Diagnostic)** — 检查系统完整性与依赖项。
- **数据库修复与优化** — `PRAGMA integrity_check` 与 `VACUUM`。
- **缓存清理** — 清理 `.tmp` 分块和选择状态文件。
- **网络镜像测试** — 测试所有 API 镜像并显示全局状态。
- **GitHub 发行说明与 Issue** — 查看最新的 GitHub Release 与 Open Issues。

#### [9] ★ Favorites [收藏夹]
快速访问收藏的作品列表。使用简单索引重新加入队列或管理收藏。

#### [10] 🎵 Media Player [媒体播放器]
基于 `pygame-ce` 的内置 CLI 终端音频播放器：
- 完整播放控制 (`P` 播放/暂停, `N` 下曲, `B` 上曲, `S` 停止, `+`/`-` 音量)
- `F` 搜索本地库并直接载入音频
- `O` 搜索在线 ASMR.ONE 试听流音频并播放
- `L` 输入 RJ 代码载入本地作品文件夹

#### [11] 📚 Library Tools [库管理工具]
- **在线元数据自动同步** — 更新本地作品的标签、评分和 CV 信息
- **库健康审查器** — 扫描磁盘与数据库，查找缺失文件夹、0字节音轨和重复路径
- **生成智能播放列表 (.m3u)** — 按关键字、收藏或评分筛选库并生成 `.m3u`
- **本地存储自动导入扫描器** — 自动扫描现有 RJ 文件夹并注册到数据库

#### [12] 🎛️ Audio Transcoder & Normalizer [音频转码与标准化]
- **作品文件夹批量转码** — 批量转码作品目录至 MP3/AAC/FLAC/WAV
- **EBU R128 响度标准化** — 目标响度标准化 (默认 -16 LUFS)
- **单音轨转码** — 单个音频文件的快速转换
- **转码器配置** — 切换下载后自动转码与默认码率设置

---

## 🔧 使用 — CLI参数

```
usage: ./asmr [-h] [-b FILE] [-a] [--list] [--export FILE] [--test]
              [--dry-run] [--resume] [--no-update-check] [--verbose]
              [--search QUERY] [--tag TAGS] [--va NAME] [--circle NAME] [-v]
              [rj_codes ...]
```

| 参数 | 缩写 | 说明 |
|------|-------|-------------|
| `work_codes` | — | 一个或多个要立即加入队列和下载的作品代码 (RJ 或 VJ) |
| `--batch FILE` | `-b` | 包含作品代码的 `.txt` 文件的路径，每行一个 |
| `--all` | `-a` | 跳过文件选择提示；下载所有音轨 |
| `--list` | — | 打印每个作品代码的完整音轨树并退出 |
| `--export FILE` | — | 将库导出为 CSV 或 JSON (例如 `library.csv`) |
| `--test` | — | 测试所有 API 镜像并显示延迟信息 |
| `--dry-run` | — | 显示将要下载的文件和总大小；不写入任何内容 |
| `--resume` | — | 跳过镜像测试和更新检查；立即处理现有队列 |
| `--no-update-check` | — | 在此会话中跳过 GitHub 更新检查 |
| `--verbose` | — | 将 DEBUG 级别的日志写入 `singularity.log` |
| `--search QUERY` | — | 在线搜索 ASMR.ONE 并显示交互式结果 |
| `--tag TAGS` | `-t` | 使用官方网站语法的标签搜索 (空格分隔的标签) |
| `--va NAME` | — | 按声优 / CV 名称搜索 |
| `--circle NAME` | — | 按社团名称搜索 |
| `--version` | `-v` | 打印版本并退出 |
| `--help` | `-h` | 显示使用摘要 |

### CLI 示例

```bash
# 下载单部作品
./asmr RJ01234567
./asmr VJ01002074

# 下载多部作品，跳过文件选择
./asmr --all RJ01234567 VJ01002074

# 在不下载的情况下预览文件树
./asmr --list RJ01234567

# 模拟下载 (显示大小，不写入)
./asmr --dry-run VJ01002074

# 按关键字搜索
./asmr --search "sleeping ASMR"

# 使用官方网站语法按标签搜索
./asmr --tag "耳かき 睡眠"

# 按声优搜索
./asmr --va "本渡楓"

# 按社团搜索
./asmr --circle "ろまあぽ"

# 从文件运行一批代码
./asmr --batch my_list.txt

# 批量下载文件中的所有内容，无提示
./asmr --batch my_list.txt --all

# 恢复中断的会话
./asmr --resume

# 调试失败的下载
./asmr --verbose RJ01234567
# 然后检查 singularity.log
```

---

## ⚙️ 配置

第一次启动时自动创建 `config.json`。直接编辑它或通过交互式菜单中的 **[6] Settings** 进行编辑。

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
<summary><b>⚙️ 配置参数详细说明 (点击展开 / 折叠)</b></summary>

<br>

| 键 | 默认值 | 说明 |
|-----|---------|-------------|
| 📁 `output_dir` | `"Downloads"` | 下载作品保存的位置 |
| ⚡ `max_concurrent` | `3` | 并行下载的文件数 (1–20) |
| 🌐 `proxy` | `null` | HTTP 或 SOCKS5 代理 URL |
| 🔗 `mirror` | auto | API 镜像 URL — 启动时自动设置 |
| 🎵 `tag_audio` | `true` | 将元数据标签写入 MP3 / FLAC / OGG |
| 📂 `sort_files` | `false` | 整理到 `Audio/`, `Images/`, `Text/` 子文件夹 |
| 🏷️ `dir_template` | `"{rj_id} {title}"` | 文件夹名称模板 |
| ⏱️ `timeout` | `60` | HTTP 请求超时 (秒) |
| 🛡️ `dns` | `"1.1.1.1"` | DNS 服务器 — 使用 `1.1.1.1` 或 `8.8.8.8` 绕过 ISP 封锁 |
| 📶 `bandwidth_limit_mbps` | `0.0` | 全局速度上限 (MB/s) — `0` = 无限制 |
| 🎵 `create_playlist` | `true` | 下载后生成 `.m3u` 播放列表文件 |
| 🌍 `audio_language_priority` | `["ja-jp","en-us","zh-cn"]` | 音频版本的首选语言 |
| 🏷️ `tag_language_priority` | `["en-us"]` | 搜索结果中显示标签的语言 |
| 🎚️ `format_priority` | `["flac","wav","mp3",…]` | 当某音轨有多个版本时的首选格式 |
| 🧩 `segmented_download_threshold_mb` | `50` | 触发多线程分段下载的文件大小阈值 (MB) |
| ⚡ `segmented_download_chunks` | `4` | 分段下载时的并行分段连接数 |
| 📦 `auto_extract_archives` | `true` | 下载后自动解压 `.zip`, `.rar`, `.7z` 压缩包 |
| ⏰ `throttle_enabled` | `false` | 启用基于定时调度的活跃时段带宽限速 |
| 🕒 `throttle_active_hours` | `"09:00-18:00"` | 应用限速的活跃时间段 (HH:MM-HH:MM) |
| 📉 `throttle_limit_mbps` | `2.0` | 活跃时间段内的限制速度 (MB/s) |
| 🎛️ `auto_transcode_enabled` | `false` | 下载后自动转码无损音频 |
| 🎵 `transcode_format` | `"mp3"` | 音频转码的目标格式 (`mp3`, `aac`, `flac`, `wav`) |
| 🎚️ `transcode_bitrate` | `"320k"` | 有损音频转码的目标码率 |
| 🔊 `normalize_loudness` | `true` | 启用 EBU R128 响度标准化 |
| 🎯 `target_lufs` | `-16.0` | 响度标准化的目标 LUFS |
| 🗑️ `delete_original_after_transcode` | `false` | 转码成功后删除原始 WAV/FLAC 文件 |
| 🕐 `last_update_check` | `0.0` | 自动管理 — 上次 GitHub 更新检查的时间戳 |

</details>

### `dir_template` 示例

| 模板 | 结果文件夹名 |
|----------|--------------------|
| `"{rj_id} {title}"` | `RJ01234567 Some Work Title` |
| `"{circle} - {title}"` | `SomeCircle - Some Work Title` |
| `"{year}/{circle}/{title}"` | `2024/SomeCircle/Some Work Title` |

### 语言优先级的值

| 值 | 语言 |
|-------|----------|
| `ja-jp` | 日语 |
| `en-us` | 英语 |
| `zh-cn` | 简体中文 |

---

## 📁 项目结构

```
asmr.one-downloader/
│
├── main.py                    # 主 CLI 入口点
├── asmr                       # Linux/macOS 启动脚本
├── asmr.bat                   # Windows CMD 启动脚本
├── asmr.ps1                   # Windows PowerShell 启动脚本
├── setup.bat                  # 依赖项安装脚本
├── verify.py                  # 系统测试与验证套件
├── requirements.txt           # Python 依赖包清单
├── config.json                # 用户配置文件
├── history.db                 # SQLite 数据库与队列
├── singularity.log            # 程序运行日志
│
└── main/
    ├── app.py                 # UI 与交互菜单
    ├── orchestrator.py        # 核心下载引擎
    ├── network.py             # HTTP 客户端与 DNS
    ├── db.py                  # 数据库管理器
    ├── config.py              # 配置管理器
    ├── models.py              # 数据结构与模型
    ├── player.py              # CLI 终端媒体播放器
    ├── library.py             # 库审计与同步工具
    ├── audio.py               # 音频与 LRC 歌词标记
    ├── constants.py           # 常量与镜像定义
    └── transcoder/
        ├── __init__.py        # 包初始化文件
        ├── ffmpeg_engine.py   # FFmpeg 封装与 R128
        └── processor.py       # 音频与封面图转码器
```

---

## 🔍 故障排除

### "All API mirrors are unreachable" (所有API镜像不可达) 或 连接错误
**ASMR.ONE 在东亚 (日本，中国等) 之外被主动限制区域。**
如果启动时的镜像测试失败，您的连接可能已被屏蔽。请使用 **Cloudflare WARP**：

1. 从 [https://one.one.one.one/](https://one.one.one.one/) 下载
2. 打开 WARP 设置 → 选择 **Traffic and DNS (UDP)**
3. 开启连接，然后重启下载器。

或在 `config.json` 中设置 `proxy` 字段 (例如：`"http://user:pass@ip:port"`)。

### FFmpeg 引擎与响度标准化问题
- **需要系统 FFmpeg**：EBU R128 响度标准化与音频转码需要安装 `ffmpeg` 并将其添加至系统的 `PATH`。
- **Windows**：通过 `winget install FFmpeg` 安装或从 [ffmpeg.org](https://ffmpeg.org/download.html) 下载并将 `bin` 添加至 PATH。
- **Linux**：通过 `sudo apt install ffmpeg` 或 `sudo dnf install ffmpeg` 安装。
- **macOS**：通过 `brew install ffmpeg` 安装。

### CLI 媒体播放器与音频输出 (`pygame-ce`)
- 如果 CLI 媒体播放器无法播放音频，请检查系统音频输出设备是否活动且未静音。
- `pygame-ce` 会自动初始化默认混音器。若未检测到音频设备，选项 `[10]` 将输出警告消息。

### 压缩包解压 (.rar, .7z) 支持
- `.zip` 解压通过 Python 标准库开箱即用。
- `.7z` 与 `.rar` 自动解压需要 `py7zr` 和 `rarfile` 包 (通过 `pip install -r requirements.txt` 安装)。对于 `.rar` 归档包，系统需存在 `unrar` 或 `bsdtar`。

### 下载反复挂起或超时
- 增加 `config.json` 中的 `timeout` (例如：`120`)
- 减少 `max_concurrent` 至 `1` 或 `2`
- 尝试更换 DNS 或启用代理

### 标签显示语言错误
将 `config.json` 中的 `tag_language_priority` 设置为您首选的语言：
```json
"tag_language_priority": ["en-us"]          // 仅英语
"tag_language_priority": ["ja-jp", "en-us"] // 日语，失败则回退到英语
```

### 恢复下载时进度条百分比起点错误
这是一个已知的显示问题。下载实际上是从正确的字节偏移量正确恢复的 — 随着数据的流入，显示会自动修正。

### `singularity.log` 噪音太大
默认情况下，仅记录 `INFO`, `WARNING` 和 `ERROR` 消息。`--verbose` 参数会添加 `DEBUG` 输出 (每个 HTTP 请求，字节偏移量，重试尝试次数)。仅在积极调试时使用 `--verbose`。

### 启动时出现含糊信息的 "Fatal error" (致命错误)
请检查项目根目录中的 `singularity.log` 以获取完整的追踪日志，或运行 `./asmr --check-code` 执行自动化测试套件。

---

## 📝 许可证

MIT 许可证 — 详见 [LICENSE](LICENSE)。

*由 [Takoyune](https://github.com/takoyune) 创建*
