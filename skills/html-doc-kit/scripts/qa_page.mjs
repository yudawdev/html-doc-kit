#!/usr/bin/env node
/**
 * html-doc-kit visual & runtime QA runner (inspired by Skillry's qa.mjs).
 *
 * Captures 4 labelled views (Desktop Light / Desktop Dark / Desktop Mid / Mobile Light)
 * into a single 2x2 Contact Sheet PNG for instant multimodal visual review, and asserts:
 *   1. Zero uncaught pageerror / console.error
 *   2. Zero horizontal overflow on 1440px desktop and 390px mobile
 *   3. Light <-> Dark theme toggle actually changes data-theme and computed background
 *
 * Usage:
 *   node scripts/qa_page.mjs <page.html> [--out /tmp/html-doc-qa/page-qa.png]
 */

import { execSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';

function loadPlaywright() {
  const require = createRequire(import.meta.url);
  const candidates = [];
  let dir = process.cwd();
  while (true) {
    candidates.push(path.join(dir, 'node_modules', 'playwright'));
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  if (process.env.NODE_PATH) {
    for (const p of process.env.NODE_PATH.split(path.delimiter)) {
      if (p) candidates.push(path.join(p, 'playwright'));
    }
  }
  candidates.push('playwright');
  try {
    const globalRoot = execSync('npm root -g', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    if (globalRoot) candidates.push(path.join(globalRoot, 'playwright'));
  } catch {
    // ignore
  }
  for (const mod of candidates) {
    try {
      return require(mod);
    } catch {
      // try next
    }
  }
  console.error('[QA-FAIL] playwright not found (tried cwd parent node_modules, NODE_PATH, local & global npm root).');
  process.exit(2);
}

function findChromeExecutable() {
  const paths = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ];
  return paths.find((p) => fs.existsSync(p));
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
  const executablePath = findChromeExecutable();
  return executablePath ? { headless: true, executablePath } : { headless: true };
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
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function parseArgs(argv) {
  const out = { file: null, outPath: null };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--out' && argv[i + 1]) {
      out.outPath = argv[++i];
    } else if (!a.startsWith('--') && !out.file) {
      out.file = a;
    }
  }
  return out;
}

function startStaticServer(htmlPath) {
  const abs = path.resolve(htmlPath);
  const html = fs.readFileSync(abs);
  const htmlStr = html.toString('utf8');
  const m = htmlStr.match(/\bdata-theme-key\s*=\s*["']([^"']+)["']/i);
  const themeKey = m ? m[1] : 'html_doc_theme';
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(html);
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}/`, themeKey });
    });
  });
}

async function measurePage(page) {
  return page.evaluate(() => {
    const de = document.documentElement;
    const bg = getComputedStyle(document.body).backgroundColor;
    const cards = Array.from(document.querySelectorAll('.card')).filter((el) => el.offsetParent !== null);
    const maxCardHeight = cards.reduce((m, el) => Math.max(m, Math.round(el.getBoundingClientRect().height)), 0);
    return {
      theme: de.getAttribute('data-theme') || 'unset',
      defaultMode: de.getAttribute('data-default-mode') || 'auto',
      bg,
      innerWidth: window.innerWidth,
      scrollWidth: de.scrollWidth,
      scrollHeight: de.scrollHeight,
      overflowPx: Math.max(0, de.scrollWidth - window.innerWidth),
      visibleCards: cards.length,
      maxCardHeight,
    };
  });
}

async function collectContrastIssues(page, modeLabel, errors, warnings) {
  const samples = await page.evaluate(() => {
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
    const out = [];
    const secNum = document.querySelector('.sec-num');
    if (secNum && secNum.offsetParent !== null) {
      const fg = parseRgb(getComputedStyle(secNum).color);
      const bg = effectiveBg(secNum);
      if (fg && bg) out.push({ kind: 'sec-num', what: '.sec-num', fg, bg });
    }
    document.querySelectorAll('.wf-row').forEach((row) => {
      if (row.offsetParent === null) return;
      const bar = row.querySelector('.wf-bar');
      const track = row.querySelector('.wf-track');
      if (bar && track) {
        const fg = parseRgb(getComputedStyle(bar).backgroundColor);
        const bg = effectiveBg(track);
        if (fg && bg) out.push({ kind: 'wf-bar', what: `.wf-bar[${row.getAttribute('data-wf-tone') || 'accent'}]`, fg, bg });
      }
    });
    return out;
  });
  for (const s of samples) {
    const ratio = contrastRatio(s.fg, s.bg);
    if (s.kind === 'sec-num') {
      if (ratio < 3.5) {
        errors.push(`WCAG contrast error [${modeLabel}] ${s.what}: ${ratio.toFixed(2)}:1 (<3.5:1)`);
      } else if (ratio < 4.5) {
        warnings.push(`WCAG contrast warning [${modeLabel}] ${s.what}: ${ratio.toFixed(2)}:1 (<4.5:1)`);
      }
    } else if (s.kind === 'wf-bar' && ratio < 2.5) {
      errors.push(`WCAG contrast error [${modeLabel}] ${s.what}: ${ratio.toFixed(2)}:1 (<2.5:1)`);
    }
  }
}

const args = parseArgs(process.argv.slice(2));
if (!args.file) {
  console.error('Usage: node scripts/qa_page.mjs <page.html> [--out <sheet.png>]');
  process.exit(2);
}

const htmlPath = path.resolve(args.file);
if (!fs.existsSync(htmlPath)) {
  console.error(`[QA-FAIL] File not found: ${htmlPath}`);
  process.exit(1);
}

const slug = path.basename(htmlPath, '.html');
const outPng = path.resolve(args.outPath || path.join('/tmp/html-doc-qa', `${slug}-qa.png`));
fs.mkdirSync(path.dirname(outPng), { recursive: true });

const { chromium } = loadPlaywright();
const { server, url, themeKey } = await startStaticServer(htmlPath);
const browser = await chromium.launch(resolveBrowserLaunchOptions(chromium));

const errors = [];
const warnings = [];
const frames = [];

try {
  // 1. Desktop 1440px (Light -> Mid -> Dark)
  const dCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const dPage = await dCtx.newPage();
  dPage.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  dPage.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
  });

  await dPage.addInitScript((key) => {
    try { localStorage.setItem(key, 'light'); } catch {}
  }, themeKey);
  await dPage.goto(url, { waitUntil: 'networkidle' });
  await dPage.waitForTimeout(200);

  const lightMetrics = await measurePage(dPage);
  if (lightMetrics.overflowPx > 2) {
    errors.push(`Desktop 1440px horizontal overflow: +${lightMetrics.overflowPx}px`);
  }
  const initScrollY = await dPage.evaluate(() => window.scrollY);
  if (initScrollY > 4) {
    errors.push(`Desktop initial load caused unexpected vertical scroll jump: ${initScrollY}px`);
  }
  if (lightMetrics.maxCardHeight > 460) {
    warnings.push(`Tallest visible .card is ${lightMetrics.maxCardHeight}px (>460px); consider splitting or collapsing details.`);
  }
  await collectContrastIssues(dPage, 'desktop-light', errors, warnings);

  // Interactive integrity check: click every preset/facet/tab/inspector/waterfall/deck-tick button, verify no button loses its label, and check hidden tab/slide/details overflow
  const interactiveErrors = await dPage.evaluate(() => {
    const errs = [];
    const controls = Array.from(document.querySelectorAll('[data-preset], [data-facet-value], [data-tab], [data-deck-tick], .inspector-btn[data-step], .wf-row'));
    const before = controls.map((el) => ({ el, text: (el.textContent || '').trim() }));
    for (const item of before) {
      if (!item.text) errs.push(`Control has empty label before click: ${item.el.outerHTML.slice(0, 80)}`);
    }
    for (const item of before) {
      item.el.click();
      if (item.el.hasAttribute('data-tab') || item.el.hasAttribute('data-deck-tick')) {
        const ov = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
        if (ov > 2) {
          const kind = item.el.hasAttribute('data-deck-tick') ? 'slide' : 'tab';
          errs.push(`Desktop ${kind} "${item.text}" horizontal overflow: +${ov}px`);
        }
      }
      for (const chk of before) {
        const after = (chk.el.textContent || '').trim();
        if (chk.text && !after) {
          errs.push(`Button label wiped after clicking "${item.text}": ${chk.el.outerHTML.slice(0, 100)}`);
        }
      }
    }
    // Check temporarily opened <details> panels for horizontal overflow
    document.querySelectorAll('details.details-box').forEach((det, idx) => {
      const wasOpen = det.open;
      if (!wasOpen) det.open = true;
      const ov = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
      if (ov > 2) {
        errs.push(`Desktop <details> #${idx} horizontal overflow: +${ov}px`);
      }
      if (!wasOpen) det.open = false;
    });
    // Reset to first preset/facet/tab/inspector/slide so screenshots capture clean default state
    const firstDeckTick = document.querySelector('[data-deck-tick="0"]');
    if (firstDeckTick) firstDeckTick.click();
    const firstPreset = document.querySelector('[data-preset="all"]');
    if (firstPreset) firstPreset.click();
    document.querySelectorAll('[data-facet-group]').forEach((g) => {
      const allBtn = g.querySelector('[data-facet-value="all"]');
      if (allBtn) allBtn.click();
    });
    document.querySelectorAll('[data-tabs]').forEach((box) => {
      const firstTab = box.querySelector('[data-tab]');
      if (firstTab) firstTab.click();
    });
    document.querySelectorAll('[data-inspector]').forEach((box) => {
      const firstStep = box.querySelector('.inspector-btn[data-step]');
      if (firstStep) firstStep.click();
    });
    document.querySelectorAll('[data-waterfall]').forEach((box) => {
      const firstWf = box.querySelector('.wf-row');
      if (firstWf) firstWf.click();
    });
    // Empty chart / invalid JSON check + box border collision check (<8px)
    document.querySelectorAll('.chart-card[data-chart]').forEach((c, idx) => {
      if (c.getAttribute('data-chart-error') || !c.querySelector('svg, .chart-hbar-list')) {
        errs.push(`Chart #${idx} failed to render (error=${c.getAttribute('data-chart-error') || 'empty'})`);
      }
    });
    const boxSel = '.card, .chart-card, .table-wrap:not(.matrix), .waterfall-box, details.details-box, .callout, .code-box, .tabs-box.tabs-boxed';
    document.querySelectorAll(boxSel).forEach((el) => {
      const prev = el.previousElementSibling;
      if (!prev || !prev.matches(boxSel)) return;
      const r1 = prev.getBoundingClientRect();
      const r2 = el.getBoundingClientRect();
      const horizOverlap = Math.min(r1.right, r2.right) > Math.max(r1.left, r2.left) + 4;
      if (r1.height > 0 && r2.height > 0 && horizOverlap && r2.top - r1.bottom < 8) {
        errs.push(`Box border collision (<8px gap): ${prev.className.split(' ')[0]} -> ${el.className.split(' ')[0]} (${Math.round(r2.top - r1.bottom)}px)`);
      }
    });
    return Array.from(new Set(errs));
  });
  for (const ie of interactiveErrors) errors.push(ie);

  frames.push({
    label: `1. Desktop Light · 1440px (overflow ${lightMetrics.overflowPx}px · maxCard ${lightMetrics.maxCardHeight}px)`,
    buf: await dPage.screenshot({ type: 'png' }),
  });

  // Mid scroll 45% (or Mid Slide for deck template)
  const midLabel = await dPage.evaluate(() => {
    const ticks = Array.from(document.querySelectorAll('[data-deck-tick]'));
    if (ticks.length > 1) {
      const midIdx = Math.floor(ticks.length / 2);
      ticks[midIdx].click();
      return `Mid Slide ${midIdx + 1}/${ticks.length}`;
    }
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo(0, Math.round(maxScroll * 0.45));
    return null;
  });
  await dPage.waitForTimeout(220);
  frames.push({
    label: midLabel ? `2. Desktop Light · ${midLabel}` : `2. Desktop Light · Mid Scroll 45% (pageH ${lightMetrics.scrollHeight}px)`,
    buf: await dPage.screenshot({ type: 'png' }),
  });

  // Switch to Dark via toggle button (or fallback attribute)
  await dPage.evaluate(() => {
    const t0 = document.querySelector('[data-deck-tick="0"]');
    if (t0) t0.click();
    window.scrollTo(0, 0);
  });
  const toggleBtn = await dPage.$('[data-theme-toggle]');
  if (toggleBtn) {
    await toggleBtn.click();
  } else {
    await dPage.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  }
  await dPage.waitForTimeout(200);
  const darkMetrics = await measurePage(dPage);
  if (darkMetrics.theme !== 'dark' || darkMetrics.bg === lightMetrics.bg) {
    errors.push(`Dark theme switch failed (theme=${darkMetrics.theme}, bg=${darkMetrics.bg})`);
  }
  if (darkMetrics.overflowPx > 2) {
    errors.push(`Desktop 1440px Dark horizontal overflow: +${darkMetrics.overflowPx}px`);
  }
  await collectContrastIssues(dPage, 'desktop-dark', errors, warnings);
  frames.push({
    label: `3. Desktop Dark · 1440px (data-theme=${darkMetrics.theme} · bg ${darkMetrics.bg})`,
    buf: await dPage.screenshot({ type: 'png' }),
  });

  // 2. Mobile 390px Light & Dark overflow + hidden panel/slide overflow
  const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const mPage = await mCtx.newPage();
  mPage.on('pageerror', (e) => errors.push(`mobile pageerror: ${e.message}`));
  await mPage.addInitScript((key) => {
    try { localStorage.setItem(key, 'light'); } catch {}
  }, themeKey);
  await mPage.goto(url, { waitUntil: 'networkidle' });
  await mPage.waitForTimeout(200);
  const mobileMetrics = await measurePage(mPage);
  if (mobileMetrics.overflowPx > 2) {
    errors.push(`Mobile 390px horizontal overflow: +${mobileMetrics.overflowPx}px`);
  }
  const mobileInitScrollY = await mPage.evaluate(() => window.scrollY);
  if (mobileInitScrollY > 4) {
    errors.push(`Mobile initial load caused unexpected vertical scroll jump: ${mobileInitScrollY}px`);
  }
  const mobileHiddenOverflow = await mPage.evaluate(() => {
    const errs = [];
    const deckTicks = Array.from(document.querySelectorAll('[data-deck-tick]'));
    deckTicks.forEach((tick, sIdx) => {
      tick.click();
      const ov = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
      if (ov > 2) errs.push(`Mobile 390px slide #${sIdx + 1} overflow: +${ov}px`);
    });
    if (deckTicks[0]) deckTicks[0].click();
    document.querySelectorAll('[data-tabs]').forEach((box, bIdx) => {
      const tabs = Array.from(box.querySelectorAll('[data-tab]'));
      tabs.forEach((btn) => {
        btn.click();
        const ov = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
        if (ov > 2) errs.push(`Mobile 390px tab #${bIdx} "${(btn.textContent || '').trim()}" overflow: +${ov}px`);
      });
      if (tabs[0]) tabs[0].click();
    });
    document.querySelectorAll('details.details-box').forEach((det, idx) => {
      const wasOpen = det.open;
      if (!wasOpen) det.open = true;
      const ov = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
      if (ov > 2) errs.push(`Mobile 390px <details> #${idx} overflow: +${ov}px`);
      if (!wasOpen) det.open = false;
    });
    return errs;
  });
  for (const mho of mobileHiddenOverflow) errors.push(mho);

  // Check Mobile Dark overflow as well, then capture 4th frame in page's default mode
  let mobileDarkMetrics = null;
  const mToggle = await mPage.$('[data-theme-toggle]');
  if (mToggle) {
    await mToggle.click();
    await mPage.waitForTimeout(120);
    mobileDarkMetrics = await measurePage(mPage);
    if (mobileDarkMetrics.overflowPx > 2) {
      errors.push(`Mobile 390px Dark horizontal overflow: +${mobileDarkMetrics.overflowPx}px`);
    }
    if (mobileMetrics.defaultMode !== 'dark') {
      await mToggle.click();
      await mPage.waitForTimeout(120);
    }
  }
  const mobileInspErrors = await mPage.evaluate(() => {
    const errs = [];
    document.querySelectorAll('[data-inspector]').forEach((box, bIdx) => {
      const rail = box.querySelector('.inspector-rail');
      const btns = Array.from(box.querySelectorAll('.inspector-btn[data-step]'));
      const nextBtn = box.querySelector('[data-inspector-next]');
      if (!btns.length) return;
      if (nextBtn) {
        for (let i = 0; i < btns.length - 1; i += 1) nextBtn.click();
      } else {
        btns[btns.length - 1].click();
      }
      const activeBtn = box.querySelector('.inspector-btn.active');
      const activePanel = box.querySelector('.inspector-panel.active');
      if (!activeBtn || !activePanel || activeBtn.getAttribute('data-step') !== activePanel.getAttribute('data-step-panel')) {
        errs.push(`Mobile inspector #${bIdx} active button/panel mismatch after stepping`);
      }
      if (rail && activeBtn && rail.scrollWidth > rail.clientWidth) {
        const rRect = rail.getBoundingClientRect();
        const bRect = activeBtn.getBoundingClientRect();
        if (bRect.right < rRect.left + 8 || bRect.left > rRect.right - 8) {
          errs.push(`Mobile inspector #${bIdx} active button scrolled out of rail viewport`);
        }
      }
      btns[0].click();
    });
    document.querySelectorAll('.flow-node').forEach((el, idx) => {
      const h = el.getBoundingClientRect().height;
      const children = Array.from(el.children);
      const contentH = children.reduce((acc, c) => acc + c.getBoundingClientRect().height, 0);
      if (h > 130 && contentH / h < 0.45) {
        errs.push(`Mobile .flow-node #${idx} dead-whitespace bloat (${Math.round(h)}px, content ${Math.round(contentH)}px)`);
      }
    });
    return errs;
  });
  for (const me of mobileInspErrors) errors.push(me);
  const mobileShotDark = mobileMetrics.defaultMode === 'dark' && Boolean(mToggle);
  const mobileShotOv = mobileShotDark && mobileDarkMetrics ? mobileDarkMetrics.overflowPx : mobileMetrics.overflowPx;
  frames.push({
    label: `4. Mobile ${mobileShotDark ? 'Dark' : 'Light'} · 390px (overflow ${mobileShotOv}px)`,
    buf: await mPage.screenshot({ type: 'png' }),
    mobile: true,
  });

  // 3. Stitch 2x2 labelled Contact Sheet in Chromium
  const sheetPage = await dCtx.newPage();
  await sheetPage.setViewportSize({ width: 1640, height: 1120 });
  const tilesHtml = frames
    .map((f) => {
      const b64 = f.buf.toString('base64');
      const imgStyle = f.mobile
        ? 'height:460px;width:auto;margin:0 auto;display:block;border-radius:6px;border:1px solid #334155'
        : 'width:100%;height:460px;object-fit:cover;object-position:top;display:block;border-radius:6px;border:1px solid #334155';
      return `<div style="background:#111827;border:1px solid #1f2937;border-radius:10px;padding:10px;display:flex;flex-direction:column;gap:8px">
        <div style="font:600 13px/1.3 -apple-system,BlinkMacSystemFont,sans-serif;color:#e5e7eb">${f.label}</div>
        <div style="background:#0b1220;border-radius:6px;overflow:hidden;height:460px;display:flex;align-items:center;justify-content:center">
          <img src="data:image/png;base64,${b64}" style="${imgStyle}">
        </div>
      </div>`;
    })
    .join('');

  const statusText = errors.length ? `FAIL (${errors.length} errors)` : warnings.length ? `PASS WITH ${warnings.length} WARN` : 'PASS';
  const statusColor = errors.length ? '#f87171' : warnings.length ? '#fbbf24' : '#34d399';
  await sheetPage.setContent(`<!doctype html><html><body style="margin:0;background:#030712;padding:16px;font-family:-apple-system,BlinkMacSystemFont,sans-serif;color:#f9fafb">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
      <div style="font-size:15px;font-weight:700">html-doc-kit Visual QA · ${slug}.html</div>
      <div style="font-size:13px;font-weight:700;color:${statusColor}">${statusText}</div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">${tilesHtml}</div>
  </body></html>`);
  await sheetPage.waitForTimeout(150);
  await sheetPage.screenshot({ path: outPng, fullPage: true });

  for (const w of warnings) console.warn(`[QA-WARN] ${w}`);
  for (const e of errors) console.error(`[QA-FAIL] ${e}`);
  console.log(`[QA-SHEET] ${outPng}`);
  console.log(
    `[QA-SUMMARY] ${statusText} | desktop=${lightMetrics.scrollWidth}x${lightMetrics.scrollHeight} ` +
      `mobileOverflow=${mobileMetrics.overflowPx}px maxCardH=${lightMetrics.maxCardHeight}px`
  );
} finally {
  await Promise.race([browser.close().catch(() => {}), new Promise((r) => setTimeout(r, 8000))]);
  server.closeAllConnections?.();
  server.close();
}

process.exit(errors.length ? 1 : 0);
