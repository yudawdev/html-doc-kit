#!/usr/bin/env python3
"""Mirror the lightweight html-doc-kit runtime into skills/html-doc-kit/
so `npx skills add yudawdev/html-doc-kit` installs a 100% self-contained skill.
"""

from __future__ import annotations

import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SKILL_DIR = ROOT / "skills" / "html-doc-kit"

DIRS_TO_SYNC = ("templates", "components", "themes", "recipes")
FILES_TO_SYNC = ("tokens.css", "core.js")
SCRIPTS_TO_SYNC = ("build_page.py", "qa_page.mjs")


def main() -> None:
    SKILL_DIR.mkdir(parents=True, exist_ok=True)

    for rel in DIRS_TO_SYNC:
        dst = SKILL_DIR / rel
        if dst.exists():
            shutil.rmtree(dst)
        shutil.copytree(ROOT / rel, dst)

    for rel in FILES_TO_SYNC:
        shutil.copy2(ROOT / rel, SKILL_DIR / rel)

    scripts_dst = SKILL_DIR / "scripts"
    if scripts_dst.exists():
        shutil.rmtree(scripts_dst)
    scripts_dst.mkdir(parents=True, exist_ok=True)
    for name in SCRIPTS_TO_SYNC:
        shutil.copy2(ROOT / "scripts" / name, scripts_dst / name)

    print("✓ Synced self-contained runtime into skills/html-doc-kit/")


if __name__ == "__main__":
    main()
