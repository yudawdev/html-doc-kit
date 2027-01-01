#!/usr/bin/env python3
"""Fetch and generate SIL-OFL subsetted WOFF2 @font-face CSS modules for offline studio typography."""

from __future__ import annotations

import base64
import re
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FONTS_DIR = ROOT / "skills" / "html-doc-kit" / "fonts"

SUBSET_CHARS = "".join(chr(c) for c in range(32, 127)) + "’‘“”—–·•↗→←°×±"
UA = (
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36"
)

SPECS = [
    {
        "id": "dm-sans-regular",
        "query": "DM+Sans:opsz,wght@14,400",
        "family": "HDK DM Sans",
        "style": "normal",
        "weight": "400",
        "license": "DM Sans — Copyright 2014 The DM Sans Project Authors / Colophon Foundry (SIL Open Font License 1.1)",
    },
    {
        "id": "dm-sans-semibold",
        "query": "DM+Sans:opsz,wght@14,600",
        "family": "HDK DM Sans",
        "style": "normal",
        "weight": "500 750",
        "license": "DM Sans — Copyright 2014 The DM Sans Project Authors / Colophon Foundry (SIL Open Font License 1.1)",
    },
    {
        "id": "newsreader-regular",
        "query": "Newsreader:opsz,wght@16,400",
        "family": "HDK Newsreader",
        "style": "normal",
        "weight": "400 550",
        "license": "Newsreader — Copyright 2020 Production Type (SIL Open Font License 1.1)",
    },
    {
        "id": "newsreader-italic",
        "query": "Newsreader:ital,opsz,wght@1,16,400",
        "family": "HDK Newsreader",
        "style": "italic",
        "weight": "400 550",
        "license": "Newsreader — Copyright 2020 Production Type (SIL Open Font License 1.1)",
    },
    {
        "id": "instrument-serif-regular",
        "query": "Instrument+Serif:ital@0",
        "family": "HDK Instrument Serif",
        "style": "normal",
        "weight": "400",
        "license": "Instrument Serif — Copyright 2023 The Instrument Project Authors (SIL Open Font License 1.1)",
    },
    {
        "id": "instrument-serif-italic",
        "query": "Instrument+Serif:ital@1",
        "family": "HDK Instrument Serif",
        "style": "italic",
        "weight": "400",
        "license": "Instrument Serif — Copyright 2023 The Instrument Project Authors (SIL Open Font License 1.1)",
    },
    {
        "id": "space-grotesk-bold",
        "query": "Space+Grotesk:wght@700",
        "family": "HDK Space Grotesk",
        "style": "normal",
        "weight": "600 800",
        "license": "Space Grotesk — Copyright 2018 Florian Karsten (SIL Open Font License 1.1)",
    },
    {
        "id": "space-mono-regular",
        "query": "Space+Mono:wght@400",
        "family": "HDK Space Mono",
        "style": "normal",
        "weight": "400",
        "license": "Space Mono — Copyright 2016 Colophon Foundry (SIL Open Font License 1.1)",
    },
    {
        "id": "space-mono-bold",
        "query": "Space+Mono:wght@700",
        "family": "HDK Space Mono",
        "style": "normal",
        "weight": "600 700",
        "license": "Space Mono — Copyright 2016 Colophon Foundry (SIL Open Font License 1.1)",
    },
]


def fetch_bytes(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=15) as resp:
        return resp.read()


def main() -> int:
    FONTS_DIR.mkdir(parents=True, exist_ok=True)
    quoted = urllib.parse.quote(SUBSET_CHARS)
    for sp in SPECS:
        css_url = f"https://fonts.googleapis.com/css2?family={sp['query']}&text={quoted}"
        css_txt = fetch_bytes(css_url).decode("utf-8")
        urls = re.findall(r"url\((https://[^)]+)\)", css_txt)
        if not urls:
            raise RuntimeError(f"No WOFF2 URL returned for {sp['id']}")
        woff2 = fetch_bytes(urls[0])
        b64 = base64.b64encode(woff2).decode("ascii")
        out_css = (
            f"/* @font {sp['id']} | {sp['license']} */\n"
            f"@font-face {{\n"
            f'  font-family: "{sp["family"]}";\n'
            f"  font-style: {sp['style']};\n"
            f"  font-weight: {sp['weight']};\n"
            f"  font-display: swap;\n"
            f"  src: url(\"data:font/woff2;base64,{b64}\") format(\"woff2\");\n"
            f"}}\n"
        )
        dst = FONTS_DIR / f"{sp['id']}.css"
        dst.write_text(out_css, encoding="utf-8")
        print(f"[FONT] {dst.name}: raw={len(woff2)} B, css={round(len(out_css)/1024, 1)} KB")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
