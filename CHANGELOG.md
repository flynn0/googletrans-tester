# Changelog

All notable changes to `googletrans-tester` are documented in this file.

## [v0.1.7] - 2026-12-10

### Telemetry Hardening (`runner/fetch_stats.py`)
- Added request pacing (`PYPISTATS_MIN_INTERVAL_SEC = 1.1`) between consecutive `pypistats.org` requests to stay below the `60 req/min` rate limit across all 37 packages (74 endpoints).
- Added retry logic with exponential backoff in `fetch_url()` for HTTP `429`, `500`, `502`, `503`, `504`, `URLError`, and `TimeoutError`, honoring numeric `Retry-After` headers while skipping retries on `404`.
- Loaded the existing `data/stats.json` cache before updating and preserved prior cached metadata (`fetch_pypi_meta`, `fetch_pepy_lifetime`, `fetch_pypistats`) whenever an upstream request fails, preventing transient rate limits from zeroing out `downloads_2026` or lifetime counts.

### CI Workflow Resilience (`.github/workflows/test-implementations.yml`)
- Split test execution into two phases so stale committed telemetry cannot deadlock future matrix runs:
  1. Run unit and config integrity tests (`pytest tests/ -v --ignore=tests/test_defunct_handling.py --ignore=tests/test_sync_dashboard.py`) before telemetry collection and matrix execution.
  2. Run the full `pytest tests/ -v` validation suite after `scripts/sync_dashboard_data.py` and before committing and pushing results to `main`.

### Tests, Data & WebUI (`dashboard/`, `scripts/`, `tests/`)
- Added unit tests in `tests/test_runner_helpers.py` verifying HTTP `429` retries with `Retry-After`, non-retry behavior on `404`, and cached-value fallback across PyPI, pepy.tech, and pypistats.org failures.
- Refreshed telemetry and synchronized dashboard datasets (restoring `downloads_2026` metrics affected by the earlier rate-limit drop).
- Updated WebUI release badges, links, `dashboard/package.json`, `scripts/sync_dashboard_data.py`, `tests/test_defunct_handling.py`, and documentation to `v0.1.7`.

## [v0.1.6] - 2026-12-02
- Added Cloudflare Worker scheduler (`worker/`) with a daily `20:17 UTC` Cron Trigger dispatching `.github/workflows/test-implementations.yml` via `workflow_dispatch`.
- Removed the GitHub Actions `on.schedule` trigger from `.github/workflows/test-implementations.yml`.
- Updated dashboard, metadata, tests, and documentation to `v0.1.6`.
