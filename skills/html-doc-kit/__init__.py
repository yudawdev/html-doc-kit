"""html-doc-kit: Deterministic HTML document compiler & visual QA gate."""

from __future__ import annotations

import importlib.util
import sys
from pathlib import Path

__version__ = "0.4.0"

_BUILD_SCRIPT = Path(__file__).resolve().parent / "scripts" / "build_page.py"


def _load_build_module():
    spec = importlib.util.spec_from_file_location("html_doc_kit._build_page", _BUILD_SCRIPT)
    assert spec is not None and spec.loader is not None
    mod = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = mod
    spec.loader.exec_module(mod)
    return mod


def cli_main(argv: list[str] | None = None) -> int:
    mod = _load_build_module()
    return int(mod.main(argv))


__all__ = ["__version__", "cli_main"]
