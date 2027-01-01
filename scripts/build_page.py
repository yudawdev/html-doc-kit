#!/usr/bin/env python3
"""Thin wrapper delegating to the canonical compiler inside skills/html-doc-kit/."""

from __future__ import annotations

import importlib.util
import runpy
import sys
from pathlib import Path

_TARGET = Path(__file__).resolve().parent.parent / "skills" / "html-doc-kit" / "scripts" / "build_page.py"

if __name__ == "__main__":
    runpy.run_path(str(_TARGET), run_name="__main__")
else:
    _spec = importlib.util.spec_from_file_location("_html_doc_kit_build_page", _TARGET)
    assert _spec is not None and _spec.loader is not None
    _mod = importlib.util.module_from_spec(_spec)
    sys.modules[_spec.name] = _mod
    _spec.loader.exec_module(_mod)
    for _k in dir(_mod):
        if not _k.startswith("__"):
            globals()[_k] = getattr(_mod, _k)
