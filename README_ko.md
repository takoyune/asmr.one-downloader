<div align="center">
  <h1>🎙️ ASMR.ONE 다운로더</h1>
  <p><strong><a href="https://asmr.one">ASMR.ONE</a>을 위한 풀스택 Web 워크스테이션 &amp; 비동기 터미널 다운로더 — 영구적, 재개 가능, 4개 국어 UI·태그 번역, 자동 업데이트 지원.</strong></p>

  [![Version](https://img.shields.io/badge/version-2.0.4-blueviolet.svg?style=for-the-badge)](https://github.com/takoyune/asmr.one-downloader/releases)
  [![Python](https://img.shields.io/badge/python-3.10+-blue.svg?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
  [![License](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)
  [![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20Linux%20%7C%20macOS-lightgrey.svg?style=for-the-badge)](#-요구-사항)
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

## <img src="docs/assets/icons/camera.svg" width="20" align="top"> 미리보기

> **v2.0.4 — DLsite 공식 스토어 메타데이터 연동, 4개 국어 UI·태그 번역, 연령 등급 빠른 필터 및 실시간 진단 로그를 지원하는 풀스택 Web 워크스테이션!**

| Discover 및 쿼리 빌더 | 다운로드 및 실시간 대기열 |
|:---:|:---:|
| ![ASMR.ONE Discover & Query Composer](docs/screenshots/web-discover.png) | ![ASMR.ONE Download & Queue](docs/screenshots/web-download.png) |

| 도구 및 오디오 마스터링 | Translate Web Chrome 연동 및 설정 |
|:---:|:---:|
| ![ASMR.ONE Tools & Transcoder](docs/screenshots/web-tools.png) | ![Translate Web Extension & Settings](docs/screenshots/web-extension.png) |

---

## <img src="docs/assets/icons/clipboard-list.svg" width="20" align="top"> 목차

<div align="center">

| | | |
|:---:|:---:|:---:|
| [<img src="docs/assets/icons/camera.svg" width="20" align="top"> 미리보기](#-미리보기) | [<img src="docs/assets/icons/sparkles.svg" width="20" align="top"> 대규모 업데이트 (v2.0.4)](#-대규모-업데이트-web-워크스테이션-공개-v204) | [<img src="docs/assets/icons/lock.svg" width="20" align="top"> 이전 업데이트](#-이전-주요-업데이트) |
| [<img src="docs/assets/icons/sparkles.svg" width="20" align="top"> 주요 기능](#-주요-기능) | [<img src="docs/assets/icons/package.svg" width="20" align="top"> 요구 사항](#-요구-사항) | [<img src="docs/assets/icons/rocket.svg" width="20" align="top"> 설치](#-설치) |
| [<img src="docs/assets/icons/play.svg" width="20" align="top"> 앱 실행](#-앱-실행) | [<img src="docs/assets/icons/monitor.svg" width="20" align="top"> 대화형 메뉴](#-사용법--대화형-메뉴) | [<img src="docs/assets/icons/wrench.svg" width="20" align="top"> CLI 플래그](#-사용법--cli-플래그) |
| [<img src="docs/assets/icons/settings.svg" width="20" align="top"> 설정](#-설정) | [<img src="docs/assets/icons/archive.svg" width="20" align="top"> 데이터 및 파일](#-데이터-및-파일) | [<img src="docs/assets/icons/folder.svg" width="20" align="top"> 프로젝트 구조](#-프로젝트-구조) |
| [<img src="docs/assets/icons/help-circle.svg" width="20" align="top"> FAQ / 알려진 제한 사항](#-faq--알려진-제한-사항) | [<img src="docs/assets/icons/search.svg" width="20" align="top"> 문제 해결](#-문제-해결) | [<img src="docs/assets/icons/handshake.svg" width="20" align="top"> 기여하기](#-기여하기) |
| [<img src="docs/assets/icons/alert-triangle.svg" width="20" align="top"> 면책 조항](#-면책-조항) | [<img src="docs/assets/icons/heart.svg" width="20" align="top"> 감사의 말](#-감사의-말) | [<img src="docs/assets/icons/file-text.svg" width="20" align="top"> 라이선스](#-라이선스) |

</div>

---

## <img src="docs/assets/icons/sparkles.svg" width="20" align="top"> 대규모 업데이트: Web 워크스테이션 공개 (`v2.0.4`)

**v2.0 시리즈는 완전한 풀스택 Web 워크스테이션(`FastAPI` + `React` + `TypeScript` + `SQLite`)을 정식 탑재했습니다!** **`launch-web.bat`**(또는 `python main.py web`)으로 `http://127.0.0.1:8000` 데스크톱 Web 스튜디오를 실행하고, **`update.bat`**으로 언제든 안전하게 최신 버전으로 업데이트하세요.

자세한 변경 내역과 쿼리 문법은 **[`WHATS_NEW_V2.0.md`](WHATS_NEW_V2.0.md)** 및 **[`CHANGELOG.md`](CHANGELOG.md)**를 참고하세요.

### <img src="docs/assets/icons/monitor.svg" width="20" align="top"> 풀스택 Web 대시보드 주요 기능
- **Discover, 라이브러리 & 인스펙터 UI** — ASMR.ONE 온라인 미러 탐색, 고해상도 커버 라이트박스 확대 보기, **청취 완료 (Heard)** 표시, 다중 폴더 선택 대기열 추가, SQLite `미청취 / 청취 중 / 청취 완료` 필터, **이어서 듣기 (Continue Listening)**, 로컬 태그/성우/서클 필터 드로어, 최상위 **`Root`** 폴더 계층, 실시간 `.lrc`/`.vtt`/`.srt` 가사 표시 및 작품별 **마지막 사용 폴더** 기억을 지원합니다.
- **ASMR.ONE 쿼리 빌더 & 다국어 태그** — `$tag:`, `$tagw:`, `$va:`, `$circle:`, `$rate:`, `$sell:`, `$duration:`, `$age:`, `$lang:`, `$price:` 및 제외 구문 `$-...$`를 시각적으로 조합하며, 기본 **Search Recipes**, **서클 (`$circle:`)** 목록, 110개 이상의 일·중·영 태그 매핑을 제공합니다.

### <img src="docs/assets/icons/globe.svg" width="20" align="top"> DLsite 연동, 확장 브리지, 4개 국어 지원 및 시스템 진단 (`v2.0.4`)
- **DLsite 공식 스토어 상세 정보 (`RJ` / `VJ` / `BJ`)** — 작품 인스펙터 및 다운로드 카드에서 DLsite 공식 다국어 제목, 시리즈, 할인 가격, 소개글, 샘플 이미지 라이트박스 갤러리 및 스토어 바로가기 링크를 확인할 수 있습니다(`dlsite.com/.../product_id/...` URL 직접 붙여넣기 지원).
- **4개 국어 Web UI, 연령 등급 빠른 필터 & 동적 태그 번역 (`EN` / `日本語` / `简体中文` / `繁體中文`)** — 사이드바 또는 설정에서 UI와 태그 언어를 원클릭 전환하며, Discover 필터 바에 **전체 / 전연령 (SFW) / R15 / R18** 원클릭 필터를 추가했습니다.
- **Translate Web Chrome 확장 연동** — Web UI 설정에서 번역 제공자 설정, 한·중·일 텍스트만 번역 토글, 대상 언어(`en` / `ja` / `zh-CN` / `zh-TW`) 선택, `Translate-Web.zip` 직접 다운로드 및 페이지 전체/개별 작품 번역을 실행할 수 있습니다([`docs/EXTENSION_BRIDGE.md`](docs/EXTENSION_BRIDGE.md)).
- **앱 내 서버 제어, 릴리스 히스토리 목록 & 실시간 로그 뷰어** — 서버 재시작/중지, 스크롤 가능한 마스터-디테일 업데이트 노트 목록(최대 20개 릴리스), 정확한 미러 **UP / DOWN** 상태 표시 및 개선된 Live `singularity.log` 뷰어를 제공합니다.
- **Windows 원클릭 자동 업데이터** — **`update.bat`**(또는 `python main.py update`)으로 `config.json` 및 `history.db`를 `.update_backup\`에 백업한 뒤 최신 릴리스로 안전하게 업데이트할 수 있습니다.

---

## <img src="docs/assets/icons/lock.svg" width="20" align="top"> 이전 주요 업데이트

<details>
<summary><strong>v1.6.x (Web 워크스테이션 UI 기반 버전)</strong></summary>

FastAPI + React/Tailwind 기반 Web 워크스테이션(`python main.py web`), Discover / Library 뷰, LRC 가사 드로어 포함 웹 플레이어 및 WebSocket 실시간 대기열을 도입했습니다(`WHATS_NEW_V1.6.md`).
</details>

<details>
<summary><strong>v1.5.06082026 (TUI 및 시스템 개편)</strong></summary>

이 대규모 릴리스에서는 기존 명령줄 메뉴를 `Textual` 기반의 아름답고 반응성이 뛰어난 전체 화면 터미널 사용자 인터페이스(TUI)로 대체하고 핵심 시스템 아키텍처를 업그레이드했습니다.

### <img src="docs/assets/icons/monitor.svg" width="20" align="top"> 터미널 UI 개편
- **미션 컨트롤 TUI** — 배치 처리가 이제 대기열 관리, 스크롤되는 이벤트 스트림, 실시간 ASCII 스파크라인 대역폭 그래픽을 갖춘 라이브 대시보드를 엽니다.
- **검색 TUI** — 온라인 검색이 이제 대화형 검색 바, 모드 선택기, 페이지네이션이 지원되는 스크롤 가능한 ASMR.ONE 결과 `DataTable`을 특징으로 하는 전체 화면 앱에서 수행됩니다.
- **미디어 플레이어 TUI** — 오디오 플레이어가 재생 목록 `Tree`, 라이브 재생 `ProgressBar`, 동적 상태 표시줄을 갖춘 시각적 인터페이스로 재구축되었습니다.

### <img src="docs/assets/icons/zap.svg" width="20" align="top"> 시스템 및 아키텍처 업그레이드
- **Typer CLI** — 강력하고 엄격하며 아름답게 문서화된 하위 명령 인터페이스를 위해 `argparse`를 `Typer`로 교체했습니다.
- **퍼지 검색 통합** — 오타에 강한 로컬 데이터베이스 쿼리를 위해 `rapidfuzz`를 추가했습니다.
- **엔터프라이즈 로깅** — `singularity.log`에 강력한 스택 트레이스를 기록하기 위해 백그라운드 로깅을 `Loguru`로 마이그레이션했습니다.
- **공정한 대역폭 제한** — 동시 활성 스트림이 전체 대역폭 제한을 수학적으로 균등하게 나누어 다운로드 속도의 불균형을 방지합니다.
</details>

<details>
<summary><strong>v1.4.01082036 (미디어 생태계 및 오디오 처리 업그레이드)</strong></summary>

다운로더를 본격적인 미디어 생태계로 변환하여 고급 FFmpeg 오디오 처리, 지능형 라이브러리 관리, 멀티 스레드 다운로드 및 내장 터미널 미디어 플레이어를 도입했습니다.

### <img src="docs/assets/icons/headphones.svg" width="20" align="top"> 오디오 처리 및 FFmpeg 엔진
- **EBU R128 음량 정규화** — 작품 간의 갑작스러운 음량 변화를 방지하기 위해 오디오 트랙을 -16 LUFS 목표 음량으로 자동 정규화합니다.
- **자동 트랜스코더** — 무손실 포맷(WAV/FLAC)을 다운로드 후 용량을 절약할 수 있는 MP3 320k로 자동 트랜스 코딩할 수 있습니다.
- **동기화 LRC 가사 임베더** — `.lrc` 자막 파일을 자동 파싱하여 오디오 파일 내에 동기화된 `USLT` / `LYRICS` ID3 태그로 임베딩합니다.
- **커버 아트 트랜스코더** — WebP 및 AVIF 커버 이미지를 보편적으로 지원되는 JPG 포맷으로 자동 변환합니다.

### <img src="docs/assets/icons/library.svg" width="20" align="top"> 고급 라이브러리 관리
- **라이브러리 상태 감사기** — 디스크의 실제 파일과 SQLite 데이터베이스를 비교하여 누락된 폴더, 손상된 0바이트 트랙, 중복 경로를 즉시 감지합니다.
- **자동 가져오기 스캐너** — 기존 ASMR 라이브러리 디렉토리를 지정하면 RJ 코드를 스캔하고 공식 ASMR.ONE 메타데이터를 가져와 데이터베이스에 자동 등록합니다.
- **스마트 재생 목록 생성기** — SQL 기반 태그 또는 성우 필터를 사용하여 표준 `.m3u` 재생 목록을 즉석에서 생성합니다.

### <img src="docs/assets/icons/rocket.svg" width="20" align="top"> 차세대 다운로드 엔진
- **분할 멀티스레딩** — 5MB보다 큰 파일을 여러 동시 HTTP 청크 요청으로 자동 분할하여 다운로드 속도를 비약적으로 향상시킵니다.
- **시간대별 대역폭 제한** — 하루 중 시간대에 따라 다른 다운로드 속도 제한을 설정 가능(예: 근무 시간 동안 2MB/s 제한, 야간 무제한).
- **압축 파일 자동 해제** — 다운로드된 `.zip`, `.rar`, `.7z` 압축 파일을 자동으로 해제하여 루트 작품 폴더에 풀어놓습니다.

### <img src="docs/assets/icons/music.svg" width="20" align="top"> 내장 CLI 미디어 플레이어
- **터미널 오디오 플레이어** — `pygame-ce` 기반의 대화형 터미널 플레이어를 사용하여 다운로드한 작품을 명령줄에서 직접 감상할 수 있습니다.
</details>

<details>
<summary><strong>v1.3.22072026 (검색 및 언어 개편)</strong></summary>

더 스마트한 온라인 검색, 공식 웹사이트와 동일한 태그 필터링, 다국어 태그/오디오 언어 설정에 중점을 둔 업데이트입니다.

### <img src="docs/assets/icons/search.svg" width="20" align="top"> 온라인 검색 — 전면 개편
- **대화형 검색 서브 메뉴** — `[3] Search ASMR.ONE Online` 옵션으로 키워드, 태그, 성우, 서클 전용 서브 메뉴를 엽니다.
- **검색 결과 테이블 태그 열** — 검색 결과에 **태그** 열을 추가했습니다.

### <img src="docs/assets/icons/tag.svg" width="20" align="top"> 공식 웹사이트 태그 구문
- 태그 검색 시 공식 웹사이트와 동일한 필터 형식 **`$tagw:TAG$`**를 사용합니다.

### <img src="docs/assets/icons/globe.svg" width="20" align="top"> 이중 언어 우선순위 설정
- `audio_language_priority` 및 `tag_language_priority` (예: `["ja-jp", "en-us"]`).

</details>

<details>
<summary><strong>v1.2.07072026 (라이브러리 및 대기열 안정성)</strong></summary>

### <img src="docs/assets/icons/database.svg" width="20" align="top"> 다운로드 엔진
- **비동기 동시 다운로드** (기본값: 3개 파일 병렬)
- **재개 지원** (HTTP `Range` 헤더 사용) — 세션 간 `.tmp` 파일 유지
- **3회 재시도 루프** (실패 이유 로그 포함)
- **토큰 버킷 대역폭 제한기** (`bandwidth_limit_mbps`)
- **시작 시 미러 속도 테스트** — 가장 빠른 미러 자동 선택

### <img src="docs/assets/icons/library.svg" width="20" align="top"> 라이브러리 및 대기열
- **SQLite 라이브러리** (`history.db`)로 완료된 다운로드 추적
- **중복 감지** — 이미 소유한 작품 자동 건너뛰기
- **영구 대기열** — 재시작 후에도 유지 (`--resume` 사용)
- **포맷 우선순위 중복 제거** — 동일 트랙에 WAV와 MP3가 있는 경우 우선순위가 높은 포맷만 다운로드

### <img src="docs/assets/icons/monitor.svg" width="20" align="top"> CLI 및 UI
- **`--list`** — 다운로드 없이 트랙 구조 출력
- **`--dry-run`** — 가상 다운로드 시뮬레이션
- **`--all`** — 파일 선택 프롬프트 건너뛰기
- **`--batch`** — 작품 코드 목록이 담긴 `.txt` 파일 로드
- **세션 보고서** — 성공/실패/건너뛴 수, 소요 시간, 평균 속도 표시
- **Windows 완료 알림음**

### <img src="docs/assets/icons/music.svg" width="20" align="top"> 메타데이터 및 정리
- **`mutagen` 기반 오디오 태깅**
- **유연한 폴더 이름 생성** (`dir_template`)
- **선택적 파일 분류** (`Audio/`, `Images/`, `Text/` 하위 폴더)

</details>

---

## <img src="docs/assets/icons/sparkles.svg" width="20" align="top"> 주요 기능

### 다운로드 엔진
- **`asyncio` + `aiohttp` 기반 비동기 동시 다운로드**. 동시성 설정 가능(기본값: 3개 파일 병렬).
- **이어받기 지원** — HTTP `Range` 헤더를 사용합니다. 세션 간에 `.tmp` 파일이 유지되며 재시작 시 이어 씁니다.
- **3회 재시도 루프** — 실패 이유는 기록되어 세션 보고서에 표시됩니다.
- **토큰 버킷 대역폭 제한기** — `bandwidth_limit_mbps`를 설정하여 속도를 제한할 수 있습니다(`0` = 무제한).
- **시작 시 미러 속도 테스트** — 설정된 모든 API 미러에 핑을 보내 가장 빠른 미러를 자동으로 선택합니다.

### 라이브러리 및 대기열
- **SQLite 라이브러리** (`history.db`)가 완료된 모든 다운로드(작품 코드, 제목, 로컬 경로, 파일 크기, 날짜)를 추적합니다.
- **중복 감지** — 이미 소유한 작품은 대기열에 추가되기 전에 자동으로 건너뜁니다.
- **영구 대기열** — 다운로드 대기열이 데이터베이스에 보관되므로 중단되어도 재개할 수 있습니다. `--resume`을 사용해 계속 진행합니다.
- **포맷 우선순위 중복 제거** — 작품에 여러 오디오 포맷이 포함된 경우 설정된 우선순위가 높은 포맷만 다운로드합니다.

### 온라인 검색
- **키워드 / 제목 검색** — ASMR.ONE을 검색하고 번호가 매겨진 대화형 결과 테이블을 가져옵니다.
- **태그 검색** — 공식 ASMR.ONE 웹사이트 구문(`$tagw:TAG$`)을 사용하며 다중 태그를 지원합니다.
- **성우 및 서클 검색** — CLI 플래그 또는 대화형 서브 메뉴를 통한 전용 필터.
- **사용자 지정 구문 필터** — `$rate:`, `$duration:`, `$tagw:` 등 ASMR.ONE 쿼리 연산자 완벽 지원.
- **검색 결과의 태그 열** — 설정된 언어(한국어, 일본어, 영어, 중국어)로 표시됩니다.

### CLI 및 UI
- **`--search`** — 명령줄에서 온라인 검색.
- **`--tag`** — 공식 웹사이트 구문을 사용한 태그 필터 검색.
- **`--list`** — 다운로드 없이 전체 파일 트리 출력.
- **`--dry-run`** — 다운로드 시뮬레이션; 파일 목록과 총 용량을 보여주며 저장하지 않음.
- **`--all`** — 파일 선택 프롬프트를 건너뛰고 모두 다운로드.
- **`--batch`** — 작품 코드가 작성된 `.txt` 파일 로드.
- **세션 보고서** — 성공/실패/건너뜸 횟수, 소요 시간, 평균 속도 표시.
- **Windows 완료 알림음** — 대기열 완료 시 시스템 사운드가 재생됩니다.

### 메타데이터 및 다국어 지원
- **오디오 태깅** (`mutagen`) — 제목, 아티스트, 앨범, 커버 아트를 MP3, FLAC, OGG에 기록합니다.
- **유연한 폴더 이름 생성** — `{rj_id}`, `{title}`, `{circle}`, `{year}`를 사용한 설정 가능한 `dir_template`.
- **선택적 파일 분류** — `sort_files`를 활성화하면 `Audio/`, `Images/`, `Text/` 폴더로 정리됩니다.
- **이중 언어 우선순위 설정** — 오디오 버전과 태그 표시 언어를 각각 제어할 수 있습니다.

---

## <img src="docs/assets/icons/package.svg" width="20" align="top"> 요구 사항

- **Python 3.10 이상** — [python.org](https://www.python.org/downloads/)
- ANSI 색상을 지원하는 터미널:
  - Windows: **Windows Terminal** (권장), VS Code 터미널, PowerShell 7+
  - macOS/Linux: 모든 현대적 터미널 에뮬레이터
- **Git** (복제용) — [git-scm.com](https://git-scm.com/)

`setup.bat` 또는 `pip install -r requirements.txt`로 자동 설치됩니다.
선택적 기능(압축 해제, 플레이어, 문서 등)의 경우 `pip install -r requirements-optional.txt`를 실행하세요.

<details>
<summary><strong>Python 의존성 및 시스템 패키지 표</strong></summary>

| 패키지 / 도구 | 목적 | 필수 여부 |
|----------------|---------|-----------|
| `aiohttp` | 다운로드 및 API 호출용 비동기 HTTP 클라이언트 | **필수** |
| `aiofiles` | 청크 쓰기용 비동기 파일 I/O | **필수** |
| `rich` | 터미널 UI — 진행률 표시줄, 테이블, 패널, 색상 | **필수** |
| `pydantic` | 설정 검증 및 스키마 적용 | **필수** |
| `packaging` | 버전 문자열 파싱 | **필수** |
| `textual` | 전체 화면 터미널 사용자 인터페이스 (TUI) | **필수** |
| `typer` | 강력하고 타입이 지정된 CLI 하위 명령 | **필수** |
| `loguru` | 엔터프라이즈급 백그라운드 로깅 | **필수** |
| `aiohttp_socks` | SOCKS4/5 프록시 지원 | *선택* |
| `aiodns` | 사용자 지정 DNS 리졸버 (ISP 차단 우회) | *선택* |
| `mutagen` | 오디오 메타데이터 태깅 (MP3, FLAC, OGG) | *선택* |
| `requests` | 동기식 GitHub 업데이트 확인 | *선택* |
| `pygame-ce` | 미디어 플레이어 오디오 재생 엔진 | *선택* |
| `pillow` | 커버 아트 트랜스코더 (WebP/AVIF -> JPG) | *선택* |
| `py7zr` | `.7z` 압축 파일 자동 해제 | *선택* |
| `rarfile` | `.rar` 압축 파일 자동 해제 | *선택* |
| `rapidfuzz` | 오타에 강한 로컬 데이터베이스 쿼리 | *선택* |
| `ffmpeg` | **시스템 도구**: 음량 정규화 및 트랜스코딩 | *선택* |

</details>

---

## <img src="docs/assets/icons/rocket.svg" width="20" align="top"> 설치

### 1단계 — 저장소 복제

```bash
git clone https://github.com/takoyune/asmr.one-downloader.git
cd asmr.one-downloader
```

또는 GitHub에서 ZIP을 직접 다운로드하여 원하는 폴더에 압축을 풉니다.

### 2단계 — 의존성 설치

**옵션 A: 자동 (Windows)**

```bat
setup.bat
```

한 번만 실행합니다 — 가상 환경을 생성하고 모든 의존성을 설치합니다. 향후 모든 `./asmr` 실행은 venv를 자동으로 사용합니다.

**옵션 B: 수동 (Windows / Linux / macOS)**

```bash
# (권장) 가상 환경 생성
python -m venv venv

# 활성화
# Windows (PowerShell):
.\venv\Scripts\Activate.ps1
# Windows (CMD):
venv\Scripts\activate.bat
# macOS / Linux:
source venv/bin/activate

# 핵심 의존성 설치
pip install -r requirements.txt

# (선택 사항) 고급 기능(오디오 태깅, 플레이어, 퍼지 검색) 설치
pip install -r requirements-optional.txt
```

### 3단계 — 설치 확인 및 업데이트

```bash
python main.py --version
```

- **Windows 원클릭 업데이트:** **`update.bat`**을 더블 클릭(또는 `update.bat --yes`)하면 `config.json` 및 `history.db`를 `.update_backup\`에 백업한 후 최신 릴리스로 자동 업데이트됩니다.
- **CLI 업데이트:** `python main.py update --check` / `python main.py update --yes`

---

## <img src="docs/assets/icons/play.svg" width="20" align="top"> 앱 실행

### Web 워크스테이션 (권장)

- **Windows:** **`launch-web.bat`** 더블 클릭
- **CLI (모든 OS):**
  ```bash
  python main.py web
  ```
  > Release ZIP이 아닌 `git clone` 소스로 실행할 경우, 최초 1회 `cd web && npm ci && npm run build`를 실행해 `web/dist/`를 빌드하세요.

### Windows (CLI / TUI)

```powershell
./asmr              # 대화형 메뉴 열기
./asmr RJ123456     # 직접 다운로드
./asmr --help       # 사용 가능한 모든 플래그 보기
```

> CMD 사용자: `asmr.bat`도 동일하게 작동합니다.

### Linux / macOS

```bash
chmod +x asmr       # 복제 후 1회 수행

./asmr              # 대화형 메뉴 열기
./asmr RJ123456     # 직접 다운로드
./asmr --list RJ123456      # 파일 트리 미리보기
./asmr --dry-run RJ123456   # 다운로드 시뮬레이션
./asmr --help               # 사용 가능한 모든 플래그 보기
```

---

## <img src="docs/assets/icons/monitor.svg" width="20" align="top"> 사용법 — 대화형 메뉴

인수 없이 `./asmr`을 실행합니다:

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
하나 이상의 작품 코드(예: `RJ123456 VJ01002074`)를 입력합니다. 앱이 메타데이터를 가져오고 파일 트리를 보여주며, 번호나 범위(`1 3-5 7`)로 특정 파일을 선택할 수 있습니다. 비워두면 모두 다운로드합니다.

#### [2] Batch Download from File
한 줄에 하나의 작품 코드(RJ 또는 VJ)가 적힌 `.txt` 파일 경로를 입력합니다. 검증되어 대기열에 추가되면 일괄 다운로드를 관리하는 전체 화면 **Mission Control TUI**가 실행됩니다.

#### [3] Search ASMR.ONE Online
다음을 제공하는 전체 화면 **Search TUI**를 실행합니다:
- 키워드, 태그, 성우, 서클용 대화형 검색 바.
- ASMR.ONE API 결과로 자동 채워지는 스크롤 가능한 `DataTable`.
- 대기열 추가 및 오디오 미리보기가 가능한 직관적인 인터페이스.

#### [4] Library Browser
제목이나 서클 이름으로 로컬 다운로드 기록을 검색합니다. 작품 폴더 열기, 즐겨찾기 토글(`[F <code>]`), 내장 미디어 플레이어 재생(`[P <code>]`)이 가능합니다.

#### [5] Queue Manager
현재 대기열에 있는 모든 항목(대기 중 / 활성 / 오류 상태)을 봅니다. 새 코드 추가, 우선순위 변경, 처리 시작 또는 항목 지우기가 가능합니다.

#### [6] Settings
모든 설정 옵션을 대화형으로 편집합니다:
- 출력 디렉토리, 프록시, 미러, 최대 동시 다운로드 수, 대역폭 제한
- **스케줄링 대역폭 제한** — 활성 시간대(예: `09:00-18:00`) 및 속도 제한 설정
- **분할 청크 임계값** — 대용량 파일(>50MB)을 병렬 청크로 분할
- **압축 해제** — `.zip`, `.rar`, `.7z` 자동 압축 해제 토글
- **언어 우선순위** — `audio_language_priority` & `tag_language_priority` (`ja-jp`, `en-us`, `zh-cn`)

#### [7] Statistics Dashboard
라이브러리 개요: 총 작품 수, 디스크의 총 용량, 대기열 길이, 평균 작품 용량.

#### [8] System Utilities
- **사전 진단** — 시스템 무결성 및 의존성 확인.
- **데이터베이스 복구 및 최적화** — `PRAGMA integrity_check` & `VACUUM`.
- **캐시 클리너** — `.tmp` 청크 및 선택 상태 정리.
- **네트워크 미러 테스트** — 모든 API 미러 응답 확인.
- **GitHub 릴리스 노트 및 이슈** — 최신 릴리스 노트와 이슈 확인.

#### [9] <img src="docs/assets/icons/star.svg" width="20" align="top"> Favorites
즐겨찾기에 등록된 작품의 빠른 접근 목록. 간단한 인덱스로 즐겨찾기를 다시 대기열에 추가하거나 관리할 수 있습니다.

#### [10] <img src="docs/assets/icons/music.svg" width="20" align="top"> Media Player
`pygame-ce` 및 `Textual` 기반의 전체 화면 **Media Player TUI**를 실행합니다:
- 로컬 트랙 또는 온라인 미리보기 스트림의 재생 목록을 관리하는 시각적 `Tree` 뷰.
- 실시간 `ProgressBar` 및 재생 상태 대시보드.
- 전체 키보드 제어(`[Space]` 재생/일시정지, `[N]` 다음, `[R]` 자동 반복, `[+]`/`[-]` 볼륨).

#### [11] <img src="docs/assets/icons/library.svg" width="20" align="top"> Library Tools
- **온라인 메타데이터 자동 동기화** — 로컬 작품의 태그, 평점, 성우 정보 업데이트
- **라이브러리 상태 감사기** — 디스크와 DB를 비교하여 누락된 폴더, 0바이트 트랙, 중복 감지
- **스마트 재생 목록 생성 (.m3u)** — 키워드, 즐겨찾기, 평점으로 필터링하여 `.m3u` 파일 생성
- **로컬 저장소 자동 가져오기 스캐너** — RJ 폴더를 스캔하여 DB에 자동 등록

#### [12] <img src="docs/assets/icons/sliders.svg" width="20" align="top"> Audio Transcoder & Normalizer
- **작품 폴더 트랜스코딩** — 작품 디렉토리를 MP3/AAC/FLAC/WAV로 일괄 변환
- **EBU R128 음량 정규화** — 목표 음량 정규화(기본값 -16 LUFS)
- **단일 트랙 트랜스코딩** — 개별 트랙 빠른 변환
- **트랜스코더 설정** — 자동 트랜스코딩 전환 및 기본 비트레이트 설정

---

## <img src="docs/assets/icons/wrench.svg" width="20" align="top"> 사용법 — CLI 플래그

```bash
Usage: asmr [OPTIONS] COMMAND [ARGS]...
```

**전역 옵션:**
| 옵션 | 설명 |
|--------|-------------|
| `--verbose` | 상세(DEBUG) 로깅 활성화 |
| `-u, --update` | GitHub에서 업데이트 확인 및 적용 |
| `--check-code` | 자동 테스트 수트 실행 |
| `-v, --version` | 버전 정보 표시 |
| `--resume` | 대기열에서 보류 중인 다운로드 재개 |

**명령:**
| 명령 | 설명 |
|---------|-------------|
| `download` | 특정 ASMR 작품 또는 파일(`-b`)에서 일괄 다운로드 |
| `search` | ASMR.ONE 온라인 검색(`--tag`, `--va`, `--circle`) |
| `player` | 작품 코드 또는 폴더 경로로 Media Player TUI 실행 |
| `export` | 라이브러리를 CSV 또는 JSON 파일로 내보내기 |
| `test` | 모든 API 미러를 테스트하고 세부 지연 시간 표시 |

**`--update` 정보:** 이 플래그는 최신 GitHub 릴리스를 다운로드하고 현재 설치 디렉토리에 직접 덮어씁니다. `config.json`, `history.db`, `singularity.log` 파일은 보존됩니다. 파일 잠금 문제를 방지하기 위해 자동 업데이트를 시작하기 전에 실행 중인 다른 앱 인스턴스를 닫는 것이 좋습니다.

### CLI 예시

```bash
# 작품 직접 다운로드
./asmr download RJ01234567

# 텍스트 파일에서 일괄 다운로드
./asmr download -b queue.txt

# 특정 작품의 Media Player TUI 실행
./asmr player RJ01234567
./asmr player "/path/to/ASMR_Folder"

# 태그 또는 성우로 온라인 검색
./asmr search --tag "耳かき 睡眠"
./asmr search --va "本渡楓"

# 로컬 라이브러리를 CSV로 내보내기
./asmr export library.csv

# 자동 시스템 무결성 검증 실행
./asmr --check-code
```

---

## <img src="docs/assets/icons/settings.svg" width="20" align="top"> 설정

처음 실행할 때 `config.json`이 자동으로 생성됩니다. 직접 편집하거나 대화형 메뉴의 **[6] Settings**를 통해 편집할 수 있습니다.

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
<summary><b><img src="docs/assets/icons/settings.svg" width="20" align="top"> 전체 설정 키 참조 (클릭하여 펼치기 / 접기)</b></summary>

<br>

| 키 | 기본값 | 설명 |
|-----|---------|-------------|
| <img src="docs/assets/icons/folder.svg" width="20" align="top"> `output_dir` | `"Downloads"` | 다운로드한 작품이 저장되는 위치 |
| <img src="docs/assets/icons/zap.svg" width="20" align="top"> `max_concurrent` | `3` | 병렬 파일 다운로드 수 (1–20) |
| <img src="docs/assets/icons/globe.svg" width="20" align="top"> `proxy` | `null` | HTTP 또는 SOCKS5 프록시 URL |
| <img src="docs/assets/icons/link.svg" width="20" align="top"> `mirror` | auto | API 미러 URL — 시작 시 자동 설정 |
| <img src="docs/assets/icons/music.svg" width="20" align="top"> `tag_audio` | `true` | MP3 / FLAC / OGG에 메타데이터 태그 작성 |
| <img src="docs/assets/icons/folder-open.svg" width="20" align="top"> `sort_files` | `false` | `Audio/`, `Images/`, `Text/` 폴더로 정리 |
| <img src="docs/assets/icons/tag.svg" width="20" align="top"> `dir_template` | `"{rj_id} {title}"` | 폴더 이름 템플릿 |
| <img src="docs/assets/icons/clock.svg" width="20" align="top"> `timeout` | `60` | HTTP 요청 제한 시간 (초) |
| <img src="docs/assets/icons/shield.svg" width="20" align="top"> `dns` | `"1.1.1.1"` | DNS 서버 — `1.1.1.1` 또는 `8.8.8.8` 사용 |
| <img src="docs/assets/icons/signal.svg" width="20" align="top"> `bandwidth_limit_mbps` | `0.0` | 전체 속도 제한 (MB/s) — `0` = 무제한 |
| <img src="docs/assets/icons/music.svg" width="20" align="top"> `create_playlist` | `true` | 다운로드 후 `.m3u` 재생 목록 파일 생성 |
| <img src="docs/assets/icons/globe.svg" width="20" align="top"> `audio_language_priority` | `["ja-jp","en-us","zh-cn"]` | 오디오 버전 선호 언어 |
| <img src="docs/assets/icons/tag.svg" width="20" align="top"> `tag_language_priority` | `["en-us"]` | 검색 결과에 표시할 태그 언어 |
| <img src="docs/assets/icons/sliders.svg" width="20" align="top"> `format_priority` | `["flac","wav","mp3",…]` | 트랙에 여러 버전이 있는 경우 선호 포맷 |
| <img src="docs/assets/icons/puzzle.svg" width="20" align="top"> `segmented_download_threshold_mb` | `50` | 멀티 스레드 다운로드를 트리거할 용량 임계값 (MB) |
| <img src="docs/assets/icons/zap.svg" width="20" align="top"> `segmented_download_chunks` | `4` | 분할 다운로드의 병렬 청크 연결 수 |
| <img src="docs/assets/icons/package.svg" width="20" align="top"> `auto_extract_archives` | `true` | 다운로드 후 `.zip`, `.rar`, `.7z` 자동 해제 |
| <img src="docs/assets/icons/clock.svg" width="20" align="top"> `throttle_enabled` | `false` | 스케줄 기반 속도 제한 활성화 |
| <img src="docs/assets/icons/clock.svg" width="20" align="top"> `throttle_active_hours` | `"09:00-18:00"` | 속도 제한 활성 시간대 (HH:MM-HH:MM) |
| <img src="docs/assets/icons/trending-down.svg" width="20" align="top"> `throttle_limit_mbps` | `2.0` | 제한 시간 동안의 속도 제한 (MB/s) |
| <img src="docs/assets/icons/sliders.svg" width="20" align="top"> `auto_transcode_enabled` | `false` | 무손실 오디오 자동 트랜스코딩 |
| <img src="docs/assets/icons/music.svg" width="20" align="top"> `transcode_format` | `"mp3"` | 트랜스코딩 목표 포맷 (`mp3`, `aac`, `flac`, `wav`) |
| <img src="docs/assets/icons/sliders.svg" width="20" align="top"> `transcode_bitrate` | `"320k"` | 손실 트랜스코딩 목표 비트레이트 |
| <img src="docs/assets/icons/volume-2.svg" width="20" align="top"> `normalize_loudness` | `true` | EBU R128 음량 정규화 활성화 |
| <img src="docs/assets/icons/target.svg" width="20" align="top"> `target_lufs` | `-16.0` | 음량 정규화 목표 LUFS |
| <img src="docs/assets/icons/trash-2.svg" width="20" align="top"> `delete_original_after_transcode` | `false` | 트랜스코딩 성공 후 원본 WAV/FLAC 삭제 |
| <img src="docs/assets/icons/clock.svg" width="20" align="top"> `last_update_check` | `0.0` | 자동 관리 — 마지막 GitHub 업데이트 확인 타임스탬프 |

</details>

### `dir_template` 예시

| 템플릿 | 결과 폴더 이름 |
|----------|--------------------|
| `"{rj_id} {title}"` | `RJ01234567 작품 제목` |
| `"{circle} - {title}"` | `서클 이름 - 작품 제목` |
| `"{year}/{circle}/{title}"` | `2024/서클 이름/작품 제목` |

### 언어 우선순위 값

| 값 | 언어 |
|-------|----------|
| `ja-jp` | 일본어 |
| `en-us` | 영어 |
| `zh-cn` | 중국어 (간체) |

---

## <img src="docs/assets/icons/archive.svg" width="20" align="top"> 데이터 및 파일

애플리케이션은 루트 디렉토리에 여러 상태 유지 파일을 보존합니다. 셀프 업데이트나 대규모 버전 변경 전에는 `config.json`과 `history.db`를 백업하는 것이 좋습니다.

- `config.json` — 사용자 설정 ([설정](#-설정) 참조).
- `history.db` — 다운로드 기록, 대기열, 즐겨찾기, 검색 기록을 추적하는 SQLite 데이터베이스. 표준 SQLite 파일입니다.[시스템 유틸리티](#8-시스템-유틸리티)에 복구 도구가 포함되어 있습니다.
- `singularity.log` — 애플리케이션 로그 파일. 기본적으로 INFO, WARNING, ERROR를 기록합니다. `--verbose`를 사용하면 DEBUG 출력이 추가됩니다.

---

## <img src="docs/assets/icons/folder.svg" width="20" align="top"> 프로젝트 구조

```
asmr.one-downloader/
│
├── main.py                    # 메인 CLI 진입점
├── asmr                       # Linux/macOS 스크립트 실행기
├── asmr.bat                   # Windows CMD 실행기
├── asmr.ps1                   # Windows PowerShell 실행기
├── setup.bat                  # 의존성 설치 스크립트
├── verify.py                  # 시스템 무결성 테스트 수트
├── requirements.txt           # Python 패키지 요구 사항 (핵심)
├── requirements-optional.txt  # 확장 패키지 요구 사항 (선택)
├── requirements-dev.txt       # 개발용 패키지 요구 사항
├── config.json                # 사용자 설정
├── history.db                 # SQLite 데이터베이스 및 대기열
├── singularity.log            # 애플리케이션 실행 로그
│
└── main/
    ├── app.py                 # UI 및 대화형 메뉴
    ├── orchestrator.py        # 핵심 다운로드 엔진
    ├── network.py             # HTTP 클라이언트 및 DNS 리졸버
    ├── db.py                  # SQLite 데이터베이스 관리자
    ├── config.py              # 설정 관리자
    ├── models.py              # 데이터 구조 및 모델
    ├── player.py              # 오디오 재생 백엔드
    ├── library.py             # 라이브러리 감사 및 동기화 도구
    ├── audio.py               # 오디오 및 LRC 메타데이터 태그 작업
    ├── constants.py           # 시스템 상수 및 미러
    ├── tui/                   # Textual 터미널 UI
    │   ├── __init__.py
    │   ├── mission_control.py # 일괄 처리 대시보드
    │   ├── search_app.py      # 대화형 온라인 검색 TUI
    │   └── player_app.py      # 미디어 플레이어 시각적 인터페이스
    └── transcoder/
        ├── __init__.py        # 트랜스코더 패키지 초기화
        ├── ffmpeg_engine.py   # FFmpeg 래퍼 및 R128 엔진
        └── processor.py       # 오디오 및 커버 아트 트랜스코더
```

---

## <img src="docs/assets/icons/help-circle.svg" width="20" align="top"> FAQ / 알려진 제한 사항

- **지역 차단**: ASMR.ONE은 동아시아 외 지역의 접속을 적극적으로 차단합니다. 제한 시간이 초과되거나 미러 테스트에 실패하면 프록시 또는 VPN(Cloudflare WARP 권장)을 사용해야 합니다.
- **재개 기능 제한**: 재개 기능은 ASMR.ONE 서버에서 지원하는 HTTP `Range` 요청에 의존합니다. 파일 청크가 손상된 경우 해당 세그먼트가 자동으로 다시 시작됩니다.
- **포맷 중복 제거**: 오디오 포맷이 여러 개인 작품을 다운로드할 때 설정된 `format_priority`에 따라 우선순위가 낮은 포맷은 자동으로 건너뜁니다.

---

## <img src="docs/assets/icons/search.svg" width="20" align="top"> 문제 해결

### "All API mirrors are unreachable" 또는 연결 오류
**ASMR.ONE은 동아시아(일본, 중국 등) 외 지역에서 적극적으로 지역 차단됩니다.**
시작 시 미러 테스트가 실패하면 연결이 차단된 것입니다. **Cloudflare WARP**를 사용하세요:

1. [https://one.one.one.one/](https://one.one.one.one/)에서 다운로드
2. WARP 설정 열기 -> **Traffic and DNS (UDP)** 선택
3. 연결을 켜고 다운로더를 다시 시작합니다.

또는 `config.json`의 `proxy` 필드를 설정하세요(예: `"http://user:pass@ip:port"`).

### FFmpeg 엔진 및 음량 정규화 문제
- **시스템 FFmpeg 필요**: EBU R128 음량 정규화 및 트랜스코딩을 사용하려면 `ffmpeg`가 PATH에 등록되어 있어야 합니다.
- **Windows**: `winget install FFmpeg`로 설치하거나 [ffmpeg.org](https://ffmpeg.org/download.html)에서 다운로드.
- **Linux**: `sudo apt install ffmpeg` 또는 `sudo dnf install ffmpeg`.
- **macOS**: `brew install ffmpeg`.

### 미디어 플레이어 TUI 및 오디오 출력 (`pygame-ce`)
- 미디어 플레이어 TUI에서 오디오가 재생되지 않는 경우 오디오 출력 장치가 활성화되어 있고 음소거되지 않았는지 확인하세요.
- `pygame-ce`는 기본 믹서를 초기화합니다. 오디오 장치가 감지되지 않으면 경고 메시지가 표시됩니다.

### 압축 해제 (.rar, .7z) 지원
- `.zip` 압축 해제는 Python 표준 라이브러리로 작동합니다.
- `.7z` 및 `.rar` 자동 압축 해제에는 `py7zr` 및 `rarfile` 패키지가 필요합니다(`pip install -r requirements-optional.txt`로 설치).

### 다운로드가 반복해서 멈추거나 시간이 초과됨
- `config.json`에서 `timeout` 값을 늘립니다(예: `120`).
- `max_concurrent`를 `1` 또는 `2`로 줄입니다.
- 다른 DNS를 시도하거나 프록시를 사용합니다.

### 태그가 잘못된 언어로 표시됨
`config.json`에서 `tag_language_priority`를 선호하는 언어로 설정하세요:
```json
"tag_language_priority": ["en-us"]          // 영어 전용
"tag_language_priority": ["ja-jp", "en-us"] // 일본어, 대체 언어로 영어
```

### 재개 시 진행률 표시줄이 잘못된 백분율로 시작됨
시각적인 알림 문제입니다. 다운로드는 올바른 바이트 오프셋에서 시작되며 데이터가 수신되면 자동으로 수정됩니다.

### `singularity.log`가 너무 장황함
기본적으로 `INFO`, `WARNING`, `ERROR` 메시지만 기록됩니다. `--verbose` 플래그를 사용하면 `DEBUG` 출력이 추가됩니다.

### 시작 시 알 수 없는 메시지와 함께 "Fatal error" 발생
프로젝트 루트의 `singularity.log`에서 전체 스택 트레이스를 확인하거나 `./asmr --check-code`를 실행하여 자동 테스트 수트를 실행하세요.

---

## <img src="docs/assets/icons/handshake.svg" width="20" align="top"> 기여하기

이슈와 풀 리퀘스트를 환영합니다!

- 버그 보고(`bug_report.yml`)나 기능 요청(`feature_request.yml`)에는 이슈 템플릿을 사용해 주세요.
- PR을 제출하기 전에 다음 명령을 실행하여 자동 검증 수트가 성공하는지 확인하세요:

  ```bash
  python verify.py
  ```

---

## <img src="docs/assets/icons/alert-triangle.svg" width="20" align="top"> 면책 조항

- 이 도구는 개인적 용도 및 사용자가 합법적으로 액세스 권한을 취득한 콘텐츠에 액세스하기 위한 목적으로 제공됩니다.
- 사용자는 ASMR.ONE의 이용 약관 및 해당 관할권의 관련 법률을 준수할 책임이 있습니다.
- 이 프로젝트는 ASMR.ONE 또는 해당 사이트에 색인된 서클/크리에이터와 관련이 없습니다.
- 다운로드한 유료 콘텐츠의 재배포는 권장되지 않습니다. 구매를 회피하기 위해 이 도구를 사용하지 마세요.

---

## <img src="docs/assets/icons/heart.svg" width="20" align="top"> 감사의 말

- **[ASMR.ONE](https://asmr.one/)** — 이 도구가 상호작용하는 플랫폼.
- **[FFmpeg](https://ffmpeg.org/)** — 오디오 트랜스코딩 및 EBU R128 정규화용.
- 주요 서드파티 Python 라이브러리: `rich`, `pygame-ce`, `mutagen`, `py7zr`, `rarfile`, `aiohttp`, `textual`, `typer`, `loguru`.

---

## <img src="docs/assets/icons/file-text.svg" width="20" align="top"> 라이선스

MIT 라이선스 — 자세한 내용은 [LICENSE](LICENSE)를 참조하세요.

*Created by [Takoyune](https://github.com/takoyune)*
