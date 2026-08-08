# Security Policy

## Supported Versions

| Version | Supported |
|---------|-----------|
| Latest release | ✅ Actively supported |
| Previous release | ⚠️ Critical fixes only |
| Older versions | ❌ No longer supported |

We strongly recommend always running the latest release. Use `python main.py --update` to self-update.

---

## Reporting a Vulnerability

**Please do NOT open a public GitHub issue for security vulnerabilities.**

If you discover a security vulnerability in ASMR.ONE Downloader, please report it privately via email:

📧 **takoyune@gmail.com**

### What to include in your report

Please provide as much of the following as possible:
- A description of the vulnerability and its potential impact
- Steps to reproduce the issue
- The version of the tool you are using (`python main.py --version`)
- Any proof-of-concept code or logs (please redact personal data)

### What happens next

1. **Acknowledgement** — We will acknowledge receipt of your report within **48 hours**.
2. **Assessment** — We will investigate and assess the severity within **7 days**.
3. **Fix** — For confirmed vulnerabilities, a fix will be developed and a patched release published.
4. **Disclosure** — After the fix is released, we will publicly disclose the vulnerability with appropriate credit to the reporter (unless you prefer to remain anonymous).

We follow a **coordinated disclosure** approach — we ask that you allow us reasonable time to release a fix before making the vulnerability public.

---

## Scope

### In scope

- **Path traversal / Zip Slip** in the self-updater or archive extraction
- **Arbitrary code execution** via malformed API responses or download payloads
- **SQL injection** in the local database layer
- **Credential/token leakage** in logs or config files
- **DNS/network-level attacks** affecting mirror selection or download integrity

### Out of scope

- Vulnerabilities in third-party services (ASMR.ONE API, GitHub, Cloudflare WARP)
- Issues requiring physical access to the user's machine
- Reports about ASMR content itself (we are a download tool, not the platform)
- Social engineering attacks

---

## Security Considerations for Users

- **Config file** (`config.json`) may contain proxy credentials. Keep it private.
- **History database** (`history.db`) contains your download history. Keep it private.
- **Proxy settings**: If using a SOCKS proxy, ensure it is trusted. The tool passes all traffic through it.
- **Self-update**: Updates are downloaded from GitHub Releases. The updater verifies archive integrity and prevents path traversal before extraction.
- **CORS**: The optional FastAPI server (`server/`) uses `allow_origins=["*"]`. Do not expose it publicly without adding authentication.

---

## Known Security Measures

| Area | Protection |
|------|------------|
| Archive extraction | Zip Slip path traversal check + `testzip()` integrity validation |
| Update archive | Only extracts within target directory; `config.json`, `history.db`, `singularity.log` are always preserved |
| Database queries | All SQL uses parameterized queries (no string interpolation) |
| User agent rotation | Randomized to reduce fingerprinting |
| Proxy | SOCKS5 support via `aiohttp-socks`; HTTP proxy credential never logged |
