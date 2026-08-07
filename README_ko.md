<div align="center">
  <h1>🎙️ ASMR.ONE 다운로더</h1>
  <p><strong><a href="https://asmr.one">ASMR.ONE</a>을 위한 비동기식 터미널 기반 다운로더 — 영구적, 이어받기 가능, 대역폭 제한 지원 및 완전한 스크립트화 가능.</strong></p>

  [![Version](https://img.shields.io/badge/version-1.4.01082036-blueviolet.svg?style=for-the-badge)](https://github.com/takoyune/asmr.one-downloader/releases)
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

<!-- TODO: add a screenshot or asciinema/GIF of the interactive menu,
     an in-progress download with the rich progress bars, and the CLI
     media player. Suggested: docs/screenshot-menu.png,
     docs/screenshot-download.png -->

---

## <img src="docs/assets/icons/clipboard-list.svg" width="20" align="top"> 목차

<div align="center">

| | | |
|:---:|:---:|:---:|
| [<img src="docs/assets/icons/camera.svg" width="20" align="top"> 미리보기](#-미리보기) | [<img src="docs/assets/icons/sparkles.svg" width="20" align="top"> 새로운 기능](#-v1401082036의-새로운-기능-미디어-생태계-및-오디오-처리-업그레이드) | [<img src="docs/assets/icons/lock.svg" width="20" align="top"> 이전 업데이트](#-이전-주요-업데이트) |
| [<img src="docs/assets/icons/sparkles.svg" width="20" align="top"> 주요 기능](#-주요-기능) | [<img src="docs/assets/icons/package.svg" width="20" align="top"> 요구 사항](#-요구-사항) | [<img src="docs/assets/icons/rocket.svg" width="20" align="top"> 설치](#-설치) |
| [<img src="docs/assets/icons/play.svg" width="20" align="top"> 앱 실행](#️-앱-실행) | [<img src="docs/assets/icons/monitor.svg" width="20" align="top"> 대화형 메뉴](#️-사용법--대화형-메뉴) | [<img src="docs/assets/icons/wrench.svg" width="20" align="top"> CLI 플래그](#-사용법--cli-플래그) |
| [<img src="docs/assets/icons/settings.svg" width="20" align="top"> 설정](#️-설정) | [<img src="docs/assets/icons/archive.svg" width="20" align="top"> 데이터 및 파일](#️-데이터-및-파일) | [<img src="docs/assets/icons/folder.svg" width="20" align="top"> 프로젝트 구조](#-프로젝트-구조) |
| [<img src="docs/assets/icons/help-circle.svg" width="20" align="top"> FAQ / 알려진 제한 사항](#-faq--알려진-제한-사항) | [<img src="docs/assets/icons/search.svg" width="20" align="top"> 문제 해결](#-문제-해결) | [<img src="docs/assets/icons/handshake.svg" width="20" align="top"> 기여](#-기여) |
| [<img src="docs/assets/icons/alert-triangle.svg" width="20" align="top"> 면책 조항](#️-면책-조항) | [<img src="docs/assets/icons/heart.svg" width="20" align="top"> 감사의 글](#-감사의-글) | [<img src="docs/assets/icons/file-text.svg" width="20" align="top"> 라이선스](#-라이선스) |

</div>

---

## <img src="docs/assets/icons/sparkles.svg" width="20" align="top"> v1.4.01082036의 새로운 기능 (미디어 생태계 및 오디오 처리 업그레이드)

이 기념비적인 업데이트는 다운로더를 본격적인 미디어 생태계로 변모시켜, 고급 FFmpeg 오디오 처리, 지능형 라이브러리 관리, 멀티스레드 다운로드 및 내장 터미널 미디어 플레이어를 도입합니다.

### <img src="docs/assets/icons/headphones.svg" width="20" align="top"> 오디오 처리 및 FFmpeg 엔진
- **EBU R128 음량 정규화** — 오디오 트랙을 -16 LUFS 목표 음량으로 자동 정규화하여, 서로 다른 작품 간의 귀가 터질 듯한 음량 차이를 방지합니다.
- **자동 트랜스코더** — 무손실 형식(WAV/FLAC)을 다운로드 후 공간을 절약하는 MP3 320k로 자동 변환할 수 있습니다.
- **동기화된 LRC 가사 내장** — `.lrc` 자막 파일을 자동으로 파싱하여 오디오 파일 내에 동기화된 `USLT` / `LYRICS` ID3 태그로 내장합니다.
- **커버 아트 트랜스코더** — WebP 및 AVIF 커버 이미지는 범용적으로 지원되는 JPG 형식으로 자동 변환됩니다.

### <img src="docs/assets/icons/library.svg" width="20" align="top"> 고급 라이브러리 관리
- **라이브러리 상태 감사(Auditor)** — 물리적 디스크를 SQLite 데이터베이스와 비교 스캔하여 누락된 폴더, 손상된 0바이트 트랙 또는 중복 경로를 즉시 감지합니다.
- **자동 가져오기 스캐너** — 기존 ASMR 라이브러리 디렉터리에 앱을 지정하면, RJ 코드를 스캔하고 공식 ASMR.ONE 메타데이터를 가져와 데이터베이스에 자동으로 등록합니다.
- **스마트 재생 목록 생성기** — SQL 기반 태그 또는 성우 필터를 사용하여 즉석에서 표준 `.m3u` 재생 목록을 생성합니다.

### <img src="docs/assets/icons/rocket.svg" width="20" align="top"> 차세대 다운로드 엔진
- **분할 멀티스레딩** — 5MB보다 큰 파일은 자동으로 여러 개의 동시 HTTP 청크 요청으로 분할되어 다운로드 속도가 크게 향상됩니다.
- **활성 시간 대역폭 제한** — 시간대에 따라 다른 다운로드 속도 제한을 구성할 수 있습니다 (예: 근무 시간에는 2MB/s로 제한, 밤에는 무제한).
- **아카이브 자동 추출** — 다운로드된 `.zip`, `.rar`, `.7z` 아카이브는 작품 루트 폴더에 자동으로 압축 해제 및 평탄화됩니다.

### <img src="docs/assets/icons/music.svg" width="20" align="top"> 내장 CLI 미디어 플레이어
- **터미널 오디오 플레이어** — 새로운 `pygame-ce` 기반의 대화형 터미널 플레이어를 사용하여 명령줄에서 직접 다운로드한 작품을 들을 수 있습니다.

---

## <img src="docs/assets/icons/lock.svg" width="20" align="top"> 이전 주요 업데이트

<details>
<summary><strong>v1.3.22072026 (검색 및 언어 전면 개편)</strong></summary>

더욱 스마트해진 온라인 검색, 공식 웹사이트와 동일한 태그 필터링, 완벽한 다국어 태그/오디오 언어 설정에 중점을 둔 주요 편의성(QoL) 업데이트입니다.

### <img src="docs/assets/icons/search.svg" width="20" align="top"> 온라인 검색 — 전면 개편
- **대화형 검색 하위 메뉴** — `[3] Search ASMR.ONE Online` 옵션이 키워드, 태그, 성우 및 서클 전용 하위 메뉴를 엽니다.
- **검색 결과 테이블의 태그 열** — 검색 결과에 **태그** 열이 추가되었습니다.

### <img src="docs/assets/icons/tag.svg" width="20" align="top"> 공식 웹사이트 태그 구문
- 태그 검색은 이제 ASMR.ONE 웹사이트와 정확히 동일한 필터 형식을 사용합니다: **`$tagw:TAG$`**

### <img src="docs/assets/icons/globe.svg" width="20" align="top"> 이중 언어 우선순위 설정
- 별도의 `audio_language_priority` 및 `tag_language_priority` 설정 (예: `["ja-jp", "en-us"]`).

</details>

<details>
<summary><strong>v1.2.07072026 (라이브러리 및 큐 안정성)</strong></summary>

### <img src="docs/assets/icons/database.svg" width="20" align="top"> 다운로드 엔진
- 구성 가능한 동시성을 갖춘 **비동기 동시 다운로드** (기본값: 파일 3개 병렬)
- HTTP `Range` 헤더를 사용한 **이어받기 지원** — 세션 간에 `.tmp` 파일이 유지됨
- 실패 원인(HTTP 상태, 예외 유형) 로깅과 함께 파일당 **3회 재시도 루프**
- 설정의 `bandwidth_limit_mbps`를 통한 **토큰 버킷 대역폭 제한기**
- **시작 시 미러 속도 테스트** — 모든 미러를 병렬로 핑(ping)하여 가장 빠른 것을 자동으로 선택

### <img src="docs/assets/icons/library.svg" width="20" align="top"> 라이브러리 및 큐
- 완료된 모든 다운로드를 추적하는 **SQLite 라이브러리** (`history.db`)
- **중복 감지** — 이미 소유한 작품은 자동으로 건너뜀
- **영구적인 큐** — 중단되어도 유지됨; `--resume`으로 계속 진행
- **형식 우선순위 중복 제거** — 동일한 트랙에 WAV와 MP3가 모두 존재할 경우 선호하는 형식만 다운로드

### <img src="docs/assets/icons/monitor.svg" width="20" align="top"> CLI 및 UI
- **`--list`** — 다운로드하지 않고 전체 폴더/파일 트리 출력
- **`--dry-run`** — 다운로드 시뮬레이션 및 파일 크기 표시
- **`--all`** — 파일 선택 프롬프트 건너뛰기
- **`--batch`** — 작품 코드(RJ/VJ)가 포함된 `.txt` 파일 불러오기
- **세션 보고서** — 성공/실패/건너뜀 횟수, 경과 시간, 평균 속도
- 큐 완료 시 **Windows 완료 비프음**

### <img src="docs/assets/icons/music.svg" width="20" align="top"> 메타데이터 및 정리
- `mutagen`을 통한 **오디오 태그 지정** — MP3/FLAC/OGG의 제목, 아티스트, 앨범, 커버 아트
- `{rj_id}`, `{title}`, `{circle}`, `{year}`를 사용하는 `dir_template`을 통한 **유연한 폴더 이름 지정**
- `Audio/`, `Images/`, `Text/` 하위 디렉터리로의 **선택적 파일 정렬**

</details>

---

## <img src="docs/assets/icons/sparkles.svg" width="20" align="top"> 주요 기능

### 다운로드 엔진
- `asyncio` + `aiohttp`를 통한 **비동기 동시 다운로드**. 구성 가능한 동시성 (기본값: 파일 3개 병렬).
- **이어받기 지원** — 다운로드는 HTTP `Range` 헤더를 사용합니다. `.tmp` 파일은 세션 간에 유지되며 재시작 시 확장됩니다.
- 파일당 **3회 재시도 루프**. 실패 원인은 사유와 함께 기록되어 세션 보고서에 표시됩니다.
- **토큰 버킷 대역폭 제한기** — 전역 다운로드 속도를 제한하려면 `bandwidth_limit_mbps`를 설정하세요. `0` = 무제한.
- **시작 시 미러 속도 테스트** — 구성된 모든 API 미러를 병렬로 핑하여 가장 빠른 미러를 자동으로 선택합니다.

### 라이브러리 및 큐
- **SQLite 라이브러리** (`history.db`)는 완료된 모든 다운로드를 추적합니다: 작품 코드, 제목, 로컬 경로, 파일 크기, 날짜.
- **중복 감지** — 이미 소유한 작품은 큐에 추가되기 전에 자동으로 건너뜁니다.
- **영구적인 큐** — 다운로드 큐는 데이터베이스에 저장됩니다. 중단된 세션은 재시작 후에도 유지됩니다. `--resume`을 사용하여 계속하세요.
- **형식 우선순위 중복 제거** — 작품에 여러 형식 버전이 포함되어 있는 경우 선호하는 형식만 다운로드됩니다.

### 온라인 검색
- **키워드 / 제목 검색** — ASMR.ONE을 검색하고 대화형 번호 매기기 결과 테이블을 가져옵니다.
- **태그 검색** — 공식 ASMR.ONE 웹사이트 구문 (`$tagw:TAG$`)을 사용하며 다중 태그를 지원합니다.
- **성우 및 서클 검색** — CLI 플래그 또는 대화형 하위 메뉴를 통한 전용 필터.
- **사용자 지정 구문 필터** — `$rate:`, `$duration:`, `$tagw:` 및 기타 ASMR.ONE 쿼리 연산자 완벽 지원.
- **검색 결과의 태그 열** — 구성된 언어(일본어, 영어 또는 중국어)로 표시됩니다.

### CLI 및 UI
- **`--search`** — 명령줄에서 온라인으로 검색합니다.
- **`--tag`** — 공식 웹사이트 구문을 사용한 태그 필터 검색.
- **`--list`** — 다운로드하지 않고 전체 폴더/파일 트리를 출력합니다.
- **`--dry-run`** — 다운로드를 시뮬레이션합니다. 파일 및 총 크기를 표시하고 아무것도 기록하지 않습니다.
- **`--all`** — 파일 선택 프롬프트를 건너뛰고 모든 항목을 다운로드합니다.
- **`--batch`** — 작품 코드가 포함된 `.txt` 파일을 불러옵니다.
- **세션 보고서** — 각 작업 완료 후: 성공/실패/건너뜀 횟수, 경과 시간, 평균 속도.
- **Windows 완료 비프음** — 전체 큐가 완료되면 시스템 사운드가 재생됩니다.

### 메타데이터 및 다국어 지원
- **오디오 태그 지정** (`mutagen`) — MP3, FLAC 및 OGG에 제목, 아티스트, 앨범 및 커버 아트를 기록합니다.
- **유연한 폴더 이름 지정** — `{rj_id}`, `{title}`, `{circle}`, `{year}`를 사용하여 구성 가능한 `dir_template`.
- **선택적 파일 정렬** — `sort_files`를 활성화하여 `Audio/`, `Images/`, `Text/`로 정리합니다.
- **이중 언어 우선순위 구성** — 오디오 버전을 위한 언어와 태그 표시 언어를 별도로 제어합니다.

---

## <img src="docs/assets/icons/package.svg" width="20" align="top"> 요구 사항

- **Python 3.10 이상** — [python.org](https://www.python.org/downloads/)
- ANSI 색상을 지원하는 터미널:
  - Windows: **Windows Terminal** (권장), VS Code 터미널 또는 PowerShell 7+
  - macOS/Linux: 모든 최신 터미널 에뮬레이터
- **Git** (복제용) — [git-scm.com](https://git-scm.com/)

Python 패키지 (`setup.bat` 또는 `pip install -r requirements.txt`에 의해 자동으로 설치됨):

| 패키지 | 용도 |
|---------|---------|
| `aiohttp` | 다운로드 및 API 호출을 위한 비동기 HTTP 클라이언트 |
| `aiohttp_socks` | SOCKS4/5 프록시 지원 (설정에서 `socks://` 또는 `socks5://` 프록시를 설정한 경우에만 필요) |
| `aiofiles` | 다운로드 청크 쓰기를 위한 비동기 파일 I/O |
| `aiodns` | 사용자 지정 DNS 리졸버 (ISP 수준 차단 우회) |
| `rich` | 터미널 UI — 진행률 표시줄, 테이블, 패널, 색상 |
| `mutagen` | 오디오 메타데이터 태그 지정 (MP3, FLAC, OGG) |
| `pydantic` | 구성 검증 및 스키마 적용 |
| `requests` | 동기적 GitHub 업데이트 확인 |
| `packaging` | 업데이트 비교를 위한 버전 문자열 파싱 |
| `pygame-ce` | CLI 대화형 미디어 플레이어 오디오 재생 엔진 |
| `pillow` | 커버 아트 트랜스코더 (WebP/AVIF에서 JPG로) |
| `py7zr` | `.7z` 아카이브 자동 압축 해제 |
| `rarfile` | `.rar` 아카이브 자동 압축 해제 |

---

## <img src="docs/assets/icons/rocket.svg" width="20" align="top"> 설치

### 1단계 — 리포지토리 복제

```bash
git clone https://github.com/takoyune/asmr.one-downloader.git
cd asmr.one-downloader
```

또는 GitHub에서 직접 ZIP을 다운로드하고 원하는 폴더에 압축을 풉니다.

### 2단계 — 종속성 설치

**옵션 A: 자동 설치 (Windows)**

```bat
setup.bat
```

한 번만 실행 — 가상 환경을 만들고 모든 종속성을 설치합니다. 향후 모든 `./asmr` 실행 시 venv가 자동으로 사용됩니다.

**옵션 B: 수동 설치 (Windows / Linux / macOS)**

```bash
# (선택 사항이지만 권장됨) 가상 환경 생성
python -m venv venv

# 활성화
# Windows (PowerShell):
.\venv\Scripts\Activate.ps1
# Windows (CMD):
venv\Scripts\activate.bat
# macOS / Linux:
source venv/bin/activate

# 종속성 설치 (코어)
pip install -r requirements.txt

# (선택 사항) 고급 기능(오디오 태깅, 플레이어, 퍼지 검색) 설치
pip install -r requirements-optional.txt
```

### 3단계 — 설치 확인

```bash
python main.py --version
```

---

## <img src="docs/assets/icons/play.svg" width="20" align="top"> 앱 실행

### Windows

```powershell
./asmr              # 대화형 메뉴 열기
./asmr RJ123456     # 직접 다운로드
./asmr --help       # 사용 가능한 모든 플래그 보기
```

> CMD 사용자: `asmr.bat`도 동일하게 작동합니다.

### Linux / macOS

```bash
chmod +x asmr       # 복제 후 1회 수행 단계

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
하나 이상의 작품 코드(예: `RJ123456 VJ01002074`)를 입력합니다. 앱이 메타데이터를 가져오고 전체 파일 트리를 표시하며 번호 또는 범위(예: `1 3-5 7`)별로 특정 파일을 선택할 수 있습니다. 비워 두면 모든 항목을 다운로드합니다.

#### [2] Batch Download from File
한 줄에 하나의 작품 코드(RJ 또는 VJ)가 포함된 `.txt` 파일의 경로를 입력합니다. 모든 코드가 검증되고 라이브러리와 비교 확인된 후 대기열에 추가됩니다.

#### [3] Search ASMR.ONE Online
전용 모드가 있는 검색 하위 메뉴를 엽니다:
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
제목이나 서클 이름으로 로컬 다운로드 기록을 검색합니다. 작품 폴더를 열고, 즐겨찾기를 전환하거나(`[F <code>]`), 내장 미디어 플레이어에서 트랙을 재생할 수 있습니다(`[P <code>]`).

#### [5] Queue Manager
현재 대기열에 있는 모든 항목(대기 중 / 활성 / 오류 상태)을 봅니다. 새 코드를 추가하고, 우선순위를 변경하고, 처리를 시작하거나 항목을 지울 수 있습니다.

#### [6] Settings
모든 구성 옵션을 대화형으로 편집합니다:
- 출력 디렉터리, 프록시, 미러, 최대 동시 다운로드 수, 대역폭 제한
- **예약된 자동 속도 제한** — 활성 시간 창(예: `09:00-18:00`) 및 제한 설정
- **분할 청크 임계값** — 대용량 파일(>50MB)을 병렬 청크로 분할
- **아카이브 추출** — `.zip`, `.rar`, `.7z` 자동 압축 해제 토글
- **언어 우선순위** — `audio_language_priority` 및 `tag_language_priority` (`ja-jp`, `en-us`, `zh-cn`)

#### [7] Statistics Dashboard
라이브러리 개요: 총 작품 수, 디스크의 총 크기, 대기열 길이, 평균 작품 크기.

#### [8] System Utilities
- **사전 진단 (Preflight Diagnostic)** — 시스템 무결성 및 종속성 검사.
- **데이터베이스 복구 및 최적화** — `PRAGMA integrity_check` 및 `VACUUM`.
- **캐시 클리너** — `.tmp` 청크 및 선택 상태 지우기.
- **네트워크 미러 테스트** — 글로벌 상태 확인과 함께 모든 API 미러에 핑 전송.
- **GitHub 릴리스 노트 및 이슈** — 최신 GitHub 릴리스 및 열린 이슈 보기.

#### [9] <img src="docs/assets/icons/star.svg" width="20" align="top"> Favorites
즐겨찾는 작품의 빠른 액세스 목록. 간단한 인덱스로 대기열에 다시 추가하거나 즐겨찾기를 관리하세요.

#### [10] <img src="docs/assets/icons/music.svg" width="20" align="top"> Media Player
`pygame-ce` 기반의 내장 CLI 터미널 오디오 플레이어:
- 전체 재생 제어 (`P` 재생/일시 정지, `N` 다음, `B` 이전, `S` 정지, `+`/`-` 볼륨)
- `F` 로컬 라이브러리를 검색하고 오디오 트랙을 직접 로드
- `O` 온라인 ASMR.ONE 오디오 미리 보기 스트림 검색
- `L` RJ 코드로 특정 작품 폴더 로드

#### [11] <img src="docs/assets/icons/library.svg" width="20" align="top"> Library Tools
- **온라인 메타데이터 자동 동기화** — 로컬 작품의 태그, 평점 및 성우 정보 업데이트
- **라이브러리 상태 감사** — 디스크 대 DB를 스캔하여 누락된 폴더, 0바이트 트랙 및 중복 찾기
- **스마트 재생 목록 생성 (.m3u)** — 키워드, 즐겨찾기 또는 평점별로 라이브러리를 필터링하여 `.m3u` 생성
- **로컬 저장소 자동 가져오기 스캐너** — 기존 디렉터리에서 RJ 폴더를 스캔하고 DB에 등록

#### [12] <img src="docs/assets/icons/sliders.svg" width="20" align="top"> Audio Transcoder & Normalizer
- **작품 폴더 트랜스코딩** — 작업 디렉터리를 MP3/AAC/FLAC/WAV로 일괄 트랜스코딩
- **EBU R128 음량 정규화** — 목표 음량 정규화 (기본값 -16 LUFS)
- **단일 트랙 트랜스코딩** — 개별 오디오 트랙에 대한 빠른 변환
- **트랜스코더 구성** — 다운로드 후 자동 트랜스코딩 및 기본 비트레이트 토글

---

## <img src="docs/assets/icons/wrench.svg" width="20" align="top"> 사용법 — CLI 플래그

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

| 플래그 | 단축형 | 설명 |
|------|-------|-------------|
| `work_codes` | — | 즉시 다운로드할 하나 이상의 작품 코드 (RJ/VJ) |
| `--batch FILE` | `-b` | 작품 코드가 포함된 `.txt` 파일의 경로 |
| `--search QUERY` | `-s` | 키워드로 ASMR.ONE 온라인 검색 |
| `--tag TAGS` | `-t` | 공식 `$tagw:TAG$` 구문을 사용한 태그 검색 |
| `--va NAME` | — | 성우 이름으로 검색 |
| `--circle NAME` | — | 서클 이름으로 검색 |
| `--output DIR` | `-o` | 다운로드용 출력 디렉터리 재정의 |
| `--proxy URL` | — | HTTP 또는 SOCKS5 프록시 URL 지정 |
| `--all` | `-a` | 파일 선택 프롬프트 건너뛰기; 모든 파일 다운로드 |
| `--list` | — | 다운로드하지 않고 전체 트랙 트리 출력 |
| `--no-playlist` | — | 자동 `.m3u` 재생 목록 생성 비활성화 |
| `--export FILE` | — | 라이브러리를 CSV 또는 JSON으로 내보내기 |
| `--test` | — | 모든 API 미러를 테스트하고 자세한 대기 시간 표시 |
| `--dry-run` | — | 다운로드 시뮬레이션; 파일 목록 및 총 크기 표시 |
| `--resume` | — | 대기열에서 보류 중인 다운로드 재개 |
| `--update` | `-u` | GitHub에서 업데이트 확인 및 적용 |
| `--segmented-threshold MB` | — | 분할 다운로드를 트리거할 파일 크기 임계값 (MB 단위, 기본값: 50) |
| `--segmented-chunks N` | — | 대용량 다운로드를 위한 병렬 청크 세그먼트 수 (기본값: 4) |
| `--auto-extract` | — | `.zip`, `.rar`, `.7z` 아카이브의 자동 압축 해제 활성화 |
| `--no-auto-extract` | — | 아카이브의 자동 압축 해제 비활성화 |
| `--throttle-schedule HH:MM-HH:MM` | — | 대역폭 제한을 위한 활성 시간 창 (예: `09:00-18:00`) |
| `--throttle-limit MBPS` | — | 활성 제한 시간 동안의 속도 제한 (MB/s 단위) |
| `--player CODE_OR_PATH` | `-p` | 작품 코드 또는 폴더 경로에 대해 CLI 오디오 플레이어 실행 |
| `--transcode-format FORMAT` | — | 오디오 트랜스코딩의 목표 형식 (`mp3`, `aac`, `flac`, `wav`) |
| `--normalize` | — | EBU R128 음량 정규화 활성화 |
| `--lufs TARGET` | — | 음량 정규화를 위한 목표 LUFS (기본값: `-16.0`) |
| `--check-code` | — | 시스템 테스트 제품군 실행 (구문, 가져오기, DB 및 모듈) |
| `--verbose` | — | `singularity.log`에 자세한 DEBUG 로깅 활성화 |
| `--version` | `-v` | 버전 정보 표시 및 종료 |

**`--update` 관련 참고 사항:** 이 플래그는 최신 GitHub 릴리스를 다운로드하고 현재 설치 디렉터리에 직접 압축을 풉니다. `config.json`, `history.db` 및 `singularity.log` 파일은 보존됩니다. 파일 잠금 문제를 방지하기 위해 셀프 업데이트를 시작하기 전에 앱의 실행 중인 다른 인스턴스를 모두 닫는 것이 좋습니다.

### CLI 예시

```bash
# 작품 직접 다운로드
./asmr RJ01234567

# 작품 코드 또는 폴더에 대해 CLI 미디어 플레이어 실행
./asmr -p RJ01234567
./asmr -p "/path/to/ASMR_Folder"

# 멀티스레드 청크로 다운로드 (20MB 초과 파일을 8개 청크로 분할)
./asmr --segmented-threshold 20 --segmented-chunks 8 RJ01234567

# 활성 시간 대역폭 제한으로 다운로드 (09:00~17:00 사이에 2.5 MB/s 제한)
./asmr --throttle-schedule 09:00-17:00 --throttle-limit 2.5 RJ01234567

# 태그 및 성우별 온라인 검색
./asmr --tag "耳かき 睡眠"
./asmr --va "本渡楓"

# 자동 시스템 무결성 검증 실행
./asmr --check-code
```

---

## <img src="docs/assets/icons/settings.svg" width="20" align="top"> 설정

`config.json`은 첫 실행 시 자동으로 생성됩니다. 직접 편집하거나 대화형 메뉴의 **[6] Settings**를 통해 편집할 수 있습니다.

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
<summary><b><img src="docs/assets/icons/settings.svg" width="20" align="top"> 전체 구성 키 참조 (클릭하여 펼치기 / 접기)</b></summary>

<br>

| 키 | 기본값 | 설명 |
|-----|---------|-------------|
| <img src="docs/assets/icons/folder.svg" width="20" align="top"> `output_dir` | `"Downloads"` | 다운로드된 작품이 저장되는 위치 |
| <img src="docs/assets/icons/zap.svg" width="20" align="top"> `max_concurrent` | `3` | 병렬 파일 다운로드 수 (1–20) |
| <img src="docs/assets/icons/globe.svg" width="20" align="top"> `proxy` | `null` | HTTP 또는 SOCKS5 프록시 URL. 참고: SOCKS 프록시에는 `aiohttp_socks`가 필요합니다 |
| <img src="docs/assets/icons/link.svg" width="20" align="top"> `mirror` | auto | API 미러 URL — 시작 시 자동으로 설정됨 |
| <img src="docs/assets/icons/music.svg" width="20" align="top"> `tag_audio` | `true` | MP3 / FLAC / OGG에 메타데이터 태그 쓰기 |
| <img src="docs/assets/icons/folder-open.svg" width="20" align="top"> `sort_files` | `false` | `Audio/`, `Images/`, `Text/` 하위 폴더로 정리 |
| <img src="docs/assets/icons/tag.svg" width="20" align="top"> `dir_template` | `"{rj_id} {title}"` | 폴더 이름 템플릿 |
| <img src="docs/assets/icons/clock.svg" width="20" align="top"> `timeout` | `60` | 초 단위의 HTTP 요청 제한 시간 |
| <img src="docs/assets/icons/shield.svg" width="20" align="top"> `dns` | `"1.1.1.1"` | DNS 서버 — ISP 차단을 우회하려면 `1.1.1.1` 또는 `8.8.8.8` 사용 |
| <img src="docs/assets/icons/signal.svg" width="20" align="top"> `bandwidth_limit_mbps` | `0.0` | MB/s 단위의 전역 속도 제한 — `0` = 무제한 |
| <img src="docs/assets/icons/music.svg" width="20" align="top"> `create_playlist` | `true` | 다운로드 후 `.m3u` 재생 목록 파일 생성 |
| <img src="docs/assets/icons/globe.svg" width="20" align="top"> `audio_language_priority` | `["ja-jp","en-us","zh-cn"]` | 오디오 버전에 대한 선호 언어 |
| <img src="docs/assets/icons/tag.svg" width="20" align="top"> `tag_language_priority` | `["en-us"]` | 검색 결과에 태그를 표시할 언어 |
| <img src="docs/assets/icons/sliders.svg" width="20" align="top"> `format_priority` | `["flac","wav","mp3",…]` | 트랙에 여러 버전이 있을 때 선호하는 형식 |
| <img src="docs/assets/icons/puzzle.svg" width="20" align="top"> `segmented_download_threshold_mb` | `50` | 멀티스레드 청크 다운로드를 시작할 파일 크기 임계값 (MB) |
| <img src="docs/assets/icons/zap.svg" width="20" align="top"> `segmented_download_chunks` | `4` | 분할 다운로드를 위한 병렬 청크 연결 수 |
| <img src="docs/assets/icons/package.svg" width="20" align="top"> `auto_extract_archives` | `true` | 다운로드 후 `.zip`, `.rar`, `.7z` 아카이브 자동 압축 해제 |
| <img src="docs/assets/icons/clock.svg" width="20" align="top"> `throttle_enabled` | `false` | 일정 기반 활성 시간 대역폭 제한 활성화 |
| <img src="docs/assets/icons/clock.svg" width="20" align="top"> `throttle_active_hours` | `"09:00-18:00"` | 속도 제한을 위한 활성 시간 창 (HH:MM-HH:MM) |
| <img src="docs/assets/icons/trending-down.svg" width="20" align="top"> `throttle_limit_mbps` | `2.0` | 활성 제한 시간 동안의 속도 제한 (MB/s) |
| <img src="docs/assets/icons/sliders.svg" width="20" align="top"> `auto_transcode_enabled` | `false` | 다운로드 후 무손실 오디오 자동 변환 |
| <img src="docs/assets/icons/music.svg" width="20" align="top"> `transcode_format` | `"mp3"` | 오디오 트랜스코더의 목표 형식 (`mp3`, `aac`, `flac`, `wav`) |
| <img src="docs/assets/icons/sliders.svg" width="20" align="top"> `transcode_bitrate` | `"320k"` | 손실 오디오 트랜스코딩을 위한 목표 비트레이트 |
| <img src="docs/assets/icons/volume-2.svg" width="20" align="top"> `normalize_loudness` | `true` | EBU R128 음량 정규화 활성화 |
| <img src="docs/assets/icons/target.svg" width="20" align="top"> `target_lufs` | `-16.0` | 음량 정규화를 위한 목표 LUFS |
| <img src="docs/assets/icons/trash-2.svg" width="20" align="top"> `delete_original_after_transcode` | `false` | 성공적으로 변환한 후 원본 WAV/FLAC 파일 삭제 |
| <img src="docs/assets/icons/clock.svg" width="20" align="top"> `last_update_check` | `0.0` | 자동 관리됨 — 마지막 GitHub 업데이트 확인 타임스탬프 |

</details>

### `dir_template` 예시

| 템플릿 | 결과 폴더 이름 |
|----------|--------------------|
| `"{rj_id} {title}"` | `RJ01234567 Some Work Title` |
| `"{circle} - {title}"` | `SomeCircle - Some Work Title` |
| `"{year}/{circle}/{title}"` | `2024/SomeCircle/Some Work Title` |

### 언어 우선순위 값

| 값 | 언어 |
|-------|----------|
| `ja-jp` | 일본어 |
| `en-us` | 영어 |
| `zh-cn` | 중국어 (간체) |

---

## <img src="docs/assets/icons/archive.svg" width="20" align="top"> 데이터 및 파일

애플리케이션은 루트 디렉터리에 여러 상태 유지 파일을 유지 관리합니다. 셀프 업데이트나 메저 버전 업그레이드 전에는 `config.json`과 `history.db`를 백업하는 것이 좋습니다.

- `config.json` — 사용자 설정 ([설정](#️-설정) 참조).
- `history.db` — 다운로드 기록, 대기열, 즐겨찾기 및 검색 기록을 추적하는 SQLite 라이브러리 데이터베이스입니다. 직접 검사하거나 백업할 수 있는 표준 SQLite 파일입니다. 앱에 복구 도구도 포함되어 있습니다 ([시스템 유틸리티](#8-system-utilities)의 **데이터베이스 복구 및 최적화** 참조).
- `singularity.log` — 애플리케이션 실행 로그 파일입니다. 기본적으로 INFO, WARNING, ERROR를 기록합니다. `--verbose` 플래그를 사용하면 DEBUG 출력이 추가됩니다 ([문제 해결](#-문제-해결) 참조).

---

## <img src="docs/assets/icons/folder.svg" width="20" align="top"> 프로젝트 구조

```
asmr.one-downloader/
│
├── main.py                    # 메인 CLI 진입점
├── asmr                       # Linux/macOS 스크립트 실행기
├── asmr.bat                   # Windows CMD 실행기
├── asmr.ps1                   # Windows PowerShell 실행기
├── setup.bat                  # 종속성 설치 스크립트
├── verify.py                  # 시스템 무결성 테스트 제품군
├── requirements.txt           # Python 패키지 요구 사항
├── config.json                # 사용자 설정 구성
├── history.db                 # SQLite 데이터베이스 및 대기열
├── singularity.log            # 애플리케이션 런타임 로그
│
└── main/
    ├── app.py                 # UI 및 대화형 메뉴
    ├── orchestrator.py        # 핵심 다운로드 엔진
    ├── network.py             # HTTP 클라이언트 및 DNS 리졸버
    ├── db.py                  # SQLite 데이터베이스 관리자
    ├── config.py              # 구성 관리자
    ├── models.py              # 데이터 구조 및 모델
    ├── player.py              # CLI 터미널 미디어 플레이어
    ├── library.py             # 라이브러리 감사 및 동기화 도구
    ├── audio.py               # 오디오 및 LRC 메타데이터 태그 지정기
    ├── constants.py           # 시스템 상수 및 미러
    └── transcoder/
        ├── __init__.py        # 트랜스코더 패키지 초기화
        ├── ffmpeg_engine.py   # FFmpeg 래퍼 및 R128 엔진
        └── processor.py       # 오디오 및 커버 아트 트랜스코더
```

---

## <img src="docs/assets/icons/help-circle.svg" width="20" align="top"> FAQ / 알려진 제한 사항

- **지역 차단**: ASMR.ONE은 동아시아 외 지역의 연결을 적극적으로 차단합니다. 연결 시간 초과나 미러 테스트 실패가 발생하는 경우 프록시나 VPN(Cloudflare WARP 권장)을 사용해야 합니다.
- **이어받기 지원 제한**: 이어받기 기능은 ASMR.ONE 서버에서 지원하는 HTTP `Range` 요청에 의존합니다. 강력하지만 로컬에서 파일 청크가 손상된 경우 해당 세그먼트가 자동으로 다시 시작됩니다.
- **형식 중복 제거**: 여러 오디오 형식(예: WAV 및 MP3 모두)이 포함된 작품을 다운로드할 때 다운로더는 디스크 공간과 대역폭을 절약하기 위해 `format_priority` 구성을 기반으로 우선순위가 낮은 형식을 자동으로 건너뜁니다.

---

## <img src="docs/assets/icons/search.svg" width="20" align="top"> 문제 해결

### "All API mirrors are unreachable" 또는 연결 오류
**ASMR.ONE은 동아시아(일본, 중국 등) 외 지역에서 적극적으로 지역 차단됩니다.**
시작 미러 테스트가 실패하면 연결이 차단된 것입니다. **Cloudflare WARP**를 사용하세요:

1. [https://one.one.one.one/](https://one.one.one.one/)에서 다운로드
2. WARP 설정 열기 → **Traffic and DNS (UDP)** 선택
3. 연결을 켜고 다운로더를 다시 시작합니다.

또는 `config.json`에서 `proxy` 필드를 설정합니다(예: `"http://user:pass@ip:port"`).

### FFmpeg 엔진 및 음량 정규화 문제
- **시스템 FFmpeg 필요**: EBU R128 음량 정규화 및 오디오 트랜스코딩을 사용하려면 시스템 `PATH`에 `ffmpeg`가 설치되어 있어야 합니다.
- **Windows**: `winget install FFmpeg`를 통해 설치하거나 [ffmpeg.org](https://ffmpeg.org/download.html)에서 다운로드하고 `bin`을 PATH에 추가합니다.
- **Linux**: `sudo apt install ffmpeg` 또는 `sudo dnf install ffmpeg`를 통해 설치합니다.
- **macOS**: `brew install ffmpeg`를 통해 설치합니다.

### CLI 미디어 플레이어 및 오디오 출력 (`pygame-ce`)
- CLI 미디어 플레이어가 오디오를 재생하지 못하는 경우 시스템 오디오 출력 장치가 활성화되어 있고 음소거되어 있지 않은지 확인하세요.
- `pygame-ce`는 기본 오디오 믹서를 자동으로 초기화합니다. 오디오 장치가 감지되지 않으면 옵션 `[10]`에 경고 메시지가 출력됩니다.

### 아카이브 추출 (.rar, .7z) 지원
- `.zip` 압축 해제는 Python 표준 라이브러리를 사용하여 기본적으로 작동합니다.
- `.7z` 및 `.rar` 자동 압축 해제에는 `py7zr` 및 `rarfile` 패키지가 필요합니다 (`pip install -r requirements.txt`를 통해 설치됨). `.rar` 아카이브의 경우 시스템에 `unrar` 또는 `bsdtar`가 있어야 합니다.

### 다운로드가 반복적으로 멈추거나 시간 초과됨
- `config.json`에서 `timeout`을 늘립니다 (예: `120`)
- `max_concurrent`를 `1` 또는 `2`로 줄입니다
- 다른 DNS를 시도하거나 프록시를 활성화합니다

### 태그가 잘못된 언어로 표시됨
`config.json`에서 `tag_language_priority`를 선호하는 언어로 설정하세요:
```json
"tag_language_priority": ["en-us"]          // 영어 전용
"tag_language_priority": ["ja-jp", "en-us"] // 일본어, 대체 언어로 영어
```

### 이어받기 시 진행률 표시줄이 잘못된 백분율로 시작됨
이는 알려진 시각적 문제일 뿐입니다. 다운로드는 여전히 올바른 바이트 오프셋에서 제대로 이어받기 중이며 데이터가 들어오면 시각적 수치가 수정됩니다.

### `singularity.log`가 너무 시끄러움
기본적으로 `INFO`, `WARNING` 및 `ERROR` 메시지만 기록됩니다. `--verbose` 플래그는 `DEBUG` 출력을 추가합니다 (모든 HTTP 요청, 바이트 오프셋, 재시도 시도). 적극적으로 디버깅할 때만 `--verbose`를 사용하세요.

### 모호한 메시지와 함께 시작 시 "Fatal error" 발생
프로젝트 루트의 `singularity.log`에서 전체 추적 정보를 확인하거나 `./asmr --check-code`를 실행하여 자동 테스트 제품군을 실행합니다.

---

## <img src="docs/assets/icons/handshake.svg" width="20" align="top"> 기여

이슈 및 풀 리퀘스트(PR) 제출을 환영합니다!

- 버그 리포트(`bug_report.yml`) 또는 기능 요청(`feature_request.yml`)을 제출하려면 이슈 템플릿을 확인하세요.
- 풀 리퀘스트는 기존 PR 템플릿을 따라야 합니다.
- PR을 제출하기 전에 다음을 실행하여 자동 무결성 제품군이 로컬에서 통과하는지 확인하세요:

  ```bash
  python verify.py
  ```

---

## <img src="docs/assets/icons/alert-triangle.svg" width="20" align="top"> 면책 조항

- 이 도구는 개인적 용도 및 사용자가 합법적으로 액세스 권한을 취득한 콘텐츠에 액세스하기 위한 용도로 쓰입니다.
- 사용자는 ASMR.ONE의 서비스 약관 및 해당 관할권의 관련 법률을 준수할 책임이 있습니다.
- 본 프로젝트는 ASMR.ONE 또는 그에 색인된 서클/크리에이터와 관련이 없습니다.
- 다운로드한 유료 콘텐츠의 재배포는 권장하지 않습니다. 이 도구를 구매 우회 목적으로 사용해서는 안 됩니다.

---

## <img src="docs/assets/icons/heart.svg" width="20" align="top"> 감사의 글

- **[ASMR.ONE](https://asmr.one/)** — 이 도구가 상호 작용하는 플랫폼.
- **[FFmpeg](https://ffmpeg.org/)** — 오디오 트랜스코딩 및 EBU R128 정규화 용도.
- 주요 타사 Python 라이브러리: `rich`, `pygame-ce`, `mutagen`, `py7zr`, `rarfile`, `aiohttp`.

---

## <img src="docs/assets/icons/file-text.svg" width="20" align="top"> 라이선스

MIT License — 자세한 내용은 [LICENSE](LICENSE)를 참조하세요.

*Created by [Takoyune](https://github.com/takoyune)*
