# Translate Web Chrome Extension Bridge

ASMR.ONE Downloader (`v2.0.3`) connects to the companion **Translate Web** Manifest V3 Chrome extension (`v1.1.0+`) over a loopback-only `window.postMessage` bridge (`asmr-translate-web-bridge`).

## What It Does

- **Status & Provider Setup in Web UI:** Check extension health and configure `Google Translate`, `DeepL`, `OpenAI`, or `LibreTranslate` directly under **Settings -> Translation & Extension**. API keys remain inside Chrome extension storage and are never returned unmasked.
- **Full-Page & Per-Work Translation:** Translate an entire search/library page (**Translate All**) or individual works (**Translate** / **Orig**) into `en`, `ja`, `zh-CN`, or `zh-TW`, keeping media file extensions (`.mp3`, `.flac`, `.wav`, `.lrc`, `.vtt`) intact.
- **Tag Localization & CJK Filtering:** Translates unmapped Discover tags in batches (**Translate CJK**) with per-locale caches (`EN`, `日本語`, `简体中文`, `繁體中文`) and optionally skips pure ASCII strings (**CJK Only**).

## Setup (Chrome Developer Mode)

1. Download and unzip **`Translate-Web.zip`** from [`takoyune/Chrome-Extensions` Releases](https://github.com/takoyune/Chrome-Extensions/releases) ([Direct ZIP](https://github.com/takoyune/Chrome-Extensions/releases/latest/download/Translate-Web.zip) · [Source](https://github.com/takoyune/Chrome-Extensions/tree/master/Translate%20Web)).
2. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, and select the extracted `Translate Web` folder (`manifest.json`).
3. Open `http://127.0.0.1:8000`, go to **Settings -> Translation & Extension**, click **Re-check Extension**, enter your provider/API key, and click **Save & Sync to Extension** -> **Test Connection**.

## Security Notes

- Only loopback origins (`localhost`, `127.0.0.1`, `[::1]`) or user-allowed origins in extension options (`allowedBridgeOrigins`) are accepted.
- Custom LibreTranslate URLs require `http:` or `https:`.
- Web translation rules persist in `config.json` (`translate_target_lang`, `translate_cjk_only`, `translate_fields`, `translate_auto_page`) via Pydantic `ConfigSchema` validation.
