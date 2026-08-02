<div align="center">
  <h1>🎙️ ASMR.ONE ダウンローダー</h1>
  <p><strong><a href="https://asmr.one">ASMR.ONE</a> 用の非同期ターミナルベースダウンローダー — 永続的、再開可能、帯域幅制限付き、フルスクリプト対応。</strong></p>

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

## 📋 目次

<div align="center">

| | | |
|:---:|:---:|:---:|
| [✨ 特徴](#-特徴) | [📦 要件](#-要件) | [🚀 インストール](#-インストール) |
| [▶️ アプリの実行](#️-アプリの実行) | [🖥️ インタラクティブメニュー](#️-使い方--インタラクティブメニュー) | [🔧 CLIフラグ](#-使い方--cliフラグ) |
| [⚙️ 設定](#️-設定) | [📁 プロジェクト構造](#-プロジェクト構造) | [🔍 トラブルシューティング](#-トラブルシューティング) |

</div>

---

## 🆕 v1.4.01082036 の新機能 (メディアエコシステム & オーディオ処理アップデート)

この記念碑的なアップデートにより、ダウンローダーは本格的なメディアエコシステムへと進化し、高度なFFmpegオーディオ処理、インテリジェントなライブラリ管理、マルチスレッドダウンロード、そして内蔵のターミナルメディアプレーヤーが導入されました。

### 🎧 オーディオ処理 & FFmpegエンジン
- **EBU R128 ラウドネス正規化** — 音声トラックを自動的に -16 LUFS のターゲットラウドネスに正規化し、異なる作品間での耳をつんざくような音量ジャンプを防ぎます。
- **自動トランスコーダー** — 可逆フォーマット (WAV/FLAC) を、ダウンロード後にスペースを節約できる MP3 320k に自動的にトランスコードできます。
- **同期LRC歌詞の埋め込み** — `.lrc` 字幕ファイルを自動的に解析し、同期された `USLT` / `LYRICS` ID3タグとして音声ファイル内に埋め込みます。
- **カバーアートトランスコーダー** — WebP および AVIF カバー画像を、汎用的にサポートされている JPG フォーマットに自動的にトランスコードします。

### 📚 高度なライブラリ管理
- **ライブラリヘルスオーディター** — 物理ディスクを SQLite データベースと照合してスキャンし、欠落しているフォルダ、破損した 0 バイトのトラック、または重複するパスを即座に検出します。
- **自動インポートスキャナー** — アプリを既存の ASMR ライブラリディレクトリに指定します。RJ コードをスキャンし、公式の ASMR.ONE メタデータを取得して、自動的にデータベースに登録します。
- **スマートプレイリストジェネレーター** — SQL ベースのタグまたは声優フィルターを使用して、標準の `.m3u` プレイリストをその場で生成します。

### 🚀 次世代ダウンロードエンジン
- **セグメント化マルチスレッド** — 5MB を超えるファイルは、複数の同時 HTTP チャンクリクエストに自動的に分割され、ダウンロード速度が大幅に向上します。
- **アクティブ時間帯の帯域幅制限** — 時間帯に基づいて異なるダウンロード速度の上限を設定します (例: 勤務時間は 2MB/s に制限し、夜間は無制限にする)。
- **アーカイブ自動展開** — ダウンロードした `.zip`、`.rar`、および `.7z` アーカイブを自動的に展開し、ルートの作品フォルダにフラット化します。

### 🎶 内蔵 CLI メディアプレーヤー
- **ターミナルオーディオプレーヤー** — 新しい `pygame-ce` 駆動のインタラクティブなターミナルプレーヤーを使用して、コマンドラインから直接ダウンロードした作品を聴くことができます。

---

## 🔒 過去の主要なアップデート

<details>
<summary><strong>v1.3.22072026 (検索と言語の全面刷新)</strong></summary>

スマートなオンライン検索、公式ウェブサイトを再現するタグフィルタリング、そして完全な多言語タグ/音声言語設定に焦点を当てた主要なQoL（Quality of Life）アップデートです。

### 🔍 オンライン検索 — 全面刷新
- **インタラクティブな検索サブメニュー** — オプション `[3] ASMR.ONE をオンラインで検索` がキーワード、タグ、CV、サークル専用のサブメニューを開くようになりました。
- **検索結果テーブルのタグ列** — 検索結果に **タグ** 列が追加されました。

### 🏷️ 公式ウェブサイトのタグ構文
- タグ検索で、ASMR.ONE ウェブサイトと全く同じフィルター形式を使用するようになりました： **`$tagw:TAG$`**

### 🌐 デュアル言語の優先設定
- `audio_language_priority` と `tag_language_priority` の独立設定（例: `["ja-jp", "en-us"]`）。

</details>

<details>
<summary><strong>v1.2.07072026 (ライブラリとキューの安定性)</strong></summary>

### 🗄️ ダウンロードエンジン
- 設定可能な同時実行数による **非同期の同時ダウンロード** (デフォルト: 3ファイル並列)
- HTTP `Range` ヘッダーを使用した **再開サポート** — `.tmp` ファイルはセッション間で保持されます
- 各ファイルの失敗理由（HTTPステータス、例外タイプ）を記録する **3回の再試行ループ**
- 設定の `bandwidth_limit_mbps` を介した **トークンバケット帯域幅制限**
- **起動時のミラースピードテスト** — 全てのミラーに並行してpingを送信し、最速のものを自動的に選択します

### 📚 ライブラリとキュー
- 完了したすべてのダウンロードを記録する **SQLiteライブラリ** (`history.db`)
- **重複の検出** — 既に所有している作品は自動的にスキップされます
- **永続的なキュー** — 中断後も残ります; `--resume` で続行します
- **フォーマット優先順位の重複排除** — 同じトラックにWAVとMP3が存在する場合、優先されるフォーマットのみがダウンロードされます

### 🖥️ CLI と UI
- **`--list`** — ダウンロードせずに完全なフォルダ/ファイルツリーを表示します
- **`--dry-run`** — ダウンロードをシミュレートし、ファイルサイズを表示します
- **`--all`** — ファイル選択プロンプトをスキップします
- **`--batch`** — 作品コード (RJ/VJ) の `.txt` ファイルを読み込みます
- **セッションレポート** — 成功/失敗/スキップされた数、経過時間、平均速度
- キュー完了時の **Windows 完了ビープ音**

### 🎵 メタデータと整理
- `mutagen` を使用した **オーディオタグ付け** — MP3/FLAC/OGGのタイトル、アーティスト、アルバム、カバーアート
- `{rj_id}`, `{title}`, `{circle}`, `{year}` を使用した `dir_template` による **柔軟なフォルダ命名**
- `Audio/`, `Images/`, `Text/` サブディレクトリへの **オプションのファイル並べ替え**

</details>

---

## ✨ 特徴

### ダウンロードエンジン
- `asyncio` + `aiohttp` による **非同期の同時ダウンロード**。同時実行数は設定可能（デフォルト: 3ファイル並列）。
- **再開サポート** — HTTP `Range` ヘッダーを使用します。`.tmp` ファイルはセッション間で保持され、再開時に拡張されます。
- ファイルごとの **3回の再試行ループ**。失敗は理由とともに記録され、セッションレポートに表示されます。
- **トークンバケット帯域幅制限** — グローバルなダウンロード速度の上限を設定するには `bandwidth_limit_mbps` を設定します。`0` = 無制限。
- **起動時のミラースピードテスト** — 設定されたすべてのAPIミラーに並行してpingを送信し、最速のものを自動的に選択します。

### ライブラリとキュー
- **SQLiteライブラリ** (`history.db`) は完了したすべてのダウンロードを追跡します: 作品コード、タイトル、ローカルパス、ファイルサイズ、日付。
- **重複の検出** — 既に所有している作品は、キューに追加される前にスキップされます。
- **永続的なキュー** — ダウンロードキューはデータベース内に保存されます。中断されたセッションは再起動後も存続します。続行するには `--resume` を使用します。
- **フォーマット優先順位の重複排除** — 作品に複数のフォーマットバージョンが含まれている場合、優先されるフォーマットのみがダウンロードされます。

### オンライン検索
- **キーワード / タイトル検索** — ASMR.ONE を検索し、インタラクティブな番号付き結果テーブルを取得します。
- **タグ検索** — 公式ASMR.ONEウェブサイトの構文 (`$tagw:TAG$`) を使用し、複数のタグをサポートしています。
- **声優＆サークル検索** — CLIフラグまたはインタラクティブなサブメニューを介した専用のフィルター。
- **カスタム構文フィルター** — `$rate:`, `$duration:`, `$tagw:` およびその他の ASMR.ONE クエリ演算子を完全にサポート。
- **検索結果のタグ列** — 設定された言語（日本語、英語、または中国語）で表示されます。

### CLI と UI
- **`--search`** — コマンドラインからオンラインで検索します。
- **`--tag`** — 公式ウェブサイトの構文を使用したタグフィルター検索。
- **`--list`** — ダウンロードせずに完全なフォルダ/ファイルツリーを表示します。
- **`--dry-run`** — ダウンロードをシミュレートします; ファイルと合計サイズを表示し、何も書き込みません。
- **`--all`** — ファイル選択プロンプトをスキップし、すべてをダウンロードします。
- **`--batch`** — 作品コードの `.txt` ファイルを読み込みます。
- **セッションレポート** — 各ジョブの終了後: 成功/失敗/スキップされた数、経過時間、平均速度。
- **Windows 完了ビープ音** — 全てのキューが終了したときにシステムサウンドが鳴ります。

### メタデータと多言語対応
- **オーディオタグ付け** (`mutagen`) — タイトル、アーティスト、アルバム、カバーアートが MP3, FLAC, OGG に書き込まれます。
- **柔軟なフォルダ命名** — `{rj_id}`, `{title}`, `{circle}`, `{year}` を使用して設定可能な `dir_template`。
- **オプションのファイル並べ替え** — `sort_files` を有効にして `Audio/`, `Images/`, `Text/` に整理します。
- **デュアル言語優先設定** — 音声エディションとタグ表示の言語を個別に制御します。

---

## 📦 要件

- **Python 3.10 以上** — [python.org](https://www.python.org/downloads/)
- ANSIカラーをサポートするターミナル:
  - Windows: **Windows Terminal** (推奨)、VS Code ターミナル、または PowerShell 7+
  - macOS/Linux: モダンなターミナルエミュレーター
- **Git** (クローン用) — [git-scm.com](https://git-scm.com/)

Pythonパッケージ (`setup.bat` または `pip install -r requirements.txt` によって自動的にインストールされます):

| パッケージ | 目的 |
|---------|---------|
| `aiohttp` | ダウンロードとAPI呼び出しのための非同期HTTPクライアント |
| `aiofiles` | ダウンロードチャンクを書き込むための非同期ファイル I/O |
| `aiodns` | カスタム DNS リゾルバー (ISP レベルのブロックを回避) |
| `rich` | ターミナル UI — プログレスバー、テーブル、パネル、カラー |
| `mutagen` | オーディオメタデータタグ付け (MP3, FLAC, OGG) |
| `pydantic` | 設定の検証とスキーマの強制 |
| `requests` | 同期的な GitHub アップデートチェック |
| `packaging` | アップデート比較のためのバージョン文字列解析 |
| `pygame-ce` | CLI インタラクティブメディアプレーヤーのオーディオ再生エンジン |
| `pillow` | カバーアートトランスコーダー (WebP/AVIF から JPG) |
| `py7zr` | `.7z` アーカイブの自動展開 |
| `rarfile` | `.rar` アーカイブの自動展開 |

---

## 🚀 インストール

### ステップ 1 — リポジトリをクローンする

```bash
git clone https://github.com/takoyune/asmr.one-downloader.git
cd asmr.one-downloader
```

または、GitHub から ZIP を直接ダウンロードし、任意のフォルダに解凍します。

### ステップ 2 — 依存関係をインストールする

**オプション A: 自動 (Windows)**

```bat
setup.bat
```

一度だけ実行します — 仮想環境を作成し、すべての依存関係をインストールします。以降の `./asmr` の起動では自動的にvenvが使用されます。

**オプション B: 手動 (Windows / Linux / macOS)**

```bash
# (オプションだが推奨) 仮想環境を作成する
python -m venv venv

# アクティブにする
# Windows (PowerShell):
.\venv\Scripts\Activate.ps1
# Windows (CMD):
venv\Scripts\activate.bat
# macOS / Linux:
source venv/bin/activate

# 依存関係をインストールする
pip install -r requirements.txt
```

### ステップ 3 — インストールを確認する

```bash
python main.py --version
```

---

## ▶️ アプリの実行

### Windows

```powershell
./asmr              # インタラクティブメニューを開く
./asmr RJ123456     # 直接ダウンロードする
./asmr --help       # すべての利用可能なフラグ
```

> CMDユーザー: `asmr.bat` も同じように機能します。

### Linux / macOS

```bash
chmod +x asmr       # クローン後の一度だけのステップ

./asmr              # インタラクティブメニューを開く
./asmr RJ123456     # 直接ダウンロードする
./asmr --list RJ123456      # ファイルツリーをプレビューする
./asmr --dry-run RJ123456   # ダウンロードをシミュレートする
./asmr --help               # すべての利用可能なフラグ
```

---

## 🖥️ 使い方 — インタラクティブメニュー

引数なしで `./asmr` を起動します:

```
┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓
┃                    ASMR.ONE DOWNLOADER                        ┃
┃                       by Takoyune                             ┃
┃               https://github.com/takoyune                     ┃
┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ 📚 Library: 11 works ━┛

  [1] Download (Work Codes) [作品コードでダウンロード]
  [2] Batch Download from File [ファイルからの一括ダウンロード]
  [3] Search ASMR.ONE Online [ASMR.ONE をオンラインで検索]
  ─────────────────────────
  [4] Library Browser [ライブラリブラウザ]
  [5] Queue Manager [キューマネージャー]
  [6] Settings [設定]
  [7] Statistics Dashboard [統計ダッシュボード]
  [8] System Utilities [システムユーティリティ]
  [9] ★ Favorites [お気に入り]
  [10] 🎵 Media Player [メディアプレーヤー]
  [11] 📚 Library Tools [ライブラリツール]
  [12] 🎛️ Audio Transcoder & Normalizer [トランスコーダー & 正規化]
  ─────────────────────────
  [X] Exit [終了]
```

#### [1] Download (Work Codes)
1つ以上の作品コードを入力します（例: `RJ123456 VJ01002074`）。アプリはメタデータを取得し、完全なファイルツリーを表示し、番号または範囲（例: `1 3-5 7`）で特定のファイルを選択できるようにします。空白のままにするとすべてがダウンロードされます。

#### [2] Batch Download from File
1行に1つの作品コード（RJまたはVJ）が含まれる `.txt` ファイルへのパスを入力します。すべてのコードが検証され、ライブラリと照合された後、キューに追加されます。

#### [3] Search ASMR.ONE Online
専用のモードを持つ検索サブメニューを開きます:
```
[1] 一般的なキーワード / タイトル検索
[2] タグ検索 (例: 耳かき 睡眠 膝枕)
[3] 声優 / CV検索 (例: 本渡楓)
[4] サークル検索
[5] カスタム構文フィルター ($tagw:, $rate:, $duration:, など)
[6] 最近の検索履歴
[B] メインメニューに戻る
```

#### [4] Library Browser
ローカルのダウンロード履歴をタイトルまたはサークル名で検索します。作品フォルダを開く、お気に入りの切り替え (`[F <code>]`)、または内蔵メディアプレーヤーでの再生 (`[P <code>]`) が可能です。

#### [5] Queue Manager
現在キューにあるすべてのアイテム（保留 / アクティブ / エラーステータス）を表示します。新しいコードを追加したり、優先順位を変更したり、処理を開始したり、アイテムをクリアしたりできます。

#### [6] Settings
以下を含むすべての設定オプションを対話形式で編集します:
- ダウンロードディレクトリ、プロキシ、ミラー、最大同時ダウンロード数、帯域幅制限
- **スケジュールベースの帯域幅制限** — アクティブな時間帯（例: `09:00-18:00`）と制限速度を設定
- **セグメント化チャンク閾値** — 大容量ファイル（>50MB）を並列チャンクに分割
- **アーカイブ自動展開** — `.zip`, `.rar`, `.7z` の自動展開の切り替え
- **言語優先順位** — `audio_language_priority` および `tag_language_priority` (`ja-jp`, `en-us`, `zh-cn`)

#### [7] Statistics Dashboard
ライブラリの概要: 総作品数、ディスク上の総サイズ、キューの長さ、平均作品サイズ。

#### [8] System Utilities
- **事前診断 (Preflight Diagnostic)** — システムの整合性と依存関係のチェック。
- **データベース修復 & 最適化** — `PRAGMA integrity_check` および `VACUUM`。
- **キャッシュクリーナー** — `.tmp` チャンクおよび選択状態のクリア。
- **ネットワークミラーテスト** — グローバルステータスチェック付きで全ミラーにping。
- **GitHub リリースノート & Issues** — 最新リリースノートとオープンIssuesの確認。

#### [9] ★ Favorites (お気に入り)
お気に入りに登録した作品のクイックアクセスリスト。シンプルなインデックスでキューに再追加したり管理できます。

#### [10] 🎵 Media Player (メディアプレーヤー)
`pygame-ce` を搭載した内蔵 CLI ターミナルオーディオプレーヤー:
- 完全な再生コントロール (`P` 再生/一時停止, `N` 次へ, `B` 前へ, `S` 停止, `+`/`-` 音量)
- `F` ローカルライブラリを検索してトラックを直接ロード
- `O` ASMR.ONE オンラインプレビュー音声を検索してストリーミング再生
- `L` RJコードを指定して作品フォルダをロード

#### [11] 📚 Library Tools (ライブラリツール)
- **オンラインメタデータの自動同期** — ローカル作品のタグ、評価、CV情報を更新
- **ライブラリヘルスオーディター** — ディスクとDBを走査し、欠落フォルダ、0バイトトラック、重複を検出
- **スマートプレイリスト生成 (.m3u)** — キーワード、お気に入り、評価でフィルタリングして `.m3u` を生成
- **ローカルストレージ自動インポートスキャナー** — 既存のRJフォルダを自動検出してDBに登録

#### [12] 🎛️ Audio Transcoder & Normalizer (トランスコーダー & ラウドネス正規化)
- **作品フォルダの一括トランスコード** — MP3/AAC/FLAC/WAV に一括変換
- **EBU R128 ラウドネス正規化** — ターゲットラウドネスの正規化 (デフォルト: -16 LUFS)
- **単一トラックのトランスコード** — 個別トラックのクイック変換
- **トランスコーダー設定** — ダウンロード後の自動トランスコードやデフォルトビットレートの設定

---

## 🔧 使い方 — CLIフラグ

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

| フラグ | 短縮形 | 説明 |
|------|-------|-------------|
| `work_codes` | — | すぐにダウンロードするための1つ以上の作品コード (RJ または VJ) |
| `--batch FILE` | `-b` | 作品コードが含まれる `.txt` ファイルへのパス |
| `--search QUERY` | `-s` | キーワードで ASMR.ONE をオンライン検索します |
| `--tag TAGS` | `-t` | 公式の `$tagw:TAG$` 構文を使用したタグ検索 |
| `--va NAME` | — | 声優 / CV 名で検索します |
| `--circle NAME` | — | サークル名で検索します |
| `--output DIR` | `-o` | 保存先出力ディレクトリを上書き指定します |
| `--proxy URL` | — | HTTP または SOCKS5 プロキシ URL を指定します |
| `--all` | `-a` | ファイル選択プロンプトをスキップし、全ファイルをダウンロードします |
| `--list` | — | ダウンロードせずに完全なトラックツリーを出力します |
| `--no-playlist` | — | 自動 `.m3u` プレイリスト生成を無効化します |
| `--export FILE` | — | ライブラリを CSV または JSON にエクスポートします |
| `--test` | — | すべてのAPIミラーをテストし、詳細なレイテンシを表示します |
| `--dry-run` | — | ダウンロードをシミュレートし、ファイルリストと合計サイズを表示します |
| `--resume` | — | キューにある保留中のダウンロードを再開します |
| `--update` | `-u` | GitHub からアップデートを確認して適用します |
| `--segmented-threshold MB` | — | セグメント分割ダウンロードをトリガーするファイルサイズ閾値 (MB, デフォルト: 50) |
| `--segmented-chunks N` | — | 大容量ダウンロード用の並列チャンク数 (デフォルト: 4) |
| `--auto-extract` | — | `.zip`, `.rar`, `.7z` アーカイブの自動解凍を有効化します |
| `--no-auto-extract` | — | アーカイブの自動解凍を無効化します |
| `--throttle-schedule HH:MM-HH:MM` | — | 帯域制限を適用するアクティブ時間帯 (例: `09:00-18:00`) |
| `--throttle-limit MBPS` | — | アクティブ時間帯の制限速度 (MB/s) |
| `--player CODE_OR_PATH` | `-p` | 作品コードまたはフォルダパスで CLI メディアプレーヤーを起動します |
| `--transcode-format FORMAT` | — | オーディオトランスコードのターゲットフォーマット (`mp3`, `aac`, `flac`, `wav`) |
| `--normalize` | — | EBU R128 ラウドネス正規化を有効化します |
| `--lufs TARGET` | — | ラウドネス正規化のターゲット LUFS (デフォルト: `-16.0`) |
| `--check-code` | — | システムテストスイート (構文、インポート、DB、モジュール) を実行します |
| `--verbose` | — | `singularity.log` に詳細な DEBUG ログを出力します |
| `--version` | `-v` | バージョン情報を表示して終了します |

### CLI の例

```bash
# 作品を直接ダウンロードする
./asmr RJ01234567

# 作品コードまたはフォルダ指定で CLI メディアプレーヤーを起動する
./asmr -p RJ01234567
./asmr -p "/path/to/ASMR_Folder"

# マルチスレッドチャンク分割でダウンロード (20MB超のファイルを8チャンク分割)
./asmr --segmented-threshold 20 --segmented-chunks 8 RJ01234567

# 時間帯制限付きでダウンロード (09:00〜17:00の間は 2.5 MB/s に制限)
./asmr --throttle-schedule 09:00-17:00 --throttle-limit 2.5 RJ01234567

# タグと声優名でオンライン検索する
./asmr --tag "耳かき 睡眠"
./asmr --va "本渡楓"

# 自動システム整合性テストを実行する
./asmr --check-code
```

---

## ⚙️ 設定

`config.json` は初回起動時に自動的に作成されます。直接編集するか、インタラクティブメニューの **[6] Settings** から編集します。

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
<summary><b>⚙️ 設定キーの詳細リファレンス (クリックで展開 / 折りたたみ)</b></summary>

<br>

| キー | デフォルト | 説明 |
|-----|---------|-------------|
| 📁 `output_dir` | `"Downloads"` | ダウンロードした作品が保存される場所 |
| ⚡ `max_concurrent` | `3` | 並行ファイルダウンロード数 (1–20) |
| 🌐 `proxy` | `null` | HTTP または SOCKS5 プロキシ URL |
| 🔗 `mirror` | auto | API ミラー URL — 起動時に自動的に設定されます |
| 🎵 `tag_audio` | `true` | メタデータタグを MP3 / FLAC / OGG に書き込みます |
| 📂 `sort_files` | `false` | `Audio/`, `Images/`, `Text/` サブフォルダに整理します |
| 🏷️ `dir_template` | `"{rj_id} {title}"` | フォルダ名のテンプレート |
| ⏱️ `timeout` | `60` | HTTP リクエストのタイムアウト（秒） |
| 🛡️ `dns` | `"1.1.1.1"` | DNS サーバー — ISP ブロックを回避するには `1.1.1.1` または `8.8.8.8` を使用します |
| 📶 `bandwidth_limit_mbps` | `0.0` | グローバルな MB/s 単位の速度制限 — `0` = 無制限 |
| 🎵 `create_playlist` | `true` | ダウンロード後に `.m3u` プレイリストファイルを生成します |
| 🌍 `audio_language_priority` | `["ja-jp","en-us","zh-cn"]` | 音声エディションの優先言語 |
| 🏷️ `tag_language_priority` | `["en-us"]` | 検索結果にタグを表示する言語 |
| 🎚️ `format_priority` | `["flac","wav","mp3",…]` | トラックに複数のバージョンがある場合の優先フォーマット |
| 🧩 `segmented_download_threshold_mb` | `50` | マルチスレッド分割ダウンロードを開始するファイルサイズ閾値 (MB) |
| ⚡ `segmented_download_chunks` | `4` | セグメント分割ダウンロード時の並列接続チャンク数 |
| 📦 `auto_extract_archives` | `true` | ダウンロード後に `.zip`, `.rar`, `.7z` アーカイブを自動解凍 |
| ⏰ `throttle_enabled` | `false` | スケジュールベースの帯域制限を有効化 |
| 🕒 `throttle_active_hours` | `"09:00-18:00"` | 速度制限を適用するアクティブ時間帯 (HH:MM-HH:MM) |
| 📉 `throttle_limit_mbps` | `2.0` | アクティブ時間帯の制限速度 (MB/s) |
| 🎛️ `auto_transcode_enabled` | `false` | ダウンロード後にロスレス音声を自動トランスコード |
| 🎵 `transcode_format` | `"mp3"` | オーディオトランスコーダーのターゲットフォーマット (`mp3`, `aac`, `flac`, `wav`) |
| 🎚️ `transcode_bitrate` | `"320k"` | 非可逆トランスコードのターゲットビットレート |
| 🔊 `normalize_loudness` | `true` | EBU R128 ラウドネス正規化を有効化 |
| 🎯 `target_lufs` | `-16.0` | ラウドネス正規化のターゲット LUFS |
| 🗑️ `delete_original_after_transcode` | `false` | トランスコード成功後に元の WAV/FLAC ファイルを削除 |
| 🕐 `last_update_check` | `0.0` | 自動管理 — 最後の GitHub アップデート確認タイムスタンプ |

</details>

### `dir_template` の例

| テンプレート | 結果のフォルダ名 |
|----------|--------------------|
| `"{rj_id} {title}"` | `RJ01234567 Some Work Title` |
| `"{circle} - {title}"` | `SomeCircle - Some Work Title` |
| `"{year}/{circle}/{title}"` | `2024/SomeCircle/Some Work Title` |

### 言語の優先順位の値

| 値 | 言語 |
|-------|----------|
| `ja-jp` | 日本語 |
| `en-us` | 英語 |
| `zh-cn` | 中国語 (簡体字) |

---

## 📁 プロジェクト構造

```
asmr.one-downloader/
│
├── main.py                    # メイン CLI エントリポイント
├── asmr                       # Linux/macOS 起動スクリプト
├── asmr.bat                   # Windows CMD 起動スクリプト
├── asmr.ps1                   # Windows PowerShell 起動スクリプト
├── setup.bat                  # 依存関係セットアップスクリプト
├── verify.py                  # システムテスト・検証スイート
├── requirements.txt           # Python 依存ライブラリ一覧
├── config.json                # ユーザー設定ファイル
├── history.db                 # SQLite データベース & キュー
├── singularity.log            # アプリケーション実行ログ
│
└── main/
    ├── app.py                 # UI・対話型メニュー
    ├── orchestrator.py        # ダウンロードエンジン
    ├── network.py             # HTTP クライアント & DNS
    ├── db.py                  # データベース管理
    ├── config.py              # 設定管理
    ├── models.py              # データ構造モデル
    ├── player.py              # CLI メディアプレーヤー
    ├── library.py             # ライブラリ監査・同期ツール
    ├── audio.py               # 音声・LRC 歌詞タグ付け
    ├── constants.py           # システム定数・ミラー
    └── transcoder/
        ├── __init__.py        # パッケージ初期化
        ├── ffmpeg_engine.py   # FFmpeg ラッパー & R128
        └── processor.py       # オーディオ・カバー変換
```

---

## 🔍 トラブルシューティング

### "All API mirrors are unreachable" (全てのAPIミラーに到達できません) または 接続エラー
**ASMR.ONE は東アジア (日本、中国など) 以外では積極的に地域ブロックされています。**
起動時のミラーテストが失敗した場合、接続がブロックされています。**Cloudflare WARP** を使用してください:

1. [https://one.one.one.one/](https://one.one.one.one/) からダウンロード
2. WARP 設定を開く → **Traffic and DNS (UDP)** を選択
3. 接続をオンにして、ダウンローダーを再起動します。

または、`config.json` の `proxy` フィールドを設定します (例: `"http://user:pass@ip:port"`)。

### FFmpeg エンジン & ラウドネス正規化の問題
- **システム FFmpeg が必要です**: EBU R128 ラウドネス正規化およびオーディオトランスコードを行うには、`ffmpeg` がインストールされ、システムの `PATH` に設定されている必要があります。
- **Windows**: `winget install FFmpeg` でインストールするか、[ffmpeg.org](https://ffmpeg.org/download.html) からダウンロードして `bin` を PATH に追加します。
- **Linux**: `sudo apt install ffmpeg` または `sudo dnf install ffmpeg` でインストールします。
- **macOS**: `brew install ffmpeg` でインストールします。

### CLI メディアプレーヤー & オーディオ出力 (`pygame-ce`)
- CLI メディアプレーヤーで音声が再生されない場合は、システムのオーディオ出力デバイスがアクティブでミュートになっていないことを確認してください。
- `pygame-ce` はデフォルトのミキサーを自動初期化します。オーディオデバイスが検出されない場合、オプション `[10]` に警告メッセージが表示されます。

### アーカイブ解凍 (.rar, .7z) サポート
- `.zip` 解凍は Python 標準ライブラリでそのまま動作します。
- `.7z` および `.rar` の自動解凍には `py7zr` および `rarfile` パッケージが必要です (`pip install -r requirements.txt` でインストール)。`.rar` アーカイブの場合、システムに `unrar` または `bsdtar` が必要です。

### ダウンロードが繰り返しハングする、またはタイムアウトする
- `config.json` の `timeout` を増やします (例: `120`)
- `max_concurrent` を `1` または `2` に減らします
- 別の DNS を試すか、プロキシを有効にします

### タグが間違った言語で表示される
`config.json` の `tag_language_priority` を好みの言語に設定します:
```json
"tag_language_priority": ["en-us"]          // 英語のみ
"tag_language_priority": ["ja-jp", "en-us"] // 日本語、フォールバックとして英語
```

### 再開時にプログレスバーが間違ったパーセンテージで開始される
これは既知の表示上の問題です。ダウンロードは正しいバイトオフセットから正しく再開されています — データが流れ込むと表示は自動的に修正されます。

### `singularity.log` がうるさすぎる
デフォルトでは、`INFO`, `WARNING`, および `ERROR` メッセージのみがログに記録されます。`--verbose` フラグを追加すると、`DEBUG` 出力 (すべてのHTTPリクエスト、バイトオフセット、再試行回数) が追加されます。積極的にデバッグする場合にのみ `--verbose` を使用してください。

### 起動時の不可解なメッセージによる "Fatal error" (致命的エラー)
プロジェクトルートにある `singularity.log` の完全なトレースバックを確認するか、`./asmr --check-code` を実行して自動テストスイートを実行します。

---

## 📝 ライセンス

MIT ライセンス — 詳細は [LICENSE](LICENSE) をご覧ください。

*Created by [Takoyune](https://github.com/takoyune)*
