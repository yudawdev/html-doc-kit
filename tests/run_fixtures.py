#!/usr/bin/env python3
"""
Automated regression suite for html-doc-kit (pure Python stdlib).

Validates:
  1. Hard-fail fixtures (01~04) exit non-zero with expected [FAIL] messages.
  2. Density / offline / theme / usability warning fixtures (05~09) emit expected
     [WARN] messages under --check and fail under --check --strict.
  3. Clean showcase & fixed fragments pass --check --strict with zero warnings.
  4. skills/html-doc-kit/CATALOG.md has zero drift vs. --gen-catalog.
  5. Optional --with-qa: runs scripts/qa_page.mjs against 10-mobile-overflow-slop.html
     (must fail with overflow & theme errors) and compiled 10-mobile-overflow-fixed.html
     (must pass with mobileOverflow=0px).

Usage:
  python3 tests/run_fixtures.py
  python3 tests/run_fixtures.py --with-qa
"""

from __future__ import annotations

import argparse
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BUILD_SCRIPT = ROOT / "scripts" / "build_page.py"
QA_SCRIPT = ROOT / "scripts" / "qa_page.mjs"
CATALOG_MD = ROOT / "skills" / "html-doc-kit" / "CATALOG.md"
FAILURES_DIR = ROOT / "fixtures" / "failures"
FIXED_DIR = ROOT / "fixtures" / "fixed"


def run_cmd(cmd: list[str]) -> subprocess.CompletedProcess[str]:
    return subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)


def run_build(*args: str) -> subprocess.CompletedProcess[str]:
    return run_cmd([sys.executable, str(BUILD_SCRIPT), *args])


class SuiteRunner:
    def __init__(self) -> None:
        self.passed = 0
        self.failed = 0

    def record(self, name: str, ok: bool, detail: str = "") -> None:
        if ok:
            self.passed += 1
            print(f"[PASS] {name}")
        else:
            self.failed += 1
            print(f"[FAIL] {name}")
            if detail:
                for line in detail.strip().splitlines():
                    print(f"       {line}")


def check_hard_failures(suite: SuiteRunner) -> None:
    cases = [
        ("01-inline-style-tag.frag.html", ["[FAIL]", "Forbidden <style>"]),
        ("02-inline-script-tag.frag.html", ["[FAIL]", "Forbidden <script>"]),
        ("03-full-document-shell.frag.html", ["[FAIL]", "<!DOCTYPE>/<html>/<head>/<body>"]),
        ("04-unknown-component.frag.html", ["[FAIL]", "Unknown component 'neon-carousel'"]),
    ]
    for filename, expected_tokens in cases:
        path = FAILURES_DIR / filename
        proc = run_build("--in", str(path), "--check")
        combined = proc.stdout + "\n" + proc.stderr
        missing = [tok for tok in expected_tokens if tok not in combined]
        ok = proc.returncode != 0 and not missing
        detail = f"rc={proc.returncode}, missing={missing}\n{combined}"
        suite.record(f"hard-fail: {filename}", ok, detail)


def check_warning_fixtures(suite: SuiteRunner) -> None:
    cases = [
        ("05-wall-of-text.frag.html", ["[WARN]", "Text density:"]),
        ("06-bloated-card.frag.html", ["[WARN]", "Card density:"]),
        ("07-external-cdn-asset.frag.html", ["[WARN]", "External asset URL(s)", "missing alt"]),
        ("08-svg-ai-purple-and-bad-token.frag.html", ["[WARN]", "Hardcoded hex color(s)", "#8b5cf6", "Undefined CSS token(s)", "--surface-2"]),
        ("09-long-toc-and-open-details.frag.html", ["[WARN]", "without data-toc-title", "default-open <details open>"]),
        (
            "11-ai-ui-slop-patterns.frag.html",
            [
                "[WARN]",
                "Decorative left border (#1 No colored left borders)",
                "Nested modal (#3 Never nest modals)",
                "KPI bloat (#5",
                "Badge spam (#6 Badges are for exceptions)",
                "Layout shift risk (#7 No layout shift)",
            ],
        ),
    ]
    for filename, expected_tokens in cases:
        path = FAILURES_DIR / filename
        proc_warn = run_build("--in", str(path), "--check")
        combined_warn = proc_warn.stdout + "\n" + proc_warn.stderr
        missing = [tok for tok in expected_tokens if tok not in combined_warn]
        ok_warn = proc_warn.returncode == 0 and not missing
        suite.record(
            f"warn (--check): {filename}",
            ok_warn,
            f"rc={proc_warn.returncode}, missing={missing}\n{combined_warn}",
        )

        proc_strict = run_build("--in", str(path), "--check", "--strict")
        combined_strict = proc_strict.stdout + "\n" + proc_strict.stderr
        ok_strict = proc_strict.returncode != 0 and "[FAIL]" in combined_strict
        suite.record(
            f"strict-fail (--check --strict): {filename}",
            ok_strict,
            f"rc={proc_strict.returncode}\n{combined_strict}",
        )


def check_clean_fragments(suite: SuiteRunner) -> None:
    clean_files = [
        ROOT / "examples" / "doc-demo.frag.html",
        ROOT / "examples" / "map-demo.frag.html",
        FIXED_DIR / "10-mobile-overflow-fixed.frag.html",
        FIXED_DIR / "11-grid-code-mobile-safe.frag.html",
        FIXED_DIR / "12-chart-table-polish.frag.html",
        FIXED_DIR / "13-unslop-table-and-cards.frag.html",
        *sorted((ROOT / "examples" / "showcase").glob("*.frag.html")),
    ]
    for path in clean_files:
        proc = run_build("--in", str(path), "--check", "--strict")
        combined = proc.stdout + "\n" + proc.stderr
        ok = proc.returncode == 0 and "[WARN]" not in combined and "[FAIL]" not in combined
        rel = path.relative_to(ROOT)
        suite.record(f"strict-pass: {rel}", ok, f"rc={proc.returncode}\n{combined}")


def check_catalog_drift(suite: SuiteRunner) -> None:
    if not CATALOG_MD.is_file():
        suite.record("catalog-drift: CATALOG.md exists", False, f"Missing {CATALOG_MD}")
        return
    before = CATALOG_MD.read_text(encoding="utf-8")
    proc = run_build("--gen-catalog")
    after = CATALOG_MD.read_text(encoding="utf-8")
    if after != before:
        CATALOG_MD.write_text(before, encoding="utf-8")
        suite.record(
            "catalog-drift: skills/html-doc-kit/CATALOG.md",
            False,
            "CATALOG.md is out of date. Run: python3 scripts/build_page.py --gen-catalog",
        )
    else:
        suite.record(
            "catalog-drift: skills/html-doc-kit/CATALOG.md",
            proc.returncode == 0,
            f"rc={proc.returncode}\n{proc.stdout}\n{proc.stderr}",
        )

    # Every snippet in CATALOG.md Section 4 must compile cleanly under --check --strict
    sec4 = before.split("## 4. Minimal Component Snippets", 1)
    if len(sec4) == 2:
        sec4_body = sec4[1].split("## 5.", 1)[0]
        snippets = re.findall(r"### `([^`]+)`\s*```html\n(.*?)\n```", sec4_body, re.S)
        bad_snips: list[str] = []
        with tempfile.TemporaryDirectory(prefix="html-doc-kit-cat-") as tmp:
            tdir = Path(tmp)
            for cname, html_snip in snippets:
                f = tdir / f"{cname}.frag.html"
                f.write_text(
                    f"<!--\ntitle: Snippet {cname}\ntemplate: doc\nlang: en\n-->\n"
                    f"<section id=\"s1\" data-toc-title=\"Demo\"><div class=\"sec-hd\"><h2><span class=\"sec-num\">01</span>Demo</h2></div>\n"
                    f"{html_snip}\n</section>\n",
                    encoding="utf-8",
                )
                p = run_build("--in", str(f), "--check", "--strict")
                if p.returncode != 0:
                    bad_snips.append(f"{cname}: {(p.stdout + p.stderr).strip()}")
        suite.record(
            f"catalog-snippets: all {len(snippets)} CATALOG.md examples pass --strict",
            len(snippets) > 0 and len(bad_snips) == 0,
            "\n".join(bad_snips[:5]),
        )


def check_single_source_and_packaging(suite: SuiteRunner) -> None:
    import importlib.util
    skill_root = ROOT / "skills" / "html-doc-kit"
    # 1) Single-source layout: canonical files in skills/html-doc-kit/, zero duplicates at root
    canon_missing = [
        rel for rel in ("tokens.css", "core.js", "SKILL.md", "CATALOG.md", "scripts/build_page.py", "scripts/qa_page.mjs", "templates", "components", "themes", "fonts", "recipes")
        if not (skill_root / rel).exists()
    ]
    root_dupes = [
        rel for rel in ("tokens.css", "core.js", "templates", "components", "themes", "fonts", "recipes")
        if (ROOT / rel).exists()
    ]
    suite.record(
        "single-source: skills/html-doc-kit/ is canonical with zero root duplicates",
        len(canon_missing) == 0 and len(root_dupes) == 0,
        f"missing={canon_missing}, root_dupes={root_dupes}",
    )

    # 2) pyproject.toml parses and package-data globs match real files + __init__.py loader works
    pyproject = ROOT / "pyproject.toml"
    py_ok = pyproject.is_file()
    py_detail = ""
    if py_ok:
        try:
            import tomllib  # Python 3.11+
            cfg = tomllib.loads(pyproject.read_text(encoding="utf-8"))
            globs = cfg.get("tool", {}).get("setuptools", {}).get("package-data", {}).get("html_doc_kit", [])
            empty_globs = [g for g in globs if not list(skill_root.glob(g))]
            py_ok = bool(globs) and len(empty_globs) == 0
            py_detail = f"empty_globs={empty_globs}"
        except ModuleNotFoundError:
            py_ok = (skill_root / "__init__.py").is_file()
    if py_ok:
        pkg_spec = importlib.util.spec_from_file_location("html_doc_kit_test", skill_root / "__init__.py")
        assert pkg_spec is not None and pkg_spec.loader is not None
        pkg_mod = importlib.util.module_from_spec(pkg_spec)
        pkg_spec.loader.exec_module(pkg_mod)
        rc_pkg = pkg_mod.cli_main(["--list-recipes"])
        py_ok = rc_pkg == 0
        py_detail = f"{py_detail} cli_main_rc={rc_pkg}".strip()
    suite.record("packaging-python: pyproject.toml globs match and html_doc_kit.cli_main works", py_ok, py_detail)

    # 3) Node CLI bridge & GitHub Action manifest
    node = shutil.which("node")
    cli_mjs = ROOT / "scripts" / "cli.mjs"
    action_yml = ROOT / "action.yml"
    act_txt = action_yml.read_text(encoding="utf-8") if action_yml.is_file() else ""
    act_ok = all(k in act_txt for k in ("input:", "src_dir:", "out_dir:", "theme:", "qa:", "theme_switcher:"))
    if node and cli_mjs.is_file():
        p_cli = run_cmd([node, str(cli_mjs), "--list-recipes"])
        cli_ok = p_cli.returncode == 0
        cli_detail = p_cli.stdout + p_cli.stderr
    else:
        cli_ok = False
        cli_detail = f"node={node}, cli_exists={cli_mjs.is_file()}"
    suite.record(
        "packaging-node-action: scripts/cli.mjs runs and action.yml defines required inputs",
        cli_ok and act_ok,
        f"cli_ok={cli_ok} act_ok={act_ok}\n{cli_detail}",
    )

    # 4) --theme-switcher is 0-overhead when omitted, embeds all 13 themes + swatch palette when passed
    # 5) Offline subsetted WOFF2 display fonts tree-shake per theme and strip with --no-fonts
    with tempfile.TemporaryDirectory(prefix="html-doc-kit-sw-") as tmp:
        td = Path(tmp)
        frag = td / "sw.frag.html"
        frag.write_text(
            "<!--\ntitle: Switcher Test\ntemplate: doc\nlang: en\n-->\n"
            "<header class=\"hero\"><h1>Switcher Test</h1></header>\n"
            "<section id=\"s1\" data-toc-title=\"One\"><h2>Overview</h2><p>Compact content.</p></section>\n",
            encoding="utf-8",
        )
        out_off = td / "off.html"
        out_on = td / "on.html"
        out_swiss = td / "swiss.html"
        out_nofont = td / "swiss-nofont.html"
        p_off = run_build("--in", str(frag), "--out", str(out_off), "--strict")
        p_on = run_build("--in", str(frag), "--out", str(out_on), "--theme-switcher", "--strict")
        p_swiss = run_build("--in", str(frag), "--out", str(out_swiss), "--theme", "swiss-grid", "--strict")
        p_nofont = run_build("--in", str(frag), "--out", str(out_nofont), "--theme", "swiss-grid", "--no-fonts", "--strict")
        txt_off = out_off.read_text(encoding="utf-8") if out_off.is_file() else ""
        txt_on = out_on.read_text(encoding="utf-8") if out_on.is_file() else ""
        txt_swiss = out_swiss.read_text(encoding="utf-8") if out_swiss.is_file() else ""
        txt_nofont = out_nofont.read_text(encoding="utf-8") if out_nofont.is_file() else ""
        theme_files = list((skill_root / "themes").glob("*.css"))
        all_themes_in = len(theme_files) == 13 and all(f'data-theme-preset="{p.stem}"' in txt_on for p in theme_files)
        suite.record(
            "theme-switcher: 0-overhead by default and embeds all 13 studio themes + swatch palette with --theme-switcher",
            (
                p_off.returncode == 0
                and p_on.returncode == 0
                and "data-theme-preset-select" not in txt_off
                and "data-theme-preset-select" in txt_on
                and "data-theme-palette" in txt_on
                and all_themes_in
            ),
            f"off_rc={p_off.returncode} on_rc={p_on.returncode} themes={len(theme_files)} all_themes_in={all_themes_in}",
        )
        font_ok = (
            p_swiss.returncode == 0
            and p_nofont.returncode == 0
            and "data:font/woff2;base64," not in txt_off
            and "/* font: space-grotesk-bold */" in txt_swiss
            and "data:font/woff2;base64," in txt_swiss
            and "/* font: instrument-serif-regular */" not in txt_swiss
            and "/* font: space-mono-bold */" not in txt_swiss
            and "data:font/woff2;base64," not in txt_nofont
        )
        suite.record(
            "font-tree-shaking: embeds only theme-required WOFF2 subsets and respects --no-fonts",
            font_ok,
            f"swiss_rc={p_swiss.returncode} nofont_rc={p_nofont.returncode}",
        )


def check_runtime_qa(suite: SuiteRunner) -> None:
    node = shutil.which("node")
    if not node:
        suite.record("qa-runtime: node available", False, "node binary not found in PATH")
        return

    with tempfile.TemporaryDirectory(prefix="html-doc-kit-qa-") as tmp:
        tmp_dir = Path(tmp)

        # 1. Slop HTML must fail visual QA (overflow + dark theme switch)
        slop_html = FAILURES_DIR / "10-mobile-overflow-slop.html"
        slop_png = tmp_dir / "slop-qa.png"
        proc_slop = run_cmd([node, str(QA_SCRIPT), str(slop_html), "--out", str(slop_png)])
        slop_out = proc_slop.stdout + "\n" + proc_slop.stderr
        ok_slop = (
            proc_slop.returncode != 0
            and slop_png.is_file()
            and "Mobile 390px horizontal overflow" in slop_out
            and "Dark theme switch failed" in slop_out
        )
        suite.record(
            "qa-fail: 10-mobile-overflow-slop.html",
            ok_slop,
            f"rc={proc_slop.returncode}, png_exists={slop_png.is_file()}\n{slop_out}",
        )

        # 2. Fixed fragment compiled with --strict must pass visual QA with mobileOverflow=0px
        fixed_frag = FIXED_DIR / "10-mobile-overflow-fixed.frag.html"
        fixed_html = tmp_dir / "10-mobile-overflow-fixed.html"
        fixed_png = tmp_dir / "fixed-qa.png"
        proc_build = run_build("--in", str(fixed_frag), "--out", str(fixed_html), "--strict")
        if proc_build.returncode != 0:
            suite.record(
                "qa-pass: build 10-mobile-overflow-fixed.frag.html",
                False,
                f"rc={proc_build.returncode}\n{proc_build.stdout}\n{proc_build.stderr}",
            )
            return

        proc_fixed = run_cmd([node, str(QA_SCRIPT), str(fixed_html), "--out", str(fixed_png)])
        fixed_out = proc_fixed.stdout + "\n" + proc_fixed.stderr
        ok_fixed = (
            proc_fixed.returncode == 0
            and fixed_png.is_file()
            and "mobileOverflow=0px" in fixed_out
        )
        suite.record(
            "qa-pass: 10-mobile-overflow-fixed.html (mobileOverflow=0px)",
            ok_fixed,
            f"rc={proc_fixed.returncode}, png_exists={fixed_png.is_file()}\n{fixed_out}",
        )

        # 3. Wide code-box inside .grid-2 > .card must stay mobileOverflow=0px on 390px
        grid_frag = FIXED_DIR / "11-grid-code-mobile-safe.frag.html"
        grid_html = tmp_dir / "11-grid-code-mobile-safe.html"
        grid_png = tmp_dir / "grid-code-qa.png"
        proc_grid_build = run_build("--in", str(grid_frag), "--out", str(grid_html), "--theme", "editorial-paper", "--strict")
        if proc_grid_build.returncode != 0:
            suite.record(
                "qa-pass: build 11-grid-code-mobile-safe.frag.html",
                False,
                f"rc={proc_grid_build.returncode}\n{proc_grid_build.stdout}\n{proc_grid_build.stderr}",
            )
            return
        proc_grid_qa = run_cmd([node, str(QA_SCRIPT), str(grid_html), "--out", str(grid_png)])
        grid_out = proc_grid_qa.stdout + "\n" + proc_grid_qa.stderr
        ok_grid = (
            proc_grid_qa.returncode == 0
            and grid_png.is_file()
            and "mobileOverflow=0px" in grid_out
        )
        suite.record(
            "qa-pass: 11-grid-code-mobile-safe.html (mobileOverflow=0px)",
            ok_grid,
            f"rc={proc_grid_qa.returncode}, png_exists={grid_png.is_file()}\n{grid_out}",
        )

        # 4. Long hbar labels & 7-column wide table scroll affordance must stay mobileOverflow=0px
        ct_frag = FIXED_DIR / "12-chart-table-polish.frag.html"
        ct_html = tmp_dir / "12-chart-table-polish.html"
        ct_png = tmp_dir / "chart-table-qa.png"
        proc_ct_build = run_build("--in", str(ct_frag), "--out", str(ct_html), "--theme", "ceramic-bento", "--strict")
        if proc_ct_build.returncode != 0:
            suite.record(
                "qa-pass: build 12-chart-table-polish.frag.html",
                False,
                f"rc={proc_ct_build.returncode}\n{proc_ct_build.stdout}\n{proc_ct_build.stderr}",
            )
            return
        proc_ct_qa = run_cmd([node, str(QA_SCRIPT), str(ct_html), "--out", str(ct_png)])
        ct_out = proc_ct_qa.stdout + "\n" + proc_ct_qa.stderr
        ok_ct = (
            proc_ct_qa.returncode == 0
            and ct_png.is_file()
            and "mobileOverflow=0px" in ct_out
        )
        suite.record(
            "qa-pass: 12-chart-table-polish.html (mobileOverflow=0px)",
            ok_ct,
            f"rc={proc_ct_qa.returncode}, png_exists={ct_png.is_file()}\n{ct_out}",
        )

        # 5. Unslop cards + full-row clickable table with exception-only badge
        us_frag = FIXED_DIR / "13-unslop-table-and-cards.frag.html"
        us_html = tmp_dir / "13-unslop-table-and-cards.html"
        us_png = tmp_dir / "unslop-qa.png"
        proc_us_build = run_build("--in", str(us_frag), "--out", str(us_html), "--template", "doc", "--accent", "indigo", "--strict")
        if proc_us_build.returncode != 0:
            suite.record(
                "qa-pass: build 13-unslop-table-and-cards.frag.html",
                False,
                f"rc={proc_us_build.returncode}\n{proc_us_build.stdout}\n{proc_us_build.stderr}",
            )
            return
        proc_us_qa = run_cmd([node, str(QA_SCRIPT), str(us_html), "--out", str(us_png)])
        us_out = proc_us_qa.stdout + "\n" + proc_us_qa.stderr
        ok_us = (
            proc_us_qa.returncode == 0
            and us_png.is_file()
            and "mobileOverflow=0px" in us_out
        )
        suite.record(
            "qa-pass: 13-unslop-table-and-cards.html (mobileOverflow=0px)",
            ok_us,
            f"rc={proc_us_qa.returncode}, png_exists={us_png.is_file()}\n{us_out}",
        )

        # 6. Headless Chromium E2E interaction check for [data-row-links] (click, Enter, code/selection/multi-link guards)
        e2e_frag = tmp_dir / "row-links-e2e.frag.html"
        e2e_frag.write_text(
            "<!--\ntitle: Row Links E2E\ntemplate: doc\naccent: indigo\n-->\n"
            "<header class=\"hero\"><h1>Row Links E2E</h1></header>\n"
            "<section id=\"s1\" data-toc-title=\"Table\"><div class=\"sec-hd\"><h2>01 Table</h2></div>\n"
            "<div class=\"table-wrap\" data-row-links><table><thead><tr><th>Name</th><th>Note</th></tr></thead><tbody>\n"
            "<tr id=\"r1\"><td><a href=\"#hit-1\">Alpha</a></td><td id=\"c1\">Plain cell <code id=\"code1\">token</code></td></tr>\n"
            "<tr id=\"r2\" data-href=\"javascript:alert(1)\"><td>Unsafe JS</td><td>Blocked</td></tr>\n"
            "<tr id=\"r2b\" data-href=\"java&#x09;script:alert(1)\"><td>Control-char JS</td><td>Blocked</td></tr>\n"
            "<tr id=\"r3\"><td><a href=\"#edit\">Edit</a></td><td><a href=\"#del\">Delete</a></td></tr>\n"
            "</tbody></table></div></section>\n",
            encoding="utf-8",
        )
        e2e_html = tmp_dir / "row-links-e2e.html"
        assert run_build("--in", str(e2e_frag), "--out", str(e2e_html), "--strict").returncode == 0
        e2e_mjs = tmp_dir / "row_e2e.mjs"
        e2e_mjs.write_text(
            "import { execSync } from 'node:child_process';\n"
            "import fs from 'node:fs';\n"
            "import { createRequire } from 'node:module';\n"
            "import path from 'node:path';\n"
            "function loadPlaywright() {\n"
            "  const req = createRequire(import.meta.url);\n"
            "  const cands = [path.join(process.cwd(), 'node_modules', 'playwright')];\n"
            "  if (process.env.NODE_PATH) {\n"
            "    for (const p of process.env.NODE_PATH.split(path.delimiter)) if (p) cands.push(path.join(p, 'playwright'));\n"
            "  }\n"
            "  cands.push('playwright');\n"
            "  try {\n"
            "    const g = execSync('npm root -g', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();\n"
            "    if (g) cands.push(path.join(g, 'playwright'));\n"
            "  } catch {}\n"
            "  for (const mod of cands) { try { return req(mod); } catch {} }\n"
            "  throw new Error('playwright not found in local node_modules, NODE_PATH, or global npm root');\n"
            "}\n"
            "const { chromium } = loadPlaywright();\n"
            "const exe = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/Applications/Chromium.app/Contents/MacOS/Chromium','/usr/bin/google-chrome','/usr/bin/chromium'].find(p => fs.existsSync(p));\n"
            "const browser = await chromium.launch({ headless: true, ...(exe ? { executablePath: exe } : {}) });\n"
            "const page = await browser.newPage();\n"
            "await page.goto('file://' + process.argv[2]);\n"
            "const state = await page.evaluate(() => ({\n"
            "  r1: document.getElementById('r1').classList.contains('is-row-link'),\n"
            "  r2: document.getElementById('r2').classList.contains('is-row-link'),\n"
            "  r2b: document.getElementById('r2b').classList.contains('is-row-link'),\n"
            "  r3: document.getElementById('r3').classList.contains('is-row-link'),\n"
            "}));\n"
            "if (!state.r1 || state.r2 || state.r2b || state.r3) throw new Error('Bad row class binding: ' + JSON.stringify(state));\n"
            "// 1) Clicking <code> must NOT navigate\n"
            "await page.click('#code1');\n"
            "if (await page.evaluate(() => location.hash)) throw new Error('code click hijacked');\n"
            "// 2) Clicking with active text selection must NOT navigate\n"
            "await page.evaluate(() => {\n"
            "  const r = document.createRange(); r.selectNodeContents(document.getElementById('c1'));\n"
            "  const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);\n"
            "  document.getElementById('c1').dispatchEvent(new MouseEvent('click', { bubbles: true }));\n"
            "  s.removeAllRanges();\n"
            "});\n"
            "if (await page.evaluate(() => location.hash)) throw new Error('text selection hijacked');\n"
            "// 3) Clicking blank cell space MUST navigate to #hit-1\n"
            "await page.click('#c1', { position: { x: 4, y: 4 } });\n"
            "if ((await page.evaluate(() => location.hash)) !== '#hit-1') throw new Error('row click failed');\n"
            "// 4) Reset hash and test keyboard Enter on focused <tr>\n"
            "await page.evaluate(() => { history.replaceState(null, '', location.pathname); document.getElementById('r1').focus(); });\n"
            "await page.keyboard.press('Enter');\n"
            "if ((await page.evaluate(() => location.hash)) !== '#hit-1') throw new Error('Enter key failed');\n"
            "await browser.close();\n"
            "console.log('ROW_LINKS_E2E_OK');\n",
            encoding="utf-8",
        )
        proc_e2e = run_cmd([node, str(e2e_mjs), str(e2e_html)])
        e2e_out = proc_e2e.stdout + "\n" + proc_e2e.stderr
        suite.record(
            "qa-e2e: [data-row-links] click + Enter + code/selection/javascript:/multi-link guards",
            proc_e2e.returncode == 0 and "ROW_LINKS_E2E_OK" in e2e_out,
            e2e_out,
        )

        # 7. Real functional + 56-state visual/contrast E2E across all 14 dynamically built showcase pages
        showcase_e2e = ROOT / "tests" / "run_showcase_e2e.mjs"
        build_showcase = ROOT / "scripts" / "build_showcase.py"
        if not showcase_e2e.is_file() or not build_showcase.is_file():
            suite.record(
                "qa-showcase-e2e: all 14 showcase pages functional + contrast + layout E2E",
                False,
                f"Missing required script: {showcase_e2e} or {build_showcase}",
            )
        else:
            sc_dir = tmp_dir / "showcase-site"
            proc_bs = run_cmd([sys.executable, str(build_showcase), "--out-dir", str(sc_dir)])
            if proc_bs.returncode != 0:
                suite.record(
                    "qa-showcase-e2e: all 17 showcase pages functional + contrast + layout E2E",
                    False,
                    f"build_showcase rc={proc_bs.returncode}\n{proc_bs.stdout}\n{proc_bs.stderr}",
                )
            else:
                proc_sc = run_cmd([node, str(showcase_e2e), "--dir", str(sc_dir)])
                sc_out = proc_sc.stdout + "\n" + proc_sc.stderr
                suite.record(
                    "qa-showcase-e2e: all 17 showcase pages functional + contrast + layout E2E",
                    proc_sc.returncode == 0,
                    f"rc={proc_sc.returncode}\n{sc_out}",
                )

        # 8. External workspace cwd Playwright lookup (no NODE_PATH)
        import os
        ext_dir = Path("/tmp/pw-runner")
        if (ext_dir / "node_modules" / "playwright").is_dir():
            ext_png = tmp_dir / "ext-cwd-qa.png"
            clean_env = {k: v for k, v in os.environ.items() if k != "NODE_PATH"}
            proc_ext = subprocess.run(
                [node, str(QA_SCRIPT), str(fixed_html), "--out", str(ext_png)],
                cwd=ext_dir,
                env=clean_env,
                capture_output=True,
                text=True,
            )
            ext_out = proc_ext.stdout + "\n" + proc_ext.stderr
            suite.record(
                "qa-cwd-resolve: qa_page.mjs resolves cwd node_modules/playwright without NODE_PATH",
                proc_ext.returncode == 0 and ext_png.is_file(),
                f"rc={proc_ext.returncode}\n{ext_out}",
            )


def check_anti_slop_edge_cases(suite: SuiteRunner) -> None:
    with tempfile.TemporaryDirectory(prefix="html-doc-kit-edge-") as tmp:
        td = Path(tmp)
        # 1) Implicit-<tbody> table (omitting <tbody>) with 4 colored status rows MUST warn
        f_notbody = td / "implicit-tbody.frag.html"
        f_notbody.write_text(
            "<!--\ntitle: Implicit Tbody\ntemplate: doc\naccent: indigo\n-->\n"
            "<header class=\"hero\"><h1>Implicit Tbody</h1></header>\n"
            "<section id=\"s\" data-toc-title=\"T\"><div class=\"sec-hd\"><h2>01 T</h2></div>\n"
            "<div class=\"table-wrap\"><table>"
            "<tr><th>Service</th><th>Status</th></tr>"
            "<tr><td>A</td><td><span class=\"pill green\">OK</span></td></tr>"
            "<tr><td>B</td><td><span class=\"pill blue\">OK</span></td></tr>"
            "<tr><td>C</td><td><span class=\"pill amber\">Slow</span></td></tr>"
            "<tr><td>D</td><td><span class=\"pill red\">Down</span></td></tr>"
            "</table></div></section>\n",
            encoding="utf-8",
        )
        p1 = run_build("--in", str(f_notbody), "--check")
        suite.record(
            "edge-warn: implicit-<tbody> 4/4 colored badges caught",
            p1.returncode == 0 and "Badge spam (#6" in (p1.stdout + p1.stderr),
            p1.stdout + p1.stderr,
        )

        # 2) Cheat <img width="auto" height="auto"> or width="0" MUST warn (#7 No layout shift)
        f_img_auto = td / "img-auto.frag.html"
        f_img_auto.write_text(
            "<!--\ntitle: Img Auto\ntemplate: doc\naccent: indigo\n-->\n"
            "<header class=\"hero\"><h1>Img Auto</h1></header>\n"
            "<section id=\"s\" data-toc-title=\"T\"><div class=\"sec-hd\"><h2>01 T</h2></div>\n"
            "<p><img src=\"data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7\" alt=\"x\" width=\"auto\" height=\"auto\" /></p></section>\n",
            encoding="utf-8",
        )
        p2 = run_build("--in", str(f_img_auto), "--check")
        suite.record(
            "edge-warn: <img width='auto' height='auto'> rejected (#7)",
            p2.returncode == 0 and "Layout shift risk (#7" in (p2.stdout + p2.stderr),
            p2.stdout + p2.stderr,
        )

        # 3) Non-false-positives: border-left: 0 solid red, sibling <dialog>s, data-allow-all-badges, inline style width+height
        f_clean_edge = td / "clean-edge.frag.html"
        f_clean_edge.write_text(
            "<!--\ntitle: Clean Edge\ntemplate: doc\naccent: indigo\n-->\n"
            "<header class=\"hero\"><h1>Clean Edge</h1></header>\n"
            "<section id=\"s\" data-toc-title=\"T\"><div class=\"sec-hd\"><h2>01 T</h2></div>\n"
            "<div class=\"card\" style=\"border-left: 0 solid #ef4444;\"><p>Zero-width border reset is fine.</p>"
            "<img src=\"data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7\" alt=\"ok\" style=\"width: 24px; height: 24px;\" /></div>\n"
            "<dialog><p>First modal</p></dialog><dialog><p>Sibling modal (not nested)</p></dialog>\n"
            "<div class=\"table-wrap\" data-allow-all-badges><table><tbody>"
            "<tr><td>A</td><td><span class=\"pill green\">OK</span></td></tr>"
            "<tr><td>B</td><td><span class=\"pill green\">OK</span></td></tr>"
            "<tr><td>C</td><td><span class=\"pill green\">OK</span></td></tr>"
            "<tr><td>D</td><td><span class=\"pill red\">Fail</span></td></tr>"
            "</tbody></table></div></section>\n",
            encoding="utf-8",
        )
        p3 = run_build("--in", str(f_clean_edge), "--check", "--strict")
        suite.record(
            "edge-pass: zero-width border reset + sibling dialogs + inline img dims + data-allow-all-badges",
            p3.returncode == 0 and "[WARN]" not in (p3.stdout + p3.stderr),
            p3.stdout + p3.stderr,
        )


def check_init_and_lang(suite: SuiteRunner) -> None:
    with tempfile.TemporaryDirectory(prefix="html-doc-kit-init-") as tmp:
        tmp_dir = Path(tmp)
        for lang in ("en", "zh-CN"):
            frag = tmp_dir / f"starter-{lang}.frag.html"
            proc_init = run_build("--init", str(frag), "--template", "doc", "--lang", lang)
            text = frag.read_text(encoding="utf-8") if frag.is_file() else ""
            proc_chk = run_build("--in", str(frag), "--check", "--strict") if frag.is_file() else proc_init
            ok = (
                proc_init.returncode == 0
                and "ed-rows" in text
                and proc_chk.returncode == 0
                and "[WARN]" not in (proc_chk.stdout + proc_chk.stderr)
            )
            suite.record(
                f"init-strict ({lang}): ed-rows starter",
                ok,
                f"init_rc={proc_init.returncode}, chk_rc={proc_chk.returncode}\n{proc_chk.stdout}\n{proc_chk.stderr}",
            )

        # Mixed-language check: English doc with a short 16-char CJK example must remain lang=en
        mixed = tmp_dir / "mixed-en.frag.html"
        mixed.write_text(
            "<!--\ntitle: Internationalization Guide\ntemplate: doc\n-->\n"
            "<header class=\"hero\"><h1>Internationalization Guide</h1>"
            "<p class=\"subtitle\">English engineering handbook covering localization workflows, "
            "fallback chains, and formatting rules across web clients.</p></header>\n"
            "<section id=\"s1\" data-toc-title=\"Example\"><div class=\"sec-hd\"><h2><span class=\"sec-num\">01</span>Sample</h2></div>"
            "<p>A short Chinese sample phrase like 示例中文短语用于测试混排说明 should not flip an English guide into zh-CN mode.</p></section>\n",
            encoding="utf-8",
        )
        proc_mixed = run_build("--in", str(mixed), "--check", "--strict")
        combined = proc_mixed.stdout + "\n" + proc_mixed.stderr
        suite.record(
            "lang-detect: English doc with short CJK snippet stays en",
            proc_mixed.returncode == 0 and "lang=en" in combined,
            combined,
        )

        # CJK ink-weight check: 85-hanzi <p> (170 ink units > 150) and 65-hanzi <td> (130 > 110) must fail --strict
        dense_zh = tmp_dir / "dense-zh.frag.html"
        dense_zh.write_text(
            "<!--\ntitle: 中文密度测试\ntemplate: doc\nlang: zh-CN\n-->\n"
            "<header class=\"hero\"><h1>中文密度测试</h1></header>\n"
            "<section id=\"s1\" data-toc-title=\"密度\"><div class=\"sec-hd\"><h2><span class=\"sec-num\">01</span>密度</h2></div>\n"
            "<p>" + "这是一段用来测试中文视觉墨水密度的超长段落文字用来确认汉字双倍加权规则生效" * 3 + "</p>\n"
            "<div class=\"table-wrap matrix\"><table><thead><tr><th>项</th><th>说明</th></tr></thead><tbody>"
            "<tr><td>示例</td><td>" + "这是一个超过五十五个汉字的臃肿表格单元格应该被静态密度门禁拦截" * 2 + "</td></tr>"
            "</tbody></table></div></section>\n",
            encoding="utf-8",
        )
        proc_dz = run_build("--in", str(dense_zh), "--check", "--strict")
        dz_out = proc_dz.stdout + "\n" + proc_dz.stderr
        suite.record(
            "cjk-ink-density: flags dense Chinese <p> (~75 CJK) and <td> (~55 CJK)",
            proc_dz.returncode != 0 and "Text density:" in dz_out and "Table cell density:" in dz_out,
            dz_out,
        )

        # Omitted </td> closing tag must still be flushed and caught on </tr>
        unclosed_td = tmp_dir / "unclosed-td.frag.html"
        unclosed_td.write_text(
            "<!--\ntitle: Unclosed TD\ntemplate: doc\nlang: zh-CN\n-->\n"
            "<header class=\"hero\"><h1>Unclosed TD</h1></header>\n"
            "<section id=\"s1\" data-toc-title=\"表\"><div class=\"sec-hd\"><h2><span class=\"sec-num\">01</span>表</h2></div>\n"
            "<div class=\"table-wrap matrix\"><table><thead><tr><th>列</th><th>说明</th></tr></thead><tbody>"
            "<tr><td>项<td>" + "这是一个未写闭合标签但是明显超过五十五个汉字上限的表格单元格" * 2 + "</tr>"
            "</tbody></table></div></section>\n",
            encoding="utf-8",
        )
        proc_utd = run_build("--in", str(unclosed_td), "--check", "--strict")
        utd_out = proc_utd.stdout + "\n" + proc_utd.stderr
        suite.record(
            "cjk-ink-density: catches omitted </td> dense cell on </tr>",
            proc_utd.returncode != 0 and "Table cell density:" in utd_out,
            utd_out,
        )

        # Deprecated .inspector stepper must fail --strict unless explicitly opted in with data-allow-inspector
        insp_frag = tmp_dir / "deprecated-inspector.frag.html"
        insp_frag.write_text(
            "<!--\ntitle: Stepper Test\ntemplate: doc\nlang: en\n-->\n"
            "<header class=\"hero\"><h1>Stepper Test</h1></header>\n"
            "<section id=\"s1\" data-toc-title=\"Steps\"><div class=\"sec-hd\"><h2><span class=\"sec-num\">01</span>Steps</h2></div>\n"
            "<div class=\"inspector\" data-inspector><div class=\"inspector-rail\" role=\"tablist\">"
            "<button class=\"inspector-btn active\" type=\"button\" data-step=\"s0\"><span class=\"inspector-idx\">01</span><span class=\"inspector-meta\"><strong>One</strong><span>Sub</span></span></button>"
            "</div><div class=\"inspector-stage\"><div class=\"inspector-panel active\" data-step-panel=\"s0\"><h3>One</h3><p>Short note.</p></div></div></div></section>\n",
            encoding="utf-8",
        )
        proc_insp = run_build("--in", str(insp_frag), "--check", "--strict")
        insp_out = proc_insp.stdout + "\n" + proc_insp.stderr
        insp_optin = tmp_dir / "legacy-inspector.frag.html"
        insp_optin.write_text(
            insp_frag.read_text(encoding="utf-8").replace('data-inspector>', 'data-inspector data-allow-inspector>'),
            encoding="utf-8",
        )
        proc_optin = run_build("--in", str(insp_optin), "--check", "--strict")
        suite.record(
            "deprecated-inspector: blocked by --strict unless data-allow-inspector set",
            proc_insp.returncode != 0 and "Hidden click-through stepper" in insp_out and proc_optin.returncode == 0,
            f"blocked_rc={proc_insp.returncode}\n{insp_out}\noptin_rc={proc_optin.returncode}\n{proc_optin.stdout}\n{proc_optin.stderr}",
        )

        # Single-pass template replacement: {{js}} inside <pre> must NOT be expanded to core.js
        ph_frag = tmp_dir / "placeholder-safe.frag.html"
        ph_html = tmp_dir / "placeholder-safe.html"
        ph_frag.write_text(
            "<!--\ntitle: Template Syntax\ntemplate: doc\nlang: en\n-->\n"
            "<header class=\"hero\"><h1>Template Syntax</h1></header>\n"
            "<section id=\"s1\" data-toc-title=\"Syntax\"><div class=\"sec-hd\"><h2><span class=\"sec-num\">01</span>Placeholders</h2></div>\n"
            "<div class=\"code-box\" data-lang=\"html\"><pre class=\"code-wrap\">{{body}} and {{js}}</pre></div></section>\n",
            encoding="utf-8",
        )
        p_ph = run_build("--in", str(ph_frag), "--out", str(ph_html), "--strict")
        ph_out = ph_html.read_text(encoding="utf-8") if ph_html.is_file() else ""
        suite.record(
            "template-safety: literal {{body}}/{{js}} inside <pre> preserved unexpanded",
            p_ph.returncode == 0 and "<pre class=\"code-wrap\">{{body}} and {{js}}</pre>" in ph_out,
            f"rc={p_ph.returncode}, len={len(ph_out)}",
        )

        # New static gates: unknown class, malformed space-separated facets, bad chart JSON, duplicate TOC, repeated KPI
        bad_gates = tmp_dir / "bad-gates.frag.html"
        bad_gates.write_text(
            "<!--\ntitle: Bad Gates\ntemplate: doc\nlang: en\n-->\n"
            "<header class=\"hero\"><h1>Bad Gates</h1><div class=\"kpi-row\"><div class=\"kpi\"><div class=\"kpi-num\">54 ms</div></div><div class=\"kpi\"><div class=\"kpi-num\">15 ms</div></div></div></header>\n"
            "<nav class=\"nav-pills\" data-auto-toc></nav>\n"
            "<section id=\"s1\" data-toc-title=\"One\"><div class=\"sec-hd\"><h2><span class=\"sec-num\">01</span>One</h2></div>\n"
            "<div class=\"phantom-widget\" data-filter-item data-facets=\"layer:inference runtime:gpu\">Hi</div>\n"
            "<div class=\"kpi-row editorial\"><div class=\"kpi\"><div class=\"kpi-num\">54 ms</div></div><div class=\"kpi\"><div class=\"kpi-num\">15 ms</div></div></div>\n"
            "<div class=\"chart-card\" data-chart=\"bar\" data-chart-items='{bad json'></div></section>\n",
            encoding="utf-8",
        )
        p_bg = run_build("--in", str(bad_gates), "--check", "--strict")
        bg_out = p_bg.stdout + "\n" + p_bg.stderr
        suite.record(
            "static-gates: catches unknown class, space-facets, bad chart JSON, dup TOC, repeated KPI",
            (
                p_bg.returncode != 0
                and "Unknown CSS class" in bg_out
                and "Malformed data-facets" in bg_out
                and "Chart config error" in bg_out
                and "Duplicate [data-auto-toc]" in bg_out
                and "Redundant KPI repetition" in bg_out
            ),
            bg_out,
        )

        # Edge cases from Astra re-verify: bool/NaN chart JSON, empty facet token, missing preset with 0 IDs, comma-only KPI, large KPI numbers
        edge_bugs = tmp_dir / "astra-edges.frag.html"
        edge_bugs.write_text(
            "<!--\ntitle: Edge Bugs\ntemplate: doc\nlang: en\n-->\n"
            "<header class=\"hero\"><h1>Edge Bugs</h1><div class=\"kpi-row\"><div class=\"kpi\"><div class=\"kpi-num\">,</div></div><div class=\"kpi\"><div class=\"kpi-num\">1000001</div></div></div></header>\n"
            "<section id=\"s1\" data-toc-title=\"One\"><div class=\"sec-hd\"><h2><span class=\"sec-num\">01</span>One</h2></div>\n"
            "<button class=\"preset-btn\" data-preset=\"p0\" data-preset-ids=\"missing\">Bad Preset</button>\n"
            "<div class=\"card\" data-filter-item data-facets=\"layer:gpu||cpu\">Bad facet</div>\n"
            "<div class=\"kpi-row editorial\"><div class=\"kpi\"><div class=\"kpi-num\">1000002</div></div><div class=\"kpi\"><div class=\"kpi-num\">999</div></div></div>\n"
            "<div class=\"chart-card\" data-chart=\"bar\" data-chart-items='[{\"label\":\"A\",\"value\":true}]'></div>\n"
            "<div class=\"chart-card\" data-chart=\"bar\" data-chart-items='[{\"label\":\"B\",\"value\":NaN}]'></div></section>\n",
            encoding="utf-8",
        )
        p_eb = run_build("--in", str(edge_bugs), "--check", "--strict")
        eb_out = p_eb.stdout + "\n" + p_eb.stderr
        suite.record(
            "static-edges: catches bool/NaN chart, empty facet token, 0-ID preset, safe comma/large KPI",
            (
                p_eb.returncode != 0
                and "Chart config error" in eb_out
                and "Malformed data-facets" in eb_out
                and "Preset references unknown" in eb_out
                and "Redundant KPI repetition" not in eb_out
                and "Traceback" not in eb_out
            ),
            eb_out,
        )

        # CLI guards: --check --qa rejected; empty --rebuild-all returns non-zero
        p_cq = run_build("--in", str(ph_frag), "--check", "--qa")
        empty_dir = tmp_dir / "empty-src"
        empty_dir.mkdir()
        p_empty = run_build("--rebuild-all", "--src-dir", str(empty_dir), "--out-dir", str(tmp_dir / "empty-out"))
        suite.record(
            "cli-guards: --check --qa rejected and empty --rebuild-all returns non-zero",
            p_cq.returncode != 0 and p_empty.returncode != 0,
            f"check_qa_rc={p_cq.returncode}, empty_rc={p_empty.returncode}",
        )


def check_v03_security_deslop_and_modularity(suite: SuiteRunner) -> None:
    import json
    with tempfile.TemporaryDirectory(prefix="html-doc-kit-v03-") as tmp:
        td = Path(tmp)

        # 1) New Anti-AI-Slop rules #10 - #14
        slop_new = td / "slop-10-14.frag.html"
        cards_7 = "".join(f'<div class="card"><p>Static card {i}.</p></div>' for i in range(7))
        slop_new.write_text(
            "<!--\ntitle: Slop 10-14\ntemplate: doc\nlang: en\n-->\n"
            "<header class=\"hero\"><h1>First Title</h1>"
            "<div class=\"kpi-row\"><div class=\"kpi\"><div class=\"kpi-num\">Auto Sync</div><div class=\"kpi-lbl\">Fake</div></div></div></header>\n"
            "<section id=\"s1\" data-toc-title=\"One\"><h2>🚀 Launch</h2><h1>Duplicate H1</h1>"
            f"<div class=\"card\"><div class=\"card\"><p>Nested card.</p></div></div>{cards_7}</section>\n",
            encoding="utf-8",
        )
        p_slop = run_build("--in", str(slop_new), "--check")
        so = p_slop.stdout + "\n" + p_slop.stderr
        suite.record(
            "deslop-rules: catches #10 emoji, #11 non-numeric KPI, #12 nested card, #13 multi-h1, #14 card sprawl",
            (
                p_slop.returncode == 0
                and "Decorative emoji in heading (#10" in so
                and "Non-numeric KPI value (#11" in so
                and "Over-nested card box (#12" in so
                and "Multiple <h1> headings (#13" in so
                and "Card grid sprawl (#14" in so
            ),
            so,
        )

        # 2) Security hard-fails even without --strict (onclick & javascript: href)
        xss_frag = td / "xss.frag.html"
        xss_frag.write_text(
            "<!--\ntitle: XSS Test\ntemplate: doc\nlang: en\n-->\n"
            "<header class=\"hero\"><h1>XSS Test</h1></header>\n"
            "<section id=\"s1\" data-toc-title=\"S\"><button class=\"btn\" onclick=\"alert(1)\">Click</button>"
            "<a href=\"javascript:alert(1)\">Bad link</a></section>\n",
            encoding="utf-8",
        )
        p_xss = run_build("--in", str(xss_frag), "--check")
        xo = p_xss.stdout + "\n" + p_xss.stderr
        suite.record(
            "security-hard-fail: blocks onclick= and <a href='javascript:...'> without --strict",
            (
                p_xss.returncode != 0
                and "Forbidden inline event handler 'onclick='" in xo
                and "Forbidden unsafe URL protocol in <a href=...>" in xo
            ),
            xo,
        )

        # 3) DOM parser false-positive immunity (comments & escaped <pre> code)
        fp_frag = td / "dom-precision.frag.html"
        fp_frag.write_text(
            "<!--\ntitle: DOM Precision\ntemplate: doc\nlang: en\n-->\n"
            "<!-- do not use <script> or <html> -->\n"
            "<header class=\"hero\"><h1>DOM Precision</h1></header>\n"
            "<section id=\"s1\" data-toc-title=\"Code\"><h2>Code Sample</h2>"
            "<div class=\"code-box\" data-lang=\"html\"><pre class=\"code-wrap\">&lt;div class=\"waterfall-box\" data-waterfall&gt;</pre></div></section>\n",
            encoding="utf-8",
        )
        p_fp = run_build("--in", str(fp_frag), "--check", "--strict")
        fpo = p_fp.stdout + "\n" + p_fp.stderr
        suite.record(
            "dom-precision: ignores <script>/<html> in comments and escaped waterfall in <pre>",
            p_fp.returncode == 0 and "waterfall" not in fpo,
            fpo,
        )

        # 4) Japanese kana detection -> lang=ja (not zh-CN)
        ja_frag = td / "ja-doc.frag.html"
        ja_frag.write_text(
            "<!--\ntitle: システム設計ガイド\ntemplate: doc\n-->\n"
            "<header class=\"hero\"><h1>システム設計ガイド</h1></header>\n"
            "<section id=\"s1\" data-toc-title=\"概要\"><h2>概要</h2>"
            "<p>このドキュメントはシステム設計とパフォーマンス最適化を説明します。</p></section>\n",
            encoding="utf-8",
        )
        p_ja = run_build("--in", str(ja_frag), "--check", "--strict")
        jao = p_ja.stdout + "\n" + p_ja.stderr
        suite.record(
            "lang-detect: Japanese doc resolves lang=ja (not zh-CN)",
            p_ja.returncode == 0 and "lang=ja" in jao,
            jao,
        )

        # 5) Line:Col diagnostics + --check --json structured output
        p_json = run_build("--in", str(slop_new), "--check", "--json")
        json_ok = False
        try:
            payload = json.loads(p_json.stdout)
            diags = payload.get("diagnostics") or []
            json_ok = (
                p_json.returncode == 0
                and isinstance(diags, list)
                and len(diags) >= 5
                and any(isinstance(d.get("line"), int) and d["line"] > 0 and isinstance(d.get("col"), int) and d["col"] > 0 for d in diags)
            )
        except Exception as exc:
            json_ok = False
            p_json_err = f"{exc}\nstdout={p_json.stdout}\nstderr={p_json.stderr}"
        else:
            p_json_err = p_json.stdout
        suite.record(
            "json-diagnostics: --check --json emits line:col diagnostics",
            json_ok,
            p_json_err,
        )

        # 6) Modular core.js tree-shaking on starter doc (< 45 KB, omits compare-modal & chart-donut-wrap)
        mini_frag = td / "mini-starter.frag.html"
        mini_html = td / "mini-starter.html"
        assert run_build("--init", str(mini_frag), "--template", "doc", "--lang", "en").returncode == 0
        p_mini = run_build("--in", str(mini_frag), "--out", str(mini_html), "--strict")
        mini_size = mini_html.stat().st_size if mini_html.is_file() else 999999
        mini_txt = mini_html.read_text(encoding="utf-8") if mini_html.is_file() else ""
        suite.record(
            "modular-runtime: starter doc compiles <45 KB without compare-modal or chart-donut-wrap",
            p_mini.returncode == 0 and mini_size < 45 * 1024 and "compare-modal" not in mini_txt and "chart-donut-wrap" not in mini_txt,
            f"rc={p_mini.returncode}, size={mini_size} bytes ({mini_size/1024:.1f} KB)",
        )

        # 7) Multi-occurrence rule_id + per-location occurrences in --check --json
        multi_frag = td / "multi-occ.frag.html"
        multi_frag.write_text(
            "<!--\ntitle: Multi Occ\ntemplate: doc\nlang: en\n-->\n"
            "<header class=\"hero\"><h1>✨ First Spark</h1></header>\n"
            "<section id=\"s1\" data-toc-title=\"One\"><h2>🚀 Second Launch</h2><p>Short text.</p></section>\n",
            encoding="utf-8",
        )
        p_mo = run_build("--in", str(multi_frag), "--check", "--json")
        mo_ok = False
        mo_err = p_mo.stdout
        try:
            mp = json.loads(p_mo.stdout)
            diags = mp.get("diagnostics") or []
            occs = mp.get("occurrences") or []
            u10_occs = [o for o in occs if o.get("rule_id") == "UNSLOP_10"]
            distinct_lines = {o.get("line") for o in u10_occs if isinstance(o.get("line"), int)}
            mo_ok = (
                p_mo.returncode == 0
                and len(diags) >= 1
                and all(bool(d.get("rule_id")) for d in diags)
                and len(u10_occs) == 2
                and len(distinct_lines) == 2
            )
        except Exception as exc:
            mo_err = f"{exc}\n{p_mo.stdout}\n{p_mo.stderr}"
        suite.record(
            "json-occurrences: multi-occurrence UNSLOP_10 emits distinct line:col entries and rule_id",
            mo_ok,
            mo_err,
        )

        # 8) Optional short_title updates topbar without altering <title>
        st_frag = td / "short-title.frag.html"
        st_html = td / "short-title.html"
        st_frag.write_text(
            "<!--\ntitle: Very Long Architecture Document Title For SEO\nshort_title: Short Bar\ntemplate: doc\nlang: en\n-->\n"
            "<header class=\"hero\"><h1>Very Long Architecture Document Title For SEO</h1></header>\n"
            "<section id=\"s1\" data-toc-title=\"One\"><h2>Overview</h2><p>Compact body.</p></section>\n",
            encoding="utf-8",
        )
        p_st = run_build("--in", str(st_frag), "--out", str(st_html), "--strict")
        st_txt = st_html.read_text(encoding="utf-8") if st_html.is_file() else ""
        suite.record(
            "short-title: topbar renders short_title while <title> preserves full title",
            (
                p_st.returncode == 0
                and "<title>Very Long Architecture Document Title For SEO</title>" in st_txt
                and '<span class="tpl-doc-brand">Short Bar</span>' in st_txt
            ),
            f"rc={p_st.returncode}",
        )

        # 9) Multi-genre --init --genre scaffolds (all 7 including deck) compile cleanly under --strict
        genre_failures: list[str] = []
        for g in ("essay", "spec", "ledger", "briefing", "runbook", "atlas", "deck"):
            gf = td / f"genre-{g}.frag.html"
            gh = td / f"genre-{g}.html"
            pi = run_build("--init", str(gf), "--genre", g)
            pb = run_build("--in", str(gf), "--out", str(gh), "--strict")
            if pi.returncode != 0 or pb.returncode != 0 or not gh.is_file():
                genre_failures.append(f"{g}: init={pi.returncode} build={pb.returncode} {pb.stderr.strip()}")
        suite.record(
            "genre-scaffolds: all 7 --init --genre archetypes (including deck) compile cleanly under --strict",
            len(genre_failures) == 0,
            "; ".join(genre_failures),
        )

        # 10) Progressive context slicing (--catalog --genre & --snippet) cuts input payload < 4.5 KB
        p_cat = run_build("--catalog", "--genre", "deck")
        p_snp = run_build("--snippet", "ledger,spread", "--json")
        snp_ok = False
        try:
            snp_data = json.loads(p_snp.stdout)
            snp_ok = isinstance(snp_data, list) and len(snp_data) == 2 and snp_data[0]["name"] == "ledger"
        except Exception:
            snp_ok = False
        suite.record(
            "progressive-catalog: --catalog --genre deck (<4.5 KB) & --snippet --json return compact slices",
            p_cat.returncode == 0 and "template: deck" in p_cat.stdout.lower() and len(p_cat.stdout) < 4500 and p_snp.returncode == 0 and snp_ok,
            f"cat_len={len(p_cat.stdout)} rc={p_cat.returncode}/{p_snp.returncode}",
        )

        # 11) Zero-dependency Extended Markdown (*.md) front-end & deck-demo pass --strict
        md_demo = ROOT / "examples" / "markdown-demo.md"
        deck_demo = ROOT / "examples" / "deck-demo.frag.html"
        md_out = td / "markdown-demo.html"
        md_deck_src = td / "init-deck.md"
        md_deck_out = td / "init-deck.html"
        p_md_demo = run_build("--in", str(md_demo), "--out", str(md_out), "--strict")
        p_dk_demo = run_build("--in", str(deck_demo), "--check", "--strict")
        p_md_init = run_build("--init", str(md_deck_src), "--genre", "deck")
        p_md_deck = run_build("--in", str(md_deck_src), "--out", str(md_deck_out), "--strict")
        md_txt = md_out.read_text(encoding="utf-8") if md_out.is_file() else ""
        suite.record(
            "markdown-and-deck: examples/markdown-demo.md, deck-demo.frag.html & --init *.md pass --strict",
            (
                p_md_demo.returncode == 0
                and p_dk_demo.returncode == 0
                and p_md_init.returncode == 0
                and p_md_deck.returncode == 0
                and "ed-sidenote" in md_txt
                and "receipt-ledger" in md_txt
            ),
            f"md={p_md_demo.returncode} dk={p_dk_demo.returncode} init_md={p_md_init.returncode}/{p_md_deck.returncode}",
        )


def main() -> int:
    parser = argparse.ArgumentParser(description="Run html-doc-kit fixture regression tests.")
    parser.add_argument(
        "--with-qa",
        action="store_true",
        help="Also run Playwright visual QA (scripts/qa_page.mjs) on before/after fixtures.",
    )
    args = parser.parse_args()

    suite = SuiteRunner()
    check_hard_failures(suite)
    check_warning_fixtures(suite)
    check_clean_fragments(suite)
    check_anti_slop_edge_cases(suite)
    check_init_and_lang(suite)
    check_v03_security_deslop_and_modularity(suite)
    check_catalog_drift(suite)
    check_single_source_and_packaging(suite)
    if args.with_qa:
        check_runtime_qa(suite)

    total = suite.passed + suite.failed
    print(f"\nSummary: {suite.passed}/{total} passed, {suite.failed} failed.")
    return 0 if suite.failed == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
