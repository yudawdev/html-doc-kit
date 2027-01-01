# HTML Doc Kit — Future Studio Themes Roadmap

> This catalog tracks curated, zero-overlap visual theme candidates beyond the core 13 themes shipped in `themes/*.css`.
> Each candidate is designed around a distinct **material + typography + layout rhythm** (never a mere accent-color swap).

## Shipped Core Collection (`themes/*.css`, 13 themes)

1. `editorial-paper` — Stripe Press × Kinfolk Monograph (archival cotton folio sheet, Instrument Serif & Newsreader typography, terracotta ink)
2. `swiss-grid` — Braun × Dieter Rams Specification Sheet (4px vermilion crown, 1.5px architectural rules, Space Grotesk & DM Sans)
3. `obsidian-signal` — Linear × Quiet Dark Studio (obsidian graphite canvas, subtle mint horizon, DM Sans & Instrument Serif italic)
4. `liquid-glass` — Translucent Smoked-Glass Folio (deep twilight indigo aura, frosted glass sheet, crisp specular rim)
5. `blueprint-cad` — Architectural Cyanotype Sheet (Prussian drafting paper, fine millimeter grid hairlines, Space Mono dimensions)
6. `phosphor-crt` — Quiet Amber CRT Console (matte charcoal CRT sheet, subtle scanlines, green-bar tractor-feed light mode)
7. `ceramic-bento` — Matte Ceramic Spec Card (alabaster pearl & titanium slate ink, soft architectural elevation)
8. `ft-salmon` — Financial Times Broadsheet Folio (bisque newsprint sheet, Newsreader typography, claret & Oxford teal)
9. `risograph-zine` — Independent Art Zine (uncoated warm paper sheet, 3px ink registration shadow, vermilion & cobalt)
10. `kyoto-washi` — Hand-Laid Echizen Washi Stationery (laid paper fibers, Newsreader book serif, minimalist vermilion Hanko seal `印`, urushi kintsugi dark mode)
11. `monochrome-vogue` — Gallery Art Monograph (pure ink-on-gallery sheet, monumental Instrument Serif masthead, `N°` catalogue index)
12. `thermal-receipt` — Thermal Ticket Slip (narrow 740px serrated receipt paper sheet, Space Mono typography, dashed perforation rules)
13. `nasa-telemetry` — Flight Telemetry Slate (quiet mission-control slate, top millimeter tick-ruler, phosphor mint peak signal)

---

## Next 9 Curated Theme Candidates (Backlog)

### A. Engineering, Data & Research

| # | Slug | Default Mode | Visual Signature | Ideal Content |
|---|---|---|---|---|
| 14 | `bloomberg-desk` | `dark` | High-density pitch-black financial grid, crisp amber/green/red delta pills, compact tabular headers | Live metrics, trading desks, SLA scorecards |
| 15 | `scientific-latex` | `light` | Academic monograph proportions, classic serif numerals, numbered theorem/proof callouts, margin notes | Paper breakdowns, algorithm deep dives, research RFCs |

### B. Editorial, Print & Cultural

| # | Slug | Default Mode | Visual Signature | Ideal Content |
|---|---|---|---|---|
| 16 | `bauhaus-primary` | `light` | Warm gallery off-white divided by bold primary red/yellow/blue structural blocks and crisp geometry | Design systems, product manifestos, keynote decks |
| 17 | `field-journal` | `light` | Olive drab + kraft paper tones, subtle topographic contour lines, stitched-border log cards | Outdoor/trail logs, gear teardowns, travel field notes |

### C. Tactile & Modern Digital Studio

| # | Slug | Default Mode | Visual Signature | Ideal Content |
|---|---|---|---|---|
| 18 | `neo-clay` | `light` | Soft matte pastel surfaces with gentle outer + inner pillow relief shadows and rounded geometry | Consumer app launches, lightweight UX specs |
| 19 | `obsidian-gold` | `dark` | Matte obsidian charcoal paired with hairline brushed champagne gold (`#c9a86a`) and serif metrics | Private-bank style investment memos, asset reviews |
| 20 | `pastel-studio` | `light` | Calm sage, mist-blue, and warm apricot tinted section bands with gentle borders (zero neon) | Team wikis, product PRDs, onboarding handbooks |

### D. High-Virality Retro & Print Artifacts

| # | Slug | Default Mode | Visual Signature | Ideal Content |
|---|---|---|---|---|
| 21 | `macos-classic` | `light` | Macintosh System 7 pinstripe window bars, 1px crisp black frames, subtle dithered grey canvas | Hacker/indie launches, nostalgic engineering essays |
| 22 | `newspaper-broadsheet` | `light` | Classic multi-column broadsheet masthead, heavy column rules, drop-cap lead paragraphs | Industry event analyses, investigative teardowns |

---

## Promotion Workflow

1. Pick 1–3 slugs from this backlog based on real dogfooding demand.
2. Build a side-by-side preview on an identical fragment and review Light/Dark + 390px Mobile.
3. Add `skills/html-doc-kit/themes/<slug>.css` with `@theme` / `@summary` / `@default_mode` / `@fonts` / `@best_for` headers.
4. Run `python3 scripts/build_page.py --gen-catalog` and `python3 tests/run_fixtures.py --with-qa`.
