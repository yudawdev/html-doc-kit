---
name: platepress
description: >
  PlatePress — token-lean deterministic HTML publication & slide-deck compiler:
  pick a genre (essay / spec / ledger / briefing / runbook / atlas / deck),
  author compact Extended Markdown (*.md) or semantic HTML (*.frag.html) with
  zero hand-written CSS or JS, enforce strict density & anti-AI-slop lint, run
  4-panel visual QA, and compile into a 100% offline single-file HTML. Use
  whenever turning an RFC, report, cost audit, architecture spec, runbook, tool
  directory, or presentation slide deck into a standalone HTML artifact.
---

# PlatePress — Genre-Matched Standalone HTML & Slide Deck Compiler

> **Core rule**: Never write `<style>` blocks, inline `<script>` tags, or full `<html>`/`<body>` wrappers. Author either **compact Extended Markdown (`*.md`)** or **semantic HTML (`*.frag.html`)**, and let `<SKILL_DIR>/scripts/build_page.py` assemble, tree-shake, lint, and verify the standalone single-file `.html` (Python 3.9+ stdlib only; Playwright optional for `--qa`). Never read compiled `.html` outputs into LLM context—edit only source `*.md` / `*.frag.html` and inspect `--check --json` coordinates.

## 4-Step Token-Lean Workflow

### 1. Pick a Genre & Load Only Its Sliced Snippets (Do NOT read full `CATALOG.md` unless needed)
Match the user's content to a genre so every artifact gets a bespoke spatial skeleton and tactile instrument instead of a cookie-cutter layout:

| `--genre` | Template & Skeleton | Recommended `--theme` | Signature Layout & Interactive Centerpiece |
| :--- | :--- | :--- | :--- |
| `essay` | `doc` (`monograph`) | `editorial-paper`, `kyoto-washi`, `monochrome-vogue`, `risograph-zine` | `.ed-spread` + `.dropcap` + linked `.ed-sidenote` (`[^1]`) + `.ed-rows` / `.step-list` (omit charts/waterfalls unless measuring real spans) |
| `spec` | `doc` (`poster`) | `swiss-grid`, `blueprint-cad`, `liquid-glass` | `.tactile-dial` stepped parameter simulator (`[data-dial]`) or token `<svg>` `.diagram-card` + `.ed-poster` + `.flow-row` |
| `ledger` | `doc` (`slip`/`folio`) | `thermal-receipt`, `obsidian-signal` | `.receipt-ledger` (`[data-ledger]`) dotted-leader batch/cache/delta calculator + `.ed-rows` + `<details>` |
| `briefing` | `doc` (`monograph`) | `ft-salmon`, `editorial-paper` | `.grid-2` pairing `[data-chart="donut"]` + `[data-chart="bar"]` (or `[data-chart-focus]` `hbar`) + `.table-wrap.matrix` |
| `runbook` | `doc` (`slip`) | `phosphor-crt`, `obsidian-signal` | `.tabs-box.tabs-line` 3-phase copyable `.code-box` commands + `.receipt-ledger` quota delta + `.callout[data-tone="danger"]` |
| `atlas` | `map` (`folio`) | `ceramic-bento`, `obsidian-signal` | `.filter-bar` gliding presets & facets + `.catalog-grid` + `[data-compare-tray]` |
| `deck` | `deck` (`16:10` stage) | `obsidian-signal`, `swiss-grid`, `kyoto-washi`, `monochrome-vogue` | Single-file magazine slide deck (`<section id="s1" data-toc-title="...">` per slide; `←/→/Space`, `G` storyboard grid, live instruments) |

Fetch **only** the 3–6 component snippets for your chosen genre (~700 tokens vs. 5,000 tokens for full `CATALOG.md`):
```bash
python3 <SKILL_DIR>/scripts/build_page.py --catalog --genre <genre>
# Or fetch specific component snippet(s) on demand (e.g. waterfall, specimen, card):
python3 <SKILL_DIR>/scripts/build_page.py --snippet waterfall,callout
```

### 2. Scaffold & Author (`*.md` for lowest token cost, or `*.frag.html` for custom grids)
- **Option A — Extended Markdown (`*.md`, ~50% fewer output tokens)**:
  ```bash
  python3 <SKILL_DIR>/scripts/build_page.py --init <slug>.md --genre <genre> --title "Title"
  ```
  - Frontmatter (`--- ... ---`): `title`, `short_title`, `template: doc|map|deck`, `theme`, `accent: cobalt|indigo|emerald|slate`, `lang: en|zh-CN|ja|ko`, `layout: auto|folio|monograph|poster|slip`, `eyebrow`, `colophon: 6.2 ms | Compile ; 0 | Runtime deps`.
  - `# Heading *Italic*` + `> Subtitle` renders `.hero` (in `template: deck`, `#` is Slide 01 and each `## 02 Title [Short Label] // Right note` opens a new slide `<section>`).
  - Inline `[^1]` + `[^1]: NOTE 01 · TAG | Margin note` auto-builds bidirectional `.ed-spread` + `.ed-sidenote`!
  - Fenced tactile blocks: ```` ```ledger ````, ```` ```dial ````, ```` ```chart ````, ```` ```rows ````, ```` ```poster ````, ```` ```steps ````, ```` ```flow ````, pipe tables (`| A | B |` → `.matrix`), `> [!WARN] Title`, `:::details Summary ... :::`, and ```` ```bash ````.
- **Option B — Semantic HTML Fragment (`*.frag.html`)**:
  ```bash
  python3 <SKILL_DIR>/scripts/build_page.py --init <slug>.frag.html --genre <genre> --title "Title"
  ```
  - Leading `<!-- key: value -->` metadata comment + semantic body HTML only. Add `data-toc-title="Short Label"` whenever `<h2>` > 16 chars.

### 3. Editorial & Anti-AI-Slop Rules (Enforced by `--strict`)
- **Reading-first & density budget** (Latin char = 1 ink unit, CJK hanzi = 2 units): `<p>`/`<li>`/`.ed-row-body` ≤ 150 units (~75 hanzi), `<td>` ≤ 110 units (~55 hanzi), `.card` ≤ 340 units (~170 hanzi), `<details open>` ≤ 400 chars. Say each fact once; split dense prose into crisp beats rather than cryptic jargon.
- **Semantic layout discipline**: Never use deprecated `.inspector` steppers or `> 6` static `.card` boxes in `doc` (`#14`); use `.ed-rows` for parallel points, `.table-wrap.matrix` for boundaries, `.tabs-line` only for ≤ 3 homogeneous switch cases. Never force `.waterfall-box` onto pages without real time-axis spans.
- **14 Anti-Slop & Security invariants**: Zero `<style>`/`<script>`/`on*`/`javascript:` URLs; `#1` no inline colored `border-left`; `#3` no nested modals; `#5` ≤ 4 `.kpi` per `.kpi-row` and ≤ 2 `.kpi-row` per page (no duplicate cross-section KPIs); `#6` table status badges for exceptions only (< 75% colored rows); `#7` explicit `width`+`height` or `aspect-ratio` + `alt` on `<img>`; `#8` `data-row-links` on clickable nav tables; `#10` zero emojis in headings/titles; `#11` numeric digits required in `.kpi-num`; `#12` no nested `.card`/`.callout`; `#13` single `<h1>` per page; offline-only assets and known CSS `var(--*)` tokens inside `<svg>`.

### 4. Compile, Self-Repair via `--json`, and Visually Audit (`--qa`)
```bash
python3 <SKILL_DIR>/scripts/build_page.py \
  --in <slug>.md \
  --out <slug>.html \
  --theme <studio-theme> \
  --strict --qa
```
- Pass `--theme-switcher` when a topbar 13-theme Studio Swatch Palette (`T` shortcut) is desired; pass `--no-fonts` to omit offline WOFF2 subsets.
- If `--strict` reports warnings, run `--check --strict --json` for exact `[L<line>:<col>]` `occurrences` and fix in one pass.
- `--qa` verifies Desktop `1440px` & Mobile `390px` across Light & Dark modes (including all tabs, `<details>`, and all `deck` slides), checks WCAG contrast, and writes `/tmp/html-doc-qa/<slug>-qa.png` — **inspect the PNG before delivery**.
