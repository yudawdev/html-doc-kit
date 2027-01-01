# Contributing to HTML Doc Kit

Thank you for your interest in contributing to **HTML Doc Kit**. This project stays reliable by keeping the compiler small, the component set disciplined, and every visual rule backed by automated regression fixtures.

---

## Development Setup

- **Runtime**: Python 3.9+ (zero third-party Python dependencies for static builds).
- **Visual QA (optional for local edits, required before PRs touching CSS/templates)**: Playwright + Chromium (`--qa` / `--with-qa`).

Verify your local checkout first:

```bash
python3 tests/run_fixtures.py
```

---

## Adding a Failure Fixture

Whenever you find a new class of AI HTML slop, layout overflow, or dark-mode regression, capture it as a minimal fixture before fixing it:

1. **Static lint fixtures**: Add a minimal `*.frag.html` under `fixtures/` (numbered sequentially, e.g. `11-...frag.html`) and register its expected hard-fail or warning behavior in `tests/run_fixtures.py`.
2. **Visual QA fixtures**: Add a broken fragment that passes static lint but fails headless visual QA (e.g., mobile horizontal overflow or broken dark-mode contrast), paired with its fixed counterpart under `fixtures/fixed/`.
3. **Verify**: Run `python3 tests/run_fixtures.py --with-qa` and confirm the new case is exercised and passes.

---

## Adding or Evolving Components & Templates

All component and template changes must follow the evolution contract in [`docs/EVOLUTION-SOP.md`](./docs/EVOLUTION-SOP.md):

1. **Check necessity first**: Avoid single-use components. Prefer extending an existing semantic primitive or token.
2. **Respect token hygiene**: Edit the single canonical source tree under `skills/html-doc-kit/` (`tokens.css`, `core.js`, `components/`, `templates/`, `themes/`, `recipes/`, `scripts/`). Use design tokens from `skills/html-doc-kit/tokens.css`—never hardcode raw colors that break Light/Dark contrast.
3. **Regenerate the catalog**: After adding or updating any component, template, theme, recipe, or runtime script, regenerate the agent catalog:
   ```bash
   python3 scripts/build_page.py --gen-catalog
   ```
   `tests/run_fixtures.py` enforces `catalog-drift`, `single-source` (zero duplicate files at root), and packaging checks.

---

## Pre-Submission Checklist

Before opening a pull request, run the full verification suite:

```bash
# Run all static lint fixtures, single-source/packaging checks, visual QA, and 14-page showcase E2E
python3 tests/run_fixtures.py --with-qa
# Optional: preview the live 14-page gallery locally (gitignored)
python3 scripts/build_showcase.py --out-dir docs-site
```

- Keep pull requests focused (one fixture, one component change, or one compiler fix per PR).
- Do not introduce external CDN dependencies into compiled HTML output.
- Include before/after 4-panel QA Contact Sheets in your PR description for any visual or CSS change.
