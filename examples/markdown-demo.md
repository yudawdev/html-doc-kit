---
title: Token-Lean Markdown Architecture Note
template: doc
theme: editorial-paper
accent: cobalt
lang: en
layout: monograph
eyebrow: EXTENDED MARKDOWN · EDITION 01
colophon: 42 lines | Source file ; ~460 | Output tokens ; 0 | CSS or JS lines
---

# Token-Lean *Markdown* Publishing
> Write plain Markdown paragraphs, footnotes, and five-line data blocks—compile into tactile archival editions with zero HTML tag boilerplate.

## 01 Why plain text beats raw HTML tags [Thesis] // Click superscript [01–02]

Every closing `</div>` tag an LLM emits burns expensive output tokens while adding zero editorial insight.[^1]

Moving layout repetition into the compiler cuts generation cost in half and keeps diffs readable in Git.[^2]

> “Good notation hides mechanics so the author only thinks about structure and truth.”

[^1]: NOTE 01 · OUTPUT COST | Output tokens cost 4–5× more than cached input context and dominate wall-clock streaming latency.
[^2]: NOTE 02 · SIDENOTE SUGAR | Standard Markdown `[^1]` footnotes automatically compile into bidirectional margin sidenotes.

## 02 Interactive token & batch ledger [Ledger] // Toggle scale & KV cache

```ledger
currency: $
mode: 1x Single Doc | mult=1 | discount=0 | Total · 1x uncached generation
mode: 50x Team Wiki | mult=50 | discount=0 | Total · 50 docs uncached
mode: 50x Cached + MD | mult=50 | discount=0.75 | Total · 50 docs with genre slice & Markdown
item: 01 · Genre-Sliced Skill Context | 2.4k input tok | 0.008 | cacheable
item: 02 · Compact Markdown Synthesis | 520 output tok | 0.008
item: 03 · Deterministic QA Verification | local stdlib | 0.002
```

## 03 Authoring comparison [Boundaries] // Raw HTML vs. Fragment vs. Markdown

| Mode | Avg Output Tokens | Tactile Instruments | Human Editability |
| --- | --- | --- | --- |
| **Raw LLM HTML** | ~8,200 tokens | Fragile custom JS | Hard (1,000+ lines) |
| **Semantic `.frag.html`** | ~1,250 tokens | Verified 19 components | Clean HTML blocks |
| **Extended `.md`** | ~480 tokens | Full parity via data blocks | Effortless plain text |
