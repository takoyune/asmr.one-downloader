# Support

Need help with ASMR.ONE Downloader? Here's where to look.

---

## 📖 Read the Docs First

Before asking for help, please check:

- **[README.md](../README.md)** — Full setup guide, configuration reference, and CLI usage
- **[README_ja.md](../docs/README_ja.md)** — 日本語ガイド
- **[README_zh-CN.md](../docs/README_zh-CN.md)** — 简体中文指南
- **[README_zh-TW.md](../docs/README_zh-TW.md)** — 繁體中文指南
- **[README_ko.md](../docs/README_ko.md)** — 한국어 가이드

---

## 🐛 Something Broken?

### Step 1 — Check your logs

Look at `singularity.log` in the project folder — it contains the full error trace.

Run with verbose output for more detail:
```bash
python main.py --verbose
```

### Step 2 — Test your connection

If downloads fail, run the mirror diagnostic:
```bash
python main.py test
```

If all mirrors show as unreachable, you are likely **region-blocked**. ASMR.ONE is only accessible from Japan and nearby regions. Use **Cloudflare WARP** or a VPN/proxy. See the [README](../README.md#-vpn--proxy-setup) for instructions.

### Step 3 — Search existing issues

Before opening a new issue, search [existing issues](https://github.com/takoyune/asmr.one-downloader/issues) — your problem may already have a known fix.

---

## 🆘 Open a GitHub Issue

If you've checked the above and still need help, [open an issue](https://github.com/takoyune/asmr.one-downloader/issues/new/choose) using one of the templates:

| Template | Use when... |
|----------|-------------|
| 🐛 **Bug Report** | Something is broken or behaving unexpectedly |
| ✨ **Feature Request** | You want a new CLI option, behavior, or integration |

Please include:
- The exact command you ran
- Your OS (Windows / Linux / macOS)
- Your Python version (`python --version`)
- Relevant contents from `singularity.log`
- The work code (RJ/VJ) if the issue is download-specific

---

## 🔒 Security Issues

Do **not** open a public issue for security vulnerabilities. Email **takoyune@gmail.com** directly. See [SECURITY.md](SECURITY.md) for our full disclosure policy.

---

## 🤝 Want to Contribute?

See [CONTRIBUTING.md](CONTRIBUTING.md) for how to set up a dev environment, coding standards, and the PR process.
