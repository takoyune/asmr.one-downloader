<div align="center">
  <h1>ASMR.ONE ダウンローダー</h1>
  <p><strong><a href="https://asmr.one">ASMR.ONE</a> 向けのローカルファースト Web ワークステーション &amp; 非同期 CLI/TUI ダウンローダー（再開対応・多言語・自動更新）</strong></p>

  [![Version](https://img.shields.io/badge/version-2.0.10-blueviolet.svg?style=for-the-badge)](https://github.com/takoyune/asmr.one-downloader/releases)
  [![Python](https://img.shields.io/badge/python-3.10+-blue.svg?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
  [![License](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](../LICENSE)
  [![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20Linux%20%7C%20macOS-lightgrey.svg?style=for-the-badge)](#動作環境)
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

## プレビュー

| Discover & クエリ作成 | ダウンロード & ライブキュー |
|:---:|:---:|
| ![ASMR.ONE Discover & Query Composer](screenshots/web-discover.png) | ![ASMR.ONE Download & Queue](screenshots/web-download.png) |

| ツール & 音声変換 | Translate Web 連携 & 設定 |
|:---:|:---:|
| ![ASMR.ONE Tools & Transcoder](screenshots/web-tools.png) | ![Translate Web Extension & Settings](screenshots/web-extension.png) |

---

## 主な機能

- **Web ワークステーション（`FastAPI` + `React` + `SQLite`）** — カタログ検索、WebSocket によるリアルタイム進捗管理、ローカルライブラリ閲覧、同期歌詞（`.lrc`/`.vtt`/`.srt`）付きブラウザ再生、プレイヤーバーからの作品インスペクタ再表示に対応。
- **クエリビルダー & 4言語 UI** — `EN` / `日本語` / `简体中文` / `繁體中文` をワンクリック切替。`$tagw:` / `$va:` / `$circle:` / `$rate:` / `$age:` / `$-...$` 除外条件を視覚的に作成し、**すべて / 全年齢 (SFW) / R15 / R18** で即時フィルタ。各タグにホバーすると使用言語で短い説明が表示されます。
- **DLsite ストア情報連携** — `RJ` / `VJ` / `BJ` コードや DLsite URL から公式タイトル、シリーズ、価格・セール情報、あらすじ、サンプル画像を取得。
- **ライブラリ管理 & オンライン比較** — 未視聴 / 視聴中 / 視聴済みの管理、続きから再生、ローカルフォルダとオンライン構成の比較による不足ファイル取得、複数作品の一括削除、既存フォルダの自動取り込みに対応。
- **高速・再開可能なダウンロード** — `aiohttp` 非同期エンジンと HTTP `Range` 再開、`aria2c` 連携（Windows ではコンソール非表示）、ミラー速度計測、フォーマット優先度重複排除、帯域制限、書庫自動解凍（`.zip`/`.rar`/`.7z`）。
- **音声処理 & ターミナル UI** — FFmpeg による変換・EBU R128 音量正規化（`-16 LUFS`）、`mutagen` タグ埋め込み、Textual ベース TUI（`./asmr`）を搭載。
- **Translate Web Chrome 連携** — 拡張機能ブリッジによるページ・作品単位の翻訳（[`EXTENSION_BRIDGE.md`](EXTENSION_BRIDGE.md)）。

---

## 動作環境

- **Python 3.10+** — [python.org](https://www.python.org/downloads/)
- **Git**（任意・クローンおよび更新用）
- **任意ツール:** `aria2c`（並列高速ダウンロード）、`ffmpeg`（音声変換・音量正規化）、`unrar`/`bsdtar`（`.rar` 解凍）

---

## クイックスタート

### 1. パッケージを選択（Releases）

| パッケージ | 内容 | おすすめ用途 |
|---|---|---|
| **`asmr-one-downloader-*-web.zip`** | Web ワークステーション（ビルド済み `web/dist`）+ CLI/TUI | ほとんどのユーザー（ブラウザ UI・プレイヤー・ダウンロード） |
| **`cli-only-*.zip`** | CLI/TUI のみ（`server/`・`web/` なし） | 軽量なターミナル専用・ヘッドレス環境 |

[GitHub Releases](https://github.com/takoyune/asmr.one-downloader/releases) からどちらか一方の ZIP を展開するか、リポジトリをクローンします（Web + CLI フル構成）:

```bash
git clone https://github.com/takoyune/asmr.one-downloader.git
cd asmr.one-downloader
```

> `update.bat` / `python main.py update` はインストール環境を自動判定し、同じエディション（`-web.zip` / `cli-only-*.zip`）へ更新します。

### 2. インストール

- **Windows:**
  ```bat
  setup.bat
  ```
- **Linux / macOS:**
  ```bash
  chmod +x setup.sh launch-web.sh asmr
  ./setup.sh
  ```
- **手動（Windows PowerShell）:**
  ```powershell
  python -m venv venv
  .\venv\Scripts\python.exe -m pip install -r requirements.txt
  .\venv\Scripts\python.exe -m pip install -r requirements-optional.txt  # Web UI (fastapi, uvicorn) + 任意ツール
  ```
- **手動（Linux / macOS）:**
  ```bash
  python3 -m venv venv
  ./venv/bin/python -m pip install -r requirements.txt
  ./venv/bin/python -m pip install -r requirements-optional.txt  # Web UI (fastapi, uvicorn) + 任意ツール
  ```

### 3. 起動

- **Web ワークステーション（推奨）:**
  - Windows: **`launch-web.bat`** をダブルクリック
  - Linux / macOS: **`./launch-web.sh`**
  - 共通: **`python main.py web`**（`http://127.0.0.1:8000` を開く）
  - *注意:* `git clone` した場合は初回のみ `cd web && npm ci && npm run build` で `web/dist/` をビルドしてください。
- **ターミナル / TUI:**
  - `./asmr`（対話メニュー）、Windows CMD では `asmr.bat`。

### 4. アップデート

- **Windows:** **`update.bat`** をダブルクリック（`config.json` と `history.db` は `.update_backup\` にバックアップされます）。
- **共通:**
  ```bash
  python main.py update --check
  python main.py update --yes
  ```

---

## よく使う CLI コマンド

```bash
./asmr download RJ01234567          # 作品を直接ダウンロード
./asmr download -b queue.txt        # テキストファイルから一括ダウンロード
./asmr search --tag "耳かき 睡眠"    # タグでオンライン検索
./asmr search --va "本渡楓"          # 声優でオンライン検索
./asmr player RJ01234567            # ターミナルプレイヤーを起動
./asmr export library.csv           # ライブラリを CSV 出力
./asmr test                         # API ミラーの応答速度を確認
./asmr --check-code                 # 検証テストを実行
```

---

## 設定とデータ

ルートディレクトリに生成されます（`.gitignore` 対象）。

| ファイル | 用途 |
|---|---|
| `config.json` | ユーザー設定（`config.example.json` からコピーまたは自動生成） |
| `history.db` | ライブラリ・キュー・お気に入り・再生履歴の SQLite DB |
| `singularity.log` | 実行ログ（`--verbose` で詳細出力） |

主な設定項目（**Settings** または `config.json` で編集可能）:
- `output_dir`, `dir_template`, `sort_files` — 保存先とフォルダ整理
- `max_concurrent`, `bandwidth_limit_mbps`, `use_aria2` — 並列数と速度制限
- `audio_language_priority`, `tag_language_priority`, `format_priority` — 言語・形式の優先順位
- `proxy`, `mirror`, `dns`, `timeout` — ネットワーク・ミラー設定
- `auto_transcode_enabled`, `normalize_loudness`, `target_lufs` — ダウンロード後の音声処理

---

## トラブルシューティング

- **ミラーがタイムアウトする / 接続できない:** 接続可否は回線や ISP に依存します。**Settings** や `./asmr test` でミラーを切替えるか、DNS（`1.1.1.1` / `8.8.8.8`）や `proxy`（HTTP/SOCKS5・Cloudflare WARP）を設定してください。
- **Aria2 / FFmpeg が見つからない:** インストールして `PATH` に通してください。`aria2c` が無い場合は自動で内蔵の `aiohttp` エンジンにフォールバックします。
- **ターミナルプレイヤーで音が出ない:** システムの既定出力デバイスが有効か確認してください。
- **起動エラー:** `singularity.log` を確認するか、`python verify.py` を実行してください。

---

## ドキュメント

- [`CHANGELOG.md`](../CHANGELOG.md) — バージョン変更履歴（`v2.0.8` 以前を含む）
- [`docs/WHATS_NEW_V2.0.md`](WHATS_NEW_V2.0.md) — v2.0 ガイド & クエリ構文チートシート
- [`docs/EXTENSION_BRIDGE.md`](EXTENSION_BRIDGE.md) — Translate Web 拡張機能連携手順

---

## コントリビューション

Issue・PR 歓迎です。PR 前に `python verify.py` を実行してください。

## 免責事項

本ツールは正当にアクセス権を持つコンテンツの個人利用を目的としています。ASMR.ONE の利用規約および適用法令を遵守してください。本プロジェクトは ASMR.ONE および各制作者とは無関係です。

## ライセンス

MIT License — [LICENSE](../LICENSE) を参照してください。Created by [Takoyune](https://github.com/takoyune).
