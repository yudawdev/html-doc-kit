# HTML Doc Kit

**Compile documents. Not design lottery.**

[简体中文](./README.zh-CN.md) · [Showcase Gallery](./docs-site/index.html) · [Contributing](./CONTRIBUTING.md) · [Changelog](./CHANGELOG.md)

A deterministic HTML document compiler and 2-layer visual QA gate for AI coding agents. Write clean semantic fragments; compile into zero-dependency, self-contained single-file HTML with verified Light/Dark themes and responsive layouts.

![4-Panel Visual QA Contact Sheet](./assets/showcase-stack-qa.png)

---

## Why HTML Doc Kit

AI coding agents are great at structuring technical content, but terrible at maintaining visual discipline when handed a blank `<style>` tag. HTML Doc Kit takes away unconstrained CSS freedom and replaces it with a compiler, a curated component library, and an automated visual QA gate.

| Approach | Visual Consistency | Mobile & Dark Mode | Output |
| :--- | :--- | :--- | :--- |
| **Raw AI HTML** | Design lottery — purple gradients, bloated cards, wall-of-text prose | Frequently overflows on mobile; broken or missing dark mode | Unpredictable one-off HTML |
| **Static Templates** | Fixed layout, hard to adapt to RFCs, postmortems, or interactive maps | Manual CSS edits quickly break responsiveness | Rigid boilerplate |
| **HTML Doc Kit** | **Deterministic compiler** — 2 templates, 15 semantic components, strict lint | **2-layer QA gate** — static lint + 4-panel headless visual audit | **Self-contained ~60–80 KB single-file HTML** |

---

## 30-Second Quickstart

Zero runtime dependencies. Requires Python 3.9+ (Playwright is optional and only needed for `--qa`).

```bash
# 1. Scaffold a clean starter fragment that passes --strict
python3 scripts/build_page.py --init /tmp/my-rfc.frag.html

# 2. Compile into a self-contained single-file HTML with strict lint
python3 scripts/build_page.py --in /tmp/my-rfc.frag.html --out /tmp/my-rfc.html --strict

# Optional: run headless 4-panel visual QA (Desktop/Mobile × Light/Dark)
python3 scripts/build_page.py --in /tmp/my-rfc.frag.html --out /tmp/my-rfc.html --strict --qa
```

Every compiled `.html` file inlines only the CSS/JS required by the components declared in its frontmatter—no external CDN requests, no build toolchains, works offline in any browser.

---

## Catching AI Slop Before You Ship

HTML Doc Kit enforces quality through a **2-layer gate**:

1. **Layer 1 — Static Lint (`--check` / `--strict`)**: Blocks inline `<style>` / `<script>`, full HTML shells, unknown components, walls of text, bloated cards, external CDN assets, and raw AI purple hex codes.
2. **Layer 2 — Headless Visual QA (`--qa`)**: Renders the compiled page across **Desktop (1440px) × Mobile (390px) × Light/Dark**, asserting `0px` horizontal overflow, zero JS/console errors, and stitching a 4-panel Contact Sheet for instant human sign-off.

| Before — Caught by QA (`FAIL`) | After — Fixed & Verified (`PASS`) |
| :---: | :---: |
| ![QA Fail Before](./assets/qa-fail-before.png) | ![QA Pass After](./assets/qa-pass-after.png) |
| **FAIL:** `+413px` mobile horizontal overflow & broken dark mode contrast | **PASS:** `0px` mobile overflow & verified Light/Dark surfaces |

Run the built-in regression suite (10 failure fixtures + showcase strict checks + catalog drift check):

```bash
python3 tests/run_fixtures.py
# Or include headless visual QA checks:
python3 tests/run_fixtures.py --with-qa
```

---

## Showcase Gallery

All showcase pages in `docs-site/` are compiled directly from `examples/showcase/*.frag.html` and verified with `--strict --qa`.

| Document | Compiled File | Size | Template & Component Highlights |
| :--- | :--- | :---: | :--- |
| **The 2026 Open-Source AI Stack** | [open-source-ai-stack.html](./docs-site/open-source-ai-stack.html) | 80.9 KB | Workflow presets, facets and side-by-side comparison |
| **The Anatomy of an AI Coding Agent** | [coding-agent-anatomy.html](./docs-site/coding-agent-anatomy.html) | 74.2 KB | Interactive replay, token ledger and tool trace |
| **What Happens When You Type google.com?** | [how-the-web-works.html](./docs-site/how-the-web-works.html) | 72.9 KB | Handshake, rendering timeline and latency budget |

<details>
<summary>View agent and browser QA sheets</summary>

| Coding Agent | Browser |
| :---: | :---: |
| ![Agent QA](./assets/showcase-agent-qa.png) | ![Browser QA](./assets/showcase-web-qa.png) |

</details>

---

## Use with Claude Code & Cursor

This repository ships ready-to-use plugin manifests and an agent skill workflow out of the box:

- **Plugin manifests**: `.claude-plugin/plugin.json` (Claude Code) and `.cursor-plugin/plugin.json` (Cursor) are included at the repository root.
- **Agent skill**: `skills/html-doc-kit/` contains:
  - [`SKILL.md`](./skills/html-doc-kit/SKILL.md) — step-by-step instructions for drafting fragments, running `--strict`, and inspecting `--qa` Contact Sheets.
  - [`CATALOG.md`](./skills/html-doc-kit/CATALOG.md) — auto-generated component catalog and usage contracts (`python3 scripts/build_page.py --gen-catalog`).

When installed as a plugin or skill, your AI coding agent automatically drafts semantic fragments instead of raw CSS, runs `--strict` lint, and verifies the 4-panel visual QA output before handing you the final HTML.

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

## Intentional Non-Goals (v0.1)

HTML Doc Kit stays small and predictable by saying no to scope creep:

- **No theme marketplace** — One cohesive, high-legibility design system (`indigo`, `emerald`, `slate` accents) instead of endless skinning knobs.
- **No WYSIWYG editor** — Fragments are plain semantic HTML authored by humans or AI coding agents and versioned in Git.
- **No PDF / PPT / DOCX export hell** — Built exclusively for crisp, interactive, single-file web documents.

---

## License

MIT — see [LICENSE](./LICENSE).
