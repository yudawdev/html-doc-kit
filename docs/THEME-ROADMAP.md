# HTML Doc Kit — Future Studio Themes Roadmap

> This catalog tracks curated, zero-overlap visual theme candidates beyond the core 10 themes shipped in `themes/*.css`.
> Each candidate is designed around a distinct **material + typography + layout rhythm** (never a mere accent-color swap).

## Shipped Core Collection (`themes/*.css`, 10 themes)

1. `editorial-paper` — Stripe Press x NYT Graphics (warm ivory paper, serif italic vermilion)
2. `swiss-grid` — Teenage Engineering x Braun (2px exposed grid, zero radius, safety orange)
3. `obsidian-signal` — Linear x Raycast x Mint Noir (pitch obsidian, mint spotlight, italic serif accent)
4. `liquid-glass` — Apple iOS 26 / visionOS (aurora mesh + 28px frosted refractive glass slabs)
5. `blueprint-cad` — Aerospace Drafting (Prussian blueprint + dual-scale millimeter CAD grid)
6. `phosphor-crt` — Retro Amber Console (carbon CRT, amber glow, subtle scanlines, fanfold light mode)
7. `ceramic-bento` — Apple Spec Sheet (alabaster pearl, 24px soft-depth tiles, cobalt accent)
8. `ft-salmon` — Financial Times (salmon paper, claret & oxford teal ledger semantics)
9. `risograph-zine` — Independent Print Zine (uncoated cream, cobalt + coral dual ink, 4px hard offset shadows)
10. `kyoto-washi` — Japanese Washi & Sumi Ink (rice paper, vermilion seal, kintsugi gold lacquer dark mode)

---

## Next 12 Curated Theme Candidates (Backlog)

### A. Engineering, Data & Research

| # | Slug | Default Mode | Visual Signature | Ideal Content |
|---|---|---|---|---|
| 11 | `bloomberg-desk` | `dark` | High-density pitch-black financial grid, crisp amber/green/red delta pills, compact tabular headers | Live metrics, trading desks, SLA scorecards |
| 12 | `scientific-latex` | `light` | Academic monograph proportions, classic serif numerals, numbered theorem/proof callouts, margin notes | Paper breakdowns, algorithm deep dives, research RFCs |
| 13 | `nasa-telemetry` | `dark` | Cold aerospace slate, radar cyan + warning yellow tick rulers, precision instrument status lamps | Load tests, SRE postmortems, hardware telemetry |

### B. Editorial, Print & Cultural

| # | Slug | Default Mode | Visual Signature | Ideal Content |
|---|---|---|---|---|
| 14 | `monochrome-vogue` | `light` | Pure black/white stark contrast, oversized high-contrast serif masthead, dramatic whitespace | Brand positioning, annual stories, design essays |
| 15 | `bauhaus-primary` | `light` | Warm gallery off-white divided by bold primary red/yellow/blue structural blocks and crisp geometry | Design systems, product manifestos, keynote decks |
| 16 | `field-journal` | `light` | Olive drab + kraft paper tones, subtle topographic contour lines, stitched-border log cards | Outdoor/trail logs, gear teardowns, travel field notes |

### C. Tactile & Modern Digital Studio

| # | Slug | Default Mode | Visual Signature | Ideal Content |
|---|---|---|---|---|
| 17 | `neo-clay` | `light` | Soft matte pastel surfaces with gentle outer + inner pillow relief shadows and rounded geometry | Consumer app launches, lightweight UX specs |
| 18 | `obsidian-gold` | `dark` | Matte obsidian charcoal paired with hairline brushed champagne gold (`#c9a86a`) and serif metrics | Private-bank style investment memos, asset reviews |
| 19 | `pastel-studio` | `light` | Calm sage, mist-blue, and warm apricot tinted section bands with gentle borders (zero neon) | Team wikis, product PRDs, onboarding handbooks |

### D. High-Virality Retro & Print Artifacts

| # | Slug | Default Mode | Visual Signature | Ideal Content |
|---|---|---|---|---|
| 20 | `macos-classic` | `light` | Macintosh System 7 pinstripe window bars, 1px crisp black frames, subtle dithered grey canvas | Hacker/indie launches, nostalgic engineering essays |
| 21 | `newspaper-broadsheet` | `light` | Classic multi-column broadsheet masthead, heavy column rules, drop-cap lead paragraphs | Industry event analyses, investigative teardowns |
| 22 | `thermal-receipt` | `light` | Narrow centered receipt tape, serrated top/bottom edges, dot-matrix monospace line totals | API cost audits, cloud bills, crisp action checklists |

---

## Promotion Workflow

1. Pick 1–3 slugs from this backlog based on real dogfooding demand.
2. Build a side-by-side preview on an identical fragment and review Light/Dark + 390px Mobile.
3. Add `themes/<slug>.css` with `@theme` / `@summary` / `@default_mode` / `@best_for` headers.
4. Run `python3 scripts/build_page.py --gen-catalog`, `python3 scripts/sync_skill.py`, and `python3 tests/run_fixtures.py --with-qa`.
