# Changelog

All notable changes to **HTML Doc Kit** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.0] - 2026-12-29

### Editorial Reading Paradigm, Unified Geometry, Real E2E & Gated Deploy

- **New Component — `editorial-rows` (`components/editorial-rows.css`)**:
  - Frameless editorial columns (`.ed-col` / `.ed-rows` / `.ed-row` / `.ed-tag`) and asymmetric split layouts (`.ed-split` / `.ed-quote`) designed for scannable long-form reading without boxed card clutter or bullet soup.
  - Updated `build_page.py --init --template doc` (both `en` and `zh-CN`) to scaffold `ed-rows` by default without duplicate `<nav data-auto-toc>`.
- **Deprecated Legacy `.inspector` Stepper**:
  - Marked `components/inspector.css` `@status deprecated`, removed it from `CATALOG.md` active components (now **16 active + 1 legacy**), removed `recipes/inspector.json`, flattened all showcase pages to `.ed-rows`, and blocked `.inspector` by default under `--strict` (unless `data-allow-inspector` is explicitly passed for legacy compatibility).
- **In-Place Editorial Extensions (Zero Component Bloat)**:
  - `components/table.css`: added frameless `.table-wrap.matrix` relationship matrix (`.m-role`, `.m-sub`, `.m-guard`, `.m-dot`).
  - `components/kpi.css`: added `.kpi-row.editorial` stat-anchored columns and compact 2-column mobile Hero KPI grids.
  - `components/tabs.css`: added frameless underline `.tabs-box.tabs-line` variant and fixed active tab text contrast (`#ffffff` → `var(--accent-fg)`).
- **Unified Theme Geometry, Contrast & Layout Fixes**:
  - Derived `--radius-control: min(var(--radius), 8px)` and `--radius-badge: min(var(--radius), 6px)` across `tokens.css`, `waterfall.css`, `flow.css`, `filter-bar.css`, `compare-tray.css`, `code.css`, and `catalog.css` so themes like `swiss-grid` (`0px`) have zero rounded-corner leaks.
  - Fixed `blueprint-cad` rightmost Hero KPI `3px` dashed border cascade bug; fixed `waterfall.css` & `core.js` semantic tones (`blue`/`green`/`amber`/`red`) so Light/Dark never swap colors; calibrated Dark & Light contrast across all 10 themes; added `.chart-card` / `details.details-box` sibling spacing and theme skins; fixed mobile `.flow-row` `flex-basis: auto` (`180px` empty-brick bug), `.sec-hd h2` baseline alignment, and `obsidian-signal` italic kerning.
  - Tuned English (`15.5px / 1.74`, `680px` prose measure) and CJK (`16px / 1.82`, `720px` reading column) typography with visual ink-unit density linting (`Latin=1, CJK=2`).
- **Functional, Compiler, Showcase & CI/CD Hardening**:
  - Fixed AI Stack comma-separated `data-facets`, added `data-pick-fit`, fixed chart English singular/plural (`1 project`) & formatted numbers, fixed Compare tray `visibility: hidden` + modal focus trap + mobile bottom padding, fixed TOC `scroll-margin-top` sticky-header clearance & bottom-of-page Scroll-Spy.
  - Upgraded `build_page.py`: single-pass template substitution (preserves literal `{{js}}`/`{{body}}` inside `<pre>`), unknown CSS class check, malformed `data-facets` & `data-chart-items` JSON validation, duplicate `[data-auto-toc]` & cross-section KPI repetition warnings, atomic `--qa` output, and `--check --qa` / empty `--rebuild-all` guards.
  - Added `tests/run_showcase_e2e.mjs` (real functional + 56-state visual/contrast E2E across all 14 `docs-site/` pages), `CATALOG.md` snippet `--strict` checks, `skills/html-doc-kit/` byte-for-byte drift checks, and unified `.github/workflows/ci.yml` so GitHub Pages deploys **only** after CI passes.

## [0.1.1] - 2026-12-27

### Added
- **Anti-AI-Slop Static Lint Gates (`scripts/build_page.py`)**:
  - `#1 No colored left borders`: Flags inline `border-left` / `border-inline-start` decorative stripes on block elements (while allowing zero-width border resets), guiding authors toward semantic `.card[data-tone]` and `.callout[data-tone]`.
  - `#3 Never nest modals`: Flags `<dialog>`, `[role="dialog"]`, `[aria-modal="true"]`, or `.modal` containers nested inside another modal, encouraging flat `.ed-rows` or `.tabs-line` flows.
  - `#5 KPI bloat`: Flags `.kpi-row` strips exceeding 4 `.kpi` tiles or pages stacking more than 2 `.kpi-row` bars.
  - `#6 Badges are for exceptions`: Flags tables (`>= 3` data rows, `>= 75%` colored status rows, unless opted out via `data-allow-all-badges`) that spam semantic status colors (`.green`/`.amber`/`.red`/`.blue`).
  - `#7 No layout shift`: Flags `<img>` tags missing explicit positive `width` + `height` dimensions (or inline `aspect-ratio`), rejecting `width="auto"` / `0` placeholders.
- **Full-Row Clickable Navigation Tables (`components/table.css` + `core.js`)**:
  - Opt-in `[data-row-links]` on `.table-wrap` / `<table>` or `[data-href]` on `<tr>` makes navigation rows full-row clickable and keyboard-accessible (`Enter` key + `:focus-visible` outline), while protecting text selection, `<code>`/button clicks, multi-action rows with distinct links, and blocking `javascript:` URLs.
- **Skill Authoring Rules & Regression Coverage**:
  - Documented `#1–#9` Anti-AI-Slop UI rules in `skills/html-doc-kit/SKILL.md` and synced self-contained runtime via `scripts/sync_skill.py`.

## [0.1.0] - 2026-12-23

### Initial Open-Source Release

- **Deterministic HTML Document Compiler (`scripts/build_page.py`)**:
  - Compiles semantic `*.frag.html` fragments into zero-dependency, self-contained single-file HTML.
  - Supports `--init` starter scaffolding, `--theme <slug>` instant skinning, `--check` / `--strict` static lint, `--rebuild-all` batch builds, and `--gen-catalog` auto-documentation.
  - Configurable theme persistence key (`--theme-key` / `HTML_DOC_THEME_KEY`, default `html_doc_theme`) and explicit/auto-detected i18n (`--lang en|zh-CN`).
- **10 Curated Studio Visual Themes (`themes/*.css`) + Roadmap (`docs/THEME-ROADMAP.md`)**:
  - First-class themes with distinct materials, typography, and Light/Dark parity: `editorial-paper`, `swiss-grid`, `obsidian-signal`, `liquid-glass`, `blueprint-cad`, `phosphor-crt`, `ceramic-bento`, `ft-salmon`, `risograph-zine`, and `kyoto-washi` (plus `default` with `indigo` / `emerald` / `slate` accents).
- **2 Layout Templates & Pluggable Semantic Components**:
  - Templates: `doc` (long-form RFCs, postmortems, reports) and `map` (interactive catalog & comparison boards).
- **2-Layer Visual & Interactive QA Gate & Showcase Gallery (`docs-site/`)**.
- **AI Coding Agent Integration**: `.claude-plugin/plugin.json`, `.cursor-plugin/plugin.json`, and `skills/html-doc-kit/`.
