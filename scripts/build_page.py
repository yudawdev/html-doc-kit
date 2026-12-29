#!/usr/bin/env python3
"""html-doc-kit assembler, linter, and catalog generator (Python 3 stdlib only)."""

from __future__ import annotations

import argparse
import html
from html.parser import HTMLParser
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TEMPLATES_DIR = ROOT / "templates"
COMPONENTS_DIR = ROOT / "components"
THEMES_DIR = ROOT / "themes"
RECIPES_DIR = ROOT / "recipes"
TOKENS_CSS = ROOT / "tokens.css"
CORE_JS = ROOT / "core.js"
QA_SCRIPT = ROOT / "scripts" / "qa_page.mjs"
CATALOG_MD = (
    ROOT / "CATALOG.md"
    if (ROOT / "CATALOG.md").exists()
    else ROOT / "skills" / "html-doc-kit" / "CATALOG.md"
)

ALLOWED_ACCENTS = ("indigo", "emerald", "slate")
DEFAULT_THEME_KEY = "html_doc_theme"
CJK_RE = re.compile(r"[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]")
HTML_TAG_RE = re.compile(r"<[^>]+>")
LEADING_COMMENT_RE = re.compile(r"^\s*<!--(.*?)-->\s*", re.S)
CSS_HEADER_RE = re.compile(r"^\s*/\*(.*?)\*/\s*", re.S)
CLASS_ATTR_RE = re.compile(r'\bclass\s*=\s*["\']([^"\']+)["\']', re.I)
INLINE_STYLE_RE = re.compile(r'\bstyle\s*=\s*["\']', re.I)
CSS_VAR_DEF_RE = re.compile(r"(--[a-zA-Z0-9_-]+)\s*:")
CSS_VAR_USE_RE = re.compile(r"var\(\s*(--[a-zA-Z0-9_-]+)")
HEX_COLOR_RE = re.compile(r"#[0-9a-fA-F]{3,8}\b")
EXTERNAL_URL_RE = re.compile(r"^\s*https?://", re.I)
CSS_EXT_URL_RE = re.compile(r"url\(\s*['\"]?https?://", re.I)

# Density & readability thresholds (visual ink units: Latin=1, CJK hanzi=2)
MAX_PARAGRAPH_CHARS = 150
MAX_CARD_CHARS = 340
MAX_TABLE_CELL_UNITS = 110
MAX_OPEN_DETAILS_CHARS = 400
MAX_TOC_HEADING_CHARS = 16

# Anti-AI-Slop thresholds & patterns
MAX_KPIS_PER_ROW = 4
MAX_KPI_ROWS_PER_PAGE = 2
LEFT_BORDER_BLOCK_TAGS = {
    "div", "section", "article", "aside", "li", "p", "blockquote", "tr", "td",
}
LEFT_BORDER_DECL_RE = re.compile(
    r"(?:^|;)\s*(border-left|border-inline-start)(?:-(width|style|color))?\s*:\s*([^;]+)",
    re.I,
)
ZERO_OR_NONE_TOKEN_RE = re.compile(
    r"^(?:none|hidden|0(?:[a-z%]+)?|transparent|initial|inherit|unset)$",
    re.I,
)
INLINE_WIDTH_DECL_RE = re.compile(
    r"(?:^|;)\s*width\s*:\s*(?!auto\b|initial\b|inherit\b|unset\b|0+(?:\.0+)?(?:[a-z%]+)?\s*(?:;|!|$))[^;]+",
    re.I,
)
INLINE_HEIGHT_DECL_RE = re.compile(
    r"(?:^|;)\s*height\s*:\s*(?!auto\b|initial\b|inherit\b|unset\b|0+(?:\.0+)?(?:[a-z%]+)?\s*(?:;|!|$))[^;]+",
    re.I,
)
POSITIVE_HTML_DIM_RE = re.compile(r"^\s*(?:0*[1-9]\d*(?:\.\d+)?|0*\.\d*[1-9]\d*)(?:px)?\s*$", re.I)
ASPECT_RATIO_RE = re.compile(
    r"(?:^|;)\s*aspect-ratio\s*:\s*(?!auto\b|initial\b|inherit\b|unset\b)[^;]+",
    re.I,
)
SEMANTIC_BADGE_COLORS = {"green", "amber", "red", "blue"}


def load_known_css_tokens() -> set[str]:
    tokens = set(CSS_VAR_DEF_RE.findall(TOKENS_CSS.read_text(encoding="utf-8")))
    for p in COMPONENTS_DIR.glob("*.css"):
        tokens.update(CSS_VAR_DEF_RE.findall(p.read_text(encoding="utf-8")))
    return tokens


CSS_CLASS_DEF_RE = re.compile(r"(?<![0-9])\.([a-zA-Z][a-zA-Z0-9_-]*)")
CSS_URL_STRIP_RE = re.compile(r"url\([^)]*\)", re.I)
CSS_COMMENT_STRIP_RE = re.compile(r"/\*.*?\*/", re.S)
CSS_DECL_STRIP_RE = re.compile(r"\{[^{}]*\}")


def _extract_selector_classes(css_text: str) -> set[str]:
    cleaned = CSS_URL_STRIP_RE.sub("", CSS_COMMENT_STRIP_RE.sub("", css_text))
    # Strip string literals & leaf declaration blocks (those containing ':' and no nested '{')
    cleaned = re.sub(r'"[^"]*"|\'[^\']*\'', "", cleaned)
    # Replace only leaf rule bodies `{ ... }` (no nested braces) so @media selectors are preserved
    selectors_only = re.sub(r"\{[^{}]*\}", " ", cleaned)
    return set(CSS_CLASS_DEF_RE.findall(selectors_only))


def load_known_css_classes() -> set[str]:
    classes: set[str] = {
        "active", "is-active", "is-hidden", "is-open", "is-visible",
        "is-picked", "is-recommended", "highlight",
        "accent", "green", "amber", "red", "blue", "modal",
    }
    sources = [TOKENS_CSS, *COMPONENTS_DIR.glob("*.css"), *THEMES_DIR.glob("*.css")]
    for p in sources:
        if not p.is_file():
            continue
        classes.update(_extract_selector_classes(p.read_text(encoding="utf-8")))
    for p in TEMPLATES_DIR.glob("*.html"):
        raw = p.read_text(encoding="utf-8")
        m = re.search(r"<style>(.*?)</style>", raw, re.S | re.I)
        if m:
            classes.update(_extract_selector_classes(m.group(1)))
    return classes


def _normalize_kpi_num(text: str) -> str:
    s = re.sub(r"\s+", " ", text).strip().lower()
    if not s:
        return ""
    def _fmt_exact(num: float) -> str:
        out = f"{num:.6f}".rstrip("0").rstrip(".")
        return out or "0"
    m_us = re.fullmatch(r"(\d[\d,]*(?:\.\d+)?)\s*(?:µs|us)", s)
    if m_us:
        val = float(m_us.group(1).replace(",", "")) / 1000.0
        return f"{_fmt_exact(val)} ms"
    m_k = re.fullmatch(r"(\d+(?:\.\d+)?)k", s)
    if m_k:
        val = float(m_k.group(1)) * 1000.0
        return _fmt_exact(val)
    m_num = re.fullmatch(r"(\d[\d,]*(?:\.\d+)?)\s*(ms|s|%|px)?", s)
    if m_num:
        val = float(m_num.group(1).replace(",", ""))
        unit = m_num.group(2) or ""
        return f"{_fmt_exact(val)}{(' ' + unit) if unit else ''}"
    return s


class FragmentAuditParser(HTMLParser):
    """Single-pass stdlib DOM auditor for density, self-containment, and token hygiene."""

    VOID_TAGS = {
        "area", "base", "br", "col", "embed", "hr", "img",
        "input", "link", "meta", "param", "source", "track", "wbr",
    }

    def __init__(self, known_tokens: set[str], known_classes: set[str] | None = None, template_name: str = "doc") -> None:
        super().__init__(convert_charrefs=True)
        self.known_tokens = known_tokens
        self.known_classes = known_classes or set()
        self.template_name = template_name
        self.warnings: list[str] = []
        self.stack: list[tuple[str, set[str], dict[str, str | None]]] = []
        self.in_svg = 0
        self.in_pre = 0
        self.in_details = 0
        self.card_stack: list[list[str]] = []
        self.block_stack: list[tuple[str, list[str]]] = []
        self.cell_stack: list[list[str]] = []
        self.open_details_stack: list[list[str]] = []
        self.section_stack: list[tuple[str, bool, list[str] | None]] = []
        self.in_sec_h2 = False
        self.svg_hex_colors: set[str] = set()
        self.svg_unknown_vars: set[str] = set()
        self.img_missing_alt = 0
        self.img_missing_dims = 0
        self.ext_assets: list[str] = []
        self.dense_blocks: list[tuple[str, int, int, str]] = []
        self.dense_cards: list[tuple[int, int, str]] = []
        self.dense_cells: list[tuple[int, int, str]] = []
        self.long_toc_sections: list[tuple[str, str]] = []
        self.bloated_open_details: list[int] = []
        self.left_border_count = 0
        self.modal_depth = 0
        self.nested_modal_count = 0
        self.is_modal_stack: list[bool] = []
        self.kpi_row_total = 0
        self.kpi_row_stack: list[int] = []
        self.bloated_kpi_rows: list[int] = []
        self.in_thead_tfoot = 0
        self.tbody_stack: list[dict[str, object]] = []
        self.badge_spam_tables: list[tuple[int, int]] = []
        self.inspector_count = 0
        self.unknown_classes: set[str] = set()
        self.auto_toc_count = 0
        self.declared_facets: dict[str, set[str]] = {}
        self.cur_facet_group: str | None = None
        self.item_facets: list[str] = []
        self.declared_ids: set[str] = set()
        self.preset_refs: list[tuple[str, list[str]]] = []
        self.chart_errors: list[str] = []
        self.kpi_row_values: list[set[str]] = []
        self.cur_kpi_num_chunks: list[str] | None = None

    @staticmethod
    def _is_truthy_attr(attr_map: dict[str, str | None], name: str) -> bool:
        if name not in attr_map:
            return False
        val = (attr_map.get(name) or "").strip().lower()
        return val not in ("false", "0", "no")

    @staticmethod
    def _is_modal_container(tag: str, classes: set[str], attr_map: dict[str, str | None]) -> bool:
        if tag == "dialog":
            return True
        if (attr_map.get("role") or "").strip().lower() == "dialog":
            return True
        if (attr_map.get("aria-modal") or "").strip().lower() == "true":
            return True
        return "modal" in classes

    def _allow_all_badges_in_scope(self, tbody_attrs: dict[str, str | None]) -> bool:
        if self._is_truthy_attr(tbody_attrs, "data-allow-all-badges"):
            return True
        for st_tag, st_classes, st_attrs in reversed(self.stack):
            if (st_tag == "table" or "table-wrap" in st_classes) and self._is_truthy_attr(st_attrs, "data-allow-all-badges"):
                return True
        return False

    def _has_colored_left_border(self, style_val: str) -> bool:
        for _prop, subprop, val in LEFT_BORDER_DECL_RE.findall(style_val):
            cleaned = re.sub(r"!important\b", "", val, flags=re.I).strip()
            if not cleaned:
                continue
            tokens = cleaned.split()
            if all(ZERO_OR_NONE_TOKEN_RE.match(tok) for tok in tokens):
                continue
            # Shorthand like `border-left: 0 solid red` or `border-left: 4px none red` renders no visible stripe
            if (subprop or "").lower() in ("", "width", "style") and any(
                tok.lower() in ("none", "hidden") or re.fullmatch(r"0(?:[a-z%]+)?", tok, re.I)
                for tok in tokens
            ):
                continue
            return True
        return False

    def _compact_len(self, chunks: list[str]) -> tuple[int, str]:
        text = re.sub(r"\s+", " ", "".join(chunks)).strip()
        return len(text), text[:36]

    def _ink_units(self, chunks: list[str]) -> tuple[int, int, str]:
        """Compute visual ink units (Latin=1, CJK hanzi=2) so Chinese pages stay as airy as English."""
        text = re.sub(r"\s+", " ", "".join(chunks)).strip()
        cjk = len(CJK_RE.findall(text))
        return len(text) + cjk, len(text), text[:36]

    def _flush_cell(self) -> None:
        if not self.cell_stack:
            return
        chunks = self.cell_stack.pop()
        units, raw_n, snippet = self._ink_units(chunks)
        if units > MAX_TABLE_CELL_UNITS:
            self.dense_cells.append((units, raw_n, snippet))

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        t = tag.lower()
        attr_map = {k.lower(): v for k, v in attrs}
        classes = set((attr_map.get("class") or "").split())

        style_val = attr_map.get("style") or ""

        if t == "img":
            if "alt" not in attr_map:
                self.img_missing_alt += 1
            src = attr_map.get("src") or ""
            if EXTERNAL_URL_RE.match(src):
                self.ext_assets.append(f"<img src={src[:48]}>")
            w_attr = (attr_map.get("width") or "").strip()
            h_attr = (attr_map.get("height") or "").strip()
            has_w = bool((w_attr and POSITIVE_HTML_DIM_RE.match(w_attr)) or (style_val and INLINE_WIDTH_DECL_RE.search(style_val)))
            has_h = bool((h_attr and POSITIVE_HTML_DIM_RE.match(h_attr)) or (style_val and INLINE_HEIGHT_DECL_RE.search(style_val)))
            has_ar = bool(style_val and ASPECT_RATIO_RE.search(style_val))
            if not ((has_w and has_h) or has_ar):
                self.img_missing_dims += 1
        elif t in ("link", "iframe", "video", "audio", "source"):
            ref = attr_map.get("href") or attr_map.get("src") or ""
            if EXTERNAL_URL_RE.match(ref):
                self.ext_assets.append(f"<{t} {ref[:48]}>")

        if style_val and CSS_EXT_URL_RE.search(style_val):
            self.ext_assets.append("inline style url(http...)")

        if t in LEFT_BORDER_BLOCK_TAGS and style_val and self._has_colored_left_border(style_val):
            self.left_border_count += 1

        if (
            self.tbody_stack
            and self.in_thead_tfoot == 0
            and self.tbody_stack[-1]["cur_row_in_progress"]
            and ("pill" in classes or "dot-badge" in classes or "m-dot" in classes)
            and bool(classes & SEMANTIC_BADGE_COLORS)
        ):
            self.tbody_stack[-1]["cur_row_has_colored"] = True

        if self.in_svg == 0 and self.known_classes:
            for c in classes:
                if c not in self.known_classes:
                    self.unknown_classes.add(c)

        if "data-auto-toc" in attr_map:
            self.auto_toc_count += 1

        if "data-facet-group" in attr_map:
            g = (attr_map.get("data-facet-group") or "").strip().lower()
            if g:
                self.declared_facets.setdefault(g, set())
                self.cur_facet_group = g
        if "data-facet-value" in attr_map and self.cur_facet_group:
            v = (attr_map.get("data-facet-value") or "").strip().lower()
            if v and v != "all":
                self.declared_facets.setdefault(self.cur_facet_group, set()).add(v)
        if "data-facets" in attr_map:
            self.item_facets.append((attr_map.get("data-facets") or "").strip())
        for id_attr in ("data-pick-id", "data-item-id"):
            val_id = (attr_map.get(id_attr) or "").strip()
            if val_id:
                self.declared_ids.add(val_id)
        if "data-preset-ids" in attr_map:
            raw_ids = (attr_map.get("data-preset-ids") or "").strip()
            refs = [x.strip() for x in raw_ids.split(",") if x.strip()]
            if refs:
                self.preset_refs.append((attr_map.get("data-preset") or "preset", refs))
        if "data-chart" in attr_map:
            raw_items = attr_map.get("data-chart-items") or ""
            def _reject_const(c: str) -> object:
                raise ValueError(f"Non-standard JSON constant {c}")
            try:
                parsed = json.loads(raw_items, parse_constant=_reject_const)
                if not isinstance(parsed, list) or len(parsed) == 0:
                    self.chart_errors.append("data-chart-items must be a non-empty JSON array")
                else:
                    for it in parsed:
                        if (
                            not isinstance(it, dict)
                            or not isinstance(it.get("label"), str)
                            or not it["label"].strip()
                            or isinstance(it.get("value"), bool)
                            or not isinstance(it.get("value"), (int, float))
                        ):
                            self.chart_errors.append("each data-chart-items entry requires non-empty string 'label' and numeric 'value'")
                            break
            except Exception:
                self.chart_errors.append("invalid JSON in data-chart-items")

        if t == "svg":
            self.in_svg += 1

        if self.in_svg > 0:
            for k in ("fill", "stroke", "stop-color", "color", "style"):
                val = attr_map.get(k) or ""
                if not val:
                    continue
                for hx in HEX_COLOR_RE.findall(val):
                    self.svg_hex_colors.add(hx)
                for var_name in CSS_VAR_USE_RE.findall(val):
                    if var_name not in self.known_tokens:
                        self.svg_unknown_vars.add(var_name)

        if t in self.VOID_TAGS:
            return

        is_modal = self._is_modal_container(t, classes, attr_map)
        if is_modal:
            if self.modal_depth > 0:
                self.nested_modal_count += 1
            self.modal_depth += 1

        if t in ("thead", "tfoot"):
            self.in_thead_tfoot += 1
        elif t in ("table", "tbody"):
            # Finalize any open implicit row on parent table before entering explicit <tbody>
            if t == "tbody" and self.tbody_stack and self.tbody_stack[-1]["cur_row_in_progress"]:
                ptb = self.tbody_stack[-1]
                if ptb["cur_row_has_td"]:
                    ptb["rows"] = int(ptb["rows"]) + 1
                    if ptb["cur_row_has_colored"]:
                        ptb["colored_rows"] = int(ptb["colored_rows"]) + 1
                ptb["cur_row_in_progress"] = False
                ptb["cur_row_has_colored"] = False
                ptb["cur_row_has_td"] = False
            self.tbody_stack.append({
                "tag": t,
                "skip": self._allow_all_badges_in_scope(attr_map),
                "rows": 0,
                "colored_rows": 0,
                "cur_row_in_progress": False,
                "cur_row_has_colored": False,
                "cur_row_has_td": False,
            })
        elif t == "tr" and self.tbody_stack and self.in_thead_tfoot == 0:
            tb = self.tbody_stack[-1]
            if tb["cur_row_in_progress"] and tb["cur_row_has_td"]:
                tb["rows"] = int(tb["rows"]) + 1
                if tb["cur_row_has_colored"]:
                    tb["colored_rows"] = int(tb["colored_rows"]) + 1
            tb["cur_row_in_progress"] = True
            tb["cur_row_has_colored"] = False
            tb["cur_row_has_td"] = False
        elif t == "td" and self.tbody_stack and self.in_thead_tfoot == 0:
            tb = self.tbody_stack[-1]
            if tb["cur_row_in_progress"]:
                tb["cur_row_has_td"] = True

        if "kpi-row" in classes:
            self.kpi_row_total += 1
            self.kpi_row_stack.append(0)
            self.kpi_row_values.append(set())
        elif "kpi" in classes and self.kpi_row_stack:
            self.kpi_row_stack[-1] += 1
        elif "kpi-num" in classes and self.kpi_row_values:
            self.cur_kpi_num_chunks = []

        if ("inspector" in classes or "data-inspector" in attr_map) and not self._is_truthy_attr(attr_map, "data-allow-inspector"):
            self.inspector_count += 1

        self.stack.append((t, classes, attr_map))
        self.is_modal_stack.append(is_modal)
        if t == "pre":
            self.in_pre += 1
        elif t == "details":
            self.in_details += 1
            if "open" in attr_map:
                self.open_details_stack.append([])
        elif t == "section" and attr_map.get("id"):
            has_toc = bool(attr_map.get("data-toc-title"))
            self.section_stack.append((attr_map["id"] or "", has_toc, None))
        elif t == "h2" and self.section_stack and not self.section_stack[-1][1] and self.section_stack[-1][2] is None:
            sec_id, has_toc, _ = self.section_stack[-1]
            self.section_stack[-1] = (sec_id, has_toc, [])
            self.in_sec_h2 = True

        if "card" in classes and self.in_details == 0:
            self.card_stack.append([])

        if (t in ("p", "li") or "ed-row-body" in classes) and self.in_pre == 0 and self.in_details == 0 and self.in_svg == 0:
            bkey = "ed-row-body" if "ed-row-body" in classes else t
            self.block_stack.append((bkey, []))
        elif t in ("td", "th") and self.in_pre == 0 and self.in_details == 0 and self.in_svg == 0:
            if self.cell_stack:
                self._flush_cell()
            if t == "td":
                self.cell_stack.append([])

    def handle_data(self, data: str) -> None:
        if self.in_svg > 0:
            return
        if self.cur_kpi_num_chunks is not None:
            self.cur_kpi_num_chunks.append(data)
        if self.in_sec_h2 and self.section_stack and self.section_stack[-1][2] is not None:
            self.section_stack[-1][2].append(data)
        if self.open_details_stack and self.in_pre == 0:
            self.open_details_stack[-1].append(data)
        if self.in_pre == 0 and self.in_details == 0:
            if self.card_stack:
                self.card_stack[-1].append(data)
            if self.block_stack:
                self.block_stack[-1][1].append(data)
            if self.cell_stack:
                self.cell_stack[-1].append(data)

    def handle_endtag(self, tag: str) -> None:
        t = tag.lower()
        if t == "svg" and self.in_svg > 0:
            self.in_svg -= 1
        if t == "h2" and self.in_sec_h2:
            self.in_sec_h2 = False

        # Pop matching tag from stack
        matched_classes: set[str] = set()
        matched_attrs: dict[str, str | None] = {}
        matched_modal = False
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i][0] == t:
                _, matched_classes, matched_attrs = self.stack.pop(i)
                matched_modal = self.is_modal_stack.pop(i)
                break

        if matched_modal and self.modal_depth > 0:
            self.modal_depth -= 1

        if t in ("thead", "tfoot") and self.in_thead_tfoot > 0:
            self.in_thead_tfoot -= 1
        elif t == "tr" and self.tbody_stack and self.in_thead_tfoot == 0:
            tb = self.tbody_stack[-1]
            if tb["cur_row_in_progress"]:
                if tb["cur_row_has_td"]:
                    tb["rows"] = int(tb["rows"]) + 1
                    if tb["cur_row_has_colored"]:
                        tb["colored_rows"] = int(tb["colored_rows"]) + 1
                tb["cur_row_in_progress"] = False
                tb["cur_row_has_colored"] = False
                tb["cur_row_has_td"] = False
        elif t in ("tbody", "table") and self.tbody_stack and self.tbody_stack[-1]["tag"] == t:
            tb = self.tbody_stack.pop()
            if tb["cur_row_in_progress"] and tb["cur_row_has_td"]:
                tb["rows"] = int(tb["rows"]) + 1
                if tb["cur_row_has_colored"]:
                    tb["colored_rows"] = int(tb["colored_rows"]) + 1
            n_rows = int(tb["rows"])
            colored_rows = int(tb["colored_rows"])
            if not tb["skip"] and n_rows >= 3 and (colored_rows / n_rows) >= 0.75:
                self.badge_spam_tables.append((n_rows, colored_rows))

        if "data-facet-group" in matched_attrs:
            self.cur_facet_group = None

        if "kpi-num" in matched_classes and self.cur_kpi_num_chunks is not None:
            norm = _normalize_kpi_num("".join(self.cur_kpi_num_chunks))
            if norm and self.kpi_row_values:
                self.kpi_row_values[-1].add(norm)
            self.cur_kpi_num_chunks = None

        if "kpi-row" in matched_classes and self.kpi_row_stack:
            kpi_count = self.kpi_row_stack.pop()
            if kpi_count > MAX_KPIS_PER_ROW:
                self.bloated_kpi_rows.append(kpi_count)

        bkey = "ed-row-body" if "ed-row-body" in matched_classes else t
        if (t in ("p", "li") or "ed-row-body" in matched_classes) and self.block_stack and self.block_stack[-1][0] == bkey:
            btag, chunks = self.block_stack.pop()
            units, raw_n, snippet = self._ink_units(chunks)
            if units > MAX_PARAGRAPH_CHARS:
                self.dense_blocks.append((btag, units, raw_n, snippet))

        if t == "td" and self.cell_stack:
            self._flush_cell()
        elif t in ("tr", "tbody", "table") and self.cell_stack:
            self._flush_cell()

        if "card" in matched_classes and self.card_stack:
            chunks = self.card_stack.pop()
            units, raw_n, snippet = self._ink_units(chunks)
            if units > MAX_CARD_CHARS:
                self.dense_cards.append((units, raw_n, snippet))

        if t == "pre" and self.in_pre > 0:
            self.in_pre -= 1
        elif t == "details":
            if self.in_details > 0:
                self.in_details -= 1
            if "open" in matched_attrs and self.open_details_stack:
                chunks = self.open_details_stack.pop()
                n, _ = self._compact_len(chunks)
                if n > MAX_OPEN_DETAILS_CHARS:
                    self.bloated_open_details.append(n)
        elif t == "section" and matched_attrs.get("id") and self.section_stack:
            sec_id, has_toc, h2_chunks = self.section_stack.pop()
            if not has_toc and h2_chunks:
                n, txt = self._compact_len(h2_chunks)
                if n > MAX_TOC_HEADING_CHARS:
                    self.long_toc_sections.append((sec_id, txt))

    def build_warnings(self) -> list[str]:
        out: list[str] = []
        if self.ext_assets:
            sample = ", ".join(self.ext_assets[:3])
            out.append(f"External asset URL(s) detected ({len(self.ext_assets)}: {sample}); standalone HTML should stay offline self-contained.")
        if self.img_missing_alt:
            out.append(f"{self.img_missing_alt} <img> tag(s) missing alt attribute.")
        if self.svg_hex_colors:
            out.append(f"Hardcoded hex color(s) inside <svg>: {', '.join(sorted(self.svg_hex_colors)[:5])}; use tokens.css var(--*) for light/dark sync.")
        if self.svg_unknown_vars:
            out.append(f"Undefined CSS token(s) inside <svg>: {', '.join(sorted(self.svg_unknown_vars))}; verify names in tokens.css.")
        if self.dense_blocks:
            worst = max(self.dense_blocks, key=lambda x: x[1])
            out.append(
                f"Text density: {len(self.dense_blocks)} <p>/<li>/.ed-row-body block(s) exceed {MAX_PARAGRAPH_CHARS} ink units "
                f"(~75 CJK / 150 Latin; max {worst[1]} units / {worst[2]} chars: '{worst[3]}…'); split into clear short paragraphs/bullets or move reference detail to <details> "
                f"(do not compress into cryptic jargon by dropping context, subjects, or examples)."
            )
        if self.dense_cells:
            worst = max(self.dense_cells, key=lambda x: x[0])
            out.append(
                f"Table cell density: {len(self.dense_cells)} <td> cell(s) exceed {MAX_TABLE_CELL_UNITS} ink units "
                f"(~55 CJK / 110 Latin; max {worst[0]} units / {worst[1]} chars: '{worst[2]}…'); keep cells concise (1-2 lines) or move long prose to .ed-rows/<details>."
            )
        if self.dense_cards:
            worst = max(self.dense_cards, key=lambda x: x[0])
            out.append(
                f"Card density: {len(self.dense_cards)} .card block(s) exceed {MAX_CARD_CHARS} ink units "
                f"(~170 CJK / 340 Latin; max {worst[0]} units / {worst[1]} chars: '{worst[2]}…'); split into separate cards or move supporting notes to <details> "
                f"(never strip clarity or examples just to fit one card)."
            )
        if self.bloated_open_details:
            out.append(
                f"{len(self.bloated_open_details)} default-open <details open> exceed {MAX_OPEN_DETAILS_CHARS} chars; remove 'open' to keep initial view airy."
            )
        if self.long_toc_sections:
            ids = ", ".join(f"#{sid}" for sid, _ in self.long_toc_sections[:4])
            out.append(f"Section(s) {ids} have long <h2> (> {MAX_TOC_HEADING_CHARS} chars) without data-toc-title; add short sidebar labels.")
        if self.left_border_count:
            out.append(
                f"Decorative left border (#1 No colored left borders): {self.left_border_count} inline style border-left/border-inline-start stripe(s) found; replace with .card[data-tone] or .callout[data-tone]."
            )
        if self.nested_modal_count:
            out.append(
                f"Nested modal (#3 Never nest modals): {self.nested_modal_count} modal container(s) nested inside another dialog/modal; flatten into .ed-rows or .tabs-line."
            )
        if self.inspector_count:
            out.append(
                f"Hidden click-through stepper (deprecated .inspector): {self.inspector_count} .inspector box(es) hide readable prose behind Previous/Next clicks; lay out stages flat with .ed-rows or .table-wrap.matrix (pass data-allow-inspector only for legacy compatibility)."
            )
        if self.unknown_classes:
            sample = ", ".join(f".{c}" for c in sorted(self.unknown_classes)[:6])
            out.append(
                f"Unknown CSS class(es) not registered in tokens/components/themes ({len(self.unknown_classes)}: {sample}); use verified classes from CATALOG.md."
            )
        if self.auto_toc_count > 0 and self.template_name in ("doc", "map"):
            out.append(
                f"Duplicate [data-auto-toc]: template '{self.template_name}' already renders a sticky sidebar TOC; remove manual <nav data-auto-toc> from fragment."
            )
        if self.chart_errors:
            out.append(f"Chart config error: {'; '.join(dict.fromkeys(self.chart_errors))}.")
        # Validate data-facets syntax & declared facet groups
        malformed_facets: list[str] = []
        unknown_facet_vals: list[str] = []
        for raw in self.item_facets:
            if not raw:
                continue
            for part in raw.split(","):
                p = part.strip()
                if not p or ":" not in p:
                    malformed_facets.append(raw[:48])
                    continue
                k, v = p.split(":", 1)
                k = k.strip().lower()
                v = v.strip().lower()
                if not k or not v or re.search(r"\s+\S+:", v):
                    malformed_facets.append(raw[:48])
                    continue
                toks = v.split("|")
                if any(not tok.strip() for tok in toks):
                    malformed_facets.append(raw[:48])
                    continue
                if self.declared_facets:
                    if k not in self.declared_facets:
                        unknown_facet_vals.append(f"{k}:{v}")
                    else:
                        for tok in toks:
                            tok = tok.strip()
                            if tok not in self.declared_facets[k]:
                                unknown_facet_vals.append(f"{k}:{tok}")
        if malformed_facets:
            out.append(
                f"Malformed data-facets (use comma-separated 'k:v1|v2,k2:v3', not spaces): {', '.join(list(dict.fromkeys(malformed_facets))[:3])}."
            )
        if unknown_facet_vals:
            out.append(
                f"Undeclared data-facets value(s) not matching any [data-facet-group]/[data-facet-value]: {', '.join(list(dict.fromkeys(unknown_facet_vals))[:4])}."
            )
        missing_preset_ids: list[str] = []
        if self.preset_refs:
            for pname, refs in self.preset_refs:
                for rid in refs:
                    if rid not in self.declared_ids:
                        missing_preset_ids.append(f"{pname}->{rid}")
        if missing_preset_ids:
            out.append(
                f"Preset references unknown data-pick-id/data-item-id: {', '.join(missing_preset_ids[:4])}."
            )
        if len(self.kpi_row_values) >= 2:
            for i in range(len(self.kpi_row_values)):
                for j in range(i + 1, len(self.kpi_row_values)):
                    overlap = sorted(self.kpi_row_values[i] & self.kpi_row_values[j])
                    if len(overlap) >= 2:
                        out.append(
                            f"Redundant KPI repetition across sections ({', '.join(overlap[:4])}); say each metric once instead of repeating Hero KPIs in body sections."
                        )
                        break
        if self.bloated_kpi_rows or self.kpi_row_total > MAX_KPI_ROWS_PER_PAGE:
            parts: list[str] = []
            if self.bloated_kpi_rows:
                parts.append(f".kpi-row with {max(self.bloated_kpi_rows)} .kpi cards (max {MAX_KPIS_PER_ROW})")
            if self.kpi_row_total > MAX_KPI_ROWS_PER_PAGE:
                parts.append(f"{self.kpi_row_total} .kpi-row strips on one page (max {MAX_KPI_ROWS_PER_PAGE})")
            out.append(
                f"KPI bloat (#5 Critique it, then delete more): {'; '.join(parts)}; keep 2–4 high-signal metrics per .kpi-row and drop filler top bars."
            )
        if self.badge_spam_tables:
            sample = ", ".join(f"{c}/{n} rows" for n, c in self.badge_spam_tables[:3])
            out.append(
                f"Badge spam (#6 Badges are for exceptions): {len(self.badge_spam_tables)} table(s) color every row with status badges ({sample}); keep routine rows as plain text or neutral .pill and badge exceptions/blockers only (or mark data-allow-all-badges when intentional)."
            )
        if self.img_missing_dims:
            out.append(
                f"Layout shift risk (#7 No layout shift): {self.img_missing_dims} <img> tag(s) missing width+height or aspect-ratio; reserve explicit dimensions to prevent CLS."
            )
        return out


def parse_kv_block(text: str) -> dict[str, str]:
    meta: dict[str, str] = {}
    for raw in text.splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        if ":" in line:
            k, v = line.split(":", 1)
            meta[k.strip().lower()] = v.strip()
    return meta


def parse_component_meta(path: Path) -> dict[str, object]:
    raw = path.read_text(encoding="utf-8")
    m = CSS_HEADER_RE.match(raw)
    summary = ""
    status = "active"
    triggers: list[str] = []
    example = ""
    body = raw
    if m:
        body = raw[m.end():].strip()
        for line in m.group(1).splitlines():
            s = line.strip()
            if s.startswith("@summary "):
                summary = s[len("@summary "):].strip()
            elif s.startswith("@status "):
                status = s[len("@status "):].strip().lower()
            elif s.startswith("@triggers "):
                triggers = [t.strip() for t in s[len("@triggers "):].split(",") if t.strip()]
            elif s.startswith("@example "):
                example = s[len("@example "):].strip()
    return {
        "name": path.stem,
        "status": status,
        "summary": summary or "(no summary)",
        "triggers": triggers,
        "example": example,
        "css": body,
    }


def parse_template_meta(path: Path) -> dict[str, str]:
    raw = path.read_text(encoding="utf-8")
    m = LEADING_COMMENT_RE.match(raw)
    meta: dict[str, str] = {}
    body = raw
    if m:
        meta = parse_kv_block(m.group(1))
        body = raw[m.end():]
    return {
        "name": meta.get("name", path.stem),
        "summary": meta.get("summary", "(no summary)"),
        "best_for": meta.get("best_for", ""),
        "html": body,
    }


def load_components() -> dict[str, dict[str, object]]:
    out: dict[str, dict[str, object]] = {}
    for p in sorted(COMPONENTS_DIR.glob("*.css")):
        info = parse_component_meta(p)
        out[str(info["name"])] = info
    return out


def load_templates() -> dict[str, dict[str, str]]:
    out: dict[str, dict[str, str]] = {}
    for p in sorted(TEMPLATES_DIR.glob("*.html")):
        info = parse_template_meta(p)
        out[p.stem] = info
    return out


def load_themes() -> dict[str, dict[str, str]]:
    out: dict[str, dict[str, str]] = {}
    if not THEMES_DIR.is_dir():
        return out
    for p in sorted(THEMES_DIR.glob("*.css")):
        raw = p.read_text(encoding="utf-8")
        m = CSS_HEADER_RE.match(raw)
        summary = ""
        default_mode = "auto"
        best_for = ""
        body = raw
        if m:
            body = raw[m.end():].strip()
            for line in m.group(1).splitlines():
                s = line.strip()
                if s.startswith("@summary "):
                    summary = s[len("@summary "):].strip()
                elif s.startswith("@default_mode "):
                    default_mode = s[len("@default_mode "):].strip()
                elif s.startswith("@best_for "):
                    best_for = s[len("@best_for "):].strip()
        out[p.stem] = {
            "name": p.stem,
            "summary": summary or "(no summary)",
            "default_mode": default_mode,
            "best_for": best_for,
            "css": body,
        }
    return out


def load_recipes() -> dict[str, dict[str, object]]:
    out: dict[str, dict[str, object]] = {}
    if not RECIPES_DIR.is_dir():
        return out
    for p in sorted(RECIPES_DIR.glob("*.json")):
        try:
            data = json.loads(p.read_text(encoding="utf-8"))
        except Exception as exc:
            print(f"[WARN] Failed to parse recipe {p.name}: {exc}", file=sys.stderr)
            continue
        rid = str(data.get("id") or p.stem)
        data["id"] = rid
        data["_path"] = str(p)
        out[rid] = data
    return out


def resolve_recipe_entry_points(recipe: dict[str, object]) -> list[dict[str, object]]:
    """Resolve each entry_point pattern to exact 1-based line numbers in repo files."""
    resolved: list[dict[str, object]] = []
    raw_eps = recipe.get("entry_points") or []
    if not isinstance(raw_eps, list):
        return resolved
    for ep in raw_eps:
        if not isinstance(ep, dict):
            continue
        rel_file = str(ep.get("file") or "")
        pattern = str(ep.get("pattern") or "")
        fpath = ROOT / rel_file if rel_file else None
        line_no: int | None = None
        snippet = ""
        if fpath and fpath.is_file() and pattern:
            for idx, line in enumerate(fpath.read_text(encoding="utf-8").splitlines(), 1):
                if pattern in line:
                    line_no = idx
                    snippet = line.strip()
                    break
        resolved.append({
            "label": str(ep.get("label") or ""),
            "file": rel_file,
            "line": line_no,
            "pattern": pattern,
            "snippet": snippet,
            "note": str(ep.get("note") or ""),
        })
    return resolved


def show_recipe(target: str, as_json: bool = False) -> int:
    recipes = load_recipes()
    if target == "all":
        payload = []
        for rid, rec in recipes.items():
            item = dict(rec)
            item.pop("_path", None)
            item["resolved_entry_points"] = resolve_recipe_entry_points(rec)
            payload.append(item)
        if as_json:
            print(json.dumps(payload, indent=2, ensure_ascii=False))
            return 0
        for idx, item in enumerate(payload):
            if idx > 0:
                print("\n" + "=" * 64 + "\n")
            _print_recipe_text(item)
        return 0

    rec = recipes.get(target)
    if not rec:
        avail = ", ".join(sorted(recipes)) or "(none)"
        print(f"[FAIL] Recipe '{target}' not found. Available: {avail}", file=sys.stderr)
        return 1

    item = dict(rec)
    item.pop("_path", None)
    item["resolved_entry_points"] = resolve_recipe_entry_points(rec)
    if as_json:
        print(json.dumps(item, indent=2, ensure_ascii=False))
        return 0
    _print_recipe_text(item)
    return 0


def _print_recipe_text(item: dict[str, object]) -> None:
    print(f"# Recipe:  {item['id']} ({item.get('kind', 'unknown')}) — {item.get('title', '')}")
    if item.get("summary"):
        print(f"# Summary: {item['summary']}")
    print()
    for section, label in (("keep", "KEEP (核心不变量 / 勿破坏)"), ("change", "CHANGE (业务内容与数据插槽)"), ("check", "CHECK (验收检查点)")):
        vals = item.get(section) or []
        print(f"## {label}")
        if isinstance(vals, list):
            for v in vals:
                print(f"  - {v}")
        print()
    eps = item.get("resolved_entry_points") or []
    if isinstance(eps, list) and eps:
        print("## ENTRY POINTS (改造入口行号)")
        for ep in eps:
            loc = f"{ep['file']}:L{ep['line']}" if ep.get("line") else f"{ep['file']} (pattern: {ep.get('pattern')})"
            note = f" — {ep['note']}" if ep.get("note") else ""
            print(f"  - [{ep['label']}] {loc}{note}")


def list_recipes(as_json: bool = False) -> int:
    recipes = load_recipes()
    if as_json:
        out = [
            {
                "id": rid,
                "kind": rec.get("kind", ""),
                "title": rec.get("title", ""),
                "summary": rec.get("summary", ""),
            }
            for rid, rec in recipes.items()
        ]
        print(json.dumps(out, indent=2, ensure_ascii=False))
        return 0
    if not recipes:
        print("No recipes found in recipes/.")
        return 0
    print(f"HTML-DOC-KIT Recipes ({len(recipes)}):")
    for rid, rec in recipes.items():
        print(f"  - {rid:<12} [{rec.get('kind', '?'):<9}] {rec.get('summary', '')}")
    print("\nRun: python3 scripts/build_page.py --recipe <id>")
    return 0


def parse_fragment(path: Path) -> tuple[dict[str, str], str]:
    raw = path.read_text(encoding="utf-8")
    m = LEADING_COMMENT_RE.match(raw)
    if m:
        return parse_kv_block(m.group(1)), raw[m.end():].strip()
    return {}, raw.strip()


def detect_components(body: str, components: dict[str, dict[str, object]]) -> list[str]:
    classes: set[str] = set()
    for m in CLASS_ATTR_RE.finditer(body):
        for cls in m.group(1).split():
            classes.add(cls.strip())

    used: list[str] = []
    for name, info in components.items():
        triggers = info["triggers"]
        assert isinstance(triggers, list)
        matched = False
        for trig in triggers:
            if trig.startswith("."):
                if trig[1:] in classes:
                    matched = True
                    break
            elif trig in body:
                matched = True
                break
        if matched:
            used.append(name)
    return used


def lint_fragment(
    body: str,
    meta: dict[str, str],
    templates: dict[str, dict[str, str]],
    components: dict[str, dict[str, object]],
    template_name: str,
    accent: str,
    explicit_uses: list[str],
) -> tuple[list[str], list[str]]:
    errors: list[str] = []
    warnings: list[str] = []

    if re.search(r"<\s*style\b", body, re.I):
        errors.append("Forbidden <style> block in fragment. Put reusable styles in components/*.css.")
    if re.search(r"<\s*script\b", body, re.I):
        errors.append("Forbidden <script> block in fragment. Put shared interactions in core.js.")
    if re.search(r"<!DOCTYPE|<\s*html\b|<\s*head\b|<\s*body\b", body, re.I):
        errors.append("Fragment must contain body markup only (no <!DOCTYPE>/<html>/<head>/<body>).")

    if template_name not in templates:
        errors.append(f"Unknown template '{template_name}'. Available: {', '.join(sorted(templates))}")
    if accent not in ALLOWED_ACCENTS:
        errors.append(f"Unknown accent '{accent}'. Allowed: {', '.join(ALLOWED_ACCENTS)}")

    for comp in explicit_uses:
        if comp not in components:
            errors.append(f"Unknown component '{comp}' in uses. Available: {', '.join(sorted(components))}")

    inline_styles = len(INLINE_STYLE_RE.findall(body))
    if inline_styles > 8:
        warnings.append(f"Found {inline_styles} inline style= attributes; prefer component classes from CATALOG.md.")

    auditor = FragmentAuditParser(load_known_css_tokens(), load_known_css_classes(), template_name)
    auditor.feed(body)
    warnings.extend(auditor.build_warnings())

    return errors, warnings


def run_visual_qa(html_path: Path, qa_out: Path | None = None) -> int:
    node = shutil.which("node")
    if not node:
        print("[FAIL] node not found; cannot run --qa visual check.", file=sys.stderr)
        return 1
    if not QA_SCRIPT.is_file():
        print(f"[FAIL] QA script missing: {QA_SCRIPT}", file=sys.stderr)
        return 1
    cmd = [node, str(QA_SCRIPT), str(html_path)]
    if qa_out is not None:
        cmd.extend(["--out", str(qa_out)])
    proc = subprocess.run(cmd)
    return proc.returncode


def resolve_lang(body: str, title: str, cli_lang: str | None, meta_lang: str | None) -> str:
    if cli_lang:
        return cli_lang.strip()
    if meta_lang:
        return meta_lang.strip()
    plain = HTML_TAG_RE.sub(" ", f"{title} {body}")
    non_ws = re.sub(r"\s+", "", plain)
    if not non_ws:
        return "en"
    cjk_count = len(CJK_RE.findall(non_ws))
    cjk_ratio = cjk_count / len(non_ws)
    if cjk_ratio >= 0.15 or (cjk_count >= 40 and cjk_ratio >= 0.05):
        return "zh-CN"
    return "en"


def ui_strings(lang: str) -> dict[str, str]:
    if lang.lower().startswith("zh"):
        return {
            "toc_heading": "章节导览",
            "theme_label": "🌙 深色",
            "theme_toggle_aria": "切换亮暗主题",
            "search_placeholder": "过滤条目关键词…",
            "search_aria": "过滤页面条目",
        }
    return {
        "toc_heading": "On this page",
        "theme_label": "🌙 Dark",
        "theme_toggle_aria": "Toggle light/dark theme",
        "search_placeholder": "Filter items…",
        "search_aria": "Filter page items",
    }


def build_one(
    in_path: Path,
    out_path: Path | None,
    cli_title: str | None = None,
    cli_template: str | None = None,
    cli_accent: str | None = None,
    cli_theme: str | None = None,
    cli_theme_key: str | None = None,
    cli_lang: str | None = None,
    check_only: bool = False,
    strict: bool = False,
    run_qa: bool = False,
    qa_out: Path | None = None,
) -> int:
    templates = load_templates()
    components = load_components()
    themes = load_themes()
    meta, body = parse_fragment(in_path)

    title = cli_title or meta.get("title") or in_path.stem.replace(".frag", "")
    template_name = cli_template or meta.get("template") or "doc"
    accent = cli_accent or meta.get("accent") or "indigo"
    theme_preset = (cli_theme or meta.get("theme") or "default").strip().lower()
    theme_key = (
        cli_theme_key
        or os.environ.get("HTML_DOC_THEME_KEY")
        or meta.get("theme_key")
        or DEFAULT_THEME_KEY
    )
    lang = resolve_lang(body, title, cli_lang, meta.get("lang"))
    strings = ui_strings(lang)
    eyebrow_meta = meta.get("eyebrow") or f"HTML-DOC-KIT · {template_name.upper()}"

    explicit_uses = [u.strip() for u in meta.get("uses", "").split(",") if u.strip()]
    errors, warnings = lint_fragment(
        body, meta, templates, components, template_name, accent, explicit_uses
    )
    if theme_preset != "default" and theme_preset not in themes:
        errors.append(
            f"Unknown theme '{theme_preset}'. Available: default, {', '.join(sorted(themes))}"
        )

    for w in warnings:
        print(f"[WARN] {in_path.name}: {w}", file=sys.stderr)
    if strict and warnings:
        errors.extend(f"(strict) {w}" for w in warnings)
    if errors:
        for e in errors:
            print(f"[FAIL] {in_path.name}: {e}", file=sys.stderr)
        return 1

    detected = detect_components(body, components)
    chosen = sorted(set(explicit_uses) | set(detected))

    if check_only:
        print(
            f"[OK] {in_path.name} -> template={template_name} theme={theme_preset} accent={accent} "
            f"lang={lang} theme_key={theme_key} components=[{', '.join(chosen) or 'none'}]"
        )
        return 0

    if out_path is None:
        meta_out = meta.get("out")
        if meta_out:
            out_path = Path(meta_out).expanduser()
        else:
            stem = in_path.name.replace(".frag.html", "").replace(".html", "")
            out_path = in_path.with_name(f"{stem}.html")

    css_parts = [TOKENS_CSS.read_text(encoding="utf-8").strip()]
    for name in chosen:
        css_parts.append(f"/* component: {name} */\n{components[name]['css']}")
    combined_css = "\n\n".join(css_parts)
    theme_css = f"/* theme: {theme_preset} */\n{themes[theme_preset]['css']}" if theme_preset in themes else ""
    default_mode = themes[theme_preset]["default_mode"] if theme_preset in themes else "auto"
    js_code = CORE_JS.read_text(encoding="utf-8").strip()

    tpl_html = templates[template_name]["html"]
    replacements = {
        "{{title}}": html.escape(title),
        "{{lang}}": html.escape(lang),
        "{{accent}}": html.escape(accent),
        "{{theme_key}}": html.escape(theme_key),
        "{{theme_preset}}": html.escape(theme_preset),
        "{{default_mode}}": html.escape(default_mode),
        "{{eyebrow_meta}}": html.escape(eyebrow_meta),
        "{{toc_heading}}": html.escape(strings["toc_heading"]),
        "{{theme_label}}": html.escape(strings["theme_label"]),
        "{{theme_toggle_aria}}": html.escape(strings["theme_toggle_aria"]),
        "{{search_placeholder}}": html.escape(strings["search_placeholder"]),
        "{{search_aria}}": html.escape(strings["search_aria"]),
        "{{css}}": combined_css,
        "{{theme_css}}": theme_css,
        "{{body}}": body,
        "{{js}}": js_code,
    }
    rendered = re.sub(r"\{\{[a-z_]+\}\}", lambda m: replacements.get(m.group(0), m.group(0)), tpl_html)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    if run_qa:
        import tempfile
        fd, tmp_name = tempfile.mkstemp(prefix=f".{out_path.name}.", suffix=".qa-tmp.html", dir=str(out_path.parent))
        tmp_path = Path(tmp_name)
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as fh:
                fh.write(rendered)
            qa_rc = run_visual_qa(tmp_path, qa_out=qa_out)
            if qa_rc != 0:
                return qa_rc
            os.replace(tmp_path, out_path)
            tmp_path = None  # type: ignore[assignment]
        finally:
            if tmp_path is not None and tmp_path.exists():
                try:
                    tmp_path.unlink()
                except OSError:
                    pass
        size_kb = round(out_path.stat().st_size / 1024, 1)
        print(
            f"[BUILT] {out_path} ({size_kb} KB) | template={template_name} theme={theme_preset} accent={accent} "
            f"lang={lang} theme_key={theme_key} components=[{', '.join(chosen) or 'none'}]"
        )
        return 0

    out_path.write_text(rendered, encoding="utf-8")
    size_kb = round(out_path.stat().st_size / 1024, 1)
    print(
        f"[BUILT] {out_path} ({size_kb} KB) | template={template_name} theme={theme_preset} accent={accent} "
        f"lang={lang} theme_key={theme_key} components=[{', '.join(chosen) or 'none'}]"
    )
    return 0


def generate_catalog() -> int:
    templates = load_templates()
    components = load_components()
    themes = load_themes()
    recipes = load_recipes()

    theme_choices = " | ".join(["default", *sorted(themes)])
    lines: list[str] = [
        "# HTML Doc Kit — Templates, Themes & Components Catalog (Auto-Generated)",
        "",
        "> Auto-generated by `scripts/build_page.py --gen-catalog`. Do not edit manually.",
        "> Workflow: **Pick 1 Template + 1 Visual Theme -> Compose verified Components -> Never write raw `<style>` or `<script>`**.",
        "",
        "## 1. Fragment Frontmatter Comment (top of `*.frag.html`)",
        "",
        "```html",
        "<!--",
        "title: Page Title",
        f"template: {' | '.join(sorted(templates))}",
        f"theme: {theme_choices}",
        f"accent: {' | '.join(ALLOWED_ACCENTS)}   # default: indigo (used with theme: default)",
        "lang: en | zh-CN                  # optional, auto-detected if omitted",
        "theme_key: html_doc_theme         # optional localStorage key for theme sync",
        "eyebrow: Optional header badge",
        "uses: Optional comma-separated component overrides (auto-detected by default)",
        "-->",
        "```",
        "",
        f"## 1b. Visual Themes (`themes/*.css`, {len(themes)} studio themes + default)",
        "",
        "| Theme (`theme:`) | Default Mode | Visual Identity | Best For |",
        "|---|---|---|---|",
    ]
    for name, info in themes.items():
        lines.append(f"| `{name}` | `{info['default_mode']}` | {info['summary']} | {info['best_for']} |")
    lines.extend([
        "",
        f"## 2. Page Templates ({len(templates)} available)",
        "",
        "| Template (`template:`) | Layout Summary | Best For |",
        "|---|---|---|",
    ])
    for name, info in templates.items():
        lines.append(f"| `{name}` | {info['summary']} | {info['best_for']} |")

    active_components = {k: v for k, v in components.items() if v.get("status") != "deprecated"}
    legacy_components = {k: v for k, v in components.items() if v.get("status") == "deprecated"}

    lines.extend([
        "",
        f"## 3. Pluggable Components ({len(active_components)} active, auto-injected on demand)",
        "",
        "| Component | Purpose | Trigger Selectors / Attributes |",
        "|---|---|---|",
    ])
    for name, info in active_components.items():
        trigs = ", ".join(f"`{t}`" for t in info["triggers"])  # type: ignore[union-attr]
        summary_s = str(info["summary"]).replace("|", "\\|")
        lines.append(f"| `{name}` | {summary_s} | {trigs} |")

    if legacy_components:
        legacy_names = ", ".join(f"`{k}`" for k in legacy_components)
        lines.extend([
            "",
            f"> **Legacy compatibility only ({len(legacy_components)} deprecated)**: {legacy_names} — blocked by `--strict` for new pages; migrate to flat `.ed-rows` or `.table-wrap.matrix`.",
        ])

    lines.extend([
        "",
        "## 4. Minimal Component Snippets",
        "",
    ])
    for name, info in active_components.items():
        example = str(info["example"]).strip()
        if not example:
            continue
        lines.append(f"### `{name}`")
        lines.append("```html")
        lines.append(example)
        lines.append("```")
        lines.append("")

    lines.extend([
        "## 5. Utility Classes (from `tokens.css`, always available)",
        "",
        "- Grid & layout: `.grid-2` / `.grid-3` / `.stack` / `.mt-14` / `.muted` / `.num` (tabular numerals)",
        "- Status badges: `.pill` (accentuated) and `.dot-badge` (neutral surface + semantic dot, ideal for catalogs) + `.accent` / `.green` / `.amber` / `.red` / `.blue`",
        "- Auto TOC: built into `doc` and `map` templates automatically (`core.js` indexes all `section[id] h2`; do not add a duplicate `<nav data-auto-toc>` in fragments)",
        "- Filtering & comparison: add `data-filter-item` for search, comma-separated `data-facets=\"k:v1|v2,k2:v3\"` for multi-facet filter bars, and `data-pick-id` + `data-pick-fit` + `[data-pick-toggle]` for the comparison tray",
        "",
    ])

    if recipes:
        lines.extend([
            f"## 6. Recipe Migration Contracts ({len(recipes)} available, with live line numbers)",
            "",
            "> Before modifying a template or interactive component, run `python3 scripts/build_page.py --recipe <id>` for full `keep / change / check` invariants and exact entry-point line numbers.",
            "",
            "| ID | Kind | KEEP (Invariants) | CHANGE (Safe Slots) | CHECK (Verification) |",
            "|---|---|---|---|---|",
        ])
        for rid, rec in recipes.items():
            kind = str(rec.get("kind", ""))
            keep_s = "; ".join(str(x) for x in (rec.get("keep") or [])[:2]).replace("|", "\\|")
            change_s = "; ".join(str(x) for x in (rec.get("change") or [])[:2]).replace("|", "\\|")
            check_s = "; ".join(str(x) for x in (rec.get("check") or [])[:2]).replace("|", "\\|")
            lines.append(f"| `{rid}` | `{kind}` | {keep_s} | {change_s} | {check_s} |")
        lines.append("")

    CATALOG_MD.parent.mkdir(parents=True, exist_ok=True)
    CATALOG_MD.write_text("\n".join(lines), encoding="utf-8")
    print(f"[CATALOG] Updated {CATALOG_MD} ({len(templates)} templates, {len(active_components)} active + {len(legacy_components)} legacy components, {len(recipes)} recipes)")
    return 0


def init_fragment(
    out_path: Path,
    cli_title: str | None = None,
    cli_template: str | None = None,
    cli_accent: str | None = None,
    cli_lang: str | None = None,
) -> int:
    templates = load_templates()
    template_name = (cli_template or "doc").strip()
    accent = (cli_accent or "indigo").strip()
    lang = (cli_lang or "en").strip()

    if template_name not in templates:
        print(
            f"[FAIL] Unknown template '{template_name}'. Available: {', '.join(sorted(templates))}",
            file=sys.stderr,
        )
        return 1
    if accent not in ALLOWED_ACCENTS:
        print(
            f"[FAIL] Unknown accent '{accent}'. Allowed: {', '.join(ALLOWED_ACCENTS)}",
            file=sys.stderr,
        )
        return 1

    is_zh = lang.lower().startswith("zh")
    if cli_title:
        title = cli_title.strip()
    elif is_zh:
        title = "HTML-DOC-KIT 起手页" if template_name == "doc" else "HTML-DOC-KIT 速查地图"
    else:
        title = "HTML Doc Kit Starter" if template_name == "doc" else "HTML Doc Kit Reference Map"

    eyebrow = f"STARTER · {template_name.upper()}"
    filter_attr = " data-filter-item" if template_name == "map" else ""
    nav_block = "\n"

    if is_zh:
        if template_name == "map":
            overview_body = f"""  <div class="grid-2">
    <div class="card"{filter_attr}>
      <div class="card-hd"><h3 class="card-title">示例条目 A</h3><span class="pill">核心</span></div>
      <p>补充一句话说明该条目的用途与适用场景，方便顶部实时搜索过滤。</p>
    </div>
    <div class="card"{filter_attr}>
      <div class="card-hd"><h3 class="card-title">示例条目 B</h3><span class="pill">参考</span></div>
      <p>补充一句话说明该条目的边界与接入方式。</p>
    </div>
  </div>"""
        else:
            overview_body = """  <div class="grid-2">
    <div class="ed-col">
      <div class="ed-hd"><span class="ed-kicker">核心结论 · 2 项</span><span class="ed-sub">先讲人话与例子</span></div>
      <div class="ed-rows">
        <div class="ed-row">
          <div class="ed-row-hd"><span class="ed-idx">01</span><div class="ed-row-title">先交代背景与具体做法</div></div>
          <div class="ed-row-body">不展开折叠块、不点交互按钮，读者 30 秒就能看懂要解决什么问题以及具体怎么干。</div>
        </div>
        <div class="ed-row">
          <div class="ed-row-hd"><span class="ed-idx">02</span><div class="ed-row-title">按语义选组件，不堆盒子</div></div>
          <div class="ed-row-body">并列要点用无框 <code>ed-rows</code>，多维权限或对照用 <code>table-wrap matrix</code>。</div>
        </div>
      </div>
    </div>
    <div class="ed-col" data-tone="warn">
      <div class="ed-hd"><span class="ed-kicker">边界与约束 · 2 项</span><span class="ed-sub">明确风险与前提</span></div>
      <div class="ed-rows">
        <div class="ed-row">
          <div class="ed-row-hd"><span class="ed-idx">01</span><div class="ed-row-title">区分事实与推测</div></div>
          <div class="ed-row-body">写清哪些数据已一手核实、哪些仍是假设或当前材料缺失的范围。</div>
        </div>
        <div class="ed-row">
          <div class="ed-row-hd"><span class="ed-idx">02</span><div class="ed-row-title">编译与双层审片</div></div>
          <div class="ed-row-body">运行 <code>--strict --qa</code> 确认零告警、移动端零溢出与亮暗模式可读。</div>
        </div>
      </div>
    </div>
  </div>"""
        body = f"""<!--
title: {title}
template: {template_name}
accent: {accent}
lang: {lang}
eyebrow: {eyebrow}
-->
<header class="hero">
  <span class="eyebrow">{eyebrow}</span>
  <h1>{html.escape(title)}</h1>
  <p class="subtitle">编辑式纯语义 HTML 片段模板：零手写 CSS/JS，无框直读、支持亮暗主题并通过严格静态质检。</p>
  <div class="kpi-row">
    <div class="kpi"><div class="kpi-num accent">1 文件</div><div class="kpi-lbl">离线自包含单文件产物</div></div>
    <div class="kpi"><div class="kpi-num green">0 告警</div><div class="kpi-lbl">默认通过 --strict 校验</div></div>
    <div class="kpi"><div class="kpi-num">{html.escape(template_name)}</div><div class="kpi-lbl">当前布局模板</div></div>
  </div>
</header>
{nav_block}<section id="overview" data-toc-title="核心概览">
  <div class="sec-hd">
    <h2><span class="sec-num">01</span>核心概览</h2>
    <span class="sec-note">替换为你的业务内容</span>
  </div>
{overview_body}
</section>

<section id="notes" data-toc-title="附录说明">
  <div class="sec-hd">
    <h2><span class="sec-num">02</span>附录说明</h2>
    <span class="sec-note">长细节收纳在折叠块内</span>
  </div>
  <details class="details-box"{filter_attr}>
    <summary>展开查看参考说明与补充上下文</summary>
    <div class="details-body">将次要参数、长日志或背景说明放在折叠块中，保持主视图清爽易读。</div>
  </details>
</section>
"""
    else:
        if template_name == "map":
            overview_body = f"""  <div class="grid-2">
    <div class="card"{filter_attr}>
      <div class="card-hd"><h3 class="card-title">Item A</h3><span class="pill">Core</span></div>
      <p>Describe what this item does and when to pick it so top-bar search filters accurately.</p>
    </div>
    <div class="card"{filter_attr}>
      <div class="card-hd"><h3 class="card-title">Item B</h3><span class="pill">Reference</span></div>
      <p>Describe key constraints, trade-offs, and integration notes.</p>
    </div>
  </div>"""
        else:
            overview_body = """  <div class="grid-2">
    <div class="ed-col">
      <div class="ed-hd"><span class="ed-kicker">KEY TAKEAWAYS · 2</span><span class="ed-sub">Lead with context</span></div>
      <div class="ed-rows">
        <div class="ed-row">
          <div class="ed-row-hd"><span class="ed-idx">01</span><div class="ed-row-title">Explain the mechanism first</div></div>
          <div class="ed-row-body">State the problem, concrete approach, and one real example before asking the reader to click anything.</div>
        </div>
        <div class="ed-row">
          <div class="ed-row-hd"><span class="ed-idx">02</span><div class="ed-row-title">Match layout to semantics</div></div>
          <div class="ed-row-body">Use frameless <code>ed-rows</code> for parallel points and <code>table-wrap matrix</code> for role/boundary comparisons.</div>
        </div>
      </div>
    </div>
    <div class="ed-col" data-tone="warn">
      <div class="ed-hd"><span class="ed-kicker">BOUNDARIES · 2</span><span class="ed-sub">Constraints &amp; checks</span></div>
      <div class="ed-rows">
        <div class="ed-row">
          <div class="ed-row-hd"><span class="ed-idx">01</span><div class="ed-row-title">Separate facts from assumptions</div></div>
          <div class="ed-row-body">Mark what is verified versus what remains open or outside the current source material.</div>
        </div>
        <div class="ed-row">
          <div class="ed-row-hd"><span class="ed-idx">02</span><div class="ed-row-title">Verify before shipping</div></div>
          <div class="ed-row-body">Compile with <code>--strict --qa</code> to assert zero lint warnings, zero mobile overflow, and dark-mode legibility.</div>
        </div>
      </div>
    </div>
  </div>"""
        body = f"""<!--
title: {title}
template: {template_name}
accent: {accent}
lang: {lang}
eyebrow: {eyebrow}
-->
<header class="hero">
  <span class="eyebrow">{eyebrow}</span>
  <h1>{html.escape(title)}</h1>
  <p class="subtitle">Editorial semantic fragment starter: zero hand-written CSS or JS, scannable frameless layout, light/dark ready, and passes strict checks.</p>
  <div class="kpi-row">
    <div class="kpi"><div class="kpi-num accent">1 File</div><div class="kpi-lbl">Offline self-contained HTML</div></div>
    <div class="kpi"><div class="kpi-num green">0 Warns</div><div class="kpi-lbl">Passes --strict out of the box</div></div>
    <div class="kpi"><div class="kpi-num">{html.escape(template_name)}</div><div class="kpi-lbl">Selected layout template</div></div>
  </div>
</header>
{nav_block}<section id="overview" data-toc-title="Overview">
  <div class="sec-hd">
    <h2><span class="sec-num">01</span>Key Overview</h2>
    <span class="sec-note">Replace with your content</span>
  </div>
{overview_body}
</section>

<section id="notes" data-toc-title="Notes">
  <div class="sec-hd">
    <h2><span class="sec-num">02</span>Appendix Notes</h2>
    <span class="sec-note">Keep long details collapsed</span>
  </div>
  <details class="details-box"{filter_attr}>
    <summary>Expand supporting details and reference notes</summary>
    <div class="details-body">Place secondary parameters, logs, or background context inside collapsible blocks to keep the initial view airy.</div>
  </details>
</section>
"""

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(body, encoding="utf-8")
    out_html = out_path.with_name(
        out_path.name.replace(".frag.html", ".html")
        if out_path.name.endswith(".frag.html")
        else f"{out_path.stem}.html"
    )
    print(f"[INIT] Created {out_path} (template={template_name}, accent={accent}, lang={lang})")
    print(f"Next: python3 scripts/build_page.py --in {out_path} --out {out_html} --strict")
    return 0


def rebuild_all(
    src_dir: Path,
    out_dir: Path,
    cli_theme_key: str | None = None,
    cli_lang: str | None = None,
    strict: bool = False,
    run_qa: bool = False,
) -> int:
    frags = sorted(src_dir.glob("*.frag.html"))
    if not frags:
        print(f"[FAIL] No *.frag.html found in {src_dir}", file=sys.stderr)
        return 1
    rc = 0
    for frag in frags:
        stem = frag.name[:-len(".frag.html")]
        out_path = out_dir / f"{stem}.html"
        rc |= build_one(
            frag,
            out_path,
            cli_theme_key=cli_theme_key,
            cli_lang=cli_lang,
            strict=strict,
            run_qa=run_qa,
        )
    return rc


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description="Build controlled standalone HTML pages from fragments.")
    p.add_argument("--init", dest="init_file", help="Scaffold a clean starter *.frag.html that passes --strict")
    p.add_argument("--in", dest="in_file", help="Input *.frag.html fragment path")
    p.add_argument("--out", dest="out_file", help="Output standalone .html path")
    p.add_argument("--title", help="Override page title")
    p.add_argument("--template", help="Override template name")
    p.add_argument("--theme", help="Override studio visual theme (default or any themes/*.css stem)")
    p.add_argument("--accent", help="Override accent preset (indigo|emerald|slate)")
    p.add_argument("--theme-key", dest="theme_key", help="Override localStorage theme persistence key (env: HTML_DOC_THEME_KEY, default: html_doc_theme)")
    p.add_argument("--lang", help="Override document language (e.g. en, zh-CN; default: auto-detect)")
    p.add_argument("--check", action="store_true", help="Lint fragment without writing HTML")
    p.add_argument("--strict", action="store_true", help="Promote lint warnings to hard errors")
    p.add_argument("--qa", action="store_true", help="Run headless visual QA & generate 4-panel Contact Sheet after build")
    p.add_argument("--qa-out", dest="qa_out", help="Optional output PNG path for --qa Contact Sheet")
    p.add_argument("--gen-catalog", action="store_true", help="Regenerate skills/html-doc-kit/CATALOG.md")
    p.add_argument("--recipe", help="Show Recipe migration contract (keep/change/check + line entry points) for a template/component ID or 'all'")
    p.add_argument("--list-recipes", action="store_true", help="List available Recipe migration contracts")
    p.add_argument("--json", action="store_true", help="Output JSON (with --recipe or --list-recipes)")
    p.add_argument("--rebuild-all", action="store_true", help="Rebuild all *.frag.html in --src-dir")
    p.add_argument("--src-dir", help="Source directory for --rebuild-all")
    p.add_argument("--out-dir", help="Output directory for --rebuild-all")

    args = p.parse_args(argv)

    if args.check and args.qa:
        p.error("--check cannot be combined with --qa (build to an output path to run --qa)")

    if args.init_file:
        return init_fragment(
            out_path=Path(args.init_file).expanduser(),
            cli_title=args.title,
            cli_template=args.template,
            cli_accent=args.accent,
            cli_lang=args.lang,
        )

    if args.list_recipes:
        return list_recipes(as_json=args.json)

    if args.recipe:
        return show_recipe(args.recipe, as_json=args.json)

    if args.gen_catalog:
        return generate_catalog()

    if args.rebuild_all:
        if not args.src_dir or not args.out_dir:
            p.error("--rebuild-all requires --src-dir and --out-dir")
        return rebuild_all(
            Path(args.src_dir).expanduser(),
            Path(args.out_dir).expanduser(),
            cli_theme_key=args.theme_key,
            cli_lang=args.lang,
            strict=args.strict,
            run_qa=args.qa,
        )

    if not args.in_file:
        p.error("Provide --init <fragment>, --in <fragment>, --recipe <id>, --list-recipes, --gen-catalog, or --rebuild-all")

    in_path = Path(args.in_file).expanduser()
    if not in_path.is_file():
        print(f"[FAIL] Input file not found: {in_path}", file=sys.stderr)
        return 1
    out_path = Path(args.out_file).expanduser() if args.out_file else None
    qa_out = Path(args.qa_out).expanduser() if args.qa_out else None
    return build_one(
        in_path=in_path,
        out_path=out_path,
        cli_title=args.title,
        cli_template=args.template,
        cli_accent=args.accent,
        cli_theme=args.theme,
        cli_theme_key=args.theme_key,
        cli_lang=args.lang,
        check_only=args.check,
        strict=args.strict,
        run_qa=args.qa,
        qa_out=qa_out,
    )


if __name__ == "__main__":
    raise SystemExit(main())
