#!/usr/bin/env python3
"""Build all 17 showcase & studio-theme demo pages from examples/showcase/."""

from __future__ import annotations

import argparse
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BUILD_SCRIPT = ROOT / "skills" / "html-doc-kit" / "scripts" / "build_page.py"
THEMES_DIR = ROOT / "skills" / "html-doc-kit" / "themes"
SRC_DIR = ROOT / "examples" / "showcase"
WEB_FRAG = SRC_DIR / "how-the-web-works.frag.html"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Build the 17-page html-doc-kit showcase gallery.")
    parser.add_argument("--out-dir", default=str(ROOT / "docs-site"), help="Output directory (default: ./docs-site)")
    parser.add_argument("--no-theme-switcher", action="store_true", help="Disable the live studio theme switcher")
    args = parser.parse_args(argv)

    out_dir = Path(args.out_dir).expanduser()
    themes_out = out_dir / "themes"
    themes_out.mkdir(parents=True, exist_ok=True)

    extra = [] if args.no_theme_switcher else ["--theme-switcher"]

    cmds = [
        [
            sys.executable,
            str(BUILD_SCRIPT),
            "--rebuild-all",
            "--src-dir",
            str(SRC_DIR),
            "--out-dir",
            str(out_dir),
            "--strict",
            *extra,
        ]
    ]
    for theme_css in sorted(THEMES_DIR.glob("*.css")):
        slug = theme_css.stem
        bespoke_frag = SRC_DIR / "themes" / f"{slug}.frag.html"
        src_frag = bespoke_frag if bespoke_frag.is_file() else WEB_FRAG
        cmds.append([
            sys.executable,
            str(BUILD_SCRIPT),
            "--in",
            str(src_frag),
            "--out",
            str(themes_out / f"{slug}.html"),
            "--theme",
            slug,
            "--strict",
            *extra,
        ])

    for cmd in cmds:
        rc = subprocess.call(cmd, cwd=ROOT)
        if rc != 0:
            return rc
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
