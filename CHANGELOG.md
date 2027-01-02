# Changelog

All notable changes to **PlatePress** (formerly *HTML Doc Kit*) will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.6.0] - 2027-01-01

### Rebrand to PlatePress (`platepress`)

- **Brand, Skill & Package Identity (`PlatePress` / `platepress`)**:
  - Renamed the project from `html-doc-kit` to **PlatePress** (`platepress`) to reflect its evolution from a document template helper into an independent digital press compiling Markdown and semantic HTML into tactile single-file publications, interactive atlases, and `16:10` magazine slide decks.
  - Moved the canonical single-source skill & Python package directory to `skills/platepress/` (`name: platepress` in `SKILL.md`, `.claude-plugin/plugin.json`, `.cursor-plugin/plugin.json`, `pyproject.toml`, `package.json`, and `action.yml`).
  - **Backward Compatibility Preserved**: kept `html-doc-kit` as a supported CLI binary alias alongside `platepress` in both `pyproject.toml` and `package.json`, and preserved `HTML_DOC_THEME_KEY` as a fallback environment variable alongside `PLATEPRESS_THEME_KEY` (default storage key `platepress_theme`).

## [0.5.0] - 2027-01-01

### Independent Studio Architecture: Magazine Slide Decks (`deck`), Token-Lean Markdown & Context Slicing, 13 Bespoke Genre Editions, 4 Spatial Skeletons & 9 Offline WOFF2 Fonts

- **Tactile Single-File Magazine Slide Deck (`templates/deck.html` + `@module deck` + `--genre deck`)**:
  - Added a third core template (`template: deck`) compiling semantic sections or Markdown headings into a **16:10 single-file offline presentation stage** with keyboard navigation (`←`/`→`/`Space`/`1–9`), **`G` Storyboard Contact-Sheet Grid Overview**, bottom proportional filmstrip scrubber (`[data-deck-strip]`), optional **`N` Presenter Notes drawer** (`.slide-notes`), mobile touch-swipe navigation, live instrument glider re-sync on slide reveal, `@media print` multi-page PDF handout export, and full compatibility across all 13 studio material themes.
  - Added flagship 6-slide interactive keynote [`compiler-architecture-deck.frag.html`](./examples/showcase/compiler-architecture-deck.frag.html) (*Presentations Without PowerPoint*) and per-slide Desktop/Mobile zero-overflow verification in `scripts/qa_page.mjs`.
- **Token-Lean Agent Architecture (`--catalog --genre` Context Slicing & Zero-Dependency Extended Markdown `*.md`)**:
  - **Progressive Context Slicing (`>70%` first-turn Input Token reduction)**: added `--catalog --genre <genre>` and `--snippet <c1,c2>` (`--json` supported) to `build_page.py` and streamlined `SKILL.md` so AI agents fetch only the 3–6 snippets matching their chosen genre (`~700–900` tokens instead of reading the entire `20 KB` `CATALOG.md`).
  - **Zero-Dependency Extended Markdown Front-End (`>55%` Output Token reduction)**: `build_page.py` now compiles `*.md` / `*.doc.md` sources (and scaffolds them via `--init <slug>.md --genre <genre>`) directly into verified HTML—expanding `[^1]` footnotes into bidirectional `.ed-sidenote` marginalia and fenced data blocks (```` ```ledger ````, ```` ```dial ````, ```` ```chart ````, ```` ```rows ````, ```` ```poster ````, ```` ```steps ````, ```` ```flow ````) into tactile interactive components with zero HTML tag boilerplate.
- **13 Bespoke Genre Showcase Editions & `--init --genre` Multi-Genre Archetypes**:
  - Eliminated copy-paste theme showcase repetition: every single one of the **13 studio themes** (`examples/showcase/themes/<slug>.frag.html` → `docs-site/themes/<slug>.html`) is now an original, soul-matched standalone work with its own subject, spatial layout, and signature interactive centerpiece—from *Designing with Emptiness* (`kyoto-washi` craft essay with linked sidenotes) and *Autonomous Refactor Cost Slip* (`thermal-receipt` batch/cache invoice calculator) to *TP-07 Tensor Serving Datasheet* (`swiss-grid` stepped H100 parameter simulator), *Exhibition N° 09* (`monochrome-vogue` gallery catalogue), *Where AI Capex Actually Flows* (`ft-salmon` donut + bar markets briefing), *DWG-204 Zero-Copy Storage* (`blueprint-cad` inline SVG ring schematic), *Socket Leak Triage Runbook* (`phosphor-crt` operator terminal slip), and *Local Model & Workstation Atlas* (`ceramic-bento` interactive `map` directory).
  - Added `--genre` (`default | essay | spec | ledger | briefing | runbook | atlas | deck`) to `build_page.py --init` and documented the **Multi-Genre Edition Matrix** in `SKILL.md` so AI agents select genre-matched layouts and instruments instead of stamping one outline onto every document.
- **4 Distinct Spatial Page Skeletons (`data-layout="folio|monograph|poster|slip"` + Live Theme Skeleton Morphing)**:
  - Broke away from single-mold documentation layouts in `templates/doc.html` & `build_page.py` (`THEME_LAYOUT_MAP`), plus fixed `templates/map.html` mobile topbar flex-basis wrapping at `390px`:
    - **`monograph`** (*Literary Book Spread* — automatic for `editorial-paper`, `kyoto-washi`, `ft-salmon`, `monochrome-vogue`, `risograph-zine`): replaces the left sidebar with a quiet horizontal book-ribbon chapter colophon and opens a `960px` asymmetric spread for main prose + outer marginalia sidenotes.
    - **`poster`** (*Architectural Specification Plate* — automatic for `swiss-grid`, `blueprint-cad`, `nasa-telemetry`): docks a bordered engineering index strip directly above a `980px` specification plate.
    - **`slip`** (*Centered Narrow Artifact Slip* — automatic for `thermal-receipt`, `phosphor-crt`): removes sidebar clutter completely in favor of a centered perforation/function index bar above the `740px–820px` artifact.
    - **`folio`** (*Studio Margin Rail* — `default`, `obsidian-signal`, `liquid-glass`, `ceramic-bento`): sticky left margin rail enhanced with a spring-damped vertical gliding indicator (`.toc-glide`).
  - Live theme switching (`T` / Swatch Palette) morphs both material tokens **and** spatial layout skeletons seamlessly inside `document.startViewTransition`.
- **Tactile Instrument UX & Three New Boutique Components (`ledger.css`, `specimen.css`, `spread.css`, `waterfall.css`, `core.js`)**:
  - **Dotted-Leader Receipt Calculator & Braun Stepped Parameter Dial (`components/ledger.css` + `@module ledger`)**: `.receipt-ledger` (`[data-ledger]`) morphs itemized token/wire-byte line items across batch scales, prefix-cache discounts, or before/after slots with animated counter rolls and double-ruled totals; `.tactile-dial` (`[data-dial]`) pairs stepped range detents with live multi-gauge hardware envelopes and over-ceiling warnings.
  - **Tactile Chronometer Waterfall (`waterfall.css` + `@module waterfall`)**: added `Cold ↔ Warm / Failover` (`data-wf-warm-dur`) physical bar compression & leftward glide morphing (`cubic-bezier(0.22, 1, 0.36, 1)`), `▶ Trace` slow-motion vertical playhead sweep, graduated time-axis ruler, gliding row highlight backdrop (`.wf-glide`), and a clickable proportional stage exposure meter (`.wf-meter`).
  - **Live Studio Specimen Lookbook (`components/specimen.css` + `@module specimen`)**: curatorial collection tabs, gliding 13-swatch material drawer previewing each bespoke edition, miniature live physical desk & sheet preview with authentic theme ornaments, embedded playable 3-channel micro-instrument, and one-click whole-page sync.
  - **Interactive Linked Marginalia & Poster Grid (`components/spread.css` + `@module marginalia`)**: asymmetric `.ed-spread` book layout with bidirectional `[data-note-ref]` ↔ `.ed-sidenote[data-note]` hover/click focus, 12-column hairline `.ed-poster` / `.ed-cell` grid, `.ed-colophon`, and bidirectional `[data-chart-focus]` prose-to-chart bar highlighting.
  - **Global Spring Micro-Interactions**: gliding ink underline on `.tabs` and `.preset-bar`, staggered card settle on facet filtering, WAAPI smooth spring drawer + rotating `+`/`×` indicator on `details.details-box`, and tactile `.is-copied` confirmation on `.code-box`.
- **Full-Page Offline Subsetted Typography (9 SIL-OFL WOFF2 Faces) & 13 Tactile Sheet Themes**:
  - Embedded `DM Sans` (400/600), `Newsreader` (400/400i), `Instrument Serif` (400/400i), `Space Grotesk` (700), and `Space Mono` (400/700) (`11–22 KB` each, tree-shaken per theme, `0` font bytes on plain `default` starter docs `< 45 KB`), plus 3 new studio themes (`monochrome-vogue`, `thermal-receipt`, `nasa-telemetry`) and the topbar Studio Swatch Palette (`--theme-switcher`).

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
