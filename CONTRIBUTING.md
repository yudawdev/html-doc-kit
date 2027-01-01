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
2. **Respect token hygiene**: Use design tokens from `tokens.css`—never hardcode raw colors that break Light/Dark contrast.
3. **Sync the catalog and skill bundle**: After adding or updating any component, template, theme, recipe, or runtime script, regenerate the agent catalog and mirror the self-contained skill bundle:
   ```bash
   python3 scripts/build_page.py --gen-catalog
   python3 scripts/sync_skill.py
   ```
   `tests/run_fixtures.py` enforces both `catalog-drift` and `skill-bundle-drift` checks and will fail if `skills/html-doc-kit/` is out of sync.

---

## Pre-Submission Checklist

Before opening a pull request, run the full verification suite:

```bash
# Run all static lint fixtures, showcase builds, catalog/skill-drift checks, and visual QA
python3 scripts/sync_skill.py
python3 tests/run_fixtures.py --with-qa
```

- Keep pull requests focused (one fixture, one component change, or one compiler fix per PR).
- Do not introduce external CDN dependencies into compiled HTML output.
- Include before/after 4-panel QA Contact Sheets in your PR description for any visual or CSS change.
