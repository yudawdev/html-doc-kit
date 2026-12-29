# HTML Doc Kit

**Compile documents. Not design lottery.**

👉 **[Live Showcase Gallery (10 Themes)](https://yudawdev.github.io/html-doc-kit/)** · [简体中文](./README.zh-CN.md) · [Theme Roadmap](./docs/THEME-ROADMAP.md) · [Contributing](./CONTRIBUTING.md) · [Changelog](./CHANGELOG.md)

```bash
# Install as an Agent Skill (Claude Code / Codex / Cursor / Antigravity)
npx skills add yudawdev/html-doc-kit
```

A deterministic HTML document compiler, **10 curated studio themes**, and a 2-layer visual & interactive QA gate for AI coding agents. Write clean semantic fragments; compile into zero-dependency, self-contained single-file HTML with verified Light/Dark modes and responsive layouts.

![10 Curated Studio Themes Gallery](./assets/themes-10-gallery.png)

---

## Why HTML Doc Kit

AI coding agents are great at structuring technical content, but terrible at maintaining visual discipline when handed a blank `<style>` tag. HTML Doc Kit takes away unconstrained CSS freedom and replaces it with a compiler, **10 zero-overlap studio themes**, **16 active semantic components** (anchored on frameless editorial reading), and an automated visual QA gate.

| Approach | Visual Consistency | Mobile & Dark Mode | Output |
| :--- | :--- | :--- | :--- |
| **Raw AI HTML** | Design lottery — purple gradients, bloated cards, wall-of-text prose | Frequently overflows on mobile; broken or missing dark mode | Unpredictable one-off HTML |
| **Static Templates** | Fixed layout, hard to adapt to RFCs, postmortems, or interactive maps | Manual CSS edits quickly break responsiveness | Rigid boilerplate |
| **HTML Doc Kit** | **Deterministic compiler** — 2 templates, **10 studio themes**, **16 active components**, strict lint | **2-layer QA gate** — static lint + 4-panel headless visual & functional E2E audit | **Self-contained ~86–101 KB single-file HTML** |

---

## 30-Second Quickstart

Zero runtime dependencies. Requires Python 3.9+ (Playwright is optional and only needed for `--qa`).

### Option A · Use as an Agent Skill (Claude Code / Codex / Cursor / Antigravity)

Install the self-contained skill once, then ask your coding agent directly in natural language (the skill resolves its own bundled `scripts/build_page.py` automatically—no manual CLI needed):

```bash
npx skills add yudawdev/html-doc-kit
```

Then prompt your agent inside any workspace:

> *"Turn `docs/rfc.md` into a standalone HTML page with `html-doc-kit` (`obsidian-signal` theme) and verify with `--strict --qa`."*

### Option B · Run the Standalone CLI Directly

Clone the repository (or point to `<SKILL_DIR>/scripts/build_page.py` if already installed via `npx skills add`):

```bash
git clone https://github.com/yudawdev/html-doc-kit.git
cd html-doc-kit

# 1. Scaffold a clean starter fragment that passes --strict
python3 scripts/build_page.py --init /tmp/my-rfc.frag.html

# 2. Compile with any of the 10 curated studio themes + strict lint
python3 scripts/build_page.py \
  --in /tmp/my-rfc.frag.html \
  --out /tmp/my-rfc.html \
  --theme obsidian-signal \
  --strict

# 3. Switch visual identity instantly — zero edits to your fragment
python3 scripts/build_page.py \
  --in /tmp/my-rfc.frag.html \
  --out /tmp/my-rfc-paper.html \
  --theme editorial-paper \
  --strict

# Optional: run headless 4-panel visual & interactive click QA
python3 scripts/build_page.py \
  --in /tmp/my-rfc.frag.html \
  --out /tmp/my-rfc.html \
  --theme blueprint-cad \
  --strict --qa
```

Every compiled `.html` file inlines only the component CSS detected in its fragment plus the shared zero-dependency `core.js` runtime—no external CDN requests, no build toolchains, works offline in any browser.

---

## 10 Curated Studio Themes (`--theme`)

Every theme defines a distinct **material, typography, and layout rhythm** (never a lazy accent-color swap), supports both Light and Dark modes, and passes `0px` mobile overflow QA. See [docs/THEME-ROADMAP.md](./docs/THEME-ROADMAP.md) for the next 12 curated candidates.

| # | Theme Slug | Default | Visual Identity | Live Demo (Same Fragment) |
| :---: | :--- | :---: | :--- | :---: |
| 01 | `editorial-paper` | `light` | Archival cotton paper, serif display headlines, vermilion italic accent | [Live Demo](https://yudawdev.github.io/html-doc-kit/themes/editorial-paper.html) |
| 02 | `swiss-grid` | `light` | Exposed 2px structural gridlines, zero radius, safety orange numerals | [Live Demo](https://yudawdev.github.io/html-doc-kit/themes/swiss-grid.html) |
| 03 | `obsidian-signal` | `dark` | Pitch obsidian graphite, mint spotlight, italic serif emphasis | [Live Demo](https://yudawdev.github.io/html-doc-kit/themes/obsidian-signal.html) |
| 04 | `liquid-glass` | `dark` | Diffused aurora mesh, 28px frosted refractive slabs, specular edges | [Live Demo](https://yudawdev.github.io/html-doc-kit/themes/liquid-glass.html) |
| 05 | `blueprint-cad` | `dark` | Prussian blueprint navy, dual-scale CAD millimeter grid, crosshairs | [Live Demo](https://yudawdev.github.io/html-doc-kit/themes/blueprint-cad.html) |
| 06 | `phosphor-crt` | `dark` | Amber phosphor engineering console, scanlines, green-bar light mode | [Live Demo](https://yudawdev.github.io/html-doc-kit/themes/phosphor-crt.html) |
| 07 | `ceramic-bento` | `light` | Alabaster pearl & titanium matte, 22px soft-depth rounded tiles | [Live Demo](https://yudawdev.github.io/html-doc-kit/themes/ceramic-bento.html) |
| 08 | `ft-salmon` | `light` | Financial Times salmon paper, claret & oxford teal ledger semantics | [Live Demo](https://yudawdev.github.io/html-doc-kit/themes/ft-salmon.html) |
| 09 | `risograph-zine` | `light` | Uncoated print stock, cobalt & coral dual ink, hard offset shadows | [Live Demo](https://yudawdev.github.io/html-doc-kit/themes/risograph-zine.html) |
| 10 | `kyoto-washi` | `light` | Washi paper & sumi ink, vermilion seal, kintsugi gold dark mode | [Live Demo](https://yudawdev.github.io/html-doc-kit/themes/kyoto-washi.html) |

*(Omit `--theme` to use the minimal `default` editorial baseline with `--accent indigo | emerald | slate`.)*

---

## Catching AI Slop Before You Ship

HTML Doc Kit enforces quality through a **2-layer gate**:

1. **Layer 1 — Static Lint (`--check` / `--strict`)**: Blocks inline `<style>` / `<script>`, full HTML shells, unknown components/themes, walls of text & bloated table cells (using visual ink units: Latin=1, CJK=2), bloated cards, external CDN assets, raw AI purple hex codes, deprecated click-through `.inspector` steppers (preferring flat `.ed-rows`), and stereotypical AI UI slop (decorative inline `border-left` stripes, nested modals, bloated KPI strips, all-row colored status badge spam, and `<img>` tags without reserved dimensions).
2. **Layer 2 — Headless Visual & Interactive QA (`--qa`)**: Renders the compiled page across **Desktop (1440px) × Mobile (390px) × Light/Dark**, clicks every preset/facet/tab/inspector/waterfall control to assert zero JS errors, zero wiped labels, zero unexpected scroll jumps, and mobile active-item visibility, asserts horizontal overflow stays within subpixel tolerance (`≤2px`, `0px` across all showcase pages), and stitches a 4-panel Contact Sheet for instant human sign-off (`[data-row-links]` click/keyboard/protocol-guard E2E is verified by `tests/run_fixtures.py --with-qa`).

| Regression Fixture — Caught by QA (`FAIL`) | Compiled Equivalent — Verified (`PASS`) |
| :---: | :---: |
| ![QA Fail Before](./assets/qa-fail-before.png) | ![QA Pass After](./assets/qa-pass-after.png) |
| **FAIL (fixture `10-mobile-overflow-slop.html`):** `+413px` mobile overflow & broken dark toggle | **PASS (compiled `10-mobile-overflow-fixed`):** `0px` mobile overflow & verified Light/Dark |

Run the built-in regression suite (11 failure fixtures + anti-slop edge cases + showcase strict checks + catalog drift check):

```bash
python3 tests/run_fixtures.py
# Or include headless visual QA checks:
python3 tests/run_fixtures.py --with-qa
```

---

## Showcase Gallery

All flagship pages and all 10 themed variants in `docs-site/` are compiled directly from `examples/showcase/*.frag.html` and verified with `--strict --qa`.

| Document | Compiled File | Size | Theme & Component Highlights |
| :--- | :--- | :---: | :--- |
| **Showcase Hub & 10-Theme Index** | [index.html](https://yudawdev.github.io/html-doc-kit/) | 87.4 KB | `obsidian-signal` · Frameless `ed-rows`, clickable 10-theme matrix & `tabs-line` quickstart |
| **The 2026 Open-Source AI Stack** | [open-source-ai-stack.html](https://yudawdev.github.io/html-doc-kit/open-source-ai-stack.html) | 101.0 KB | `map` + `ceramic-bento` · Presets, multi-facet filters, side-by-side compare tray |
| **The Anatomy of an AI Coding Agent** | [coding-agent-anatomy.html](https://yudawdev.github.io/html-doc-kit/coding-agent-anatomy.html) | 92.7 KB | `doc` + `editorial-paper` · Flat `ed-rows` ledger, guardrails `matrix`, incremental token chart |
| **What Happens When You Type google.com?** | [how-the-web-works.html](https://yudawdev.github.io/html-doc-kit/how-the-web-works.html) | 86.7 KB | `doc` + `obsidian-signal` · Interactive **`waterfall`**, flat `ed-rows`, warm-vs-cold takeaways |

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
- **Agent skill**: `skills/html-doc-kit/` contains:
  - [`SKILL.md`](./skills/html-doc-kit/SKILL.md) — step-by-step instructions for picking a template & studio theme, drafting semantic fragments, running `--strict`, and inspecting `--qa` Contact Sheets.
  - [`CATALOG.md`](./skills/html-doc-kit/CATALOG.md) — auto-generated catalog of 2 templates, 10 studio themes, 16 active components (+ 1 deprecated legacy), and 4 migration recipes (`python3 scripts/build_page.py --gen-catalog`).

When installed as a plugin or skill, your AI coding agent automatically drafts semantic fragments instead of raw CSS, compiles with your chosen `--theme`, runs `--strict` lint, and verifies the 4-panel visual QA output before handing you the final HTML.

---

## Configurable Theme Sync & i18n

- **Theme persistence key**: By default, Light/Dark preference is stored in `localStorage` under `html_doc_theme`. Override it per build or per environment so multiple pages share or isolate their theme toggle:
  ```bash
  python3 scripts/build_page.py --in doc.frag.html --out doc.html --theme-key my_docs_theme
  # Or via environment variable:
  HTML_DOC_THEME_KEY=my_docs_theme python3 scripts/build_page.py --in doc.frag.html --out doc.html
  ```
- **Document language (`--lang`)**: Auto-detected from fragment content by default, or explicitly pinned to `en` or `zh-CN` (controls `<html lang="...">` and built-in UI strings):
  ```bash
  python3 scripts/build_page.py --in doc.frag.html --out doc.html --lang en
  python3 scripts/build_page.py --in doc.frag.html --out doc.html --lang zh-CN
  ```

---

## Intentional Non-Goals (v0.2)

HTML Doc Kit stays small and predictable by saying no to scope creep:

- **No open theme marketplace / CSS bloat** — 10 curated, zero-overlap studio themes compiled cleanly via `--theme`, rather than arbitrary user CSS or endless knob-twiddling.
- **No WYSIWYG editor** — Fragments are plain semantic HTML authored by humans or AI coding agents and versioned in Git.
- **No PDF / PPT / DOCX export hell** — Built exclusively for crisp, interactive, single-file web documents.

---

## License

MIT — see [LICENSE](./LICENSE).
