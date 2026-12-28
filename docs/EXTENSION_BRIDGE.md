# Translate Web Chrome Extension Bridge

ASMR.ONE Downloader v2.0.0 integrates with the companion **Translate Web** Manifest V3 Chrome extension (`v1.1.0+`) via an origin-gated `window.postMessage` RPC bridge (`asmr-translate-web-bridge`).

## Capabilities

- **Status & Health Check:** Verify from **Settings -> Translation & Extension** whether Chrome has the extension installed and whether a translation provider API key is configured.
- **Web-Managed Configuration:** Configure `Google Translate`, `DeepL`, `OpenAI`, or `LibreTranslate` endpoints and API keys directly from the web dashboard without leaving the page. API keys stay inside Chrome extension storage and are never returned unmasked over the bridge.
- **Selective & Batch Translation:** Toggle translation per work (`Translate` / `Orig`), across an entire page (**Translate All**), or across remaining unmapped Japanese/Chinese tags inside Discover's Tag Explorer (**Translate CJK**).
- **CJK-Only & Extension Preservation:** Skips pure ASCII text when **CJK Only** is enabled and splits track filenames cleanly so `.mp3`, `.flac`, `.wav`, `.lrc`, and `.vtt` extensions remain untouched.

## Setup (Chrome Developer Mode)

1. Open `chrome://extensions` in Chrome or Chromium.
2. Enable **Developer mode** in the top-right corner.
3. Click **Load unpacked** and select your local `Translate Web` extension folder.
4. Open the ASMR.ONE Downloader web app (`http://127.0.0.1:8000`) and go to **Settings -> Translation & Extension**.
5. Click **Recheck Extension**, choose your provider, enter your API key (or LibreTranslate URL), and click **Save & Sync to Extension** followed by **Test Connection**.

## Security Model

- Bridge messages are accepted only from loopback origins (`localhost`, `127.0.0.1`, `[::1]`) or user-approved origins listed in the extension options page (`allowedBridgeOrigins`).
- LibreTranslate URLs are validated strictly to `http:` or `https:` schemes.
- All translation settings persisted in `config.json` (`translate_target_lang`, `translate_cjk_only`, `translate_fields`, `translate_auto_page`) validate cleanly against `ConfigSchema` and `SettingsUpdate`.
