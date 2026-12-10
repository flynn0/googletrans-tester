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
- Updated WebUI release badges, links, `dashboard/package.json`, `scripts/sync_dashboard_data.py`, `tests/test_defunct_handling.py`, and documentation (`README.md`, `AGENTS.md`, `CHANGELOG.md`) to `v0.1.7`.

## [v0.1.6] - 2026-12-02

- Added Cloudflare Worker external cron scheduler (`worker/`) deployed to `googletrans-tester-trigger.dhsp.workers.dev` with a daily `20:17 UTC` (`17 20 * * *`) Cron Trigger dispatching `.github/workflows/test-implementations.yml` via `workflow_dispatch`.
- Removed the unreliable GitHub Actions `on.schedule` trigger from `.github/workflows/test-implementations.yml`.
- Updated dashboard, metadata, tests, and documentation to `v0.1.6`.

## [v0.1.5] - 2026-11-24

- **Decoupled GitHub Pages CI Architecture:** Split GitHub Pages artifact upload (`actions/upload-pages-artifact@v5`) and deployment (`actions/deploy-pages@v5`) into dedicated interdependent jobs (`build` / `deploy` and `build-dashboard` / `deploy-dashboard` with `needs:`) across `.github/workflows/test-implementations.yml` and `.github/workflows/deploy-pages.yml` to eliminate transient artifact race conditions.
- **CI Recovery & Telemetry:** Resolved and reran failed scheduled matrix run `45209127008` and synchronized telemetry across all 37 packages.
- **Dashboard & Tests:** Updated dashboard metadata, header links, release badges, and test assertions to `v0.1.5`.

## [v0.1.4] - 2026-11-16

- **Defunct Package Reclassification:** Expanded the `defunct` category from 2 to 5 packages (`google-translate-py`, `python-translator`, `googletranslate`, `googletrans2020`, `googletranslate-neon-plugin`), cataloging PyPI 404/yanked distributions, missing dependencies (`google-tx`), and broken setup dependencies (`playsound==1.3.0`).
- **Matrix Runner Optimization:** Daily matrix runs skip live test execution for all 5 defunct packages while keeping on-demand verification available via `--include-defunct` and continuing daily PyPI/pepy/pypistats telemetry collection.
- **Dashboard & Tests:** Updated release metadata to `v0.1.4` and updated `tests/test_defunct_handling.py` assertions for all 5 defunct packages.

## [v0.1.3] - 2026-11-04

- **Matrix Expansion to 37 Distributions:** Added `freetrans-py` (dual async/sync via `curl-cffi`), `py-trans` (`Async_PyTranslator` and `PyTranslator`), `google-translate-py`, and `python-translator`.
- **Defunct Category & Runner Support:** Introduced `"category": "defunct"` handling for permanently broken endpoints (`google-translate-py` and `python-translator`) and added `--include-defunct` to `runner/run_matrix.py`.
- **Dashboard & Tests:** Added the `Defunct / Deprecated` filter pill, amber `DEFUNCT` status badges, modal diagnosis notices, and `tests/test_defunct_handling.py`.

## [v0.1.2] - 2026-11-02

- **Dual Async & Sync Implementation Support:** Enhanced `runner/test_single_target.py` to discover, test, and report both asynchronous and synchronous interfaces provided by a single distribution (including `googletrans-curl`'s async `Translator` and legacy v3.x `SyncTranslator`).
- **Ecosystem Survey & Tests:** Audited all 33 evaluated packages for dual-paradigm support and added `tests/test_dual_implementations.py`.
- **Dashboard Enhancements:** Added an API Implementations breakdown in the inspection drawer, stacked async/sync indicators, and word-boundary regex filtering so `async` and `sync` filters match cleanly.

## [v0.1.1] - 2026-11-01

- **Expanded Matrix to 33 Packages:** Added `gotranslate`, `mintrans`, `paraphrase-googletranslate`, `cloud-translator`, `SmallGoogleTranslator`, and `unlimited-machine-translator`.
- **Harness & Runner Enhancements:** Improved class/method resolution in `runner/test_single_target.py` (`GoogleTranslator`, `Paraphraser`, `translate_async`, `translate_sync`, `machine_translator_doc`), added structured dictionary output extraction, pre-installed `requests` alongside `legacy-cgi`, and updated `runner/run_matrix.py` to merge filtered runs incrementally.
- **Dashboard & Docs:** Synchronized telemetry across all 33 packages and updated responsive header, footer, and documentation.

## [v0.1.0] - 2026-10-22

- **Initial Official Release:** Launched `googletrans-tester` with isolated virtual-environment testing, SQLite historical run tracking (`data/history.db`), telemetry collection (PyPI, pepy.tech, pypistats.org), and a Vite dashboard for 27 PyPI `googletrans` packages and forks.
- **Dashboard UI:** Implemented Dark/Light theme switching with `localStorage` persistence, a widened 1420px non-collapsing table layout, and 30-day Statuspage-style SLA tick bars.
- **CI/CD Workflows:** Configured GitHub Actions with `checkout@v7`, `setup-python@v7`, `setup-node@v7` (Node 24), and GitHub Pages deployment (`configure-pages@v6`, `upload-pages-artifact@v5`, `deploy-pages@v5`).
