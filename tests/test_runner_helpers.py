import io
import json
import sys
import urllib.error
from pathlib import Path
from unittest.mock import MagicMock

import pytest

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))

from runner import fetch_stats
from runner.fetch_stats import (
    fetch_pepy_lifetime,
    fetch_pypi_meta,
    fetch_pypistats,
    fetch_url,
    parse_metric_suffix,
)
from runner.test_single_target import get_installed_dist_info


def test_parse_metric_suffix():
    assert parse_metric_suffix("500") == 500
    assert parse_metric_suffix("1.5k") == 1500
    assert parse_metric_suffix("2M") == 2000000
    assert parse_metric_suffix("1.25G") == 1250000000
    assert parse_metric_suffix("") == 0
    assert parse_metric_suffix("invalid") == 0


def test_get_installed_dist_info_nonexistent():
    info = get_installed_dist_info("definitely-non-existent-package-xyz-999")
    assert info["installed"] is False
    assert info["version"] is None
    assert info["top_level"] == []
    assert "error" in info


def test_get_installed_dist_info_installed():
    info = get_installed_dist_info("packaging")
    assert info["installed"] is True
    assert info["version"] is not None


def test_fetch_url_retries_on_429_and_respects_retry_after(monkeypatch):
    sleeps = []
    monkeypatch.setattr(fetch_stats.time, "sleep", lambda s: sleeps.append(s))
    monkeypatch.setattr(fetch_stats, "_throttle_pypistats", lambda: None)

    calls = {"count": 0}

    class FakeResp:
        def __init__(self, data):
            self._data = data

        def read(self):
            return self._data

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

    def fake_urlopen(req, timeout=12):
        calls["count"] += 1
        if calls["count"] == 1:
            raise urllib.error.HTTPError(
                req.full_url, 429, "Too Many Requests", {"Retry-After": "3"}, io.BytesIO(b"")
            )
        return FakeResp(b'{"ok": true}')

    monkeypatch.setattr(fetch_stats.urllib.request, "urlopen", fake_urlopen)

    body = fetch_url("https://pypistats.org/api/packages/demo/overall", max_retries=2, base_delay=1.0)
    assert body == b'{"ok": true}'
    assert calls["count"] == 2
    assert sleeps == [3.0]


def test_fetch_url_does_not_retry_404(monkeypatch):
    monkeypatch.setattr(fetch_stats.time, "sleep", lambda s: None)

    calls = {"count": 0}

    def fake_urlopen(req, timeout=12):
        calls["count"] += 1
        raise urllib.error.HTTPError(req.full_url, 404, "Not Found", {}, io.BytesIO(b""))

    monkeypatch.setattr(fetch_stats.urllib.request, "urlopen", fake_urlopen)

    with pytest.raises(urllib.error.HTTPError):
        fetch_url("https://pypi.org/pypi/missing/json", max_retries=3)
    assert calls["count"] == 1


def test_fetch_pypistats_preserves_cached_2026_on_overall_failure(monkeypatch):
    def fake_fetch_url(url, **kwargs):
        if url.endswith("/recent"):
            return json.dumps({"data": {"last_day": 3, "last_week": 30, "last_month": 202}}).encode()
        raise urllib.error.HTTPError(url, 429, "Too Many Requests", {}, io.BytesIO(b""))

    monkeypatch.setattr(fetch_stats, "fetch_url", fake_fetch_url)

    prev = {
        "downloads_last_day": 5,
        "downloads_last_week": 32,
        "downloads_last_month": 205,
        "downloads_2026": 844,
        "downloads_2026_with_mirrors": 1209,
    }
    res = fetch_pypistats("python-translator", prev_entry=prev)

    assert res["last_day"] == 3
    assert res["last_week"] == 30
    assert res["last_month"] == 202
    assert res["downloads_2026"] == 844
    assert res["downloads_2026_with_mirrors"] == 1209


def test_fetch_pepy_and_pypi_preserve_cached_values_on_failure(monkeypatch):
    monkeypatch.setattr(fetch_stats, "fetch_url", MagicMock(side_effect=TimeoutError("timed out")))

    assert fetch_pepy_lifetime("python-translator", prev_lifetime=18000) == 18000

    prev = {
        "latest_version": "0.1.0",
        "latest_release_date": "2022-01-01T00:00:00Z",
        "summary": "Demo",
        "author": "Author",
        "pypi_url": "https://pypi.org/project/demo/",
    }
    meta = fetch_pypi_meta("demo", prev_entry=prev)
    assert meta["latest_version"] == "0.1.0"
    assert meta["latest_release_date"] == "2022-01-01T00:00:00Z"
