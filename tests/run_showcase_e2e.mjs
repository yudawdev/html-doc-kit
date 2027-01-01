#!/usr/bin/env node
/**
 * Real functional + visual + layout E2E gate for ALL 14 docs-site showcase pages.
 * Verifies real user outcomes (facet counts, compare modal focus & non-empty fields,
 * TOC sticky-header clearance & last-section Scroll-Spy, mobile tap targets,
 * box border gaps, mobile flow-node sizing, theme geometry, and WCAG contrast).
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
function loadPlaywright() {
  const candidates = [];
  let dir = process.cwd();
  while (true) {
    candidates.push(path.join(dir, 'node_modules', 'playwright'));
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  if (process.env.NODE_PATH) {
    for (const p of process.env.NODE_PATH.split(path.delimiter).filter(Boolean)) {
      candidates.push(path.join(p, 'playwright'));
    }
  }
  candidates.push('playwright');
  try {
    const g = execSync('npm root -g', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    if (g) candidates.push(path.join(g, 'playwright'));
  } catch {}
  for (const c of candidates) {
    try { return require(c); } catch {}
  }
  throw new Error('Playwright not found');
}

function resolveBrowserLaunchOptions(chromium) {
  let bundledOk = false;
  try {
    const bundled = chromium.executablePath();
    bundledOk = Boolean(bundled && fs.existsSync(bundled));
  } catch {
    bundledOk = false;
  }
  if (bundledOk) return { headless: true };
  const exe = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].find((p) => fs.existsSync(p));
  return exe ? { headless: true, executablePath: exe } : { headless: true };
}

const { chromium } = loadPlaywright();
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
function parseDocsDir(argv) {
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--dir' && argv[i + 1]) return path.resolve(argv[i + 1]);
  }
  return process.env.HTML_DOC_SHOWCASE_DIR ? path.resolve(process.env.HTML_DOC_SHOWCASE_DIR) : path.join(ROOT, 'docs-site');
}
const DOCS = parseDocsDir(process.argv.slice(2));

const failures = [];
const passes = [];
function check(name, ok, detail = '') {
  if (ok) {
    passes.push(name);
    console.log(`[PASS] ${name}`);
  } else {
    failures.push({ name, detail });
    console.error(`[FAIL] ${name}${detail ? ' — ' + detail : ''}`);
  }
}

function relLum(r, g, b) {
  const f = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function contrastRatio(c1, c2) {
  const l1 = relLum(c1[0], c1[1], c1[2]);
  const l2 = relLum(c2[0], c2[1], c2[2]);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

const browser = await chromium.launch(resolveBrowserLaunchOptions(chromium));

try {
  // 1. AI Stack Functional E2E (facets, presets, compare tray & modal, pluralization)
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.goto('file://' + path.join(DOCS, 'open-source-ai-stack.html'), { waitUntil: 'networkidle' });

    const expectedFacets = [
      ['layer', 'inference', 3],
      ['layer', 'gateway', 1],
      ['layer', 'retrieval', 1],
      ['layer', 'evaluation', 2],
      ['layer', 'agents', 2],
      ['layer', 'tools', 1],
      ['runtime', 'gpu', 2],
      ['runtime', 'laptop', 4],
      ['runtime', 'server', 6],
    ];
    const facetMismatches = [];
    for (const [group, val, exp] of expectedFacets) {
      await page.click('[data-filter-reset]');
      await page.click(`[data-facet-group="${group}"] [data-facet-value="${val}"]`);
      const visible = await page.locator('[data-filter-item]:visible').count();
      if (visible !== exp) facetMismatches.push(`${group}:${val} got ${visible} expected ${exp}`);
    }
    check('e2e-ai-stack: all 9 facet filters match exact counts', facetMismatches.length === 0, facetMismatches.join('; '));

    // Combined facet: inference + gpu => 2 (vLLM, SGLang)
    await page.click('[data-filter-reset]');
    await page.click('[data-facet-group="layer"] [data-facet-value="inference"]');
    await page.click('[data-facet-group="runtime"] [data-facet-value="gpu"]');
    const comboVis = await page.locator('[data-filter-item]:visible').count();
    check('e2e-ai-stack: combined facet inference+gpu returns 2', comboVis === 2, `got ${comboVis}`);
    await page.click('[data-filter-reset]');

    // Grammar check: no "1 projects"
    const hasBadPlural = await page.evaluate(() => /\b1\s+projects\b/i.test(document.body.innerText));
    check('e2e-ai-stack: no "1 projects" grammar error', !hasBadPlural);

    // Filter controls on same row as preset bar on 1440px desktop
    const sameRow = await page.evaluate(() => {
      const p = document.querySelector('.preset-bar')?.getBoundingClientRect();
      const c = document.querySelector('.filter-controls')?.getBoundingClientRect();
      return p && c && Math.abs(p.top - c.top) < 24;
    });
    check('e2e-ai-stack: filter controls stay on top row on 1440px', Boolean(sameRow));

    // Compare tray hidden focus guard (when 0 picked, tray must be visibility:hidden)
    const trayHiddenVis = await page.evaluate(() => getComputedStyle(document.querySelector('[data-compare-tray]')).visibility);
    check('e2e-ai-stack: inactive compare tray is visibility:hidden (no Tab leak)', trayHiddenVis === 'hidden', `got ${trayHiddenVis}`);

    // Pick 2 items -> open modal -> verify focus moves into modal + Best for is populated (not all "—")
    await page.locator('[data-pick-id="vllm"] [data-pick-toggle]').click();
    await page.locator('[data-pick-id="ollama"] [data-pick-toggle]').click();
    await page.click('[data-compare-open]');
    const modalCheck = await page.evaluate(() => {
      const modal = document.querySelector('.compare-modal');
      const focusInside = modal && modal.contains(document.activeElement);
      const rows = Array.from(document.querySelectorAll('.compare-table tr')).map((tr) => ({
        th: tr.querySelector('th')?.textContent?.trim() || '',
        tds: Array.from(tr.querySelectorAll('td')).map((td) => td.textContent.trim()),
      }));
      const bestFor = rows.find((r) => /best for|适用/i.test(r.th));
      const allDashes = bestFor ? bestFor.tds.every((v) => v === '—' || v === '-') : false;
      return { focusInside: Boolean(focusInside), hasBestFor: Boolean(bestFor), allDashes };
    });
    check(
      'e2e-ai-stack: compare modal traps initial focus & Best for has real values',
      modalCheck.focusInside && modalCheck.hasBestFor && !modalCheck.allDashes,
      JSON.stringify(modalCheck),
    );
    await page.keyboard.press('Escape');
    await ctx.close();
  }

  // 2. TOC sticky-header clearance & Scroll-Spy last-section highlight on all 4 flagships
  const flagships = ['index.html', 'coding-agent-anatomy.html', 'how-the-web-works.html', 'open-source-ai-stack.html'];
  for (const fname of flagships) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.goto('file://' + path.join(DOCS, fname), { waitUntil: 'networkidle' });
    await page.waitForTimeout(150);

    const tocResult = await page.evaluate(async () => {
      const links = Array.from(document.querySelectorAll('.tpl-doc-toc-link, .tpl-map-toc-link'));
      if (!links.length) return { ok: false, reason: 'no toc' };
      const topbar = document.querySelector('.tpl-doc-top, .tpl-map-top');
      const topbarBottom = topbar ? topbar.getBoundingClientRect().bottom : 0;

      // Click first TOC link
      links[0].click();
      await new Promise((r) => setTimeout(r, 150));
      const firstId = links[0].getAttribute('href').slice(1);
      const firstH2 = document.getElementById(firstId)?.querySelector('h2') || document.getElementById(firstId);
      const firstTop = firstH2 ? Math.round(firstH2.getBoundingClientRect().top) : 999;

      // Pure scroll to bottom (without clicking lastLink) must activate last section via Scroll-Spy
      window.scrollTo(0, document.documentElement.scrollHeight);
      await new Promise((r) => setTimeout(r, 250));
      const lastLink = links[links.length - 1];
      const lastActive = lastLink.classList.contains('is-active');
      const activeHref = document.querySelector('.tpl-doc-toc-link.is-active, .tpl-map-toc-link.is-active')?.getAttribute('href') || '';
      return { topbarBottom: Math.round(topbarBottom), firstTop, lastActive, expectedLast: lastLink.getAttribute('href'), activeHref };
    });
    check(
      `e2e-toc (${fname}): sticky topbar clearance & last-section Scroll-Spy`,
      tocResult.firstTop >= tocResult.topbarBottom - 2 && tocResult.lastActive,
      JSON.stringify(tocResult),
    );
    await ctx.close();
  }

  // 3. Mobile Index theme table tap target & visibility
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.goto('file://' + path.join(DOCS, 'index.html'), { waitUntil: 'networkidle' });
    const idxMobile = await page.evaluate(() => {
      const link = document.querySelector('#s2 tbody tr a');
      if (!link) return { ok: false, reason: 'no link in #s2' };
      const r = link.getBoundingClientRect();
      const insideCode = Boolean(link.closest('code'));
      return { ok: r.right <= window.innerWidth + 2 && r.left >= 0 && !insideCode, left: Math.round(r.left), right: Math.round(r.right), vw: window.innerWidth };
    });
    check('e2e-index-mobile: theme link visible inside 390px viewport (not clipped)', idxMobile.ok, JSON.stringify(idxMobile));
    await ctx.close();
  }

  // 3b. Live studio theme switcher E2E on index.html
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto('file://' + path.join(DOCS, 'index.html'), { waitUntil: 'networkidle' });
    const hasSelect = await page.locator('[data-theme-preset-select]').count();
    let swOk = false;
    let swDetail = `hasSelect=${hasSelect}`;
    if (hasSelect > 0) {
      await page.selectOption('[data-theme-preset-select]', 'editorial-paper');
      const s1 = await page.evaluate(() => ({
        preset: document.documentElement.getAttribute('data-theme-preset'),
        theme: document.documentElement.getAttribute('data-theme'),
      }));
      await page.selectOption('[data-theme-preset-select]', 'blueprint-cad');
      const s2 = await page.evaluate(() => ({
        preset: document.documentElement.getAttribute('data-theme-preset'),
        theme: document.documentElement.getAttribute('data-theme'),
      }));
      swOk = s1.preset === 'editorial-paper' && s1.theme === 'light' && s2.preset === 'blueprint-cad' && s2.theme === 'dark' && errs.length === 0;
      swDetail = JSON.stringify({ s1, s2, errs });
    }
    check('e2e-theme-switcher: live select flips editorial-paper (light) and blueprint-cad (dark)', swOk, swDetail);
    await ctx.close();
  }

  // 4. All 14 docs-site pages: visual geometry, border collisions, mobile flow bloat, contrast, JS errors
  const all14 = [
    ...flagships,
    ...fs.readdirSync(path.join(DOCS, 'themes')).filter((f) => f.endsWith('.html')).sort().map((f) => path.join('themes', f)),
  ];

  const pageErrorsAll = [];
  const collisionIssues = [];
  const flowBloatIssues = [];
  const contrastIssues = [];
  const geometryIssues = [];
  const edTagIssues = [];
  let checkedStates = 0;

  check('e2e-all14: exactly 14 docs-site showcase/theme pages discovered', all14.length === 14, `got ${all14.length}`);

  for (const rel of all14) {
    const fileUrl = 'file://' + path.join(DOCS, rel);
    for (const vp of [{ label: 'desktop', width: 1440, height: 900 }, { label: 'mobile', width: 390, height: 844 }]) {
      const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const page = await ctx.newPage();
      page.on('pageerror', (e) => pageErrorsAll.push(`${rel} [${vp.label}]: ${e.message}`));
      page.on('console', (m) => { if (m.type() === 'error') pageErrorsAll.push(`${rel} [${vp.label}]: ${m.text()}`); });
      await page.goto(fileUrl, { waitUntil: 'networkidle' });
      await page.waitForTimeout(150);

      let firstTheme = null;
      for (const pass of ['default', 'toggled']) {
        if (pass === 'toggled') {
          const tgl = page.locator('[data-theme-toggle]').first();
          if (!(await tgl.count())) {
            geometryIssues.push(`${rel} [${vp.label}] missing [data-theme-toggle]`);
            continue;
          }
          await tgl.click();
          await page.waitForTimeout(150);
        }
        const diag = await page.evaluate(() => {
          function parseRgb(str) {
            const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([0-9.]+))?\)/.exec(str || '');
            if (!m) return null;
            return [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]];
          }
          function effectiveBg(el) {
            let cur = el;
            while (cur && cur.nodeType === 1) {
              const rgb = parseRgb(getComputedStyle(cur).backgroundColor);
              if (rgb && rgb[3] > 0.85) return rgb;
              cur = cur.parentElement;
            }
            return parseRgb(getComputedStyle(document.body).backgroundColor) || [255, 255, 255, 1];
          }

          const overflow = document.documentElement.scrollWidth - window.innerWidth;
          // Adjacent bordered block collision (< 8px gap, including negative overlap)
          const boxSel = '.card, .chart-card, .table-wrap:not(.matrix), .waterfall-box, .kpi-row, details.details-box, .callout, .code-box, .tabs-box.tabs-boxed';
          const collisions = [];
          document.querySelectorAll(boxSel).forEach((el) => {
            const prev = el.previousElementSibling;
            if (!prev || !prev.matches(boxSel)) return;
            const r1 = prev.getBoundingClientRect();
            const r2 = el.getBoundingClientRect();
            const horizOverlap = Math.min(r1.right, r2.right) > Math.max(r1.left, r2.left) + 4;
            if (r1.height > 0 && r2.height > 0 && horizOverlap && r2.top - r1.bottom < 8) {
              collisions.push(`${prev.className.split(' ')[0]}->${el.className.split(' ')[0]} gap=${Math.round(r2.top - r1.bottom)}px`);
            }
          });

          // Mobile flow-node bloat (empty whitespace ratio)
          const flowBloat = [];
          if (window.innerWidth <= 420) {
            document.querySelectorAll('.flow-node').forEach((el) => {
              const h = el.getBoundingClientRect().height;
              const contentH = Array.from(el.children).reduce((acc, c) => acc + c.getBoundingClientRect().height, 0);
              if (h > 130 && contentH / h < 0.45) flowBloat.push(`flow-node h=${Math.round(h)}px`);
            });
          }

          // .ed-tag styling check
          const badEdTags = [];
          document.querySelectorAll('.ed-tag').forEach((el) => {
            const cs = getComputedStyle(el);
            const title = el.closest('.ed-row-hd')?.querySelector('.ed-row-title');
            const titleCs = title ? getComputedStyle(title) : null;
            if (titleCs && cs.fontFamily === titleCs.fontFamily && parseFloat(cs.fontSize) >= parseFloat(titleCs.fontSize)) {
              badEdTags.push(`unstyled .ed-tag fontSize=${cs.fontSize}`);
            }
          });

          // Theme-specific geometry regressions
          const preset = document.documentElement.getAttribute('data-theme-preset') || 'default';
          const geom = [];
          if (preset === 'blueprint-cad') {
            const lastKpi = document.querySelector('.hero .kpi-row .kpi:last-child');
            if (lastKpi) {
              const bw = parseFloat(getComputedStyle(lastKpi).borderRightWidth);
              if (bw > 0.5) geom.push(`blueprint-cad last hero .kpi borderRightWidth=${bw}px`);
            }
          }
          if (preset === 'swiss-grid') {
            const wfRow = document.querySelector('.wf-row');
            if (wfRow && parseFloat(getComputedStyle(wfRow).borderRadius) > 0.5) {
              geom.push(`swiss-grid .wf-row borderRadius=${getComputedStyle(wfRow).borderRadius}`);
            }
            const wfKv = document.querySelector('.wf-det-kv');
            if (wfKv && parseFloat(getComputedStyle(wfKv).borderRadius) > 0.5) {
              geom.push(`swiss-grid .wf-det-kv borderRadius=${getComputedStyle(wfKv).borderRadius}`);
            }
          }

          // Contrast samples: .sec-num & .wf-bar vs .wf-track
          const contrastSamples = [];
          const secNum = document.querySelector('.sec-num');
          if (secNum) {
            const fg = parseRgb(getComputedStyle(secNum).color);
            const bg = effectiveBg(secNum);
            if (fg && bg) contrastSamples.push({ what: '.sec-num', fg, bg, min: 4.5 });
          }
          document.querySelectorAll('.wf-row').forEach((row) => {
            const bar = row.querySelector('.wf-bar');
            const track = row.querySelector('.wf-track');
            if (bar && track) {
              const fg = parseRgb(getComputedStyle(bar).backgroundColor);
              const bg = effectiveBg(track);
              if (fg && bg) contrastSamples.push({ what: `.wf-bar[${row.getAttribute('data-wf-tone') || 'accent'}]`, fg, bg, min: 2.6 });
            }
          });

          // Empty chart check
          const emptyCharts = Array.from(document.querySelectorAll('.chart-card[data-chart]')).filter((c) => !c.querySelector('svg, .chart-hbar-list')).length;

          return { overflow, collisions, flowBloat, badEdTags, geom, contrastSamples, emptyCharts, theme: document.documentElement.getAttribute('data-theme') };
        });

        const tag = `${rel} [${vp.label}/${diag.theme}]`;
        checkedStates += 1;
        if (pass === 'default') {
          firstTheme = diag.theme;
        } else if (diag.theme === firstTheme) {
          geometryIssues.push(`${rel} [${vp.label}] theme did not flip on toggle (stayed ${diag.theme})`);
        }
        if (diag.overflow > 2) geometryIssues.push(`${tag} overflow=${diag.overflow}px`);
        if (diag.emptyCharts > 0) geometryIssues.push(`${tag} emptyCharts=${diag.emptyCharts}`);
        for (const c of diag.collisions) collisionIssues.push(`${tag} ${c}`);
        for (const f of diag.flowBloat) flowBloatIssues.push(`${tag} ${f}`);
        for (const e of diag.badEdTags) edTagIssues.push(`${tag} ${e}`);
        for (const g of diag.geom) geometryIssues.push(`${tag} ${g}`);
        for (const s of diag.contrastSamples) {
          const r = contrastRatio(s.fg, s.bg);
          if (r < s.min) contrastIssues.push(`${tag} ${s.what} contrast=${r.toFixed(2)}:1 (<${s.min}:1)`);
        }
      }
      await ctx.close();
    }
  }

  check('e2e-all14: all 56 viewport/theme states executed and theme toggled', checkedStates === 56, `checkedStates=${checkedStates}`);
  check('e2e-all14: zero pageerror/console.error across 56 viewport/theme states', pageErrorsAll.length === 0, pageErrorsAll.slice(0, 5).join('; '));
  check('e2e-all14: zero box border collisions (<8px gap)', collisionIssues.length === 0, collisionIssues.slice(0, 6).join('; '));
  check('e2e-all14: zero mobile .flow-node dead-whitespace bloat (>130px)', flowBloatIssues.length === 0, flowBloatIssues.slice(0, 4).join('; '));
  check('e2e-all14: zero unstyled phantom .ed-tag', edTagIssues.length === 0, edTagIssues.slice(0, 4).join('; '));
  check('e2e-all14: theme geometry & zero overflow/empty charts (blueprint-cad, swiss-grid, etc.)', geometryIssues.length === 0, geometryIssues.slice(0, 6).join('; '));
  check('e2e-all14: .sec-num (>=4.5:1) & .wf-bar (>=2.6:1) contrast in Light & Dark', contrastIssues.length === 0, contrastIssues.slice(0, 8).join('; '));
} finally {
  await browser.close();
}

console.log(`\nShowcase E2E Summary: ${passes.length}/${passes.length + failures.length} passed, ${failures.length} failed.`);
process.exit(failures.length === 0 ? 0 : 1);
