#!/usr/bin/env python3
"""Build all 18 showcase & studio-theme demo pages from examples/showcase/."""

from __future__ import annotations

import argparse
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BUILD_SCRIPT = ROOT / "skills" / "platepress" / "scripts" / "build_page.py"
THEMES_DIR = ROOT / "skills" / "platepress" / "themes"
SRC_DIR = ROOT / "examples" / "showcase"
WEB_FRAG = SRC_DIR / "how-the-web-works.frag.html"
SOCIAL_PREVIEW = ROOT / "assets" / "social-preview.png"
DEFAULT_OG_URL = "https://yudawdev.github.io/platepress/social-preview.png"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Build the 18-page PlatePress showcase gallery.")
    parser.add_argument("--out-dir", default=str(ROOT / "docs-site"), help="Output directory (default: ./docs-site)")
    parser.add_argument("--no-theme-switcher", action="store_true", help="Disable the live studio theme switcher")
    parser.add_argument("--og-image", default=DEFAULT_OG_URL, help="Open Graph social card URL for showcase pages")
    args = parser.parse_args(argv)

    out_dir = Path(args.out_dir).expanduser()
    themes_out = out_dir / "themes"
    themes_out.mkdir(parents=True, exist_ok=True)
    if SOCIAL_PREVIEW.is_file():
        shutil.copy2(SOCIAL_PREVIEW, out_dir / "social-preview.png")

    extra = [] if args.no_theme_switcher else ["--theme-switcher"]
    if args.og_image:
        extra.extend(["--og-image", args.og_image])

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
