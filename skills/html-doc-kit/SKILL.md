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
   - Read `CATALOG.md` in this skill directory to inspect available templates (`doc`, `map`), 10 curated studio visual themes (`editorial-paper`, `swiss-grid`, `obsidian-signal`, `liquid-glass`, `blueprint-cad`, `phosphor-crt`, `ceramic-bento`, `ft-salmon`, `risograph-zine`, `kyoto-washi`, or `default`), and 16 pluggable components (`hero`, `kpi`, `card`, `inspector`, `waterfall`, `filter-bar`, `catalog`, `compare-tray`, `chart`, `flow`, `table`, `tabs`, `code`, `callout`, `details`, `section`).
   - Before modifying a template or interactive component, inspect its migration contract and live entry-point line numbers:
     ```bash
     python3 scripts/build_page.py --list-recipes
     python3 scripts/build_page.py --recipe <id>
     ```

2. **Author (or scaffold) a semantic fragment (`*.frag.html`)**
   - Quick-start with `--init` to generate a `--strict`-ready starter fragment (`doc` or `map`, `en` or `zh-CN`):
     ```bash
     python3 scripts/build_page.py --init <slug>.frag.html --template doc --accent indigo --lang en --title "Page Title"
     ```
   - Put metadata in a leading HTML comment block (`title`, `template`, optional `theme: default | <studio-theme>`, `accent: indigo|emerald|slate`, optional `lang: en|zh-CN`, optional `theme_key`, optional `eyebrow`, optional `uses`).
   - Switch visual direction at compile time with `--theme <slug>` (zero edits to your semantic fragment).
   - `lang` is auto-detected from content if omitted (switches template chrome and `core.js` UI strings automatically between English and Chinese).
   - `theme_key` configures the `localStorage` persistence key (priority: `--theme-key` CLI > `HTML_DOC_THEME_KEY` env > fragment `theme_key` > default `html_doc_theme`).
   - Output semantic body markup only—no `<!DOCTYPE>`, `<html>`, `<head>`, `<body>`, `<style>`, or `<script>`.
   - Add `data-toc-title="Short Label"` on `<section id="...">` elements whose `<h2>` exceeds 16 characters so the sticky sidebar stays compact.
   - **Write for a human reader first (progressive disclosure)**:
     - Lead with plain-language context (what problem is being solved, the core mechanism, and at least one concrete example) before diving into critiques, tables, or collapsed details.
     - Match components to true semantic relationships: use `.flow-row` only for genuine sequential steps, `.grid-2`/`.table-wrap` for parallel points, and `.inspector` only after giving an at-a-glance overview. Keep KPIs optional—never pad filler metrics.
     - **Anti-jargon rule**: If `--strict` reports a density warning, split into shorter sentences/cards or move reference appendices into `<details>`. Never fix a density warning by compressing natural prose into cryptic telegraphic jargon or dropping subjects, definitions, and examples.

3. **Compile & pass Layer 1 Static Quality Gates**
   ```bash
   python3 scripts/build_page.py \
     --in <slug>.frag.html \
     --out <slug>.html \
     --qa
   ```
   - **Hard errors (fail build)**: `<style>`, `<script>`, full document wrapper tags, unknown template/accent/component.
   - **Static density & hygiene linter** (promote to hard errors with `--strict`):
     - Flags external asset URLs (`http://` / `https://` images, iframes, styles) to preserve 100% offline self-containment.
     - Flags hardcoded hex colors or undefined CSS tokens inside inline `<svg>` (use `var(--*)` from `tokens.css` for light/dark parity).
     - Flags dense `<p>`/`<li>` (> 150 chars), dense `.card` (> 340 chars), bloated `<details open>` (> 400 chars), missing `alt` on `<img>`, and long `<h2>` without `data-toc-title`.

4. **Inspect Layer 2 Visual QA Contact Sheet (`--qa`)**
   - Passing `--qa` launches headless Chromium via `scripts/qa_page.mjs` and verifies:
     - Zero uncaught `pageerror` / `console.error`.
     - Zero horizontal overflow at Desktop `1440px` and Mobile `390px`.
     - Light ↔ Dark toggle updates `data-theme` and computed background color.
     - Interactive click integrity across every preset, facet, tab, and waterfall row (no wiped button labels).
   - Outputs a 2×2 labelled Contact Sheet PNG (`/tmp/html-doc-qa/<slug>-qa.png`: Desktop Light, Desktop Mid Scroll, Desktop Dark, Mobile Light).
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
