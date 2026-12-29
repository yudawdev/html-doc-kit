# Changelog

All notable changes to **HTML Doc Kit** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.1] - 2026-12-27

### Added
- **Anti-AI-Slop Static Lint Gates (`scripts/build_page.py`)**:
  - `#1 No colored left borders`: Flags inline `border-left` / `border-inline-start` decorative stripes on block elements (while allowing zero-width border resets), guiding authors toward semantic `.card[data-tone]` and `.callout[data-tone]`.
  - `#3 Never nest modals`: Flags `<dialog>`, `[role="dialog"]`, `[aria-modal="true"]`, or `.modal` containers nested inside another modal, encouraging flat `.inspector` or `.tabs` flows.
  - `#5 KPI bloat`: Flags `.kpi-row` strips exceeding 4 `.kpi` tiles or pages stacking more than 2 `.kpi-row` bars.
  - `#6 Badges are for exceptions`: Flags tables (`>= 4` data rows, with or without explicit `<tbody>`, unless opted out via `data-allow-all-badges`) that paint every row with semantic status colors (`.green`/`.amber`/`.red`/`.blue`), preserving neutral `.pill` and `.pill.accent` category tags without false positives.
  - `#7 No layout shift`: Flags `<img>` tags missing explicit positive `width` + `height` dimensions (or inline `aspect-ratio`), rejecting `width="auto"` / `0` placeholders.
- **Full-Row Clickable Navigation Tables (`components/table.css` + `core.js`)**:
  - Opt-in `[data-row-links]` on `.table-wrap` / `<table>` or `[data-href]` on `<tr>` makes navigation rows full-row clickable and keyboard-accessible (`Enter` key + `:focus-visible` outline), while protecting text selection, `<code>`/button clicks, multi-action rows with distinct links, and blocking `javascript:` URLs.
- **Skill Authoring Rules & Regression Coverage**:
  - Documented `#1–#9` Anti-AI-Slop UI rules in `skills/html-doc-kit/SKILL.md` and synced self-contained runtime via `scripts/sync_skill.py`.
  - Added failure fixture `11-ai-ui-slop-patterns.frag.html`, clean fixture `13-unslop-table-and-cards.frag.html`, implicit-`<tbody>` / `img[width=auto]` edge tests, and headless Chromium E2E checks in `tests/run_fixtures.py` (`36/36` passing).

## [0.2.0] - 2026-12-29

### Editorial Reading Paradigm, Unified Geometry & Accessibility Polish

- **New Component — `editorial-rows` (`components/editorial-rows.css`)**:
  - Frameless editorial columns (`.ed-col` / `.ed-rows` / `.ed-row`) and asymmetric split layouts (`.ed-split` / `.ed-quote`) designed for scannable long-form reading without boxed card clutter or bullet soup.
  - Updated `build_page.py --init --template doc` (both `en` and `zh-CN`) to scaffold `ed-rows` by default.
- **In-Place Editorial Extensions (Zero Component Bloat)**:
  - `components/table.css`: added frameless `.table-wrap.matrix` relationship matrix (role/action/constraint columns with `.m-role`, `.m-sub`, `.m-guard`, `.m-dot`).
  - `components/kpi.css`: added `.kpi-row.editorial` stat-anchored columns with headline + evidence summary.
  - `components/tabs.css`: added frameless underline `.tabs-box.tabs-line` variant and fixed active tab text contrast (`#ffffff` → `var(--accent-fg)`).
- **Unified Theme Geometry & Contrast Craft**:
  - Derived `--radius-control: min(var(--radius), 8px)` and `--radius-badge: min(var(--radius), 6px)` in `tokens.css` so buttons, pills, tabs, and inspector controls inherit each theme's geometry (`0px` Swiss Grid, `2px` Editorial Paper / CAD, `8px` Default / Glass) with zero hardcoded corner conflicts.
  - Removed the 48px top gradient wash from `.card[data-tone]` in favor of a crisp `2px` semantic top rule on pure `--surface`.
  - Tuned both English (`15.5px / 1.74`, `680px` prose measure, `46px` section rhythm, scoped to `.tpl-doc-main` without altering `map` compactness) and CJK (`16px / 1.82`, `720px` reading column, `56px` section breathing) readability, calibrated dark-mode `--ink3` contrast across themes, tightened mixed-language auto-detection, and added visual ink-unit density linting (`Latin=1, CJK=2` + table cell density gate including omitted `</td>`).
- **Accessibility, Print, Showcase & QA Hardening**:
  - Gated `.inspector` and `.tabs` hidden panels behind `html.js-ready` + `@media print` full expansion so no-JS and printed views preserve 100% of content.
  - Fixed mobile `.inspector-rail` scrolling to center horizontally on user clicks only (zero initial vertical scroll jump), forwarded `--strict` / `--qa` in `--rebuild-all`, failed loudly when `--qa` lacks Node, and extended `scripts/qa_page.mjs` to assert zero initial scroll jump, mobile Dark zero-overflow, mobile inspector active-item visibility, and waterfall state reset.
  - Upgraded `docs-site/` English showcase pages (`index`, `coding-agent-anatomy`, `how-the-web-works`, `open-source-ai-stack`, and all 10 `themes/*.html`) to demonstrate `editorial-rows`, `.table-wrap.matrix`, `.kpi-row.editorial`, and `.tabs-line` out of the box.

## [0.1.0] - 2026-12-23

### Initial Open-Source Release

- **Deterministic HTML Document Compiler (`scripts/build_page.py`)**:
  - Compiles semantic `*.frag.html` fragments into zero-dependency, self-contained single-file HTML (~70–88 KB).
  - Supports `--init` starter scaffolding, `--theme <slug>` instant skinning, `--check` / `--strict` static lint, `--rebuild-all` batch builds, and `--gen-catalog` auto-documentation.
  - Configurable theme persistence key (`--theme-key` / `HTML_DOC_THEME_KEY`, default `html_doc_theme`) and explicit/auto-detected i18n (`--lang en|zh-CN`).
- **10 Curated Studio Visual Themes (`themes/*.css`) + Roadmap (`docs/THEME-ROADMAP.md`)**:
  - First-class themes with distinct materials, typography, and Light/Dark parity: `editorial-paper`, `swiss-grid`, `obsidian-signal`, `liquid-glass`, `blueprint-cad`, `phosphor-crt`, `ceramic-bento`, `ft-salmon`, `risograph-zine`, and `kyoto-washi` (plus `default` with `indigo` / `emerald` / `slate` accents).
  - Documented 12 curated zero-overlap backlog theme candidates in `docs/THEME-ROADMAP.md`.
- **2 Layout Templates & 16 Semantic Components**:
  - Templates: `doc` (long-form RFCs, postmortems, reports) and `map` (interactive catalog & comparison boards).
  - Components: `hero`, `section`, `kpi`, `card`, `callout`, `table`, `tabs`, `code`, `flow`, `chart`, `details`, `filter-bar`, `catalog`, `inspector`, `compare-tray`, and `waterfall` (interactive timing/budget waterfall with clickable stage details).
- **2-Layer Visual & Interactive QA Gate**:
  - **Layer 1 (Static Lint)**: Blocks inline `<style>` / `<script>`, full HTML shells, unknown components/themes, walls of text, bloated cards, external CDN assets, and raw AI purple hex codes.
  - **Layer 2 (Headless Visual & Interactive QA `--qa`)**: Renders Desktop (1440px) × Mobile (390px) × Light/Dark, clicks every preset/facet/tab/waterfall control to catch wiped labels or JS errors, asserts `0px` horizontal overflow, and stitches a 4-panel Contact Sheet.
- **Automated Regression Suite (`tests/run_fixtures.py`)**:
  - 10 failure fixtures (static lint + mobile overflow / dark-mode visual QA), showcase strict build checks, and `CATALOG.md` drift verification.
- **Showcase Gallery (`docs-site/`)**:
  - Compiled, QA-verified flagships: *The 2026 Open-Source AI Stack* (`map` + `ceramic-bento`), *The Anatomy of an AI Coding Agent* (`doc` + `editorial-paper`), *What Happens When You Type google.com?* (`doc` + `obsidian-signal` + `waterfall`), plus all 10 live theme demos under `docs-site/themes/`.
- **AI Coding Agent Integration**:
  - Built-in `.claude-plugin/plugin.json` (Claude Code), `.cursor-plugin/plugin.json` (Cursor), and `skills/html-doc-kit/` (`SKILL.md` + `CATALOG.md`).
