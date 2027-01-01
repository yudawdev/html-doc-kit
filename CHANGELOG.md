# Changelog

All notable changes to **HTML Doc Kit** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.4.0] - 2027-01-01

### Single-Source Repository, Live Studio Theme Switcher, Dynamic Showcase & OSS Packaging

- **Single Source of Truth (`skills/html-doc-kit/`)**:
  - Eliminated duplicate root copies of `templates/`, `components/`, `themes/`, `recipes/`, `tokens.css`, and `core.js`; `skills/html-doc-kit/` is now the sole canonical source tree (PR diffs no longer double in size).
  - Replaced root `scripts/build_page.py` and `scripts/qa_page.mjs` with thin delegation wrappers and converted `scripts/sync_skill.py` into a backward-compatible single-source verifier.
- **Zero-Reload Live Studio Theme Switcher (`--theme-switcher` / `theme_switcher: true`)**:
  - Added tree-shakeable `@module theme-switcher` in `core.js`, topbar selector slot in `templates/doc.html` and `templates/map.html` (with mobile wrap safety), and `?theme=<slug>` deep-link support. Opt-in only: adds `0` bytes when omitted.
  - Enabled the live switcher across all 14 showcase pages compiled by the new `scripts/build_showcase.py`.
- **Generated Showcase Out of Git & Pinned CI**:
  - Removed tracked `docs-site/` HTML artifacts from Git and added `/docs-site/` to `.gitignore`.
  - Updated `.github/workflows/ci.yml` to install pinned Playwright (`package.json`), compile `docs-site/` dynamically via `scripts/build_showcase.py`, run `tests/run_fixtures.py --with-qa` (including `--dir` showcase E2E + live switcher assertions), and deploy the verified Pages artifact.
- **Standard OSS Distribution Entry Points**:
  - Added zero-dependency `pyproject.toml` + `skills/html-doc-kit/{__init__,__main__}.py` (`html-doc-kit` console script & `python3 -m html_doc_kit`).
  - Added `package.json` (pinning `playwright@^1.66.0`) + `scripts/cli.mjs` (`npx html-doc-kit`).
  - Added composite GitHub Action `action.yml` (`uses: yudawdev/html-doc-kit@v0`).
  - Bumped `.claude-plugin/plugin.json` and `.cursor-plugin/plugin.json` to `0.4.0`, added a `PyPI & Action` Quickstart tab to `examples/showcase/index.frag.html`, and updated `CONTRIBUTING.md`, `docs/EVOLUTION-SOP.md`, `docs/THEME-ROADMAP.md`, `README.md`, and `README.zh-CN.md`.

## [0.3.0] - 2027-01-01

### Modular Runtime Tree-Shaking, Security & FOWT Fixes, and Editorial De-AI-Slop Overhaul

- **Bug, Security & QA Fixes**:
  - Fixed external workspace Playwright resolution in `scripts/qa_page.mjs` and `tests/run_showcase_e2e.mjs` by walking parent directories from `process.cwd()` before checking `NODE_PATH` and global `npm root -g`, plus smart fallback to system Chrome/Chromium when Playwright's bundled binary is absent.
  - Eliminated Flash of Wrong Theme (FOWT) on dark-default themes via compile-time `data-theme` on `<html>` and a minimal synchronous `<head>` theme bootstrap script; added `<meta name="color-scheme">`, auto-extracted `<meta name="description">`, Open Graph tags, and `data-no-toc` auto-collapse for TOC-less docs.
  - Moved `<style>`, `<script>`, `<!DOCTYPE>`/`<html>`/`<head>`/`<body>`, inline `style=` counting, and component trigger detection into `FragmentAuditParser` so HTML comments and escaped `<pre>` samples never produce false positives or phantom injections.
  - Hard-blocked inline event handlers (`on*`) and unsafe URL schemes (`javascript:` / `vbscript:`) on `<a>`, `<iframe>`, `<form>`, `<object>`, and `<embed>`; reused shared `safeNavUrl()` inside `compare-tray` modal rendering.
  - Fixed `load_known_css_tokens()` to scan `themes/*.css`, added Japanese (`ja`) and Korean (`ko`) detection in `resolve_lang()`, added `[L<line>:<col>]` locations across all linter diagnostics, and added `--check --json` output with stable `rule_id`, per-rule `locations`, and flattened per-location `occurrences` for single-pass agent self-repair.
  - Expanded Layer 2 `scripts/qa_page.mjs` with Desktop Dark overflow checks, hidden tab and collapsed `<details>` overflow checks on Desktop & Mobile, WCAG contrast checks (`.sec-num`, `.wf-bar`), and default-mode mobile Contact Sheet captures.
- **Modular `core.js` Tree-Shaking & Accessibility**:
  - Split optional features behind `@module ... @end-module` boundaries in `core.js` and assembled only required modules per page in `build_page.py`, cutting compiled doc sizes dramatically (e.g., `how-the-web-works.html` `86.9 KB` → `52.8 KB`, `index.html` `87.5 KB` → `56.1 KB`, starter `doc` `< 45 KB`).
  - Upgraded `[data-tabs]` to full WAI-ARIA `tablist`/`tab`/`tabpanel` linkage with `ArrowLeft`/`ArrowRight`/`Home`/`End` keyboard navigation.
- **`web-app-development` De-AI-Slop UI & Component Overhaul**:
  - Replaced default purple/indigo accents (`#4f46e5` / `#818cf8`) with Oxford Cobalt Blue (`#1d4ed8` / `#60a5fa`, keeping `indigo` as a non-purple alias), switched `coding-agent-anatomy.frag.html` to `accent: cobalt`, upgraded cross-platform `--sans`/`--serif` stacks, added automatic vertical block spacing, and added light-paper `@media print` styling.
  - Converted default `.hero` into a frameless editorial masthead (removed SaaS card box, dot-grid, laser glow line, biscuit-pill `.eyebrow` dot, and gradient-clipped `<h1>`), removed dot-grid and glowing eyebrow dot from `obsidian-signal`, removed gradient text fills from `liquid-glass`, and restored explicit framed hero padding on `blueprint-cad`, `phosphor-crt`, `risograph-zine`, and `liquid-glass`.
  - Replaced cartoon OS emojis (`☀️`/`🌙`) with monochrome geometric theme indicators (`◑`/`◐`), replaced duplicate topbar eyebrow with `{{topbar_title}}` (supporting optional `short_title` frontmatter, defaulting to `title`), converted default `.waterfall-box` to frameless editorial top/bottom hairlines (with `.waterfall-boxed` opt-in and preserved framed padding on `blueprint-cad`, `ceramic-bento`, `liquid-glass`, `risograph-zine`, and `swiss-grid`), flattened 3-layer nested boxes in `waterfall` (`<dl>/<dt>/<dd>` hairline grid), made underline tabs the default in `tabs.css`, flattened `.step-row` in `flow.css`, neutralized full colored borders in `callout.css`/`compare-tray.css`, and replaced corner-clipping `border-top` stripes in `card.css` with subtle semantic title dots.
  - Added Anti-AI-Slop linter rules `#10–#14` (emoji headings, non-numeric KPIs, nested cards/callouts, multiple `<h1>`, and static `doc` card sprawl), removed filler `.kpi-row` from `--init`, cleaned redundant `.ed-hd` bars and upgraded `.ed-row-title` to semantic `<h3>` in showcase examples.
  - Unified `skills/html-doc-kit/CATALOG.md`, component/template headers, and `recipes/*.json` into clean English, bumped `.claude-plugin/plugin.json` and `.cursor-plugin/plugin.json` to `0.3.0`, and documented `python3 scripts/sync_skill.py` in `CONTRIBUTING.md`, `docs/EVOLUTION-SOP.md`, and `docs/THEME-ROADMAP.md`.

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
