#!/usr/bin/env python3
"""Backward-compatible check: v0.4.0 uses skills/html-doc-kit/ as the single source of truth."""

from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SKILL_DIR = ROOT / "skills" / "html-doc-kit"

REQUIRED = (
    "tokens.css",
    "core.js",
    "SKILL.md",
    "CATALOG.md",
    "scripts/build_page.py",
    "scripts/qa_page.mjs",
    "fonts",
    "templates",
    "components",
    "themes",
    "recipes",
)


def main() -> int:
    missing = [rel for rel in REQUIRED if not (SKILL_DIR / rel).exists()]
    if missing:
        print(f"[FAIL] Canonical skill directory missing: {', '.join(missing)}", file=sys.stderr)
        return 1
    print("✓ Single-source layout active (skills/html-doc-kit/ is canonical; no sync needed).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
