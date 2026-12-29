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
        # Restore original so test stays side-effect free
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
    check_catalog_drift(suite)
    if args.with_qa:
        check_runtime_qa(suite)

    total = suite.passed + suite.failed
    print(f"\nSummary: {suite.passed}/{total} passed, {suite.failed} failed.")
    return 0 if suite.failed == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
