<div align="center">
  <h1>🎙️ ASMR.ONE ダウンローダー</h1>
  <p><strong><a href="https://asmr.one">ASMR.ONE</a> 用のフルスタック Web ワークステーション &amp; 非同期ターミナルダウンローダー — 永続的、再開可能、4言語/多言語タグ対応、自動アップデート対応。</strong></p>

  [![Version](https://img.shields.io/badge/version-2.0.4-blueviolet.svg?style=for-the-badge)](https://github.com/takoyune/asmr.one-downloader/releases)
  [![Python](https://img.shields.io/badge/python-3.10+-blue.svg?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
  [![License](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)
  [![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20Linux%20%7C%20macOS-lightgrey.svg?style=for-the-badge)](#-要件)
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

## <img src="docs/assets/icons/camera.svg" width="20" align="top"> プレビュー

> **v2.0.4 — DLsite 公式ストア情報連携・4言語 UI & タグ翻訳・年齢レーティング即時フィルタ・ライブ診断ログ対応フルスタック Web ワークステーション！**

| Discover & クエリビルダー | ダウンロード & ライブキュー |
|:---:|:---:|
| ![ASMR.ONE Discover & Query Composer](docs/screenshots/web-discover.png) | ![ASMR.ONE Download & Queue](docs/screenshots/web-download.png) |

| ツール & オーディオ処理 | Translate Web Chrome 連携 & 設定 |
|:---:|:---:|
| ![ASMR.ONE Tools & Transcoder](docs/screenshots/web-tools.png) | ![Translate Web Extension & Settings](docs/screenshots/web-extension.png) |

---

## <img src="docs/assets/icons/clipboard-list.svg" width="20" align="top"> 目次

<div align="center">

| | | |
|:---:|:---:|:---:|
| [<img src="docs/assets/icons/camera.svg" width="20" align="top"> プレビュー](#-プレビュー) | [<img src="docs/assets/icons/sparkles.svg" width="20" align="top"> 大型アップデート (v2.0.4)](#-大型アップデート-web-ワークステーション公開-v204) | [<img src="docs/assets/icons/lock.svg" width="20" align="top"> 過去のアップデート](#-過去の主要なアップデート) |
| [<img src="docs/assets/icons/sparkles.svg" width="20" align="top"> 特徴](#-特徴) | [<img src="docs/assets/icons/package.svg" width="20" align="top"> 要件](#-要件) | [<img src="docs/assets/icons/rocket.svg" width="20" align="top"> インストール](#-インストール) |
| [<img src="docs/assets/icons/play.svg" width="20" align="top"> アプリの実行](#-アプリの実行) | [<img src="docs/assets/icons/monitor.svg" width="20" align="top"> インタラクティブメニュー](#-使い方--インタラクティブメニュー) | [<img src="docs/assets/icons/wrench.svg" width="20" align="top"> CLIフラグ](#-使い方--cliフラグ) |
| [<img src="docs/assets/icons/settings.svg" width="20" align="top"> 設定](#-設定) | [<img src="docs/assets/icons/archive.svg" width="20" align="top"> データとファイル](#-データとファイル) | [<img src="docs/assets/icons/folder.svg" width="20" align="top"> プロジェクト構造](#-プロジェクト構造) |
| [<img src="docs/assets/icons/help-circle.svg" width="20" align="top"> FAQ / 既知の制限](#-faq--既知の制限) | [<img src="docs/assets/icons/search.svg" width="20" align="top"> トラブルシューティング](#-トラブルシューティング) | [<img src="docs/assets/icons/handshake.svg" width="20" align="top"> 貢献](#-貢献) |
| [<img src="docs/assets/icons/alert-triangle.svg" width="20" align="top"> 免責事項](#-免責事項) | [<img src="docs/assets/icons/heart.svg" width="20" align="top"> 謝辞](#-謝辞) | [<img src="docs/assets/icons/file-text.svg" width="20" align="top"> ライセンス](#-ライセンス) |

</div>

---

## <img src="docs/assets/icons/sparkles.svg" width="20" align="top"> 大型アップデート: Web ワークステーション公開 (`v2.0.4`)

**v2.0 系ではフルスタック Web ワークステーション（`FastAPI` + `React` + `TypeScript` + `SQLite`）を正式搭載しました！** **`launch-web.bat`**（または `python main.py web`）で `http://127.0.0.1:8000` のデスクトップ Web スタジオを起動し、**`update.bat`** でいつでも安全に最新バージョンへ更新できます。

詳しい新機能や ASMR.ONE 検索構文は **[`WHATS_NEW_V2.0.md`](WHATS_NEW_V2.0.md)** と **[`CHANGELOG.md`](CHANGELOG.md)** をご覧ください。

### <img src="docs/assets/icons/monitor.svg" width="20" align="top"> フルスタック Web ダッシュボードの主な特徴
- **Discover、ライブラリ & インスペクター UI** — ASMR.ONE オンライン検索、高解像度カバー画像ライトボックス、**視聴済み (Heard)** 記録、複数フォルダの選択キュー追加、SQLite ベースの `未視聴 / 再生中 / 視聴済み` フィルタリング、**続きを再生 (Continue Listening)**、検索可能なローカルタグ/声優/サークル絞り込み、最上位 **`Root`** フォルダ階層、同期 `.lrc`/`.vtt`/`.srt` 歌詞表示、作品ごとの **最後に使用したフォルダ** メモリを搭載しています。
- **ASMR.ONE クエリビルダー & 多言語タグ** — `$tag:`、`$tagw:`、`$va:`、`$circle:`、`$rate:`、`$sell:`、`$duration:`、`$age:`、`$lang:`、`$price:`、および除外構文 `$-...$` を視覚的に組み立てられます。プリセット **検索レシピ**、**サークル (`$circle:`)** 一覧、110 以上の日・中・英カタログタグ解決に対応しています。

### <img src="docs/assets/icons/globe.svg" width="20" align="top"> DLsite 連携、Chrome 拡張、4言語対応 & システム管理 (`v2.0.4`)
- **DLsite 公式ストア詳細 (`RJ` / `VJ` / `BJ`)** — 作品インスペクターおよびダウンロードカード内に DLsite 公式のローカライズ済みタイトル、シリーズ、割引・価格、作品紹介文、サンプル画像ギャラリー（拡大プレビュー対応）、公式ストアリンクを表示します（`dlsite.com/.../product_id/...` URL の直接貼り付けにも対応）。
- **4言語 UI・年齢レーティング即時フィルタ & 動的タグ翻訳（`EN` / `日本語` / `简体中文` / `繁體中文`）** — サイドバー（`EN | 日本語 | 简 | 繁`）または設定から Web UI とタグ表記をワンクリック切り替え可能。Discover 検索バーに **すべて / 全年齢 (SFW) / R15 / R18** の即時フィルタを追加しました。
- **Translate Web Chrome 連携** — Web UI 内の設定から翻訳プロバイダー構成、CJK のみ翻訳の切り替え、翻訳先言語（`en` / `ja` / `zh-CN` / `zh-TW`）の選択、`Translate-Web.zip` の直接ダウンロード、ページ全体／作品単位の翻訳が可能です（[`docs/EXTENSION_BRIDGE.md`](docs/EXTENSION_BRIDGE.md)）。
- **アプリ内サーバー制御、更新履歴リスト & ライブ診断ログ** — サーバーの再起動・停止、スクロール可能なマスター/ディテール形式の「更新内容」リリース一覧、正確なミラー **UP / DOWN** 稼働表示、安定した Live `singularity.log` ビューアおよびログエクスポートを備えています。
- **ワンクリック自動アップデータ** — **`update.bat`**（または `python main.py update`）で `config.json` と `history.db` を `.update_backup\` へ退避したうえで安全に更新できます。

---

## <img src="docs/assets/icons/lock.svg" width="20" align="top"> 過去の主要なアップデート

<details>
<summary><strong>v1.6.x (Web ワークステーション UI 基盤)</strong></summary>

FastAPI + React/Tailwind による Web ワークステーション (`python main.py web`)、Discover / Library ビュー、LRC 歌詞付きブラウザプレイヤー、ライブキュー WebSocket 更新を導入しました (`WHATS_NEW_V1.6.md`)。
</details>

<details>
<summary><strong>v1.5.06082026 (TUI とシステムのオーバーホール)</strong></summary>

このメジャーリリースでは、従来のコマンドラインメニューを `Textual` を使用した美しくレスポンシブなフルスクリーンターミナルユーザーインターフェース (TUI) に置き換え、コアシステムアーキテクチャをアップグレードしました。

### <img src="docs/assets/icons/monitor.svg" width="20" align="top"> ターミナル UI のオーバーホール
- **ミッションコントロール TUI** — バッチ処理が、キュー管理、スクロールイベントストリーム、リアルタイム ASCII スパークライン帯域幅グラフを備えたライブダッシュボードを開くようになりました。
- **検索 TUI** — オンライン検索が、インタラクティブな検索バー、モードセレクター、ページネーション付きのスクロール可能な ASMR.ONE 検索結果 `DataTable` を備えたフルスクリーンアプリで行われるようになりました。
- **メディアプレイヤー TUI** — オーディオプレイヤーが、プレイリスト `Tree`、ライブ再生 `ProgressBar`、動的ステータスバーを備えたビジュアルインターフェースに再構築されました。

### <img src="docs/assets/icons/zap.svg" width="20" align="top"> システムとアーキテクチャのアップグレード
- **Typer CLI** — 堅牢で厳密かつ美しくドキュメント化されたサブコマンドインターフェースのために `argparse` を `Typer` に置き換えました。
- **あいまい検索の統合** — タイポに強いローカルデータベースクエリのために `rapidfuzz` を追加しました。
- **エンタープライズログ記録** — バックグラウンドログを `Loguru` に移行し、`singularity.log` に堅牢なスタックトレースを出力できるようにしました。
- **公平な帯域幅制限** — アクティブな同時ストリームがグローバル帯域幅制限を数学的に均等に分割し、速度の偏りを防ぎます。
</details>

<details>
<summary><strong>v1.4.01082036 (メディアエコシステム & オーディオ処理アップグレード)</strong></summary>

この記念碑的なアップデートにより、ダウンローダーは本格的なメディアエコシステムへと進化し、高度なFFmpegオーディオ処理、インテリジェントなライブラリ管理、マルチスレッドダウンロード、そして内蔵のターミナルメディアプレイヤーが導入されました。

### <img src="docs/assets/icons/headphones.svg" width="20" align="top"> オーディオ処理 & FFmpeg エンジン
- **EBU R128 ラウドネス正規化** — 音声トラックを自動的に -16 LUFS のターゲットラウドネスに正規化し、作品間の音量の乱高下を防ぎます。
- **自動トランスコーダー** — ロスレスフォーマット（WAV/FLAC）をダウンロード後に自動的に容量の節約できる MP3 320k にトランスコード可能です。
- **同期 LRC 歌詞埋め込み** — `.lrc` 字幕ファイルを自動解析し、音声ファイル内に同期された `USLT` / `LYRICS` ID3 タグとして埋め込みます。
- **カバーアートトランスコーダー** — WebP および AVIF カバー画像を広くサポートされている JPG フォーマットに自動変換します。

### <img src="docs/assets/icons/library.svg" width="20" align="top"> 高度なライブラリ管理
- **ライブラリヘルス監査機能** — ディスク上のファイルと SQLite データベースをスキャンし、不足フォルダ、破損した0バイトトラック、重複パスを即座に検出します。
- **自動インポートスキャナー** — 既存の ASMR ライブラリディレクトリを指定すると、RJコードをスキャンし、公式 ASMR.ONE メタデータを取得してデータベースに自動登録します。
- **スマートプレイリスト生成機能** — SQL ベースのタグや声優フィルターを使用して、標準の `.m3u` プレイリストを即座に生成します。

### <img src="docs/assets/icons/rocket.svg" width="20" align="top"> 次世代ダウンロードエンジン
- **セグメント化マルチスレッド** — 5MBより大きいファイルを複数の並列 HTTP チャンクリクエストに自動分割し、ダウンロード速度を大幅に向上させます。
- **時間帯別の帯域幅制限** — 時間帯に応じた速度制限を設定可能（例: 勤務時間は2MB/sに制限、夜間は無制限）。
- **アーカイブ自動解凍** — ダウンロードされた `.zip`, `.rar`, `.7z` アーカイブを自動解凍し、ルートの作品フォルダに展開します。

### <img src="docs/assets/icons/music.svg" width="20" align="top"> 内蔵 CLI メディアプレイヤー
- **ターミナルオーディオプレイヤー** — `pygame-ce` を利用した対話型ターミナルプレイヤーで、ダウンロードした作品をコマンドラインから直接再生できます。
</details>

<details>
<summary><strong>v1.3.22072026 (検索 & 言語オーバーホール)</strong></summary>

オンライン検索のスマート化、公式ウェブサイトを再現したタグフィルター、多言語タグ/音声言語設定に焦点を当てたアップデートです。

### <img src="docs/assets/icons/search.svg" width="20" align="top"> オンライン検索 — フルオーバーホール
- **対話型検索サブメニュー** — オプション `[3] Search ASMR.ONE Online` でキーワード、タグ、声優、サークル専用のサブメニューを開きます。
- **検索結果テーブルのタグ列** — 検索結果に **タグ** 列を追加しました。

### <img src="docs/assets/icons/tag.svg" width="20" align="top"> 公式ウェブサイトのタグ構文
- タグ検索で公式ウェブサイトと同じフィルター形式 **`$tagw:TAG$`** を使用するようになりました。

### <img src="docs/assets/icons/globe.svg" width="20" align="top"> デュアル言語優先度設定
- `audio_language_priority` および `tag_language_priority` (例: `["ja-jp", "en-us"]`)。

</details>

<details>
<summary><strong>v1.2.07072026 (ライブラリ & キューの安定性)</strong></summary>

### <img src="docs/assets/icons/database.svg" width="20" align="top"> ダウンロードエンジン
- **非同期並列ダウンロード** (デフォルト: 3ファイル並列)
- **再開サポート** (HTTP `Range` ヘッダー利用) — セッション間で `.tmp` ファイルを保持
- **3回試行のリトライループ** (失敗理由ログ出力付き)
- **トークンバケット帯域幅制限** (`bandwidth_limit_mbps`)
- **起動時ミラー速度テスト** — 最速のミラーを自動選択

### <img src="docs/assets/icons/library.svg" width="20" align="top"> ライブラリ & キュー
- **SQLite ライブラリ** (`history.db`) で完了したダウンロードを追跡
- **重複検出** — 所有済みの作品を自動スキップ
- **永続キュー** — 再起動後も継続 (`--resume` を使用)
- **フォーマット優先度重複排除** — 同一トラックに WAV と MP3 がある場合、優先度の高い方のみダウンロード

### <img src="docs/assets/icons/monitor.svg" width="20" align="top"> CLI & UI
- **`--list`** — ダウンロードせずにツリー表示
- **`--dry-run`** — 模擬ダウンロードを実施
- **`--all`** — ファイル選択プロンプトをスキップ
- **`--batch`** — 作品コード一覧の `.txt` ファイルを読み込み
- **セッションレポート** — 成功/失敗/スキップ件数、経過時間、平均速度表示
- **Windows完了ビープ音**

### <img src="docs/assets/icons/music.svg" width="20" align="top"> メタデータ & 整理
- **`mutagen` によるオーディオタグ付け**
- **柔軟なフォルダ命名** (`dir_template`)
- **オプションのファイル整理** (`Audio/`, `Images/`, `Text/` サブフォルダへ振り分け)

</details>

---

## <img src="docs/assets/icons/sparkles.svg" width="20" align="top"> 特徴

### ダウンロードエンジン
- **`asyncio` + `aiohttp` による非同期並列ダウンロード**。並列数は設定可能（デフォルト: 3ファイル並列）。
- **再開サポート** — HTTP `Range` ヘッダーを使用。`.tmp` ファイルを保持し再開時に追記します。
- **3回のリトライループ** — 失敗理由は記録されセッションレポートに表示されます。
- **トークンバケット帯域幅制限** — `bandwidth_limit_mbps` で速度制限を設定できます（`0` = 無制限）。
- **起動時ミラー速度テスト** — 設定されたすべての API ミラーを並列でピン送信し、最も速いものを自動選択します。

### ライブラリ & キュー
- **SQLite ライブラリ** (`history.db`) がすべての完了したダウンロード（作品コード、タイトル、ローカルパス、ファイルサイズ、日付）を追跡します。
- **重複検出** — すでに所有している作品はキューイング前に自動的にスキップされます。
- **永続キュー** — ダウンロードキューはデータベース内に保持されるため、途中で中断しても再開可能です。`--resume` を使用して継続します。
- **フォーマット優先度の重複排除** — 作品に複数の音声フォーマットが含まれている場合、設定された優先度の高いフォーマットのみがダウンロードされます。

### オンライン検索
- **キーワード / タイトル検索** — ASMR.ONE を検索し、番号付きの対話型結果テーブルを取得します。
- **タグ検索** — 公式 ASMR.ONE ウェブサイト構文 (`$tagw:TAG$`) を使用し、複数タグをサポートします。
- **声優 & サークル検索** — CLI フラグまたは対話型サブメニューによる専用フィルター。
- **カスタム構文フィルター** — `$rate:`, `$duration:`, `$tagw:` などの ASMR.ONE クエリ演算子を完全にサポート。
- **検索結果のタグ列** — 設定された言語（日本語、英語、中国語）で表示されます。

### CLI & UI
- **`--search`** — コマンドラインからオンライン検索。
- **`--tag`** — 公式ウェブサイト構文を使用したタグフィルター検索。
- **`--list`** — ダウンロードせずにファイルツリー全体を表示。
- **`--dry-run`** — ダウンロードをシミュレートし、ファイル一覧と合計サイズを表示。
- **`--all`** — ファイル選択プロンプトをスキップしてすべてダウンロード。
- **`--batch`** — 作品コードが記載された `.txt` ファイルを読み込み。
- **セッションレポート** — 成功/失敗/スキップ数、経過時間、平均速度を表示。
- **Windows完了ビープ音** — キュー全体の完了時にシステム音が鳴ります。

### メタデータ & 多言語サポート
- **オーディオタグ付け** (`mutagen`) — タイトル、アーティスト、アルバム、カバーアートを MP3, FLAC, OGG に書き込みます。
- **柔軟なフォルダ命名** — `{rj_id}`, `{title}`, `{circle}`, `{year}` を使用した設定可能な `dir_template`。
- **オプションのファイル整理** — `sort_files` を有効にすると `Audio/`, `Images/`, `Text/` に整理されます。
- **デュアル言語優先度設定** — 音声版とタグ表示の言語を個別に制御できます。

---

## <img src="docs/assets/icons/package.svg" width="20" align="top"> 要件

- **Python 3.10 以上** — [python.org](https://www.python.org/downloads/)
- ANSI カラーをサポートするターミナル:
  - Windows: **Windows Terminal** (推奨), VS Code ターミナル, PowerShell 7+
  - macOS/Linux: 現代的なターミナルエミュレータ
- **Git** (リポジトリのクローン用) — [git-scm.com](https://git-scm.com/)

`setup.bat` または `pip install -r requirements.txt` で自動的にインストールされます。
オプション機能 (解凍、プレイヤー、ドキュメントなど) については、`pip install -r requirements-optional.txt` を実行してください。

<details>
<summary><strong>Python 依存関係 & システムパッケージ表</strong></summary>

| パッケージ / ツール | 目的 | 必須？ |
|----------------|---------|-----------|
| `aiohttp` | ダウンロードおよび API 呼び出し用非同期 HTTP クライアント | **はい** |
| `aiofiles` | チャンク書き込み用非同期ファイル I/O | **はい** |
| `rich` | ターミナル UI — プログレスバー、テーブル、パネル、カラー | **はい** |
| `pydantic` | 設定の検証およびスキーマ強制 | **はい** |
| `packaging` | バージョン文字列解析 | **はい** |
| `textual` | フルスクリーンターミナルユーザーインターフェース (TUI) | **はい** |
| `typer` | 堅牢で型安全な CLI サブコマンド | **はい** |
| `loguru` | バックグラウンドログ記録 | **はい** |
| `aiohttp_socks` | SOCKS4/5 プロキシサポート | *任意* |
| `aiodns` | カスタム DNS リゾルバー (プロバイダのブロックを回避) | *任意* |
| `mutagen` | オーディオメタデータタグ付け (MP3, FLAC, OGG) | *任意* |
| `requests` | 同期 GitHub アップデート確認 | *任意* |
| `pygame-ce` | メディアプレイヤーの音声再生エンジン | *任意* |
| `pillow` | カバーアートトランスコーダー (WebP/AVIF から JPG) | *任意* |
| `py7zr` | `.7z` アーカイブの自動解凍 | *任意* |
| `rarfile` | `.rar` アーカイブの自動解凍 | *任意* |
| `rapidfuzz` | タイポに強いローカルデータベースクエリ | *任意* |
| `ffmpeg` | **システムツール**: ラウドネス正規化 & トランスコード | *任意* |

</details>

---

## <img src="docs/assets/icons/rocket.svg" width="20" align="top"> インストール

### ステップ 1 — リポジトリのクローン

```bash
git clone https://github.com/takoyune/asmr.one-downloader.git
cd asmr.one-downloader
```

または GitHub から直接 ZIP をダウンロードし、任意のフォルダに解凍します。

### ステップ 2 — 依存関係のインストール

**方法 A: 自動 (Windows)**

```bat
setup.bat
```

1度だけ実行します — 仮想環境を作成しすべての依存関係をインストールします。今後の `./asmr` 起動はすべて自動的に venv を使用します。

**方法 B: 手動 (Windows / Linux / macOS)**

```bash
# (推奨) 仮想環境の作成
python -m venv venv

# 有効化
# Windows (PowerShell):
.\venv\Scripts\Activate.ps1
# Windows (CMD):
venv\Scripts\activate.bat
# macOS / Linux:
source venv/bin/activate

# コア依存関係のインストール
pip install -r requirements.txt

# (オプション) 高度な機能 (オーディオタグ付け、プレイヤー、あいまい検索) をインストール
pip install -r requirements-optional.txt
```

### ステップ 3 — 動作確認 & アップデート

```bash
python main.py --version
```

- **Windows ワンクリック更新:** **`update.bat`** をダブルクリック（または `update.bat --yes`）すると、`config.json` と `history.db` を `.update_backup\` へバックアップした上で最新リリースへ自動更新します。
- **CLI 更新:** `python main.py update --check` / `python main.py update --yes`

---

## <img src="docs/assets/icons/play.svg" width="20" align="top"> アプリの実行

### Web ワークステーション（推奨）

- **Windows:** **`launch-web.bat`** をダブルクリック
- **CLI (全OS共通):**
  ```bash
  python main.py web
  ```
  > Release ZIP ではなく `git clone` から実行する場合は、初回のみ `cd web && npm ci && npm run build` を実行して `web/dist/` をビルドしてください。

### Windows (CLI / TUI)

```powershell
./asmr              # 対話型メニューを開く
./asmr RJ123456     # 直接ダウンロード
./asmr --help       # 利用可能なすべてのフラグを表示
```

> CMD ユーザー: `asmr.bat` も同様に動作します。

### Linux / macOS

```bash
chmod +x asmr       # クローン後の初回ステップ

./asmr              # 対話型メニューを開く
./asmr RJ123456     # 直接ダウンロード
./asmr --list RJ123456      # ファイルツリーのプレビュー
./asmr --dry-run RJ123456   # ダウンロードのシミュレート
./asmr --help               # 利用可能なすべてのフラグを表示
```

---

## <img src="docs/assets/icons/monitor.svg" width="20" align="top"> 使い方 — インタラクティブメニュー

引数なしで `./asmr` を実行します:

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
1つ以上の作品コード (例: `RJ123456 VJ01002074`) を入力します。アプリがメタデータを取得し、ファイルツリーを表示して、番号または範囲 (`1 3-5 7`) で特定のファイルを選択できます。空のままにするとすべてダウンロードされます。

#### [2] Batch Download from File
1行に1つの作品コード (RJまたはVJ) が記載された `.txt` ファイルのパスを入力します。検証してキューに追加されると、バッチダウンロードを管理するフルスクリーンの **Mission Control TUI** が起動します。

#### [3] Search ASMR.ONE Online
以下を備えたフルスクリーンの **Search TUI** を起動します:
- キーワード、タグ、声優、サークル用の対話型検索バー。
- ASMR.ONE API からの結果が自動で入力されるスクロール可能な `DataTable`。
- キューへの追加や音声のプレビュー再生を行える直感的な操作。

#### [4] Library Browser
タイトルやサークル名でローカルのダウンロード履歴を検索します。作品フォルダを開く、お気に入りトグル (`[F <code>]`)、または内蔵メディアプレイヤーでの再生 (`[P <code>]`) が可能です。

#### [5] Queue Manager
現在キューにあるすべてのアイテム (保留 / アクティブ / エラー) を表示します。新しいコードの追加、優先度の変更、処理の開始、アイテムのクリアができます。

#### [6] Settings
すべての設定オプションを対話的に編集できます:
- 出力ディレクトリ、プロキシ、ミラー、最大同時ダウンロード数、帯域幅制限
- **スケジュール調整** — アクティブ時間帯 (例: `09:00-18:00`) と上限速度を設定
- **セグメント化チャンク閾値** — 大容量ファイル (>50MB) を並列チャンク分割
- **アーカイブ解凍** — `.zip`, `.rar`, `.7z` の自動解凍切り替え
- **言語の優先順位** — `audio_language_priority` & `tag_language_priority` (`ja-jp`, `en-us`, `zh-cn`)

#### [7] Statistics Dashboard
ライブラリの概要: 総作品数、ディスク上の合計サイズ、キュー長、平均作品サイズ。

#### [8] System Utilities
- **事前診断** — システムの整合性と依存関係のチェック。
- **データベースの修復と最適化** — `PRAGMA integrity_check` & `VACUUM`。
- **キャッシュクリーナー** — `.tmp` チャンクと選択状態のクリア。
- **ネットワークミラーテスト** — 全 API ミラーの応答チェック。
- **GitHub リリースノート & イシュー** — 最新のリリースノートとイシューを確認。

#### [9] <img src="docs/assets/icons/star.svg" width="20" align="top"> Favorites
お気に入りに登録された作品のクイックアクセスリスト。簡単なインデックスでお気に入りを再キューイングまたは管理できます。

#### [10] <img src="docs/assets/icons/music.svg" width="20" align="top"> Media Player
`pygame-ce` と `Textual` を動力とするフルスクリーンの **Media Player TUI** を起動します:
- ローカルのトラックやオンラインプレビューストリームのプレイリストを管理する視覚的な `Tree` ビュー。
- ライブ `ProgressBar` と再生ステータスダッシュボード。
- 完全なキーボードコントロール (`[Space]` 再生/一時停止, `[N]` 次へ, `[R]` 自動ループ, `[+]`/`[-]` 音量)。

#### [11] <img src="docs/assets/icons/library.svg" width="20" align="top"> Library Tools
- **オンラインメタデータの自動同期** — ローカル作品のタグ、評価、声優情報を更新
- **ライブラリヘルス監査** — ディスクと DB を照合して不足フォルダ、0バイトトラック、重複を検索
- **スマートプレイリスト生成 (.m3u)** — キーワード、お気に入り、評価でフィルタリングして `.m3u` プレイリストを生成
- **ローカルストレージ自動インポートスキャナー** — RJフォルダをスキャンして DB に登録

#### [12] <img src="docs/assets/icons/sliders.svg" width="20" align="top"> Audio Transcoder & Normalizer
- **作品フォルダのトランスコード** — 作品ディレクトリを MP3/AAC/FLAC/WAV に一括トランスコード
- **EBU R128 ラウドネス正規化** — ターゲットラウドネスの正規化 (デフォルト -16 LUFS)
- **単一トラックのトランスコード** — 個別トラックのクイック変換
- **トランスコーダー設定** — 自動トランスコードの切替とデフォルトビットレートの設定

---

## <img src="docs/assets/icons/wrench.svg" width="20" align="top"> 使い方 — CLI フラグ

```bash
Usage: asmr [OPTIONS] COMMAND [ARGS]...
```

**グローバルオプション:**
| オプション | 説明 |
|--------|-------------|
| `--verbose` | 詳細な (DEBUG) ログ出力を有効化 |
| `-u, --update` | GitHub からの更新を確認して適用 |
| `--check-code` | 自動テストスイートを実行 |
| `-v, --version` | バージョン情報を表示 |
| `--resume` | キューから保留中のダウンロードを再開 |

**コマンド:**
| コマンド | 説明 |
|---------|-------------|
| `download` | 特定の ASMR 作品またはファイル (`-b`) からの一括ダウンロード |
| `search` | ASMR.ONE をオンライン検索 (`--tag`, `--va`, `--circle`) |
| `player` | 作品コードまたはフォルダパスで Media Player TUI を起動 |
| `export` | ライブラリを CSV または JSON ファイルにエクスポート |
| `test` | すべての API ミラーをテストし、詳細なレイテンシを表示 |

**`--update` に関する注意:** このフラグは最新の GitHub リリースをダウンロードし、現在のインストールディレクトリに直接展開します。`config.json`, `history.db`, `singularity.log` は保護されます。ファイルロックの問題を避けるため、自己アップデートを開始する前に実行中の他のアプリインスタンスを終了することを強くお勧めします。

### CLI の例

```bash
# 作品を直接ダウンロード
./asmr download RJ01234567

# テキストファイルから一括ダウンロード
./asmr download -b queue.txt

# 特定の作品の Media Player TUI を起動
./asmr player RJ01234567
./asmr player "/path/to/ASMR_Folder"

# タグや声優でオンライン検索
./asmr search --tag "耳かき 睡眠"
./asmr search --va "本渡楓"

# ローカルライブラリを CSV にエクスポート
./asmr export library.csv

# 自動システム整合性検証の実行
./asmr --check-code
```

---

## <img src="docs/assets/icons/settings.svg" width="20" align="top"> 設定

初回起動時に `config.json` が自動作成されます。直接編集するか、対話型メニューの **[6] Settings** から編集できます。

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
<summary><b><img src="docs/assets/icons/settings.svg" width="20" align="top"> 完全な設定キーリファレンス (クリックして展開 / 折りたたみ)</b></summary>

<br>

| キー | デフォルト | 説明 |
|-----|---------|-------------|
| <img src="docs/assets/icons/folder.svg" width="20" align="top"> `output_dir` | `"Downloads"` | ダウンロードした作品の保存先 |
| <img src="docs/assets/icons/zap.svg" width="20" align="top"> `max_concurrent` | `3` | 並列ファイルダウンロード数 (1–20) |
| <img src="docs/assets/icons/globe.svg" width="20" align="top"> `proxy` | `null` | HTTP または SOCKS5 プロキシ URL (SOCKSプロキシには `aiohttp_socks` が必要) |
| <img src="docs/assets/icons/link.svg" width="20" align="top"> `mirror` | auto | API ミラー URL — 起動時に自動設定 |
| <img src="docs/assets/icons/music.svg" width="20" align="top"> `tag_audio` | `true` | MP3 / FLAC / OGG にメタデータタグを書き込む |
| <img src="docs/assets/icons/folder-open.svg" width="20" align="top"> `sort_files` | `false` | `Audio/`, `Images/`, `Text/` サブフォルダに整理 |
| <img src="docs/assets/icons/tag.svg" width="20" align="top"> `dir_template` | `"{rj_id} {title}"` | フォルダ名のテンプレート |
| <img src="docs/assets/icons/clock.svg" width="20" align="top"> `timeout` | `60` | HTTP リクエストのタイムアウト (秒) |
| <img src="docs/assets/icons/shield.svg" width="20" align="top"> `dns` | `"1.1.1.1"` | DNS サーバー — `1.1.1.1` または `8.8.8.8` を使用してプロバイダブロックを回避 |
| <img src="docs/assets/icons/signal.svg" width="20" align="top"> `bandwidth_limit_mbps` | `0.0` | グローバル速度制限 (MB/s) — `0` = 無制限 |
| <img src="docs/assets/icons/music.svg" width="20" align="top"> `create_playlist` | `true` | ダウンロード後に `.m3u` プレイリストファイルを生成 |
| <img src="docs/assets/icons/globe.svg" width="20" align="top"> `audio_language_priority` | `["ja-jp","en-us","zh-cn"]` | 音声版の優先言語 |
| <img src="docs/assets/icons/tag.svg" width="20" align="top"> `tag_language_priority` | `["en-us"]` | 検索結果に表示するタグ言語 |
| <img src="docs/assets/icons/sliders.svg" width="20" align="top"> `format_priority` | `["flac","wav","mp3",…]` | トラックに複数のバージョンがある場合の優先フォーマット |
| <img src="docs/assets/icons/puzzle.svg" width="20" align="top"> `segmented_download_threshold_mb` | `50` | マルチスレッドダウンロードを起動するファイルサイズ閾値 (MB) |
| <img src="docs/assets/icons/zap.svg" width="20" align="top"> `segmented_download_chunks` | `4` | セグメント化ダウンロードの並列接続数 |
| <img src="docs/assets/icons/package.svg" width="20" align="top"> `auto_extract_archives` | `true` | ダウンロード後に `.zip`, `.rar`, `.7z` を自動解凍 |
| <img src="docs/assets/icons/clock.svg" width="20" align="top"> `throttle_enabled` | `false` | スケジュールベースの帯域幅制限を有効化 |
| <img src="docs/assets/icons/clock.svg" width="20" align="top"> `throttle_active_hours` | `"09:00-18:00"` | 速度制限のアクティブ時間帯 (HH:MM-HH:MM) |
| <img src="docs/assets/icons/trending-down.svg" width="20" align="top"> `throttle_limit_mbps` | `2.0` | 制限時間帯の速度上限 (MB/s) |
| <img src="docs/assets/icons/sliders.svg" width="20" align="top"> `auto_transcode_enabled` | `false` | ダウンロード後にロスレス音声を自動トランスコード |
| <img src="docs/assets/icons/music.svg" width="20" align="top"> `transcode_format` | `"mp3"` | トランスコードのターゲットフォーマット (`mp3`, `aac`, `flac`, `wav`) |
| <img src="docs/assets/icons/sliders.svg" width="20" align="top"> `transcode_bitrate` | `"320k"` | 非可逆トランスコードのターゲットビットレート |
| <img src="docs/assets/icons/volume-2.svg" width="20" align="top"> `normalize_loudness` | `true` | EBU R128 ラウドネス正規化を有効化 |
| <img src="docs/assets/icons/target.svg" width="20" align="top"> `target_lufs` | `-16.0` | ラウドネス正規化のターゲット LUFS |
| <img src="docs/assets/icons/trash-2.svg" width="20" align="top"> `delete_original_after_transcode` | `false` | トランスコード成功後に元の WAV/FLAC を削除 |
| <img src="docs/assets/icons/clock.svg" width="20" align="top"> `last_update_check` | `0.0` | 自動管理 — 最後の GitHub アップデート確認タイムスタンプ |

</details>

### `dir_template` の例

| テンプレート | 結果フォルダ名 |
|----------|--------------------|
| `"{rj_id} {title}"` | `RJ01234567 作品タイトル` |
| `"{circle} - {title}"` | `サークル名 - 作品タイトル` |
| `"{year}/{circle}/{title}"` | `2024/サークル名/作品タイトル` |

### 言語優先度の値

| 値 | 言語 |
|-------|----------|
| `ja-jp` | 日本語 |
| `en-us` | 英語 |
| `zh-cn` | 中国語 (簡体字) |

---

## <img src="docs/assets/icons/archive.svg" width="20" align="top"> データとファイル

アプリケーションはルートディレクトリにいくつかの状態ファイルを保持します。セルフアップデートやメジャーバージョンのジャンプの前に、`config.json` と `history.db` をバックアップすることをお勧めします。

- `config.json` — ユーザー設定 ([設定](#-設定)を参照)。
- `history.db` — ダウンロード履歴、キュー、お気に入り、検索履歴を追跡する SQLite データベース。標準的な SQLite ファイルで直接バックアップできます。[システムユーティリティ](#8-システムユーティリティ)内に修復ツールもあります。
- `singularity.log` — アプリのログファイル。デフォルトでは INFO, WARNING, ERROR を記録します。`--verbose` を使用すると DEBUG 出力が追加されます。

---

## <img src="docs/assets/icons/folder.svg" width="20" align="top"> プロジェクト構造

```
asmr.one-downloader/
│
├── main.py                    # メイン CLI エントリーポイント
├── asmr                       # Linux/macOS スクリプトランチャー
├── asmr.bat                   # Windows CMD ランチャー
├── asmr.ps1                   # Windows PowerShell ランチャー
├── setup.bat                  # 依存関係インストーラースクリプト
├── verify.py                  # システム整合性テストスイート
├── requirements.txt           # Python パッケージ要件 (コア)
├── requirements-optional.txt  # 拡張パッケージ要件 (任意)
├── requirements-dev.txt       # 開発用パッケージ要件
├── config.json                # ユーザー設定
├── history.db                 # SQLite データベース & キュー
├── singularity.log            # アプリケーション実行ログ
│
└── main/
    ├── app.py                 # UI & インタラクティブメニュー
    ├── orchestrator.py        # コアダウンロードエンジン
    ├── network.py             # HTTP クライアント & DNS リゾルバー
    ├── db.py                  # SQLite データベースマネージャー
    ├── config.py              # 設定マネージャー
    ├── models.py              # データ構造 & モデル
    ├── player.py              # オーディオ再生バックエンド
    ├── library.py             # ライブラリ監査 & 同期ツール
    ├── audio.py               # オーディオ & LRC メタデータタグ付け
    ├── constants.py           # システム定数 & ミラー
    ├── tui/                   # Textual ターミナル UI
    │   ├── __init__.py
    │   ├── mission_control.py # バッチ処理ダッシュボード
    │   ├── search_app.py      # インタラクティブオンライン検索 TUI
    │   └── player_app.py      # メディアプレイヤー視覚インターフェース
    └── transcoder/
        ├── __init__.py        # トランスコーダーパッケージ初期化
        ├── ffmpeg_engine.py   # FFmpeg ラッパー & R128 エンジン
        └── processor.py       # オーディオ & カバーアートトランスコーダー
```

---

## <img src="docs/assets/icons/help-circle.svg" width="20" align="top"> FAQ / 既知の制限

- **リージョンブロック**: ASMR.ONE は東アジア外からの接続をアクティブにブロックしています。タイムアウトやミラーテスト失敗が発生した場合はプロキシまたは VPN (Cloudflare WARP 推奨) を使用してください。
- **再開機能の制限**: 再開機能は ASMR.ONE サーバーがサポートする HTTP `Range` リクエストに依存します。ローカルでファイルチャンクが破損した場合は、そのセグメントが自動的に再スタートします。
- **フォーマットの重複排除**: 複数のフォーマットがある作品をダウンロードする際、設定された `format_priority` に基づき優先度の低いフォーマットを自動スキップします。

---

## <img src="docs/assets/icons/search.svg" width="20" align="top"> トラブルシューティング

### "All API mirrors are unreachable" または接続エラー
**ASMR.ONE は東アジア (日本、中国など) 以外からアクティブに地域ブロックされています。**
起動時のミラーテストが失敗した場合は、**Cloudflare WARP** を使用してください:

1. [https://one.one.one.one/](https://one.one.one.one/) からダウンロード
2. WARP 設定を開く → **Traffic and DNS (UDP)** を選択
3. 接続をオンにして、ダウンローダーを再起動します。

または `config.json` の `proxy` フィールドを設定します (`"http://user:pass@ip:port"` など)。

### FFmpeg エンジン & ラウドネス正規化の問題
- **システム FFmpeg が必要**: EBU R128 ラウドネス正規化とトランスコードを行うには `ffmpeg` が PATH に設定されている必要があります。
- **Windows**: `winget install FFmpeg` でインストールするか [ffmpeg.org](https://ffmpeg.org/download.html) からダウンロード。
- **Linux**: `sudo apt install ffmpeg` または `sudo dnf install ffmpeg`。
- **macOS**: `brew install ffmpeg`。

### メディアプレイヤー TUI & 音声出力 (`pygame-ce`)
- メディアプレイヤー TUI で音声が再生されない場合、出力デバイスがアクティブでミュートになっていないか確認してください。
- `pygame-ce` はデフォルトのミキサーを初期化します。オーディオデバイスが検出されない場合、警告メッセージが表示されます。

### アーカイブ解凍 (.rar, .7z) サポート
- `.zip` 解凍は Python 標準ライブラリでそのまま動作します。
- `.7z` と `.rar` の自動解凍には `py7zr` および `rarfile` が必要です (`pip install -r requirements-optional.txt` でインストール)。

### ダウンロードが繰り返しハングまたはタイムアウトする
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
これは表示上の既知の問題です。正しいバイトオフセットから再開されており、データが流れ込むと自動的に表示が修正されます。

### `singularity.log` がうるさすぎる
デフォルトでは `INFO`, `WARNING`, `ERROR` のみがログに記録されます。`--verbose` フラグを使用すると `DEBUG` 出力が追加されます。

### 起動時の不明なメッセージによる "Fatal error"
プロジェクトルートの `singularity.log` のスタックトレースを確認するか、`./asmr --check-code` を実行して自動テストスイートを実行します。

---

## <img src="docs/assets/icons/handshake.svg" width="20" align="top"> 貢献

Issue や Pull Request を歓迎します！

- バグ報告 (`bug_report.yml`) や機能リクエスト (`feature_request.yml`) には Issue テンプレートをご使用ください。
- PR を送信する前に、以下を実行してローカルで自動検証スイートが成功することを確認してください:

  ```bash
  python verify.py
  ```

---

## <img src="docs/assets/icons/alert-triangle.svg" width="20" align="top"> 免責事項

- 本ツールは個人利用およびユーザーが合法的にアクセス権を取得したコンテンツのアクセスを目的としています。
- ユーザーは ASMR.ONE の利用規約および居住国の適用法令を遵守する責任を負います。
- 本プロジェクトは ASMR.ONE またはインデックスされているサークル/クリエイターとは一切関係ありません。
- ダウンロードした有料コンテンツの再配布は推奨されません。購入回避のために使用しないでください。

---

## <img src="docs/assets/icons/heart.svg" width="20" align="top"> 謝辞

- **[ASMR.ONE](https://asmr.one/)** — プラットフォーム。
- **[FFmpeg](https://ffmpeg.org/)** — 音声トランスコードおよび EBU R128 正規化用。
- サードパーティ Python ライブラリ: `rich`, `pygame-ce`, `mutagen`, `py7zr`, `rarfile`, `aiohttp`, `textual`, `typer`, `loguru`。

---

## <img src="docs/assets/icons/file-text.svg" width="20" align="top"> ライセンス

MIT ライセンス — 詳細は [LICENSE](LICENSE) をご覧ください。

*Created by [Takoyune](https://github.com/takoyune)*
