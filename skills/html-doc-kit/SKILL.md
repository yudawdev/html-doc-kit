---
name: html-doc-kit
description: >
  Controlled standalone HTML document generator powered by html-doc-kit: pick a
  layout template (doc / map / ...), compose verified semantic components with
  zero hand-written CSS or JS boilerplate, lint for density and token hygiene,
  run 4-panel visual QA, and compile into a self-contained single-file HTML.
  Use whenever the user asks to turn a report, RFC, review, architecture map,
  checklist, comparison, or summary into a standalone HTML page.
---

# html-doc-kit — Controlled Standalone HTML Document Pipeline

> **Core rule**: Never write raw `<style>` blocks or inline `<script>` tags inside fragments. Pick a template and verified components from `CATALOG.md`, write semantic HTML only, and let `scripts/build_page.py` assemble, lint, and verify the standalone single-file `.html`.
>
> **Runtime path**: Always resolve `scripts/build_page.py` relative to **this installed skill directory (`<SKILL_DIR>/scripts/build_page.py`)** rather than the user's current working directory, while keeping input `*.frag.html` and output `*.html` in the user's workspace. Requires Python 3.9+ (Playwright is optional and only needed for `--qa`).
>
> **Scope**: Designed for content-first documents (technical RFCs, architecture maps, research comparisons, postmortems, runbooks) where UI consistency, low token cost, and offline portability matter. For bespoke marketing pages or experimental app prototypes, use a dedicated design workflow.

## 4-Step Standard Workflow

1. **Read the catalog (and optional recipe contract)**
   - Read `CATALOG.md` in this skill directory to inspect available templates (`doc`, `map`), 10 curated studio visual themes (`editorial-paper`, `swiss-grid`, `obsidian-signal`, `liquid-glass`, `blueprint-cad`, `phosphor-crt`, `ceramic-bento`, `ft-salmon`, `risograph-zine`, `kyoto-washi`, or `default`), and 16 active pluggable components (lead with flat editorial reading blocks `editorial-rows`, `table` / `.table-wrap.matrix`, `kpi` / `.kpi-row.editorial`, `code`, `callout`, `details`, `waterfall`, `chart`, `flow`; use `card`, `tabs` / `.tabs-line`, `filter-bar`, `catalog`, `compare-tray` only when their interaction matches the content; **never use deprecated `.inspector`**, which `--strict` blocks by default).
   - Before modifying a template or interactive component, inspect its migration contract and live entry-point line numbers:
     ```bash
     python3 scripts/build_page.py --list-recipes
     python3 scripts/build_page.py --recipe <id>
     ```

2. **Author (or scaffold) a semantic fragment (`*.frag.html`)**
   - Quick-start with `--init` to generate a `--strict`-ready starter fragment (`doc` or `map`, `en` or `zh-CN`):
     ```bash
     python3 scripts/build_page.py --init <slug>.frag.html --template doc --accent cobalt --lang en --title "Page Title"
     ```
   - Put metadata in a leading HTML comment block (`title`, optional `short_title`, `template`, optional `theme: default | <studio-theme>`, optional `theme_switcher: true`, `accent: cobalt|indigo|emerald|slate`, optional `lang: en|zh-CN|ja|ko`, optional `theme_key`, optional `eyebrow`, optional `uses`).
   - Switch visual direction at compile time with `--theme <slug>` (zero edits to your semantic fragment), or add `--theme-switcher` to embed a zero-reload topbar theme selector.
   - `lang` is auto-detected from content if omitted (distinguishes `en`, `zh-CN`, `ja`, and `ko` automatically for template chrome and `core.js` UI strings).
   - `theme_key` configures the `localStorage` persistence key (priority: `--theme-key` CLI > `HTML_DOC_THEME_KEY` env > fragment `theme_key` > default `html_doc_theme`).
   - Output semantic body markup only—no `<!DOCTYPE>`, `<html>`, `<head>`, `<body>`, `<style>`, or `<script>`.
   - Add `data-toc-title="Short Label"` on `<section id="...">` elements whose `<h2>` exceeds 16 characters so the sticky sidebar stays compact.
   - **Write for a human reader first (editorial reading paradigm)**:
     - **Reading-first, interaction-second**: Core conclusions, mechanisms, numbers, and constraints must be directly readable without clicking or expanding anything. Lead with plain-language context and one concrete example before critiques.
     - **Match layout to true semantic relationships** (never force boxes or bullet soup):
       - Parallel key points / pros & caveats → frameless `.ed-col` + `.ed-rows` (and `.ed-split` for quote + code/diagram).
       - Roles, permissions, boundaries, or multi-axis comparisons → `.table-wrap.matrix`.
       - Stat-anchored takeaways → `.kpi-row.editorial`.
       - Sequential pipelines only → `.flow-row` or `.step-list`.
       - `.tabs-box.tabs-line` (frameless underline tabs) is strictly limited to **3 homogeneous switch cases**: mutually exclusive implementations (`Python/TS/CLI`), same-coordinate before/after comparisons, or secondary >1-screen appendices after conclusions are already stated above. Never hide stages or complementary core prose behind tabs or deprecated `.inspector` steppers—lay them out flat with `.ed-rows`.
     - **Orthogonal semantic colors**: Reserve green/amber/red accents strictly for **risk, permission, or status boundaries**. Express factual verification level or recommendation value with neutral `--line-strong` rules + monospace text labels.
     - **Anti-jargon & CJK breathing budget**: Static density lint uses visual ink units (1 Latin char = 1 unit, 1 CJK hanzi = 2 units): `<p>`/`<li>`/`.ed-row-body` ≤ 150 units (~75 hanzi), `<td>` ≤ 110 units (~55 hanzi), `.card` ≤ 340 units (~170 hanzi). Say each fact **once** (no cross-section repetition), aim for **35–55 hanzi per point** and **≤ 20 hanzi per table cell** (1–2 lines, ≤ 3 columns), and prefer airy single-column `.ed-rows` over cramped multi-column text walls. Never fix a density warning by compressing prose into cryptic telegraphic jargon.
   - **Anti-AI-Slop UI Rules** (`unslop` checklist):
     - **#1 No colored left borders**: Never write inline `border-left` / `border-inline-start` stripes on cards, rows, or callouts; use `.card[data-tone]` or `.callout[data-tone]`.
     - **#2/#4 Plain labels, zero filler subtitles**: Delete redundant explanatory subtitles that repeat the heading; write direct, concrete UI labels.
     - **#3 Never nest modals**: Do not nest `<dialog>`, `[role="dialog"]`, `[aria-modal="true"]`, or `.modal` inside another modal; flatten with `.ed-rows` or `.tabs-line`.
     - **#5 Critique it, then delete more**: Keep 2–4 high-signal `.kpi` tiles per `.kpi-row` and at most 2 `.kpi-row` strips per page—drop vanity filler bars.
     - **#6 Badges are for exceptions**: Keep routine table rows as plain text or neutral `.pill`; reserve semantic colored badges (`.green`/`.amber`/`.red`/`.blue`) for exceptions/blockers (add `data-allow-all-badges` only when full-row coloring is intentional).
     - **#7 No layout shift**: Always reserve explicit `width` + `height` attributes or inline `aspect-ratio` on `<img>`.
     - **#8 Make the full row clickable**: Add `data-row-links` on navigation `.table-wrap`/`<table>` (or `data-href` on `<tr>`) so `core.js` enables full-row click + `Enter` navigation without hijacking links, buttons, `code`, or text selection.
     - **#9 Place key totals next to actions**: Keep summary counts, costs, or verdict metrics adjacent to the decision/action area that depends on them.
     - **#10 No emoji headings**: Keep `<h1>`–`<h4>`, `.eyebrow`, `.card-title`, `.ed-row-title`, and `.callout-title` free of decorative emojis (`🚀`, `✨`, `💡`, etc.).
     - **#11 Numeric KPIs only**: Put real numeric figures inside `.kpi-num` slots (never text slogans); place non-numeric concepts inside `.ed-rows` or prose.
     - **#12 No nested cards**: Never nest `.card` inside `.card` or `.callout` (or `.callout` inside `.callout`); flatten with `.ed-rows` or sibling sections.
     - **#13 Single `<h1>` hierarchy**: Keep exactly one `<h1>` per page and use `<h2>` / `<h3>` for section hierarchy (prefer `<h3 class="ed-row-title">` inside `.ed-rows`).
     - **#14 Editorial reading first**: Avoid stacking `> 6` static `.card` boxes in `doc` pages without `.ed-rows` or `.table-wrap`; omit redundant `.ed-hd` bars when `.sec-hd` immediately precedes a single-column `.ed-rows`.

3. **Compile & pass Layer 1 Static Quality Gates**
   ```bash
   python3 scripts/build_page.py \
     --in <slug>.frag.html \
     --out <slug>.html \
     --strict --qa
   ```
   - Supports `--check --json` for structured diagnostics with exact `[L<line>:<col>]` positions (ideal for automated agent self-repair loops).
   - **Hard errors (fail build even without `--strict`)**: DOM `<style>`, `<script>`, full document wrapper tags (`<!DOCTYPE>`/`<html>`/`<head>`/`<body>`), inline event handlers (`onclick=`, `onerror=`, etc.), unsafe URL schemes (`javascript:` / `vbscript:` on links/forms/iframes), and unknown template/accent/component. (Comments and escaped examples inside `<pre>` are ignored.)
   - **Static density & hygiene linter** (promoted to hard errors with `--strict`):
     - Flags external asset URLs (`http://` / `https://` images, iframes, styles) to preserve 100% offline self-containment.
     - Flags hardcoded hex colors or undefined CSS tokens inside inline `<svg>` (checks `tokens.css`, `components/*.css`, and `themes/*.css`).
     - Flags unknown/unregistered CSS classes (catches phantom classes like `.ed-tag` if undefined), duplicate `<nav data-auto-toc>`, malformed `data-facets` (space instead of comma), invalid `data-chart-items` JSON, deprecated `.inspector` steppers, and cross-section KPI repetition.
     - Flags dense `<p>`/`<li>`/`.ed-row-body` (> 150 ink units: Latin=1, CJK=2), dense `<td>` (> 110 ink units), dense `.card` (> 340 ink units), bloated `<details open>` (> 400 chars), missing `alt` on `<img>`, and long `<h2>` without `data-toc-title`.
     - **Anti-AI-Slop checks (`#1`–`#14`)**: inline colored `border-left`/`border-inline-start` stripes (`#1`), nested dialog/modal containers (`#3`), KPI bloat (`> 4` `.kpi` per `.kpi-row` or `> 2` `.kpi-row` per page, `#5`), table badge spam (`>= 3` rows, `>= 75%` colored status badges, `#6`), `<img>` missing `width`+`height` or `aspect-ratio` (`#7`), decorative emoji in headings (`#10`), non-numeric `.kpi-num` (`#11`), nested `.card`/`.callout` boxes (`#12`), multiple `<h1>` headings (`#13`), and static card-grid sprawl in `doc` pages (`#14`).

4. **Inspect Layer 2 Visual QA Contact Sheet (`--qa`)**
   - Passing `--qa` launches headless Chromium via `scripts/qa_page.mjs` (resolving Playwright from cwd parent `node_modules`, `NODE_PATH`, or global npm root, and falling back to system Chrome/Chromium when bundled browsers are absent) and verifies:
     - Zero uncaught `pageerror` / `console.error`.
     - Zero horizontal overflow at Desktop `1440px` and Mobile `390px` across **both Light and Dark modes**, plus inside non-default tabs and collapsed `<details>` panels.
     - Light ↔ Dark toggle updates `data-theme` and computed background color, with compile-time `data-theme` + synchronous `<head>` script preventing flash of wrong theme (FOWT).
     - WCAG contrast checks on `.sec-num` and `.wf-bar` vs `.wf-track` in Light and Dark modes.
     - Interactive click integrity across every preset, facet, tab, and waterfall row (no wiped button labels).
   - Outputs a 2×2 labelled Contact Sheet PNG (`/tmp/html-doc-qa/<slug>-qa.png`: Desktop Light, Desktop Mid Scroll, Desktop Dark, and Mobile in the page's default mode).
   - **Inspect the PNG before delivery** to confirm visual balance, legible dark-mode contrast, and zero clipping.

## Batch Rebuild

When `tokens.css`, `core.js`, or templates are upgraded, rebuild an entire fragment directory in one command:

```bash
python3 scripts/build_page.py --rebuild-all \
  --src-dir <fragments-dir> \
  --out-dir <output-dir> \
  [--theme-key <custom_storage_key>]
```

## Extending Templates & Components

When a new reusable visual pattern or layout skeleton is needed, follow `docs/EVOLUTION-SOP.md`:

1. Prototype in isolation and strip all hardcoded colors/fonts in favor of `tokens.css` variables.
2. Add `components/<name>.css` (with `@component`, `@summary`, `@triggers`, `@example` header) or `templates/<name>.html`.
3. Refresh `CATALOG.md` so all agents pick up the new block immediately:
   ```bash
   python3 scripts/build_page.py --gen-catalog
   ```
4. Verify with `examples/*.frag.html` and `--qa` before committing.
