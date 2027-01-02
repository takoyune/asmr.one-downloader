from pathlib import Path
from main.updater import GitHubUpdater


def test_select_release_zip_prefers_web_for_web_install():
    data = {
        "assets": [
            {
                "name": "cli-only-v2.0.9.zip",
                "browser_download_url": "https://example.com/cli-only-v2.0.9.zip",
            },
            {
                "name": "asmr-one-downloader-v2.0.9-web.zip",
                "browser_download_url": "https://example.com/asmr-one-downloader-v2.0.9-web.zip",
            },
        ]
    }
    url = GitHubUpdater.select_release_zip_url(data, "takoyune/asmr.one-downloader", "v2.0.9", prefer_web=True)
    assert url.endswith("-web.zip")


def test_select_release_zip_prefers_cli_for_cli_install():
    data = {
        "assets": [
            {
                "name": "asmr-one-downloader-v2.0.9-web.zip",
                "browser_download_url": "https://example.com/asmr-one-downloader-v2.0.9-web.zip",
            },
            {
                "name": "cli-only-v2.0.9.zip",
                "browser_download_url": "https://example.com/cli-only-v2.0.9.zip",
            },
        ]
    }
    url = GitHubUpdater.select_release_zip_url(data, "takoyune/asmr.one-downloader", "v2.0.9", prefer_web=False)
    assert url.endswith("cli-only-v2.0.9.zip")


def test_select_release_zip_web_never_picks_cli_only_asset():
    data = {
        "assets": [
            {
                "name": "cli-only-v2.0.9.zip",
                "browser_download_url": "https://example.com/cli-only-v2.0.9.zip",
            },
        ],
        "zipball_url": "https://example.com/zipball",
    }
    url = GitHubUpdater.select_release_zip_url(data, "takoyune/asmr.one-downloader", "v2.0.9", prefer_web=True)
    assert url == "https://example.com/zipball"


def test_select_release_zip_legacy_single_asset():
    data = {
        "assets": [
            {
                "name": "asmr-one-downloader-v2.0.8.zip",
                "browser_download_url": "https://example.com/asmr-one-downloader-v2.0.8.zip",
            },
        ]
    }
    assert GitHubUpdater.select_release_zip_url(
        data, "takoyune/asmr.one-downloader", "v2.0.8", prefer_web=True
    ).endswith("v2.0.8.zip")
    assert GitHubUpdater.select_release_zip_url(
        data, "takoyune/asmr.one-downloader", "v2.0.8", prefer_web=False
    ).endswith("v2.0.8.zip")


def test_is_web_install_detection(tmp_path: Path):
    assert GitHubUpdater.is_web_install(tmp_path) is False
    (tmp_path / "server").mkdir()
    assert GitHubUpdater.is_web_install(tmp_path) is False
    (tmp_path / "web").mkdir()
    assert GitHubUpdater.is_web_install(tmp_path) is True
