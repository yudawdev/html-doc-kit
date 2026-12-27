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
    check_catalog_drift(suite)
    if args.with_qa:
        check_runtime_qa(suite)

    total = suite.passed + suite.failed
    print(f"\nSummary: {suite.passed}/{total} passed, {suite.failed} failed.")
    return 0 if suite.failed == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
