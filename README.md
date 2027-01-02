# PlatePress

**Compile publications & slide decks. Not design lottery.**

👉 **[Live Showcase Gallery (13 Studio Materials)](https://yudawdev.github.io/platepress/)** · [简体中文](./README.zh-CN.md) · [Theme Roadmap](./docs/THEME-ROADMAP.md) · [Contributing](./CONTRIBUTING.md) · [Changelog](./CHANGELOG.md)

```bash
# Install as an Agent Skill (Claude Code / Codex / Cursor / Antigravity)
npx skills add yudawdev/platepress
```

A deterministic single-file HTML publication & magazine slide-deck compiler, **13 tactile studio themes** with offline-embedded book & display typography, and a 2-layer visual & interactive QA gate for AI coding agents. Write compact Extended Markdown (`*.md`) or semantic fragments (`*.frag.html`); compile into zero-dependency, self-contained single-file HTML with verified Light/Dark modes and responsive layouts.

![PlatePress — 13 Bespoke Studio Materials & 16:10 Magazine Slide Decks](./assets/themes-10-gallery.png)

---

## Why PlatePress

AI coding agents are great at structuring technical content, but terrible at maintaining visual discipline—and burn thousands of expensive output tokens—when handed a blank `<style>` tag. PlatePress takes away unconstrained CSS freedom and replaces it with a deterministic compiler, **3 layout templates** (`doc`, `map`, and tactile `16:10` magazine slide `deck`), **13 zero-overlap studio themes** across **4 spatial skeletons** (with tree-shaken `DM Sans`, `Newsreader`, `Instrument Serif`, `Space Grotesk`, and `Space Mono` WOFF2 fonts), **19 active semantic & tactile components** (linked book marginalia, poster grids, receipt cost calculators, stepped hardware parameter dials, Cold/Warm chronometers, live swatch lookbooks), a **zero-dependency Extended Markdown front-end** (`*.md` → HTML), and an automated visual QA gate.

| Approach | Visual Consistency | Token Footprint | Mobile & Dark Mode | Output |
| :--- | :--- | :--- | :--- | :--- |
| **Raw AI HTML / Slides** | Design lottery — purple gradients, bloated cards, wall-of-text prose | `4,500–8,000` output tokens + multi-turn layout repair loops | Frequently overflows on mobile; broken dark mode | Unpredictable one-off HTML |
| **Static Templates** | Fixed layout, hard to adapt to RFCs, keynotes, or interactive maps | Rigid boilerplate copying | Manual CSS edits quickly break responsiveness | Rigid boilerplate |
| **PlatePress** | **Deterministic compiler** — **3 templates** (`doc` / `map` / `deck`), **13 studio themes**, **19 active components**, strict lint | **Progressive `--catalog --genre` slicing (`−73%` input)** + **`*.md` front-end (`~500` output tok)** | **2-layer QA gate** — DOM lint + 4-panel per-slide visual, contrast & E2E audit | **100% offline single-file HTML** |

---

## 30-Second Quickstart

Zero runtime dependencies. Requires Python 3.9+ (Playwright is optional and only needed for `--qa`).

### Option A · Use as an Agent Skill (Claude Code / Codex / Cursor / Antigravity)

Install the self-contained skill once, then ask your coding agent directly in natural language (the skill slices only the genre components it needs via `--catalog --genre`—no full catalog dump):

```bash
npx skills add yudawdev/platepress
```

Then prompt your agent inside any workspace:

> *"Turn `docs/rfc.md` into a standalone `swiss-grid` magazine slide deck (`--genre deck`) with `platepress` and verify with `--strict --qa`."*

### Option B · Compile Extended Markdown (`*.md`) or Semantic Fragments (`*.frag.html`)

Clone the repository (or point to `<SKILL_DIR>/scripts/build_page.py` if already installed via `npx skills add`):

```bash
git clone https://github.com/yudawdev/platepress.git
cd platepress

# 1a. Scaffold a token-lean Markdown slide deck (or essay | spec | ledger | briefing | runbook | atlas)
python3 scripts/build_page.py --init /tmp/keynote.md --genre deck
python3 scripts/build_page.py --in /tmp/keynote.md --out /tmp/keynote.html --theme-switcher --strict

# 1b. Or scaffold a semantic HTML fragment for full custom grid control
python3 scripts/build_page.py --init /tmp/my-spec.frag.html --genre spec
python3 scripts/build_page.py --in /tmp/my-spec.frag.html --out /tmp/my-spec.html --theme swiss-grid --strict

# 2. Inspect only the component snippets needed for a genre (<3.5 KB context slice for AI agents)
python3 scripts/build_page.py --catalog --genre deck

# 3. Optional: run headless 4-panel visual, per-slide overflow & interactive click QA
python3 scripts/build_page.py \
  --in /tmp/keynote.md \
  --out /tmp/keynote.html \
  --theme swiss-grid \
  --strict --qa
```

### Option C · Zero-Clone CLI (`uvx` / `npx`) & GitHub Action

```bash
# Run directly from GitHub with zero clone & zero runtime deps
uvx --from git+https://github.com/yudawdev/platepress platepress --in docs/keynote.md --out docs/keynote.html --theme swiss-grid --strict
npx --yes github:yudawdev/platepress --in docs/keynote.md --out docs/keynote.html --theme obsidian-signal --strict

# Or from PyPI / npm registries
uvx platepress --in docs/keynote.md --out docs/keynote.html --theme editorial-paper --strict
npx platepress --in docs/keynote.md --out docs/keynote.html --theme obsidian-signal --strict
```

```yaml
# Inside .github/workflows/docs.yml
- uses: yudawdev/platepress@v0
  with:
    src_dir: docs/fragments
    out_dir: docs-site
    theme_switcher: "true"
    strict: "true"
    qa: "true"
```

Every compiled `.html` file tree-shakes and inlines only the component CSS, subsetted OFL WOFF2 body & display fonts (`11–22 KB` per face; pass `--no-fonts` for pure system fallbacks), and modular `core.js` features detected in its fragment—no external CDN requests, no build toolchains, works offline in any browser with zero flash of wrong theme (FOWT). (`--theme-switcher` is opt-in and adds `0` bytes when omitted.)

---

## 13 Curated Studio Themes & Bespoke Genre Editions (`--theme`)

Every theme defines a distinct **continuous stationery/folio material, spatial skeleton, offline typography pairing, and bespoke showcase work** (never a cookie-cutter template swap), supports both Light and Dark modes, and passes `0px` mobile overflow QA. See [docs/THEME-ROADMAP.md](./docs/THEME-ROADMAP.md) for the next 9 curated candidates.

| # | Theme Slug | Default | Material & Spatial Identity | Bespoke Genre Edition |
| :---: | :--- | :---: | :--- | :--- |
| 01 | `editorial-paper` | `light` | Archival cotton folio (`monograph`), Instrument Serif & Newsreader, terracotta ink | [*On Small, Durable Compilers*](https://yudawdev.github.io/platepress/themes/editorial-paper.html) |
| 02 | `swiss-grid` | `light` | Braun specification plate (`poster`), 4px vermilion crown, stepped parameter dial | [*TP-07 Tensor Serving Datasheet*](https://yudawdev.github.io/platepress/themes/swiss-grid.html) |
| 03 | `obsidian-signal` | `dark` | Obsidian graphite studio (`folio`), mint horizon, binary wire-delta ledger | [*Zero-Latency Delta Sync v2.4*](https://yudawdev.github.io/platepress/themes/obsidian-signal.html) |
| 04 | `liquid-glass` | `dark` | Smoked refractive glass (`folio`), 90 Hz stereo GPU & ray-bounce simulator | [*90 Hz Spatial Audio & Shader Studio*](https://yudawdev.github.io/platepress/themes/liquid-glass.html) |
| 05 | `blueprint-cad` | `dark` | Prussian cyanotype vellum (`poster`), inline SVG `io_uring` storage schematic | [*DWG-204 Zero-Copy Storage Engine*](https://yudawdev.github.io/platepress/themes/blueprint-cad.html) |
| 06 | `phosphor-crt` | `dark` | Amber P3 operator terminal (`slip`), 3-phase copyable socket triage commands | [*Socket Leak Triage Runbook*](https://yudawdev.github.io/platepress/themes/phosphor-crt.html) |
| 07 | `ceramic-bento` | `light` | Bead-blasted alabaster (`map`), rig presets, memory facets & compare drawer | [*Local Model & Workstation Atlas*](https://yudawdev.github.io/platepress/themes/ceramic-bento.html) |
| 08 | `ft-salmon` | `light` | Financial Times bisque broadsheet (`monograph`), donut + bar capex charts | [*Where AI Capex Actually Flows*](https://yudawdev.github.io/platepress/themes/ft-salmon.html) |
| 09 | `risograph-zine` | `light` | Two-drum uncoated soy-ink zine (`monograph`), local-first maker manifesto | [*The Weekend Local-First Zine*](https://yudawdev.github.io/platepress/themes/risograph-zine.html) |
| 10 | `kyoto-washi` | `light` | Hand-laid Echizen washi (`monograph`), Hanko seal `印`, quiet craft essay | [*Designing with Emptiness*](https://yudawdev.github.io/platepress/themes/kyoto-washi.html) |
| 11 | `monochrome-vogue` | `light` | Pure ink-on-rag gallery book (`monograph`), curatorial floor plan & scale study | [*Exhibition N° 09 — Form Follows Contrast*](https://yudawdev.github.io/platepress/themes/monochrome-vogue.html) |
| 12 | `thermal-receipt` | `light` | Narrow 740px serrated slip (`slip`), 1x / 100x / Cached billing calculator | [*Autonomous Refactor Cost Slip*](https://yudawdev.github.io/platepress/themes/thermal-receipt.html) |
| 13 | `nasa-telemetry` | `dark` | Mission-control slate (`poster`), 25 Hz Nominal ↔ Bus-B Failover chronometer | [*FLT-08 Guidance & Failover Trace*](https://yudawdev.github.io/platepress/themes/nasa-telemetry.html) |

*(Omit `--theme` to use the frameless `default` editorial baseline with `--accent cobalt | indigo | emerald | slate`.)*

---

## Catching AI Slop Before You Ship

PlatePress enforces quality through a **2-layer gate**:

1. **Layer 1 — DOM-Accurate Static Lint (`--check` / `--strict` / `--json`)**: Emits `[L<line>:<col>]` diagnostics (and structured JSON via `--check --json`), ignoring comments and escaped `<pre>` code. Hard-blocks inline `<style>`/`<script>`, full HTML shells, `on*` handlers, and `javascript:`/`vbscript:` link schemes; enforces visual ink-unit density limits (Latin=1, CJK=2), offline self-containment, theme-aware `<svg>` tokens, deprecated `.inspector` bans, and Anti-AI-Slop rules `#1–#14` (colored left borders, nested modals, KPI bloat, badge spam, missing `<img>` dims, emoji headings, non-numeric KPIs, nested cards, multiple `<h1>` tags, and static `doc` card sprawl).
2. **Layer 2 — Headless Visual & Interactive QA (`--qa`)**: Renders the compiled page across **Desktop (1440px) × Mobile (390px) × Light/Dark**, checks WCAG contrast on `.sec-num` and `.wf-bar`, checks overflow inside non-default tabs, collapsed `<details>` panels, and every `deck` slide, clicks interactive controls to assert zero JS errors and zero wiped labels, asserts horizontal overflow stays within subpixel tolerance (`≤2px`, `0px` across all showcase pages), and stitches a 4-panel Contact Sheet.

| Regression Fixture — Caught by QA (`FAIL`) | Compiled Equivalent — Verified (`PASS`) |
| :---: | :---: |
| ![QA Fail Before](./assets/qa-fail-before.png) | ![QA Pass After](./assets/qa-pass-after.png) |
| **FAIL (fixture `10-mobile-overflow-slop.html`):** `+413px` mobile overflow & broken dark toggle | **PASS (compiled `10-mobile-overflow-fixed`):** `0px` mobile overflow & verified Light/Dark |

Run the built-in regression suite (failure fixtures + de-slop/security/parser/tree-shaking tests + showcase strict checks + catalog/skill drift checks):

```bash
python3 tests/run_fixtures.py
# Or include headless visual QA checks:
python3 tests/run_fixtures.py --with-qa
```

---

## Showcase Gallery

All 5 flagship pages (including the `16:10` Magazine Slide Deck) and all 13 bespoke studio theme editions in `docs-site/` are compiled directly from `examples/showcase/` and verified across 72 viewport/theme states with `--strict --qa`.

| Document | Compiled File | Theme & Bespoke Highlights |
| :--- | :--- | :--- |
| **Showcase Hub & Live Paper Lookbook** | [index.html](https://yudawdev.github.io/platepress/) | `obsidian-signal` · 2×2 flagship poster grid, live 13-swatch `.specimen-box` lookbook & `tabs-line` quickstart |
| **Presentations Without PowerPoint** | [compiler-architecture-deck.html](https://yudawdev.github.io/platepress/compiler-architecture-deck.html) | `deck` + `swiss-grid` · `16:10` 6-slide magazine stage, `G` storyboard grid, live on-slide `.receipt-ledger` & `.tactile-dial`, `N` notes |
| **The 2026 Open-Source AI Stack** | [open-source-ai-stack.html](https://yudawdev.github.io/platepress/open-source-ai-stack.html) | `map` + `ceramic-bento` · Gliding workflow presets, multi-facet filters, side-by-side compare tray |
| **The Anatomy of an AI Coding Agent** | [coding-agent-anatomy.html](https://yudawdev.github.io/platepress/coding-agent-anatomy.html) | `doc` (`monograph`) + `editorial-paper` · Linked marginalia `.ed-sidenote`, prose-linked token chart, guardrails `matrix` |
| **What Happens When You Type google.com?** | [how-the-web-works.html](https://yudawdev.github.io/platepress/how-the-web-works.html) | `doc` (`folio`) + `obsidian-signal` · Cold/Warm morphing **chronometer `waterfall`**, `▶ Trace` sweep, 12-col `.ed-poster` |

<details>
<summary>View 4-panel visual QA sheets for all three flagships</summary>

| Open-Source AI Stack (`ceramic-bento`) | Coding Agent (`editorial-paper`) | Browser Waterfall (`obsidian-signal`) |
| :---: | :---: | :---: |
| ![Stack QA](./assets/showcase-stack-qa.png) | ![Agent QA](./assets/showcase-agent-qa.png) | ![Browser QA](./assets/showcase-web-qa.png) |

</details>

---

## Use with Claude Code & Cursor

This repository ships ready-to-use plugin manifests and an agent skill workflow out of the box:

- **Plugin manifests**: `.claude-plugin/plugin.json` (Claude Code) and `.cursor-plugin/plugin.json` (Cursor) are included at the repository root.
- **Agent skill**: `skills/platepress/` contains:
  - [`SKILL.md`](./skills/platepress/SKILL.md) — token-disciplined instructions for picking a genre (`--catalog --genre <genre>`), authoring Extended Markdown (`*.md`) or semantic fragments, running `--strict`, and inspecting `--qa` Contact Sheets.
  - [`CATALOG.md`](./skills/platepress/CATALOG.md) — auto-generated catalog of 3 templates (`doc`, `map`, `deck`), 13 studio themes, 19 active components (+ 1 deprecated legacy), and 5 migration recipes (`python3 scripts/build_page.py --gen-catalog`).

When installed as a plugin or skill, your AI coding agent slices only the genre components it needs, compiles Extended Markdown or semantic HTML with your chosen `--theme`, runs `--strict` lint, and verifies the 4-panel visual QA output before handing you the final HTML.

---

## Configurable Theme Sync & i18n

- **Theme persistence key**: By default, Light/Dark preference is stored in `localStorage` under `platepress_theme`. Override it per build or per environment so multiple pages share or isolate their theme toggle:
  ```bash
  python3 scripts/build_page.py --in doc.frag.html --out doc.html --theme-key my_docs_theme
  # Or via environment variable:
  PLATEPRESS_THEME_KEY=my_docs_theme python3 scripts/build_page.py --in doc.frag.html --out doc.html
  ```
- **Document language (`--lang`)**: Auto-detected from fragment content by default, or explicitly pinned to `en` or `zh-CN` (controls `<html lang="...">` and built-in UI strings):
  ```bash
  python3 scripts/build_page.py --in doc.frag.html --out doc.html --lang en
  python3 scripts/build_page.py --in doc.frag.html --out doc.html --lang zh-CN
  ```

---

## Intentional Non-Goals

PlatePress stays small and predictable by saying no to scope creep:

- **No open theme marketplace / CSS bloat** — 13 curated, zero-overlap studio themes compiled cleanly via `--theme`, rather than arbitrary user CSS or endless knob-twiddling.
- **No WYSIWYG editor** — Sources are plain Extended Markdown (`*.md`) or semantic HTML (`*.frag.html`) authored by humans or AI coding agents and versioned in Git.
- **No `.pptx` / `.docx` binary export dependencies** — Built exclusively for crisp, interactive, single-file web documents and presentations (with clean `@media print` vector PDF handout support).

---

## License

MIT — see [LICENSE](./LICENSE).
