# Changelog

All notable changes to **HTML Doc Kit** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-12-15

### Initial Open-Source Release

- **Deterministic HTML Document Compiler (`scripts/build_page.py`)**:
  - Compiles semantic `*.frag.html` fragments into zero-dependency, self-contained single-file HTML (~60–80 KB).
  - Supports `--init` starter scaffolding, `--check` / `--strict` static lint, `--rebuild-all` batch builds, and `--gen-catalog` auto-documentation.
  - Configurable theme persistence key (`--theme-key` / `HTML_DOC_THEME_KEY`, default `html_doc_theme`) and explicit/auto-detected i18n (`--lang en|zh-CN`).
- **2 Layout Templates & 15 Semantic Components**:
  - Templates: `doc` (long-form RFCs, postmortems, reports) and `map` (interactive catalog & comparison boards).
  - Components: `hero`, `section`, `kpi`, `card`, `callout`, `table`, `tabs`, `code`, `flow`, `chart`, `details`, `filter-bar`, `catalog`, `inspector`, `compare-tray`.
- **2-Layer Visual QA Gate**:
  - **Layer 1 (Static Lint)**: Blocks inline `<style>` / `<script>`, full HTML shells, unknown components, walls of text, bloated cards, external CDN assets, and raw AI purple hex codes.
  - **Layer 2 (Headless Visual QA `--qa`)**: Renders Desktop (1440px) × Mobile (390px) × Light/Dark, asserts `0px` horizontal overflow and zero console errors, and stitches a 4-panel Contact Sheet.
- **Automated Regression Suite (`tests/run_fixtures.py`)**:
  - 10 failure fixtures (static lint + mobile overflow / dark-mode visual QA), showcase strict build checks, and `CATALOG.md` drift verification.
- **Showcase Gallery (`docs-site/`)**:
  - Compiled, QA-verified examples: Edge Cache Invalidation RFC, Interactive Dev Tools Map, and Incident Postmortem.
- **AI Coding Agent Integration**:
  - Built-in `.claude-plugin/plugin.json` (Claude Code), `.cursor-plugin/plugin.json` (Cursor), and `skills/html-doc-kit/` (`SKILL.md` + `CATALOG.md`).
