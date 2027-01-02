<div align="center">
  <h1>ASMR.ONE 다운로더</h1>
  <p><strong><a href="https://asmr.one">ASMR.ONE</a>을 위한 로컬 우선 웹 워크스테이션 및 비동기 CLI/TUI 다운로더 — 이어받기, 다국어, 자동 업데이트 지원.</strong></p>

  [![Version](https://img.shields.io/badge/version-2.0.10-blueviolet.svg?style=for-the-badge)](https://github.com/takoyune/asmr.one-downloader/releases)
  [![Python](https://img.shields.io/badge/python-3.10+-blue.svg?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
  [![License](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](../LICENSE)
  [![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20Linux%20%7C%20macOS-lightgrey.svg?style=for-the-badge)](#요구-사항)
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

## 미리보기

| 탐색 및 쿼리 빌더 | 다운로드 및 실시간 대기열 |
|:---:|:---:|
| ![ASMR.ONE Discover & Query Composer](screenshots/web-discover.png) | ![ASMR.ONE Download & Queue](screenshots/web-download.png) |

| 도구 및 오디오 처리 | Translate Web 연동 및 설정 |
|:---:|:---:|
| ![ASMR.ONE Tools & Transcoder](screenshots/web-tools.png) | ![Translate Web Extension & Settings](screenshots/web-extension.png) |

---

## 주요 기능

- **웹 워크스테이션 (`FastAPI` + `React` + `SQLite`)** — 카탈로그 탐색, WebSocket 실시간 진행률, 로컬 라이브러리 관리, 동기화 가사(`.lrc`/`.vtt`/`.srt`) 웹 재생, 플레이어 바에서 현재 작품 상세로 바로 이동.
- **쿼리 빌더 및 4개 언어 UI** — `EN`, `日本語`, `简体中文`, `繁體中文` 즉시 전환. `$tagw:`, `$va:`, `$circle:`, `$rate:`, `$age:`, `$-...$` 제외 조건을 시각적으로 조합하고 **전체 / 전체연령(SFW) / R15 / R18** 필터 및 태그 호버 설명을 제공.
- **DLsite 스토어 메타데이터 연동** — `RJ` / `VJ` / `BJ` 코드 및 DLsite URL로 공식 제목, 시리즈, 가격/할인, 소개글, 샘플 이미지를 조회.
- **라이브러리 관리 및 온라인 비교** — 미청취/청취 중/청취 완료 상태와 이어듣기, 로컬 폴더와 온라인 파일 트리 비교를 통한 누락 파일 다운로드, 다중 선택 일괄 삭제, 기존 폴더 자동 가져오기 지원.
- **고속 이어받기 다운로드** — `aiohttp` 비동기 엔진 및 HTTP `Range` 이어받기, `aria2c` 가속(Windows 콘솔 창 숨김), 미러 속도 테스트, 포맷 우선순위 중복 제거, 대역폭 제한, 압축 자동 해제(`.zip`/`.rar`/`.7z`).
- **오디오 도구 및 터미널 UI** — 선택적 FFmpeg 변환 및 EBU R128 음량 정규화(`-16 LUFS`), `mutagen` 태그 기록, Textual 기반 TUI(`./asmr`).
- **Translate Web 크롬 확장 연동** — 전체 페이지 및 개별 작품 번역을 위한 선택형 브라우저 확장 브리지([`EXTENSION_BRIDGE.md`](EXTENSION_BRIDGE.md)).

---

## 요구 사항

- **Python 3.10+** — [python.org](https://www.python.org/downloads/)
- **Git** (선택 사항, 클론 및 업데이트용)
- **선택 도구:** `aria2c` (다중 연결 가속), `ffmpeg` (변환 및 음량 정규화), `unrar`/`bsdtar` (`.rar` 해제)

---

## 빠른 시작

### 1. 패키지 선택 (Releases)

| 패키지 | 포함 내용 | 추천 대상 |
|---|---|---|
| **`asmr-one-downloader-*-web.zip`** | 웹 워크스테이션 (사전 빌드된 `web/dist`) + CLI/TUI | 대부분의 사용자 (브라우저 UI, 플레이어, 다운로드) |
| **`cli-only-*.zip`** | CLI/TUI 전용 (`server/`, `web/` 제외) | 가벼운 터미널 전용 또는 헤드리스 환경 |

[GitHub Releases](https://github.com/takoyune/asmr.one-downloader/releases)에서 원하는 ZIP을 받아 압축을 풀거나 저장소를 클론하세요 (전체 Web + CLI 소스):

```bash
git clone https://github.com/takoyune/asmr.one-downloader.git
cd asmr.one-downloader
```

> `update.bat` / `python main.py update`는 현재 설치 구성을 자동 감지해 같은 에디션(`-web.zip` 또는 `cli-only-*.zip`)으로 업데이트합니다.

### 2. 설치

- **Windows:**
  ```bat
  setup.bat
  ```
- **Linux / macOS:**
  ```bash
  chmod +x setup.sh launch-web.sh asmr
  ./setup.sh
  ```
- **수동 설치 (Windows PowerShell):**
  ```powershell
  python -m venv venv
  .\venv\Scripts\python.exe -m pip install -r requirements.txt
  .\venv\Scripts\python.exe -m pip install -r requirements-optional.txt  # Web UI (fastapi, uvicorn) + 선택 도구
  ```
- **수동 설치 (Linux / macOS):**
  ```bash
  python3 -m venv venv
  ./venv/bin/python -m pip install -r requirements.txt
  ./venv/bin/python -m pip install -r requirements-optional.txt  # Web UI (fastapi, uvicorn) + 선택 도구
  ```

### 3. 실행

- **웹 워크스테이션 (권장):**
  - Windows: **`launch-web.bat`** 더블클릭
  - Linux / macOS: **`./launch-web.sh`**
  - 공통: **`python main.py web`** (`http://127.0.0.1:8000` 접속)
  - *참고:* `git clone`으로 받은 경우 최초 1회 `cd web && npm ci && npm run build`로 `web/dist/`를 빌드하세요.
- **터미널 / TUI:**
  - `./asmr` (대화형 메뉴), Windows CMD에서는 `asmr.bat`.

### 4. 업데이트

- **Windows:** **`update.bat`** 더블클릭 (`config.json`과 `history.db`는 `.update_backup\`에 백업됩니다).
- **공통:**
  ```bash
  python main.py update --check
  python main.py update --yes
  ```

---

## 주요 CLI 명령어

```bash
./asmr download RJ01234567          # 작품 직접 다운로드
./asmr download -b queue.txt        # 텍스트 파일 일괄 다운로드
./asmr search --tag "耳かき 睡眠"    # 태그로 온라인 검색
./asmr search --va "本渡楓"          # 성우로 온라인 검색
./asmr player RJ01234567            # 터미널 플레이어 실행
./asmr export library.csv           # 라이브러리를 CSV로 내보내기
./asmr test                         # API 미러 응답 속도 테스트
./asmr --check-code                 # 검증 테스트 실행
```

---

## 설정 및 데이터

프로젝트 루트에 생성됩니다(`.gitignore` 대상).

| 파일 | 설명 |
|---|---|
| `config.json` | 설정 파일 (`config.example.json` 복사 또는 자동 생성) |
| `history.db` | 라이브러리, 대기열, 즐겨찾기, 재생 기록 SQLite DB |
| `singularity.log` | 실행 로그 (`--verbose`로 디버그 출력) |

주요 설정 항목 (**Settings** 또는 `config.json`에서 수정):
- `output_dir`, `dir_template`, `sort_files` — 저장 경로 및 폴더 정리
- `max_concurrent`, `bandwidth_limit_mbps`, `use_aria2` — 동시 다운로드 및 속도 제한
- `audio_language_priority`, `tag_language_priority`, `format_priority` — 언어 및 포맷 우선순위
- `proxy`, `mirror`, `dns`, `timeout` — 네트워크 및 미러 설정
- `auto_transcode_enabled`, `normalize_loudness`, `target_lufs` — 다운로드 후 오디오 처리

---

## 문제 해결

- **미러 시간 초과 또는 연결 오류:** 접속 여부는 네트워크 및 ISP 환경에 따라 다릅니다. **Settings** 또는 `./asmr test`에서 미러를 변경하거나 DNS(`1.1.1.1` / `8.8.8.8`), `proxy`(HTTP/SOCKS5 또는 Cloudflare WARP)를 설정하세요.
- **Aria2 / FFmpeg를 찾을 수 없음:** 설치 후 `PATH`에 추가하세요. `aria2c`가 없으면 내장 `aiohttp` 엔진으로 자동 전환됩니다.
- **터미널 플레이어 무음:** 시스템 기본 오디오 출력 장치가 활성화되어 있는지 확인하세요.
- **시작 오류:** `singularity.log`를 확인하거나 `python verify.py`를 실행하세요.

---

## 문서

- [`CHANGELOG.md`](../CHANGELOG.md) — 전체 변경 기록 (`v2.0.8` 및 이전 버전)
- [`docs/WHATS_NEW_V2.0.md`](WHATS_NEW_V2.0.md) — v2.0 가이드 및 쿼리 문법 치트시트
- [`docs/EXTENSION_BRIDGE.md`](EXTENSION_BRIDGE.md) — Translate Web 확장 연동 안내

---

## 기여하기

이슈와 PR을 환영합니다. PR 전에 `python verify.py`를 실행해 주세요.

## 면책 조항

이 도구는 정당하게 접근 권한을 얻은 콘텐츠의 개인적 사용을 목적으로 합니다. ASMR.ONE 이용약관 및 관련 법령을 준수하세요. 본 프로젝트는 ASMR.ONE 및 창작자와 무관합니다.

## 라이선스

MIT License — [LICENSE](../LICENSE) 참고. Created by [Takoyune](https://github.com/takoyune).
