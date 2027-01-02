/* PlatePress Layer 1: Shared Core Runtime
 * Features: configurable theme persistence (data-theme-key / localStorage), code copy,
 * tabs, multi-facet/preset filter, auto-toc, grid/list view switcher,
 * candidate compare tray & prompt copy-back, lightweight SVG charts, tactile slide deck.
 */
(function () {
  "use strict";

  /* @module copy */
  /* Helper: safe clipboard copy with fallback */
  function copyText(text, onDone) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        if (onDone) onDone(true);
      }).catch(function () {
        fallbackCopy(text, onDone);
      });
      return;
    }
    fallbackCopy(text, onDone);
  }

  function fallbackCopy(text, onDone) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      if (onDone) onDone(Boolean(ok));
    } catch (e) {
      if (onDone) onDone(false);
    }
  }
  /* @end-module */

  /* Helper: validate navigation URLs against unsafe schemes */
  function safeNavUrl(rawHref) {
    var href = (rawHref || "").trim();
    if (!href) return null;
    try {
      var parsed = new URL(href, window.location.href);
      var proto = parsed.protocol;
      if (proto !== "http:" && proto !== "https:" && proto !== "file:") return null;
      if (proto === "file:" && window.location.protocol !== "file:") return null;
      return parsed;
    } catch (e) {
      return null;
    }
  }

  /* 1. Sync light/dark theme via localStorage (key configurable via data-theme-key) */
  var root = document.documentElement;
  root.classList.add("js-ready");
  var THEME_KEY = root.getAttribute("data-theme-key") || "platepress_theme";
  var isZh = /^zh\b/i.test(root.getAttribute("lang") || "");
  var T = isZh ? {
    light: "◑ 浅色",
    dark: "◐ 深色",
    copy: "复制",
    copied: "已复制",
    copyCodeAria: "复制代码",
    promptPrefix: "我选定了以下候选项，请基于当前场景给出组合与接入方案：",
    compareTitle: "候选项并排对比",
    compareTitleCount: function (n) { return "候选项并排对比（" + n + " 项）"; },
    close: "关闭",
    copyPromptModal: "复制选型指令给 Agent",
    copyPromptTray: "复制给 Agent",
    copiedPrompt: "已复制指令 ✓",
    rowProject: "项目",
    rowCategory: "定位分类",
    rowFit: "适用场景",
    rowDesc: "核心作用",
    rowLink: "仓库直达",
    picked: "✓ 已选",
    pick: "+ 对比",
    removePrefix: "移除 ",
    compareBtn: function (n) { return "并排对比 (" + n + ")"; },
    filterByAria: function (label) { return "按 " + label + " 筛选"; },
    barChart: "柱状图",
    donutChart: "圆饼图",
    total: function (unit) { return unit ? "总计 (" + unit + ")" : "总计"; },
    metaOpen: "（",
    metaClose: "）",
    tableScrollHint: "↔ 左右滑动查看完整列"
  } : {
    light: "◑ Light",
    dark: "◐ Dark",
    copy: "Copy",
    copied: "Copied",
    copyCodeAria: "Copy code",
    promptPrefix: "I selected the following candidates. Please recommend an integration plan based on my use case:",
    compareTitle: "Side-by-Side Comparison",
    compareTitleCount: function (n) { return "Side-by-Side Comparison (" + n + " items)"; },
    close: "Close",
    copyPromptModal: "Copy selection prompt",
    copyPromptTray: "Copy prompt",
    copiedPrompt: "Prompt copied ✓",
    rowProject: "Item",
    rowCategory: "Category",
    rowFit: "Best for",
    rowDesc: "Summary",
    rowLink: "Link",
    picked: "✓ Selected",
    pick: "+ Compare",
    removePrefix: "Remove ",
    compareBtn: function (n) { return "Compare (" + n + ")"; },
    filterByAria: function (label) { return "Filter by " + label; },
    barChart: "Bar chart",
    donutChart: "Donut chart",
    total: function (unit) { return unit ? "Total (" + unit + ")" : "Total"; },
    metaOpen: " (",
    metaClose: ")",
    tableScrollHint: "↔ Scroll horizontally for all columns"
  };

  var themeBtns = document.querySelectorAll("[data-theme-toggle]");

  function applyTheme(theme) {
    var t = theme === "dark" ? "dark" : "light";
    root.setAttribute("data-theme", t);
    themeBtns.forEach(function (btn) {
      btn.textContent = t === "dark" ? T.light : T.dark;
      btn.setAttribute("aria-pressed", String(t === "dark"));
    });
  }

  var initial = null;
  try { initial = localStorage.getItem(THEME_KEY); } catch (e) {}
  if (initial !== "dark" && initial !== "light") {
    var defMode = root.getAttribute("data-default-mode");
    if (defMode === "dark" || defMode === "light") {
      initial = defMode;
    } else {
      initial = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark" : "light";
    }
  }
  applyTheme(initial);

  themeBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(next);
      try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
    });
  });

  window.addEventListener("storage", function (e) {
    if (e.key === THEME_KEY && (e.newValue === "dark" || e.newValue === "light")) applyTheme(e.newValue);
  });

  /* @module theme-switcher */
  var presetSelects = document.querySelectorAll("[data-theme-preset-select]");
  if (presetSelects.length) {
    var palettes = Array.prototype.slice.call(document.querySelectorAll("[data-theme-palette]"));
    var prefersReduced = Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

    function commitPreset(slug) {
      var mode = "auto";
      var matched = false;
      presetSelects.forEach(function (sel) {
        for (var i = 0; i < sel.options.length; i += 1) {
          if (sel.options[i].value === slug) {
            sel.value = slug;
            mode = sel.options[i].getAttribute("data-mode") || "auto";
            matched = true;
            break;
          }
        }
      });
      if (!matched) return false;
      var THEME_LAYOUTS = {
        "editorial-paper": "monograph", "kyoto-washi": "monograph", "ft-salmon": "monograph",
        "monochrome-vogue": "monograph", "risograph-zine": "monograph",
        "swiss-grid": "poster", "blueprint-cad": "poster", "nasa-telemetry": "poster",
        "thermal-receipt": "slip", "phosphor-crt": "slip"
      };
      root.setAttribute("data-theme-preset", slug);
      root.setAttribute("data-default-mode", mode);
      if (root.getAttribute("data-layout-auto") === "true") {
        root.setAttribute("data-layout", THEME_LAYOUTS[slug] || "folio");
      }
      if (mode === "dark" || mode === "light") {
        applyTheme(mode);
      }
      palettes.forEach(function (pal) {
        var labelEl = pal.querySelector("[data-pill-label]");
        if (labelEl) labelEl.textContent = slug;
        var swEl = pal.querySelector("[data-pill-swatch]");
        var opts = pal.querySelectorAll("[data-theme-opt]");
        opts.forEach(function (opt) {
          var on = opt.getAttribute("data-theme-opt") === slug;
          opt.classList.toggle("is-active", on);
          opt.setAttribute("aria-selected", String(on));
          if (on && swEl) {
            var bg = opt.getAttribute("data-sw-bg");
            var ac = opt.getAttribute("data-sw-ac");
            if (bg) swEl.style.setProperty("--sw-bg", bg);
            if (ac) swEl.style.setProperty("--sw-ac", ac);
          }
        });
      });
      return true;
    }

    function applyPreset(slug, animate) {
      if (animate && !prefersReduced && typeof document.startViewTransition === "function") {
        document.startViewTransition(function () { commitPreset(slug); });
      } else {
        commitPreset(slug);
      }
    }

    function closeAllPalettes(restoreFocus) {
      palettes.forEach(function (pal) {
        var pill = pal.querySelector("[data-theme-pill]");
        var menu = pal.querySelector("[data-theme-menu]");
        if (menu && !menu.hidden) {
          menu.hidden = true;
          if (pill) {
            pill.setAttribute("aria-expanded", "false");
            if (restoreFocus) pill.focus();
          }
        }
      });
    }

    function togglePalette(pal) {
      var pill = pal.querySelector("[data-theme-pill]");
      var menu = pal.querySelector("[data-theme-menu]");
      if (!pill || !menu) return;
      var willOpen = menu.hidden;
      closeAllPalettes(false);
      if (willOpen) {
        menu.hidden = false;
        pill.setAttribute("aria-expanded", "true");
        var activeOpt = menu.querySelector("[data-theme-opt].is-active") || menu.querySelector("[data-theme-opt]");
        if (activeOpt && typeof activeOpt.scrollIntoView === "function") {
          activeOpt.scrollIntoView({ block: "nearest" });
        }
      }
    }

    try {
      var qTheme = new URLSearchParams(window.location.search).get("theme");
      if (qTheme) applyPreset(qTheme, false);
    } catch (e) {}

    presetSelects.forEach(function (sel) {
      sel.addEventListener("change", function () {
        applyPreset(this.value, false);
      });
    });

    palettes.forEach(function (pal) {
      var pill = pal.querySelector("[data-theme-pill]");
      if (pill) {
        pill.addEventListener("click", function (e) {
          e.stopPropagation();
          togglePalette(pal);
        });
      }
      pal.querySelectorAll("[data-theme-opt]").forEach(function (opt) {
        opt.addEventListener("click", function (e) {
          e.stopPropagation();
          var slug = opt.getAttribute("data-theme-opt");
          closeAllPalettes(false);
          if (slug) applyPreset(slug, true);
        });
      });
    });

    document.addEventListener("click", function (e) {
      var inside = palettes.some(function (pal) { return pal.contains(e.target); });
      if (!inside) closeAllPalettes(false);
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        var anyOpen = palettes.some(function (pal) {
          var m = pal.querySelector("[data-theme-menu]");
          return Boolean(m && !m.hidden);
        });
        if (anyOpen) {
          e.preventDefault();
          closeAllPalettes(true);
        }
        return;
      }
      if ((e.key === "t" || e.key === "T") && !e.metaKey && !e.ctrlKey && !e.altKey && palettes.length) {
        var t = e.target;
        var tag = t && t.tagName ? t.tagName.toLowerCase() : "";
        if (tag === "input" || tag === "textarea" || tag === "select" || (t && t.isContentEditable)) return;
        e.preventDefault();
        togglePalette(palettes[0]);
      }
    });
  }
  /* @end-module */

  /* @module code */
  /* 2. Auto-inject copy buttons on .code-box blocks */
  document.querySelectorAll(".code-box").forEach(function (box) {
    var pre = box.querySelector("pre");
    if (!pre || box.querySelector(".code-copy-btn")) return;
    var bar = box.querySelector(".code-bar");
    if (!bar) {
      bar = document.createElement("div");
      bar.className = "code-bar";
      var lang = box.getAttribute("data-lang") || "code";
      var label = document.createElement("span");
      label.className = "code-lang";
      label.textContent = lang;
      bar.appendChild(label);
      box.insertBefore(bar, pre);
    }
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "code-copy-btn";
    btn.textContent = T.copy;
    btn.setAttribute("aria-label", T.copyCodeAria);
    btn.addEventListener("click", function () {
      var text = pre.innerText || pre.textContent || "";
      copyText(text, function (ok) {
        if (!ok) return;
        btn.textContent = "✓ " + T.copied;
        btn.classList.add("is-copied");
        setTimeout(function () {
          btn.textContent = T.copy;
          btn.classList.remove("is-copied");
        }, 1400);
      });
    });
    bar.appendChild(btn);
  });
  /* @end-module */

  /* @module tabs */
  /* 3. Multi-group WAI-ARIA tab switcher ([data-tabs]) with gliding ink bar & keyboard arrows */
  document.querySelectorAll("[data-tabs]").forEach(function (group, gIdx) {
    var tablist = group.querySelector(".tabs");
    if (tablist && !tablist.getAttribute("role")) tablist.setAttribute("role", "tablist");
    var btns = Array.prototype.slice.call(group.querySelectorAll(".tab-btn[data-tab]"));
    var panels = Array.prototype.slice.call(group.querySelectorAll(".tab-panel[data-panel]"));
    var glide = null;
    if (tablist && !group.classList.contains("tabs-boxed")) {
      glide = document.createElement("span");
      glide.className = "tab-ink-glide";
      glide.setAttribute("aria-hidden", "true");
      tablist.appendChild(glide);
    }

    function syncGlide() {
      if (!glide || !tablist) return;
      var act = btns.find(function (b) { return b.classList.contains("active"); }) || btns[0];
      if (!act || act.offsetWidth <= 0) return;
      glide.style.width = act.offsetWidth + "px";
      glide.style.transform = "translateX(" + act.offsetLeft + "px)";
      tablist.classList.add("has-glide");
    }

    btns.forEach(function (btn, bIdx) {
      var key = (btn.getAttribute("data-tab") || ("t" + bIdx)).replace(/[^a-zA-Z0-9_-]/g, "-");
      var btnId = btn.id || ("hdk-tab-" + gIdx + "-" + key);
      var panelId = "hdk-panel-" + gIdx + "-" + key;
      btn.id = btnId;
      btn.setAttribute("role", "tab");
      var panel = panels.find(function (p) { return p.getAttribute("data-panel") === btn.getAttribute("data-tab"); });
      if (panel) {
        if (!panel.id) panel.id = panelId;
        btn.setAttribute("aria-controls", panel.id);
        panel.setAttribute("role", "tabpanel");
        panel.setAttribute("aria-labelledby", btnId);
      }
      var isActive = btn.classList.contains("active");
      btn.setAttribute("aria-selected", String(isActive));
      btn.setAttribute("tabindex", isActive ? "0" : "-1");
    });

    function activate(btn, moveFocus) {
      var target = btn.getAttribute("data-tab");
      btns.forEach(function (b) {
        var on = b === btn;
        b.classList.toggle("active", on);
        b.setAttribute("aria-selected", String(on));
        b.setAttribute("tabindex", on ? "0" : "-1");
      });
      panels.forEach(function (p) {
        p.classList.toggle("active", p.getAttribute("data-panel") === target);
      });
      syncGlide();
      if (moveFocus) btn.focus();
    }

    btns.forEach(function (btn, idx) {
      btn.addEventListener("click", function () { activate(btn, false); });
      btn.addEventListener("keydown", function (e) {
        var nextIdx = -1;
        if (e.key === "ArrowRight") nextIdx = (idx + 1) % btns.length;
        else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + btns.length) % btns.length;
        else if (e.key === "Home") nextIdx = 0;
        else if (e.key === "End") nextIdx = btns.length - 1;
        if (nextIdx >= 0) {
          e.preventDefault();
          activate(btns[nextIdx], true);
        }
      });
    });

    syncGlide();
    window.addEventListener("resize", syncGlide, { passive: true });
  });
  /* @end-module */

  /* 4. Live search + multi-facet + scenario preset filter */
  var filterBridge = null;
  var filterListeners = [];
  /* @module filter */
  var filterInput = document.querySelector("[data-filter-input]");
  var facetGroups = Array.prototype.slice.call(document.querySelectorAll("[data-facet-group]"));
  var presetBar = document.querySelector("[data-preset-bar]");
  var filterItems = Array.prototype.slice.call(document.querySelectorAll("[data-filter-item]"));

  if (filterItems.length > 0 && (filterInput || facetGroups.length > 0 || presetBar)) {
    var countEl = document.querySelector("[data-filter-count]");
    var emptyEl = document.querySelector("[data-filter-empty]");
    var presetNoteEl = document.querySelector("[data-preset-note]:not([data-preset])");
    var resetBtns = Array.prototype.slice.call(document.querySelectorAll("[data-filter-reset]"));
    var sectionsWithItems = Array.prototype.slice.call(document.querySelectorAll("section[id]")).filter(function (sec) {
      return sec.querySelector("[data-filter-item]") !== null;
    });

    var activeFacets = {};
    var activePresetIds = null;

    function parseFacets(el) {
      var map = {};
      var raw = el.getAttribute("data-facets") || "";
      raw.split(",").forEach(function (part) {
        var p = part.trim();
        if (!p) return;
        var idx = p.indexOf(":");
        if (idx === -1) return;
        var k = p.slice(0, idx).trim().toLowerCase();
        var v = p.slice(idx + 1).trim().toLowerCase();
        if (!map[k]) map[k] = [];
        v.split("|").forEach(function (tok) {
          if (tok) map[k].push(tok);
        });
      });
      return map;
    }

    var itemMeta = filterItems.map(function (el) {
      return {
        el: el,
        id: (el.getAttribute("data-pick-id") || el.getAttribute("data-item-id") || "").trim(),
        facets: parseFacets(el),
        hay: ((el.getAttribute("data-filter-text") || "") + " " + (el.textContent || "")).toLowerCase()
      };
    });

    var presetGlide = null;
    if (presetBar) {
      presetGlide = document.createElement("span");
      presetGlide.className = "preset-ink-glide";
      presetGlide.setAttribute("aria-hidden", "true");
      presetBar.appendChild(presetGlide);
    }

    function syncPresetGlide() {
      if (!presetBar || !presetGlide) return;
      var act = presetBar.querySelector(".preset-btn.active") || presetBar.querySelector(".preset-btn");
      if (!act || act.offsetWidth <= 0) return;
      presetGlide.style.width = act.offsetWidth + "px";
      presetGlide.style.transform = "translateX(" + act.offsetLeft + "px)";
      presetBar.classList.add("has-glide");
    }

    function runFilter(animateCards) {
      var q = filterInput ? (filterInput.value || "").trim().toLowerCase() : "";
      var shown = 0;

      itemMeta.forEach(function (m) {
        var wasHidden = m.el.classList.contains("is-hidden");
        var match = true;
        if (q && m.hay.indexOf(q) === -1) match = false;

        if (match && activePresetIds) {
          match = m.id !== "" && activePresetIds.indexOf(m.id) !== -1;
        }

        if (match) {
          Object.keys(activeFacets).forEach(function (g) {
            var want = activeFacets[g];
            if (!want || want === "all") return;
            var vals = m.facets[g] || [];
            if (vals.indexOf(want) === -1) match = false;
          });
        }

        m.el.classList.toggle("is-hidden", !match);
        m.el.classList.toggle("is-recommended", Boolean(match && activePresetIds));
        if (match) {
          if (animateCards === true && (wasHidden || activePresetIds || Object.keys(activeFacets).length > 0)) {
            m.el.classList.remove("is-settling");
            void m.el.offsetWidth;
            m.el.style.animationDelay = Math.min(shown * 22, 150) + "ms";
            m.el.classList.add("is-settling");
          }
          shown += 1;
        } else {
          m.el.classList.remove("is-settling");
          m.el.style.animationDelay = "";
        }
      });

      /* Hide sections whose filterable items are all filtered out */
      sectionsWithItems.forEach(function (sec) {
        var secItems = sec.querySelectorAll("[data-filter-item]");
        var anyVisible = false;
        for (var i = 0; i < secItems.length; i += 1) {
          if (!secItems[i].classList.contains("is-hidden")) {
            anyVisible = true;
            break;
          }
        }
        sec.classList.toggle("is-hidden", !anyVisible);
      });

      if (countEl) countEl.textContent = shown + " / " + filterItems.length;
      if (emptyEl) emptyEl.classList.toggle("is-visible", shown === 0);
      syncPresetGlide();
      filterListeners.forEach(function (fn) { fn(activeFacets); });
    }

    function syncFacetUI() {
      facetGroups.forEach(function (groupEl) {
        var g = (groupEl.getAttribute("data-facet-group") || "").toLowerCase();
        var cur = activeFacets[g] || "all";
        groupEl.querySelectorAll("[data-facet-value]").forEach(function (chip) {
          var v = (chip.getAttribute("data-facet-value") || "").toLowerCase();
          var on = v === cur;
          chip.classList.toggle("active", on);
          chip.setAttribute("aria-pressed", String(on));
        });
      });
    }

    function clearPresetUI() {
      activePresetIds = null;
      if (presetBar) {
        presetBar.querySelectorAll("[data-preset]").forEach(function (btn) {
          var isAll = btn.getAttribute("data-preset") === "all";
          btn.classList.toggle("active", isAll);
          btn.setAttribute("aria-pressed", String(isAll));
        });
      }
      if (presetNoteEl) {
        presetNoteEl.textContent = "";
        presetNoteEl.classList.remove("is-visible");
      }
      syncPresetGlide();
    }

    if (filterInput) {
      filterInput.addEventListener("input", function () { runFilter(false); });
    }

    facetGroups.forEach(function (groupEl) {
      var g = (groupEl.getAttribute("data-facet-group") || "").toLowerCase();
      groupEl.querySelectorAll("[data-facet-value]").forEach(function (chip) {
        chip.addEventListener("click", function () {
          var v = (chip.getAttribute("data-facet-value") || "").toLowerCase();
          if (v === "all" || activeFacets[g] === v) {
            delete activeFacets[g];
          } else {
            activeFacets[g] = v;
          }
          clearPresetUI();
          syncFacetUI();
          runFilter(true);
        });
      });
    });

    if (presetBar) {
      presetBar.querySelectorAll("[data-preset]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var preset = btn.getAttribute("data-preset") || "all";
          var alreadyActive = btn.classList.contains("active") && preset !== "all";
          activeFacets = {};
          syncFacetUI();

          if (preset === "all" || alreadyActive) {
            clearPresetUI();
            runFilter(true);
            return;
          }

          var rawIds = btn.getAttribute("data-preset-ids") || "";
          activePresetIds = rawIds.split(",").map(function (s) { return s.trim(); }).filter(Boolean);
          presetBar.querySelectorAll("[data-preset]").forEach(function (b) {
            var on = b === btn;
            b.classList.toggle("active", on);
            b.setAttribute("aria-pressed", String(on));
          });
          if (presetNoteEl) {
            var note = btn.getAttribute("data-preset-note") || "";
            presetNoteEl.textContent = note;
            presetNoteEl.classList.toggle("is-visible", Boolean(note));
          }
          runFilter(true);
        });
      });
      window.addEventListener("resize", syncPresetGlide, { passive: true });
    }

    resetBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (filterInput) filterInput.value = "";
        activeFacets = {};
        clearPresetUI();
        syncFacetUI();
        runFilter(true);
      });
    });

    syncFacetUI();
    runFilter(false);

    filterBridge = {
      toggleFacet: function (group, value) {
        var g = (group || "").toLowerCase();
        var v = (value || "").toLowerCase();
        if (!g || !v) return;
        if (activeFacets[g] === v) {
          delete activeFacets[g];
        } else {
          activeFacets[g] = v;
        }
        clearPresetUI();
        syncFacetUI();
        runFilter(true);
      }
    };
  }

  /* @end-module */

  /* 5. Auto-populate TOC links ([data-auto-toc]) + Scroll-Spy + Reading Progress */
  var tocs = Array.prototype.slice.call(document.querySelectorAll("[data-auto-toc]"));
  var tocSections = Array.prototype.slice.call(document.querySelectorAll("section[id]")).filter(function (s) {
    return Boolean(s.querySelector("h2"));
  });
  var tocLinkMap = {};
  var tocGlides = [];
  if (tocs.length > 0 && tocSections.length === 0) {
    root.setAttribute("data-no-toc", "true");
  }
  if (tocs.length > 0 && tocSections.length > 0) {
    tocs.forEach(function (toc) {
      var itemClass = toc.getAttribute("data-toc-item-class") || "nav-pill";
      if (toc.classList.contains("tpl-doc-toc")) {
        var tg = document.createElement("span");
        tg.className = "toc-glide";
        tg.setAttribute("aria-hidden", "true");
        toc.appendChild(tg);
        tocGlides.push({ toc: toc, glide: tg });
      }
      tocSections.forEach(function (sec) {
        var h2 = sec.querySelector("h2");
        if (!h2) return;
        var numEl = h2.querySelector(".sec-num");
        var numText = numEl ? numEl.textContent.trim() : "";
        var customTitle = sec.getAttribute("data-toc-title");
        var rawTitle = customTitle || "";
        if (!rawTitle) {
          var clone = h2.cloneNode(true);
          var cNum = clone.querySelector(".sec-num");
          if (cNum) cNum.parentNode.removeChild(cNum);
          rawTitle = clone.textContent.replace(/\s+/g, " ").trim();
        }
        var a = document.createElement("a");
        a.href = "#" + sec.id;
        a.className = itemClass;
        a.setAttribute("title", (numText ? numText + " " : "") + rawTitle);
        if (numText) {
          var nSpan = document.createElement("span");
          nSpan.className = "toc-num";
          nSpan.textContent = numText;
          a.appendChild(nSpan);
        }
        var tSpan = document.createElement("span");
        tSpan.className = "toc-text";
        tSpan.textContent = rawTitle;
        a.appendChild(tSpan);
        toc.appendChild(a);
        if (!tocLinkMap[sec.id]) tocLinkMap[sec.id] = [];
        tocLinkMap[sec.id].push(a);
      });
    });

    function syncTocGlides() {
      tocGlides.forEach(function (pair) {
        var act = pair.toc.querySelector(".tpl-doc-toc-link.is-active");
        if (!act || act.offsetHeight <= 0) return;
        pair.glide.style.height = Math.max(12, act.offsetHeight - 10) + "px";
        pair.glide.style.transform = "translateY(" + (act.offsetTop + 5) + "px)";
        pair.toc.classList.add("has-toc-glide");
      });
    }

    function setActiveToc(id) {
      Object.keys(tocLinkMap).forEach(function (k) {
        tocLinkMap[k].forEach(function (a) {
          a.classList.toggle("is-active", k === id);
        });
      });
      syncTocGlides();
    }

    setActiveToc(tocSections[0].id);
    window.addEventListener("resize", syncTocGlides, { passive: true });

    Object.keys(tocLinkMap).forEach(function (secId) {
      tocLinkMap[secId].forEach(function (a) {
        a.addEventListener("click", function () { setActiveToc(secId); });
      });
    });

    function syncScrollToc() {
      var docEl = document.documentElement;
      if (docEl.scrollHeight - window.innerHeight > 8 && window.scrollY + window.innerHeight >= docEl.scrollHeight - 24) {
        for (var i = tocSections.length - 1; i >= 0; i -= 1) {
          if (!tocSections[i].classList.contains("is-hidden")) {
            setActiveToc(tocSections[i].id);
            return;
          }
        }
      }
      var currentId = null;
      for (var j = 0; j < tocSections.length; j += 1) {
        if (tocSections[j].classList.contains("is-hidden")) continue;
        if (tocSections[j].getBoundingClientRect().top <= 140) {
          currentId = tocSections[j].id;
        }
      }
      if (currentId) setActiveToc(currentId);
    }

    if (typeof IntersectionObserver !== "undefined") {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) setActiveToc(entry.target.id);
        });
        syncScrollToc();
      }, { rootMargin: "-18% 0px -68% 0px", threshold: 0 });
      tocSections.forEach(function (sec) { io.observe(sec); });
    }
    window.addEventListener("scroll", syncScrollToc, { passive: true });
    window.addEventListener("hashchange", function () {
      var h = (window.location.hash || "").slice(1);
      if (h && tocLinkMap[h]) setActiveToc(h);
    });
  }

  var progressBar = document.querySelector("[data-read-progress]");
  if (progressBar) {
    function updateProgress() {
      var docEl = document.documentElement;
      var max = Math.max(1, docEl.scrollHeight - window.innerHeight);
      var pct = Math.min(100, Math.max(0, (window.scrollY / max) * 100));
      progressBar.style.width = pct.toFixed(1) + "%";
    }
    window.addEventListener("scroll", updateProgress, { passive: true });
    updateProgress();
  }

  /* @module catalog */
  /* 6. Dual view switcher ([data-view-toggle] -> .catalog-grid[data-view]) */
  var viewBtns = Array.prototype.slice.call(document.querySelectorAll("[data-view-toggle]"));
  if (viewBtns.length > 0) {
    var viewGrids = Array.prototype.slice.call(document.querySelectorAll(".catalog-grid"));
    viewBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var mode = btn.getAttribute("data-view-toggle") || "grid";
        viewGrids.forEach(function (g) { g.setAttribute("data-view", mode); });
        viewBtns.forEach(function (b) {
          var on = b.getAttribute("data-view-toggle") === mode;
          b.classList.toggle("active", on);
          b.setAttribute("aria-pressed", String(on));
        });
      });
    });
  }
  /* @end-module */

  /* @module compare-tray */
  /* 7. Candidate picker, side-by-side compare modal & Agent prompt copy-back */
  var tray = document.querySelector("[data-compare-tray]");
  var pickNodes = Array.prototype.slice.call(document.querySelectorAll("[data-pick-id]"));
  if (tray && pickNodes.length > 0) {
    var chipsBox = tray.querySelector("[data-compare-chips]");
    var openBtn = tray.querySelector("[data-compare-open]");
    var copyBtn = tray.querySelector("[data-compare-copy]");
    var clearBtn = tray.querySelector("[data-compare-clear]");
    var promptPrefix = tray.getAttribute("data-prompt-prefix") || T.promptPrefix;

    var itemMap = {};
    var pickedOrder = [];

    pickNodes.forEach(function (node) {
      var id = node.getAttribute("data-pick-id");
      if (!id) return;
      var linkEl = node.querySelector("a[href]");
      itemMap[id] = {
        id: id,
        node: node,
        label: node.getAttribute("data-pick-label") || (node.querySelector(".catalog-name") ? node.querySelector(".catalog-name").textContent.trim() : id),
        cat: node.getAttribute("data-pick-cat") || "",
        fit: node.getAttribute("data-pick-fit") || "",
        desc: node.getAttribute("data-pick-desc") || (node.querySelector(".catalog-desc") ? node.querySelector(".catalog-desc").textContent.trim() : ""),
        url: node.getAttribute("data-pick-url") || (linkEl ? linkEl.getAttribute("href") : "")
      };

      var toggleBtn = node.querySelector("[data-pick-toggle]");
      if (toggleBtn) {
        toggleBtn.setAttribute("aria-pressed", "false");
        toggleBtn.addEventListener("click", function () {
          togglePick(id);
        });
      }
    });

    /* Lazily build comparison modal DOM once */
    var backdrop = document.createElement("div");
    backdrop.className = "compare-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-label", T.compareTitle);

    var modal = document.createElement("div");
    modal.className = "compare-modal";
    var modalHd = document.createElement("div");
    modalHd.className = "compare-modal-hd";
    var modalTitle = document.createElement("h3");
    modalTitle.textContent = T.compareTitle;
    var closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "btn";
    closeBtn.textContent = T.close;
    modalHd.appendChild(modalTitle);
    modalHd.appendChild(closeBtn);

    var modalBody = document.createElement("div");
    modalBody.className = "compare-modal-body";
    var modalFt = document.createElement("div");
    modalFt.className = "compare-modal-ft";
    var modalCopyBtn = document.createElement("button");
    modalCopyBtn.type = "button";
    modalCopyBtn.className = "btn btn-primary";
    modalCopyBtn.textContent = T.copyPromptModal;
    modalFt.appendChild(modalCopyBtn);

    modal.appendChild(modalHd);
    modal.appendChild(modalBody);
    modal.appendChild(modalFt);
    backdrop.appendChild(modal);
    document.body.appendChild(backdrop);

    function buildPromptText() {
      var lines = [promptPrefix];
      pickedOrder.forEach(function (id, idx) {
        var it = itemMap[id];
        if (!it) return;
        var meta = [it.cat, it.fit].filter(Boolean).join(" · ");
        var line = (idx + 1) + ". " + it.label + (meta ? T.metaOpen + meta + T.metaClose : "");
        if (it.desc) line += ": " + it.desc;
        if (it.url) line += " — " + it.url;
        lines.push(line);
      });
      return lines.join("\n");
    }

    function flashCopied(btn, defaultText) {
      copyText(buildPromptText(), function (ok) {
        if (!ok) return;
        btn.textContent = T.copiedPrompt;
        setTimeout(function () { btn.textContent = defaultText; }, 1600);
      });
    }

    var lastFocusedBeforeModal = null;

    function openCompareModal() {
      if (pickedOrder.length === 0) return;
      lastFocusedBeforeModal = document.activeElement;
      renderCompareTable();
      backdrop.classList.add("is-open");
      closeBtn.focus();
    }

    function closeCompareModal() {
      if (!backdrop.classList.contains("is-open")) return;
      backdrop.classList.remove("is-open");
      if (lastFocusedBeforeModal && typeof lastFocusedBeforeModal.focus === "function") {
        lastFocusedBeforeModal.focus();
      }
      lastFocusedBeforeModal = null;
    }

    function renderCompareTable() {
      while (modalBody.firstChild) modalBody.removeChild(modalBody.firstChild);
      var table = document.createElement("table");
      table.className = "compare-table";
      var tbody = document.createElement("tbody");

      var anyFit = pickedOrder.some(function (id) {
        return itemMap[id] && itemMap[id].fit && itemMap[id].fit.trim().length > 0;
      });

      var rows = [
        { label: T.rowProject, render: function (it) { var s = document.createElement("strong"); s.textContent = it.label; return s; } },
        { label: T.rowCategory, render: function (it) { var s = document.createElement("span"); s.className = "dot-badge"; s.textContent = it.cat || "—"; return s; } }
      ];
      if (anyFit) {
        rows.push({ label: T.rowFit, render: function (it) { return document.createTextNode(it.fit || "—"); } });
      }
      rows.push(
        { label: T.rowDesc, render: function (it) { return document.createTextNode(it.desc || "—"); } },
        {
          label: T.rowLink,
          render: function (it) {
            if (!it.url) return document.createTextNode("—");
            var safe = safeNavUrl(it.url);
            if (!safe) return document.createTextNode(it.url);
            var a = document.createElement("a");
            a.href = safe.href;
            a.target = "_blank";
            a.rel = "noopener noreferrer";
            a.textContent = safe.href.replace(/^https?:\/\/github\.com\//, "");
            return a;
          }
        }
      );

      rows.forEach(function (r) {
        var tr = document.createElement("tr");
        var th = document.createElement("th");
        th.textContent = r.label;
        tr.appendChild(th);
        pickedOrder.forEach(function (id) {
          var it = itemMap[id];
          if (!it) return;
          var td = document.createElement("td");
          td.appendChild(r.render(it));
          tr.appendChild(td);
        });
        tbody.appendChild(tr);
      });

      table.appendChild(tbody);
      modalBody.appendChild(table);
      modalTitle.textContent = T.compareTitleCount(pickedOrder.length);
    }

    function syncTray() {
      Object.keys(itemMap).forEach(function (id) {
        var it = itemMap[id];
        var picked = pickedOrder.indexOf(id) !== -1;
        it.node.classList.toggle("is-picked", picked);
        var btn = it.node.querySelector("[data-pick-toggle]");
        if (btn) {
          btn.setAttribute("aria-pressed", String(picked));
          btn.textContent = picked ? T.picked : T.pick;
        }
      });

      if (chipsBox) {
        while (chipsBox.firstChild) chipsBox.removeChild(chipsBox.firstChild);
        pickedOrder.forEach(function (id) {
          var it = itemMap[id];
          if (!it) return;
          var chip = document.createElement("span");
          chip.className = "compare-chip";
          chip.appendChild(document.createTextNode(it.label));
          var rm = document.createElement("button");
          rm.type = "button";
          rm.className = "compare-chip-x";
          rm.textContent = "×";
          rm.setAttribute("aria-label", T.removePrefix + it.label);
          rm.addEventListener("click", function () { togglePick(id); });
          chip.appendChild(rm);
          chipsBox.appendChild(chip);
        });
      }

      if (openBtn) {
        openBtn.textContent = T.compareBtn(pickedOrder.length);
        openBtn.disabled = pickedOrder.length < 2;
      }

      var visible = pickedOrder.length > 0;
      tray.classList.toggle("is-visible", visible);
      tray.setAttribute("aria-hidden", String(!visible));
      document.body.classList.toggle("has-compare-tray", visible);
      if (!visible) closeCompareModal();
    }

    function togglePick(id) {
      var idx = pickedOrder.indexOf(id);
      if (idx !== -1) {
        pickedOrder.splice(idx, 1);
      } else {
        if (pickedOrder.length >= 5) pickedOrder.shift();
        pickedOrder.push(id);
      }
      syncTray();
    }

    if (openBtn) {
      openBtn.addEventListener("click", openCompareModal);
    }
    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        flashCopied(copyBtn, T.copyPromptTray);
      });
    }
    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        pickedOrder = [];
        syncTray();
      });
    }
    closeBtn.addEventListener("click", closeCompareModal);
    backdrop.addEventListener("click", function (e) {
      if (e.target === backdrop) closeCompareModal();
    });
    modalCopyBtn.addEventListener("click", function () {
      flashCopied(modalCopyBtn, T.copyPromptModal);
    });
    document.addEventListener("keydown", function (e) {
      if (!backdrop.classList.contains("is-open")) return;
      if (e.key === "Escape") {
        e.preventDefault();
        closeCompareModal();
      } else if (e.key === "Tab") {
        var focusables = Array.prototype.slice.call(
          modal.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')
        );
        if (focusables.length === 0) return;
        var first = focusables[0];
        var last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });

    syncTray();
  }
  /* @end-module */

  /* @module chart */
  /* 8. Lightweight zero-dependency SVG charts ([data-chart="bar|hbar|donut"]) */
  var chartCards = Array.prototype.slice.call(document.querySelectorAll("[data-chart]"));
  if (chartCards.length > 0) {
    var SVG_NS = "http://www.w3.org/2000/svg";
    var SERIES = [
      "var(--chart-1)",
      "var(--chart-2)",
      "var(--chart-3)",
      "var(--chart-4)",
      "var(--chart-5)",
      "var(--chart-6)"
    ];
    var TONE_COLOR = {
      accent: "var(--accent)",
      ink: "var(--ink)",
      ink2: "var(--ink2)",
      blue: "var(--blue)",
      green: "var(--green)",
      amber: "var(--amber)",
      purple: "var(--chart-5)",
      slate: "var(--chart-6)",
      red: "var(--red)"
    };

    function formatNum(v) {
      return Number.isFinite(v) ? v.toLocaleString("en-US", { maximumFractionDigits: 20 }) : String(v);
    }

    function formatUnitVal(v, u) {
      var num = formatNum(v);
      if (!u) return num;
      var outUnit = u;
      if (v === 1 && /^(?:projects|tokens|items|stages|turns|pages|themes|components|layers|rows|cards|steps|checks|errors|warnings|tools|models|services|requests)$/i.test(u)) {
        outUnit = u.slice(0, -1);
      }
      return num + " " + outUnit;
    }

    function svgEl(tag, attrs) {
      var el = document.createElementNS(SVG_NS, tag);
      if (attrs) {
        Object.keys(attrs).forEach(function (k) {
          el.setAttribute(k, String(attrs[k]));
        });
      }
      return el;
    }

    function pickColor(item, idx, singleTone) {
      if (item.tone && TONE_COLOR[item.tone]) return TONE_COLOR[item.tone];
      if (singleTone && TONE_COLOR[singleTone]) return TONE_COLOR[singleTone];
      return SERIES[idx % SERIES.length];
    }

    function parseFilterSpec(spec) {
      if (!spec || spec.indexOf(":") === -1) return null;
      var parts = spec.split(":");
      return { g: parts[0].trim().toLowerCase(), v: parts[1].trim().toLowerCase() };
    }

    function niceMax(rawMax) {
      if (rawMax <= 4) return 4;
      if (rawMax <= 8) return 8;
      if (rawMax <= 12) return 12;
      if (rawMax <= 16) return 16;
      if (rawMax <= 20) return 20;
      if (rawMax <= 24) return 24;
      var step = Math.ceil(rawMax / 4);
      var mag = Math.pow(10, Math.floor(Math.log(step) / Math.LN10));
      var niceStep = Math.ceil(step / (mag / 2)) * (mag / 2);
      return niceStep * 4;
    }

    chartCards.forEach(function (card, chartIdx) {
      var type = (card.getAttribute("data-chart") || "bar").toLowerCase();
      var title = card.getAttribute("data-chart-title") || "";
      var sub = card.getAttribute("data-chart-sub") || "";
      var unit = card.getAttribute("data-chart-unit") || "";
      var singleTone = card.getAttribute("data-chart-tone") || "";
      var items = [];
      try {
        items = JSON.parse(card.getAttribute("data-chart-items") || "[]");
      } catch (e) {
        card.setAttribute("data-chart-error", "invalid-json");
        if (typeof console !== "undefined" && console.error) {
          console.error("[platepress] Invalid data-chart-items JSON:", e);
        }
        return;
      }
      if (!Array.isArray(items) || items.length === 0) {
        card.setAttribute("data-chart-error", "empty-items");
        return;
      }

      var total = items.reduce(function (acc, it) { return acc + (Number(it.value) || 0); }, 0);
      var maxVal = items.reduce(function (m, it) { return Math.max(m, Number(it.value) || 0); }, 0);

      while (card.firstChild) card.removeChild(card.firstChild);

      var hdSub = sub || (type === "bar" && unit ? unit : "");
      if (title || hdSub) {
        var hd = document.createElement("div");
        hd.className = "chart-hd";
        if (title) {
          var h = document.createElement("h3");
          h.className = "chart-title";
          h.textContent = title;
          hd.appendChild(h);
        }
        if (hdSub) {
          var sp = document.createElement("span");
          sp.className = "chart-sub";
          sp.textContent = hdSub;
          hd.appendChild(sp);
        }
        card.appendChild(hd);
      }

      var stage = document.createElement("div");
      stage.className = "chart-stage";
      var tip = document.createElement("div");
      tip.className = "chart-tip";
      stage.appendChild(tip);
      card.appendChild(stage);

      var filterNodes = [];

      function wireClick(el, item) {
        var spec = parseFilterSpec(item.filter);
        if (!spec || !filterBridge) return;
        el.classList.add("chart-interactive");
        el.setAttribute("tabindex", "0");
        el.setAttribute("role", "button");
        el.setAttribute("aria-label", T.filterByAria(item.label));
        function trigger() { filterBridge.toggleFacet(spec.g, spec.v); }
        el.addEventListener("click", trigger);
        el.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            trigger();
          }
        });
        filterNodes.push({ el: el, spec: spec });
      }

      if (type === "bar") {
        var W = 520;
        var H = 196;
        var padL = 32;
        var padR = 12;
        var padT = 22;
        var padB = 34;
        var plotW = W - padL - padR;
        var plotH = H - padT - padB;
        var topTick = niceMax(maxVal);
        var tickCount = 4;

        var svg = svgEl("svg", { class: "chart-svg", viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": title || T.barChart });

        for (var t = 0; t <= tickCount; t += 1) {
          var frac = t / tickCount;
          var y = padT + plotH * (1 - frac);
          var tickVal = Math.round(topTick * frac);
          svg.appendChild(svgEl("line", { class: "chart-grid-line", x1: padL, y1: y, x2: W - padR, y2: y }));
          var yTxt = svgEl("text", { class: "chart-axis-text", x: padL - 8, y: y + 3.5, "text-anchor": "end" });
          yTxt.textContent = String(tickVal);
          svg.appendChild(yTxt);
        }

        var slotW = plotW / items.length;
        var barW = Math.max(14, Math.min(28, Math.round(slotW * 0.38)));

        items.forEach(function (it, idx) {
          var val = Number(it.value) || 0;
          var isPeak = items.length > 1 && val === maxVal && maxVal > 0;
          var bh = topTick > 0 ? Math.max(val > 0 ? 4 : 0, (val / topTick) * plotH) : 0;
          var cx = padL + slotW * idx + slotW / 2;
          var bx = cx - barW / 2;
          var by = padT + plotH - bh;
          var color = isPeak ? "var(--accent)" : pickColor(it, idx, singleTone || "ink2");
          var pct = total > 0 ? Math.round((val / total) * 100) : 0;

          var rect = svgEl("rect", {
            class: "chart-bar-rect",
            x: bx,
            y: by,
            width: barW,
            height: bh,
            rx: 1.5,
            fill: color,
            "fill-opacity": isPeak ? 0.92 : 0.45
          });
          rect.addEventListener("mouseenter", function () {
            stage.classList.add("has-hover");
            rect.classList.add("is-hovered");
            tip.textContent = it.label + " · " + formatUnitVal(val, unit) + " (" + pct + "%)";
            tip.classList.add("is-visible");
          });
          rect.addEventListener("mouseleave", function () {
            stage.classList.remove("has-hover");
            rect.classList.remove("is-hovered");
            tip.classList.remove("is-visible");
          });
          wireClick(rect, it);
          svg.appendChild(rect);

          if (bh > 2) {
            svg.appendChild(svgEl("line", {
              x1: bx,
              y1: by + 1,
              x2: bx + barW,
              y2: by + 1,
              stroke: color,
              "stroke-width": 2,
              "pointer-events": "none"
            }));
          }

          var vTxt = svgEl("text", { class: "chart-val-text", x: cx, y: by - 6, "text-anchor": "middle" });
          vTxt.textContent = formatNum(val);
          svg.appendChild(vTxt);

          var xTxt = svgEl("text", { class: "chart-label-text", x: cx, y: H - 10, "text-anchor": "middle" });
          xTxt.textContent = it.label;
          svg.appendChild(xTxt);
        });

        stage.appendChild(svg);
      } else if (type === "donut") {
        var wrap = document.createElement("div");
        wrap.className = "chart-donut-wrap";

        var box = document.createElement("div");
        box.className = "chart-donut-box";

        var size = 168;
        var r = 60;
        var strokeW = 16;
        var C = 2 * Math.PI * r;
        var dSvg = svgEl("svg", { class: "chart-svg", viewBox: "0 0 " + size + " " + size, role: "img", "aria-label": title || T.donutChart });

        dSvg.appendChild(svgEl("circle", {
          cx: size / 2,
          cy: size / 2,
          r: r,
          fill: "none",
          stroke: "var(--subtle)",
          "stroke-width": strokeW
        }));

        var center = document.createElement("div");
        center.className = "chart-donut-center";
        var centerNum = document.createElement("div");
        centerNum.className = "chart-donut-num";
        centerNum.textContent = String(total);
        var centerLbl = document.createElement("div");
        centerLbl.className = "chart-donut-lbl";
        centerLbl.textContent = T.total(unit);
        center.appendChild(centerNum);
        center.appendChild(centerLbl);

        var legend = document.createElement("div");
        legend.className = "chart-legend";

        var offset = 0;
        var gapPx = items.length > 1 ? 2.5 : 0;

        items.forEach(function (it, idx) {
          var val = Number(it.value) || 0;
          var share = total > 0 ? val / total : 0;
          var segLen = Math.max(0, share * C - gapPx);
          var pct = Math.round(share * 100);
          var color = pickColor(it, idx, singleTone);

          var slice = svgEl("circle", {
            class: "chart-slice",
            cx: size / 2,
            cy: size / 2,
            r: r,
            fill: "none",
            stroke: color,
            "stroke-width": strokeW,
            "stroke-dasharray": segLen + " " + (C - segLen),
            "stroke-dashoffset": -offset,
            transform: "rotate(-90 " + (size / 2) + " " + (size / 2) + ")"
          });
          offset += share * C;

          var row = document.createElement("button");
          row.type = "button";
          row.className = "chart-legend-row";
          var left = document.createElement("span");
          left.className = "chart-legend-left";
          var dot = document.createElement("span");
          dot.className = "chart-legend-dot";
          dot.style.backgroundColor = color;
          var nameSpan = document.createElement("span");
          nameSpan.className = "chart-legend-name";
          nameSpan.textContent = it.label;
          left.appendChild(dot);
          left.appendChild(nameSpan);

          var valSpan = document.createElement("span");
          valSpan.className = "chart-legend-val";
          valSpan.textContent = String(val);
          var pctSpan = document.createElement("span");
          pctSpan.className = "chart-legend-pct";
          pctSpan.textContent = pct + "%";
          valSpan.appendChild(pctSpan);

          row.appendChild(left);
          row.appendChild(valSpan);

          function onEnter() {
            stage.classList.add("has-hover");
            slice.classList.add("is-hovered");
            row.classList.add("is-hovered");
            centerNum.textContent = val + (unit ? "" : "");
            centerLbl.textContent = it.label + " · " + pct + "%";
          }
          function onLeave() {
            stage.classList.remove("has-hover");
            slice.classList.remove("is-hovered");
            row.classList.remove("is-hovered");
            centerNum.textContent = String(total);
            centerLbl.textContent = T.total(unit);
          }

          slice.addEventListener("mouseenter", onEnter);
          slice.addEventListener("mouseleave", onLeave);
          row.addEventListener("mouseenter", onEnter);
          row.addEventListener("mouseleave", onLeave);
          wireClick(slice, it);
          wireClick(row, it);

          dSvg.appendChild(slice);
          legend.appendChild(row);
        });

        box.appendChild(dSvg);
        box.appendChild(center);
        wrap.appendChild(box);
        wrap.appendChild(legend);
        stage.appendChild(wrap);
      } else if (type === "hbar") {
        var hList = document.createElement("div");
        hList.className = "chart-hbar-list";
        var hRowMap = {};
        items.forEach(function (it, idx) {
          var val = Number(it.value) || 0;
          var isPeak = items.length > 1 && val === maxVal && maxVal > 0;
          var pct = maxVal > 0 ? Math.round((val / maxVal) * 100) : 0;
          var sharePct = total > 0 ? Math.round((val / total) * 100) : 0;
          var color = isPeak ? "var(--accent)" : pickColor(it, idx, singleTone || "ink");
          var hRow = document.createElement("div");
          hRow.className = "chart-hbar-row";
          hRow.setAttribute("data-hbar-key", String(it.label || "").trim().toLowerCase());
          var nEl = document.createElement("span");
          nEl.className = "chart-hbar-name";
          if (isPeak) nEl.style.color = "var(--ink)";
          if (isPeak) nEl.style.fontWeight = "600";
          nEl.textContent = it.label;
          nEl.title = it.label;
          var trk = document.createElement("div");
          trk.className = "chart-hbar-track";
          var fill = svgEl("svg", { class: "chart-hbar-fill", width: "100%", height: "100%", "aria-hidden": "true" });
          fill.style.display = "block";
          fill.appendChild(svgEl("rect", {
            width: pct + "%",
            height: "100%",
            fill: color,
            "fill-opacity": isPeak ? 0.9 : 0.34
          }));
          if (pct > 1) {
            fill.appendChild(svgEl("line", {
              x1: pct + "%",
              y1: 0,
              x2: pct + "%",
              y2: "100%",
              stroke: color,
              "stroke-width": 2.4
            }));
          }
          trk.appendChild(fill);
          var numEl = document.createElement("span");
          numEl.className = "chart-hbar-num";
          numEl.textContent = formatUnitVal(val, unit);
          if (items.length > 1 && total > 0) {
            var shEl = document.createElement("span");
            shEl.className = "chart-hbar-share";
            shEl.textContent = sharePct + "%";
            numEl.appendChild(shEl);
          }
          hRow.appendChild(nEl);
          hRow.appendChild(trk);
          hRow.appendChild(numEl);

          var keyLow = String(it.label || "").trim().toLowerCase();
          hRowMap[keyLow] = hRow;

          function setFocus(on) {
            hList.classList.toggle("has-focus", on);
            hRow.classList.toggle("is-focused", on);
            document.querySelectorAll("[data-chart-focus]").forEach(function (refEl) {
              var k = (refEl.getAttribute("data-chart-focus") || "").trim().toLowerCase();
              if (k === keyLow) refEl.classList.toggle("is-chart-linked", on);
            });
          }

          hRow.addEventListener("mouseenter", function () { setFocus(true); });
          hRow.addEventListener("mouseleave", function () { setFocus(false); });
          wireClick(hRow, it);
          hList.appendChild(hRow);
        });

        document.querySelectorAll("[data-chart-focus]").forEach(function (refEl) {
          var k = (refEl.getAttribute("data-chart-focus") || "").trim().toLowerCase();
          var targetRow = hRowMap[k];
          if (!targetRow) return;
          refEl.addEventListener("mouseenter", function () {
            hList.classList.add("has-focus");
            targetRow.classList.add("is-focused");
            refEl.classList.add("is-chart-linked");
          });
          refEl.addEventListener("mouseleave", function () {
            hList.classList.remove("has-focus");
            targetRow.classList.remove("is-focused");
            refEl.classList.remove("is-chart-linked");
          });
        });

        stage.appendChild(hList);
      }

      if (filterNodes.length > 0) {
        filterListeners.push(function (activeFacets) {
          filterNodes.forEach(function (fn) {
            var on = activeFacets[fn.spec.g] === fn.spec.v;
            fn.el.classList.toggle("is-active", on);
          });
        });
      }
    });
  }

  /* @end-module */

  /* @module inspector */
  /* 9. Master-Detail Stage / Track Inspector ([data-inspector]) */
  document.querySelectorAll("[data-inspector]").forEach(function (box) {
    var navBtns = Array.prototype.slice.call(box.querySelectorAll(".inspector-btn[data-step]"));
    var panels = Array.prototype.slice.call(box.querySelectorAll(".inspector-panel[data-step-panel]"));
    var prevBtn = box.querySelector("[data-inspector-prev]");
    var nextBtn = box.querySelector("[data-inspector-next]");
    var counterEl = box.querySelector("[data-inspector-counter]");
    if (navBtns.length === 0 || panels.length === 0) return;

    var rail = box.querySelector(".inspector-rail");
    var order = navBtns.map(function (b) { return b.getAttribute("data-step"); });
    var currentIdx = 0;
    navBtns.forEach(function (b, i) {
      if (b.classList.contains("active")) currentIdx = i;
    });

    function show(idx, userTriggered) {
      currentIdx = Math.max(0, Math.min(order.length - 1, idx));
      var target = order[currentIdx];
      navBtns.forEach(function (b, i) {
        var on = i === currentIdx;
        b.classList.toggle("active", on);
        b.setAttribute("aria-selected", String(on));
      });
      panels.forEach(function (p) {
        p.classList.toggle("active", p.getAttribute("data-step-panel") === target);
      });
      if (prevBtn) prevBtn.disabled = currentIdx === 0;
      if (nextBtn) nextBtn.disabled = currentIdx === order.length - 1;
      if (counterEl) counterEl.textContent = (currentIdx + 1) + " / " + order.length;
      /* Horizontal-only rail centering on user interaction (never scroll page vertically) */
      if (userTriggered && rail && rail.scrollWidth > rail.clientWidth) {
        var activeBtn = navBtns[currentIdx];
        if (activeBtn) {
          var targetLeft = activeBtn.offsetLeft - Math.max(0, (rail.clientWidth - activeBtn.offsetWidth) / 2);
          rail.scrollLeft = Math.max(0, Math.min(rail.scrollWidth - rail.clientWidth, targetLeft));
        }
      }
    }

    navBtns.forEach(function (btn, idx) {
      btn.addEventListener("click", function () { show(idx, true); });
    });
    if (prevBtn) prevBtn.addEventListener("click", function () { show(currentIdx - 1, true); });
    if (nextBtn) nextBtn.addEventListener("click", function () { show(currentIdx + 1, true); });

    show(currentIdx, false);
  });

  /* @end-module */

  /* @module waterfall */
  /* 9. Tactile Chronometer & Waterfall Instrument ([data-waterfall]) */
  document.querySelectorAll("[data-waterfall]").forEach(function (box) {
    var listEl = box.querySelector(".wf-list");
    var rows = Array.prototype.slice.call(box.querySelectorAll(".wf-row"));
    var detailEl = box.querySelector("[data-wf-detail]");
    if (!listEl || !rows.length) return;
    var unit = box.getAttribute("data-wf-unit") || "ms";
    var hasAlt = rows.some(function (r) {
      return r.hasAttribute("data-wf-alt-dur") || r.hasAttribute("data-wf-warm-dur");
    });
    var curMode = "primary";
    var activeIdx = rows.findIndex(function (r) { return r.classList.contains("active"); });
    if (activeIdx < 0) activeIdx = 0;
    var sweepRaf = 0;

    /* Precompute primary & alternate (warm) stage schedules */
    var primaryStages = [];
    var primaryTotal = 0;
    rows.forEach(function (r) {
      var s = Number(r.getAttribute("data-wf-start") || 0);
      var d = Number(r.getAttribute("data-wf-dur") || 0);
      primaryStages.push({ start: s, dur: d });
      if (s + d > primaryTotal) primaryTotal = s + d;
    });
    if (primaryTotal <= 0) primaryTotal = 1;

    var altStages = [];
    var altCursor = 0;
    rows.forEach(function (r, idx) {
      var rawAlt = r.getAttribute("data-wf-alt-dur");
      if (rawAlt === null) rawAlt = r.getAttribute("data-wf-warm-dur");
      var d = rawAlt !== null ? Math.max(0, Number(rawAlt) || 0) : primaryStages[idx].dur;
      var explicitStart = r.getAttribute("data-wf-alt-start");
      var s = explicitStart !== null ? (Number(explicitStart) || 0) : altCursor;
      altStages.push({ start: s, dur: d });
      altCursor = Math.max(altCursor, s + d);
    });
    var altTotal = Math.max(1, altCursor);

    /* Inject top instrument toolbar */
    var toolbar = document.createElement("div");
    toolbar.className = "wf-toolbar";
    var tbLeft = document.createElement("div");
    tbLeft.className = "wf-toolbar-left";

    var modeGlide = null;
    var modeBtns = [];
    if (hasAlt) {
      var modesBox = document.createElement("div");
      modesBox.className = "wf-modes";
      modeGlide = document.createElement("span");
      modeGlide.className = "wf-mode-glide";
      modeGlide.setAttribute("aria-hidden", "true");
      modesBox.appendChild(modeGlide);

      var pLabel = box.getAttribute("data-wf-primary-label") || (isZh ? "冷启动 · Cold" : "Cold Cache");
      var aLabel = box.getAttribute("data-wf-alt-label") || (isZh ? "连接复用 · Warm" : "Warm Reuse");

      [
        { key: "primary", label: pLabel },
        { key: "alt", label: aLabel }
      ].forEach(function (m) {
        var mb = document.createElement("button");
        mb.type = "button";
        mb.className = "wf-mode-btn" + (m.key === curMode ? " is-active" : "");
        mb.setAttribute("data-wf-mode", m.key);
        mb.setAttribute("aria-pressed", String(m.key === curMode));
        mb.textContent = m.label;
        mb.addEventListener("click", function () {
          if (curMode === m.key) return;
          stopSweep();
          setMode(m.key);
        });
        modesBox.appendChild(mb);
        modeBtns.push(mb);
      });
      tbLeft.appendChild(modesBox);
    }

    var summaryEl = document.createElement("span");
    summaryEl.className = "wf-summary-readout";
    tbLeft.appendChild(summaryEl);

    var ctrls = document.createElement("div");
    ctrls.className = "wf-controls";
    var playBtn = document.createElement("button");
    playBtn.type = "button";
    playBtn.className = "wf-ctrl-btn wf-play-btn";
    playBtn.setAttribute("data-wf-play", "");
    playBtn.textContent = isZh ? "▶ 脉冲回放" : "▶ Trace";
    var prevStepBtn = document.createElement("button");
    prevStepBtn.type = "button";
    prevStepBtn.className = "wf-ctrl-btn wf-step-btn";
    prevStepBtn.setAttribute("aria-label", isZh ? "上一阶段" : "Previous stage");
    prevStepBtn.textContent = "‹";
    var nextStepBtn = document.createElement("button");
    nextStepBtn.type = "button";
    nextStepBtn.className = "wf-ctrl-btn wf-step-btn";
    nextStepBtn.setAttribute("aria-label", isZh ? "下一阶段" : "Next stage");
    nextStepBtn.textContent = "›";
    ctrls.appendChild(playBtn);
    ctrls.appendChild(prevStepBtn);
    ctrls.appendChild(nextStepBtn);

    toolbar.appendChild(tbLeft);
    toolbar.appendChild(ctrls);
    box.insertBefore(toolbar, listEl);

    /* Wrap .wf-list in .wf-stage-wrap with graduated time-axis ruler */
    var stageWrap = document.createElement("div");
    stageWrap.className = "wf-stage-wrap";
    var rulerRow = document.createElement("div");
    rulerRow.className = "wf-ruler-row";
    var rCapL = document.createElement("span");
    rCapL.className = "wf-ruler-cap";
    rCapL.textContent = isZh ? "阶段" : "STAGE";
    var ruler = document.createElement("div");
    ruler.className = "wf-ruler";
    var rulerTicks = [];
    for (var ti = 0; ti <= 4; ti += 1) {
      var tk = document.createElement("span");
      tk.className = "wf-ruler-tick";
      ruler.appendChild(tk);
      rulerTicks.push(tk);
    }
    var rCapR = document.createElement("span");
    rCapR.className = "wf-ruler-cap wf-ruler-cap-end";
    rCapR.textContent = isZh ? "耗时" : "COST";
    rulerRow.appendChild(rCapL);
    rulerRow.appendChild(ruler);
    rulerRow.appendChild(rCapR);

    box.insertBefore(stageWrap, listEl);
    stageWrap.appendChild(rulerRow);
    stageWrap.appendChild(listEl);

    /* Gliding row selection backdrop + per-track sweep playhead tick */
    var rowGlide = document.createElement("div");
    rowGlide.className = "wf-glide";
    rowGlide.setAttribute("aria-hidden", "true");
    listEl.insertBefore(rowGlide, listEl.firstChild);

    var playheadTicks = [];
    rows.forEach(function (r) {
      var trk = r.querySelector(".wf-track");
      if (trk) {
        var ph = document.createElement("span");
        ph.className = "wf-playhead-tick";
        ph.setAttribute("aria-hidden", "true");
        trk.appendChild(ph);
        playheadTicks.push(ph);
      }
      r.setAttribute("tabindex", "0");
      r.setAttribute("role", "button");
    });

    function syncModeGlide() {
      if (!modeGlide || !modeBtns.length) return;
      var act = modeBtns.find(function (b) { return b.classList.contains("is-active"); }) || modeBtns[0];
      if (!act || act.offsetWidth <= 0) return;
      modeGlide.style.width = act.offsetWidth + "px";
      modeGlide.style.transform = "translateX(" + (act.offsetLeft - 2) + "px)";
    }

    function syncRowGlide() {
      var actRow = rows[activeIdx];
      if (!actRow || actRow.offsetHeight <= 0) return;
      rowGlide.style.height = actRow.offsetHeight + "px";
      rowGlide.style.transform = "translateY(" + actRow.offsetTop + "px)";
      listEl.classList.add("has-glide");
    }

    function currentSchedule() {
      return curMode === "alt" ? { stages: altStages, total: altTotal } : { stages: primaryStages, total: primaryTotal };
    }

    function formatTick(v) {
      return (Math.round(v * 10) / 10) + (v === 0 ? "" : " " + unit);
    }

    function renderTracks() {
      var sched = currentSchedule();
      /* Use primaryTotal as reference axis when morphing alt mode so bars visibly compress leftwards! */
      var axisMax = hasAlt ? primaryTotal : sched.total;
      rulerTicks.forEach(function (tk, i) {
        var val = (axisMax * i) / 4;
        tk.textContent = i === 0 ? ("0 " + unit) : (i === 4 ? (Math.round(axisMax) + " " + unit) : Math.round(val));
      });

      while (summaryEl.firstChild) summaryEl.removeChild(summaryEl.firstChild);
      var strongTot = document.createElement("strong");
      strongTot.textContent = sched.total + " " + unit;
      summaryEl.appendChild(strongTot);
      if (curMode === "alt" && primaryTotal > 0 && sched.total < primaryTotal) {
        var savedPct = Math.round(((primaryTotal - sched.total) / primaryTotal) * 100);
        var deltaSpan = document.createElement("span");
        deltaSpan.className = "wf-summary-delta";
        deltaSpan.textContent = "−" + savedPct + "% (" + (isZh ? "省去 " : "saved ") + (primaryTotal - sched.total) + " " + unit + ")";
        summaryEl.appendChild(deltaSpan);
      } else {
        var stCount = document.createElement("span");
        stCount.textContent = "· " + rows.length + (isZh ? " 个阶段" : " stages");
        summaryEl.appendChild(stCount);
      }

      rows.forEach(function (r, idx) {
        var st = sched.stages[idx];
        var bar = r.querySelector(".wf-bar");
        var durEl = r.querySelector(".wf-dur");
        var skipped = curMode === "alt" && st.dur <= 0;
        r.classList.toggle("is-skipped", skipped);
        if (bar) {
          bar.style.left = ((st.start / axisMax) * 100).toFixed(2) + "%";
          bar.style.width = skipped ? "2px" : Math.max(3.2, (st.dur / axisMax) * 100).toFixed(2) + "%";
        }
        if (durEl) {
          durEl.textContent = st.dur + " " + unit;
        }
      });
    }

    function renderDetail(idx) {
      if (!detailEl) return;
      var sched = currentSchedule();
      var r = rows[idx];
      var st = sched.stages[idx];
      var shareNum = sched.total > 0 ? ((st.dur / sched.total) * 100) : 0;
      var share = shareNum.toFixed(1) + "%";
      var titleEl = r.querySelector(".wf-label strong");
      var title = titleEl ? titleEl.textContent.trim() : ("Stage " + (idx + 1));
      var proto = r.getAttribute("data-wf-proto") || "";
      var sub = r.getAttribute("data-wf-sub") || "";
      var altDesc = r.getAttribute("data-wf-alt-desc");
      var desc = (curMode === "alt" && altDesc) ? altDesc : (r.getAttribute("data-wf-desc") || "");
      if (curMode === "alt" && st.dur <= 0 && !altDesc) {
        desc = (isZh ? "连接与缓存已就绪，跳过该阶段（耗时 0 " + unit + "）。" : "Bypassed on warm reuse via cached DNS / persistent QUIC connection (0 " + unit + "). ") + desc;
      }

      while (detailEl.firstChild) detailEl.removeChild(detailEl.firstChild);

      var top = document.createElement("div");
      top.className = "wf-det-body";
      var tag = document.createElement("div");
      tag.className = "wf-det-tag";
      tag.textContent = (isZh ? "阶段 " : "STAGE ") + String(idx + 1).padStart(2, "0") + " · " + (st.dur <= 0 && curMode === "alt" ? (isZh ? "已复用" : "CACHED") : share);
      var h3 = document.createElement("h3");
      h3.className = "wf-det-title";
      h3.textContent = title;
      var p = document.createElement("p");
      p.className = "wf-det-desc";
      p.textContent = desc;
      top.appendChild(tag);
      top.appendChild(h3);
      top.appendChild(p);
      detailEl.appendChild(top);

      /* Proportional stage exposure meter */
      var mWrap = document.createElement("div");
      mWrap.className = "wf-meter-wrap";
      var mHd = document.createElement("div");
      mHd.className = "wf-meter-hd";
      var mL = document.createElement("span");
      mL.textContent = isZh ? "全链路耗时分布" : "BUDGET PROPORTION";
      var mR = document.createElement("span");
      mR.textContent = st.start + " → " + (st.start + st.dur) + " " + unit;
      mHd.appendChild(mL);
      mHd.appendChild(mR);
      var meter = document.createElement("div");
      meter.className = "wf-meter";
      sched.stages.forEach(function (seg, sIdx) {
        var segBtn = document.createElement("button");
        segBtn.type = "button";
        segBtn.className = "wf-meter-seg" + (sIdx === idx ? " is-active" : "");
        var segTitleEl = rows[sIdx].querySelector(".wf-label strong");
        var segName = segTitleEl ? segTitleEl.textContent.trim() : ("Stage " + (sIdx + 1));
        segBtn.setAttribute("aria-label", segName + " (" + seg.dur + " " + unit + ")");
        segBtn.title = segName + " · " + seg.dur + " " + unit;
        segBtn.style.flexGrow = String(Math.max(0.35, seg.dur));
        segBtn.addEventListener("click", function () {
          stopSweep();
          selectRow(sIdx, false);
        });
        meter.appendChild(segBtn);
      });
      mWrap.appendChild(mHd);
      mWrap.appendChild(meter);
      detailEl.appendChild(mWrap);

      var grid = document.createElement("dl");
      grid.className = "wf-det-grid";
      var kvs = [
        [isZh ? "时间窗" : "Window", st.start + " → " + (st.start + st.dur) + " " + unit],
        [isZh ? "占比" : "Budget Share", share],
        [isZh ? "协议/层" : "Protocol", proto || "—"],
        [isZh ? "子系统" : "Subsystem", sub || "—"]
      ];
      kvs.forEach(function (pair) {
        var cell = document.createElement("div");
        cell.className = "wf-det-kv";
        var dt = document.createElement("dt");
        dt.textContent = pair[0];
        var dd = document.createElement("dd");
        dd.textContent = pair[1];
        cell.appendChild(dt);
        cell.appendChild(dd);
        grid.appendChild(cell);
      });
      detailEl.appendChild(grid);
    }

    function selectRow(idx, focusRow) {
      activeIdx = (idx + rows.length) % rows.length;
      rows.forEach(function (r, i) {
        var on = i === activeIdx;
        r.classList.toggle("active", on);
        r.setAttribute("aria-pressed", String(on));
      });
      syncRowGlide();
      renderDetail(activeIdx);
      if (focusRow && rows[activeIdx]) rows[activeIdx].focus();
    }

    function setMode(nextMode) {
      curMode = nextMode;
      modeBtns.forEach(function (b) {
        var on = b.getAttribute("data-wf-mode") === curMode;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", String(on));
      });
      syncModeGlide();
      renderTracks();
      /* If switching to warm mode and current row is skipped (0ms), jump to first active stage */
      if (curMode === "alt" && altStages[activeIdx] && altStages[activeIdx].dur <= 0) {
        var firstLive = altStages.findIndex(function (s) { return s.dur > 0; });
        if (firstLive >= 0) activeIdx = firstLive;
      }
      selectRow(activeIdx, false);
    }

    function stopSweep() {
      if (sweepRaf) {
        cancelAnimationFrame(sweepRaf);
        sweepRaf = 0;
      }
      listEl.classList.remove("is-sweeping");
      playBtn.classList.remove("is-playing");
      playBtn.textContent = isZh ? "▶ 脉冲回放" : "▶ Trace";
    }

    function startSweep() {
      if (sweepRaf) {
        stopSweep();
        return;
      }
      var sched = currentSchedule();
      var axisMax = hasAlt ? primaryTotal : sched.total;
      var endPct = (sched.total / axisMax) * 100;
      var durationMs = 1550;
      var t0 = performance.now();
      listEl.classList.add("is-sweeping");
      playBtn.classList.add("is-playing");
      playBtn.textContent = isZh ? "■ 停止" : "■ Stop";

      function frame(now) {
        var p = Math.min(1, (now - t0) / durationMs);
        var curTime = p * sched.total;
        var pct = Math.min(100, (curTime / axisMax) * 100);
        playheadTicks.forEach(function (ph) {
          ph.style.left = pct.toFixed(2) + "%";
        });
        /* Activate matching stage under the playhead */
        var hitIdx = activeIdx;
        for (var i = 0; i < sched.stages.length; i += 1) {
          var st = sched.stages[i];
          if (st.dur > 0 && curTime >= st.start && curTime <= st.start + st.dur + 0.01) {
            hitIdx = i;
          }
        }
        if (hitIdx !== activeIdx) selectRow(hitIdx, false);
        if (p < 1 && pct <= endPct + 0.5) {
          sweepRaf = requestAnimationFrame(frame);
        } else {
          stopSweep();
        }
      }
      sweepRaf = requestAnimationFrame(frame);
    }

    playBtn.addEventListener("click", startSweep);
    prevStepBtn.addEventListener("click", function () { stopSweep(); selectRow(activeIdx - 1, false); });
    nextStepBtn.addEventListener("click", function () { stopSweep(); selectRow(activeIdx + 1, false); });

    rows.forEach(function (r, idx) {
      r.addEventListener("click", function () { stopSweep(); selectRow(idx, false); });
      r.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          stopSweep();
          selectRow(idx, false);
        } else if (e.key === "ArrowDown" || e.key === "ArrowRight") {
          e.preventDefault();
          stopSweep();
          selectRow(idx + 1, true);
        } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
          e.preventDefault();
          stopSweep();
          selectRow(idx - 1, true);
        }
      });
    });

    renderTracks();
    selectRow(activeIdx, false);
    syncModeGlide();
    window.addEventListener("resize", function () {
      syncModeGlide();
      syncRowGlide();
    }, { passive: true });
  });
  /* @end-module */

  /* @module details */
  /* 9b. Smooth spring accordion drawer for details.details-box */
  if (!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) {
    document.querySelectorAll("details.details-box").forEach(function (det) {
      var sum = det.querySelector("summary");
      var body = det.querySelector(".details-body");
      if (!sum || !body || typeof det.animate !== "function") return;
      var anim = null;
      sum.addEventListener("click", function (e) {
        e.preventDefault();
        if (anim) anim.cancel();
        var startH = det.offsetHeight;
        if (det.open) {
          var endCloseH = sum.offsetHeight;
          anim = det.animate(
            [{ height: startH + "px" }, { height: endCloseH + "px" }],
            { duration: 200, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
          );
          anim.onfinish = function () { det.open = false; det.style.height = ""; anim = null; };
          anim.oncancel = function () { det.style.height = ""; anim = null; };
        } else {
          det.open = true;
          var endOpenH = det.offsetHeight;
          anim = det.animate(
            [{ height: startH + "px" }, { height: endOpenH + "px" }],
            { duration: 220, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
          );
          anim.onfinish = function () { det.style.height = ""; anim = null; };
          anim.oncancel = function () { det.style.height = ""; anim = null; };
        }
      });
    });
  }
  /* @end-module */

  /* @module marginalia */
  /* 9c. Interactive Bidirectional Marginalia / Sidenotes ([data-note-ref] <-> [data-note]) */
  (function () {
    var refs = Array.prototype.slice.call(document.querySelectorAll("[data-note-ref]"));
    var notes = Array.prototype.slice.call(document.querySelectorAll("[data-note]"));
    if (!refs.length && !notes.length) return;
    var pinnedKey = null;

    function highlightNote(key, on) {
      refs.forEach(function (r) {
        var match = r.getAttribute("data-note-ref") === key;
        r.classList.toggle("is-active", Boolean(on && match));
      });
      notes.forEach(function (n) {
        var match = n.getAttribute("data-note") === key;
        n.classList.toggle("is-active", Boolean(on && match));
      });
    }

    refs.forEach(function (r) {
      var k = r.getAttribute("data-note-ref");
      if (!k) return;
      r.addEventListener("mouseenter", function () { highlightNote(k, true); });
      r.addEventListener("mouseleave", function () { highlightNote(pinnedKey || k, Boolean(pinnedKey)); });
      r.addEventListener("focus", function () { highlightNote(k, true); });
      r.addEventListener("blur", function () { highlightNote(pinnedKey || k, Boolean(pinnedKey)); });
      r.addEventListener("click", function () {
        pinnedKey = pinnedKey === k ? null : k;
        highlightNote(k, Boolean(pinnedKey));
        if (pinnedKey && window.innerWidth <= 860) {
          var targetNote = notes.find(function (n) { return n.getAttribute("data-note") === k; });
          if (targetNote && typeof targetNote.scrollIntoView === "function") {
            targetNote.scrollIntoView({ behavior: "smooth", block: "nearest" });
          }
        }
      });
    });

    notes.forEach(function (n) {
      var k = n.getAttribute("data-note");
      if (!k) return;
      if (!n.hasAttribute("tabindex")) n.setAttribute("tabindex", "0");
      n.addEventListener("mouseenter", function () { highlightNote(k, true); });
      n.addEventListener("mouseleave", function () { highlightNote(pinnedKey || k, Boolean(pinnedKey)); });
      n.addEventListener("click", function () {
        pinnedKey = pinnedKey === k ? null : k;
        highlightNote(k, Boolean(pinnedKey));
      });
    });
  })();
  /* @end-module */

  /* @module specimen */
  /* 9d. Live Studio Lookbook & Paper-Swatch Specimen Stage ([data-specimen]) */
  document.querySelectorAll("[data-specimen]").forEach(function (box) {
    var rail = box.querySelector(".specimen-rail");
    var stage = box.querySelector("[data-specimen-stage]");
    var swatches = Array.prototype.slice.call(box.querySelectorAll(".specimen-swatch[data-specimen-theme]"));
    if (!rail || !stage || !swatches.length) return;

    /* Wrap rail + stage inside .specimen-body if not already wrapped */
    if (!rail.parentElement.classList.contains("specimen-body")) {
      var bodyGrid = document.createElement("div");
      bodyGrid.className = "specimen-body";
      box.insertBefore(bodyGrid, rail);
      bodyGrid.appendChild(rail);
      bodyGrid.appendChild(stage);
    }

    /* Build curatorial family filter bar if swatches declare data-specimen-family */
    var famSet = [];
    swatches.forEach(function (sw) {
      var f = (sw.getAttribute("data-specimen-family") || "").trim();
      if (f && famSet.indexOf(f) === -1) famSet.push(f);
    });
    var FAM_LABELS = isZh ? {
      all: "全部典藏 (" + swatches.length + ")",
      print: "独立出版与书页",
      stationery: "纸品文具与小志",
      instrument: "精密仪器与暗房"
    } : {
      all: "All Editions (" + swatches.length + ")",
      print: "Print & Monograph",
      stationery: "Stationery & Zine",
      instrument: "Instruments & Studio"
    };

    if (famSet.length > 1 && !box.querySelector(".specimen-top")) {
      var topBar = document.createElement("div");
      topBar.className = "specimen-top";
      var famNav = document.createElement("div");
      famNav.className = "specimen-families";
      ["all"].concat(famSet).forEach(function (fk) {
        var fb = document.createElement("button");
        fb.type = "button";
        fb.className = "specimen-fam-btn" + (fk === "all" ? " is-active" : "");
        fb.setAttribute("data-fam-key", fk);
        fb.textContent = FAM_LABELS[fk] || fk;
        fb.addEventListener("click", function () {
          famNav.querySelectorAll(".specimen-fam-btn").forEach(function (b) {
            b.classList.toggle("is-active", b === fb);
          });
          var firstVisible = null;
          swatches.forEach(function (sw) {
            var match = fk === "all" || sw.getAttribute("data-specimen-family") === fk;
            sw.classList.toggle("is-filtered-out", !match);
            if (match && !firstVisible) firstVisible = sw;
          });
          var curAct = swatches[curIdx];
          if (curAct && curAct.classList.contains("is-filtered-out") && firstVisible) {
            selectSwatch(swatches.indexOf(firstVisible), false);
          }
        });
        famNav.appendChild(fb);
      });
      var hint = document.createElement("span");
      hint.className = "specimen-hint";
      hint.textContent = isZh ? "点击纸样把玩材质与微交互 · ↑↓ 键切换" : "Click any swatch to inspect paper & tactile response · ↑↓ keys";
      topBar.appendChild(famNav);
      topBar.appendChild(hint);
      box.insertBefore(topBar, box.firstChild);
    }

    /* Number swatches cleanly */
    swatches.forEach(function (sw, idx) {
      if (!sw.querySelector(".specimen-num")) {
        var num = document.createElement("span");
        num.className = "specimen-num";
        num.textContent = String(idx + 1).padStart(2, "0");
        sw.appendChild(num);
      }
    });

    var curIdx = swatches.findIndex(function (s) { return s.classList.contains("active"); });
    if (curIdx < 0) curIdx = 0;
    var activeChannel = 1;

    var CHANNELS = isZh ? [
      { name: "字型呼吸度", pct: 74, val: "15px / 1.68", note: "离线子集化书籍衬线与几何正文字重" },
      { name: "纸面克制感", pct: 92, val: "单色墨阶", note: "整张纸面承载内容，仅瓶颈处落一笔主墨" },
      { name: "物理阻尼感", pct: 64, val: "220 ms", note: "弹簧曲线滑块与可推拉的时间轴游标" }
    ] : [
      { name: "Typography", pct: 76, val: "Offline WOFF2", note: "Full-page embedded book serif & geometric body pairing" },
      { name: "Tonal Restraint", pct: 94, val: "1 Surgical Ink", note: "Continuous physical sheet with monochrome ink gradations" },
      { name: "Spring Physics", pct: 68, val: "220 ms ease", note: "Gliding indicators, playhead scrubbers & tactile drawers" }
    ];

    function appendHeadlineWithItalic(el, raw) {
      var parts = String(raw || "").split(/(<em>[^<]*<\/em>)/i);
      parts.forEach(function (part) {
        var m = /^<em>([^<]*)<\/em>$/i.exec(part);
        if (m) {
          var em = document.createElement("em");
          em.textContent = m[1];
          el.appendChild(em);
        } else if (part) {
          el.appendChild(document.createTextNode(part));
        }
      });
    }

    function applyThemeToWholePage(slug, mode) {
      var optBtn = document.querySelector('.tpl-theme-menu [data-theme-opt="' + slug + '"]');
      if (optBtn) {
        optBtn.click();
        return;
      }
      var sel = document.querySelector("[data-theme-preset-select]");
      if (sel) {
        sel.value = slug;
        sel.dispatchEvent(new Event("change"));
        return;
      }
      root.setAttribute("data-theme-preset", slug);
      root.setAttribute("data-default-mode", mode);
      applyTheme(mode);
    }

    function renderStage(idx) {
      var sw = swatches[idx];
      if (!sw) return;
      var slug = sw.getAttribute("data-specimen-theme") || "editorial-paper";
      var mode = sw.getAttribute("data-specimen-mode") || "light";
      var stock = sw.getAttribute("data-specimen-stock") || "Studio Sheet";
      var fonts = sw.getAttribute("data-specimen-fonts") || "DM Sans · Newsreader";
      var layoutName = sw.getAttribute("data-specimen-layout") || "Editorial Spread";
      var headline = sw.getAttribute("data-specimen-headline") || "Crafted like an <em>independent</em> object.";
      var note = sw.getAttribute("data-specimen-note") || "";
      var href = sw.getAttribute("data-specimen-href") || ("./themes/" + slug + ".html");

      while (stage.firstChild) stage.removeChild(stage.firstChild);

      var desk = document.createElement("div");
      desk.className = "specimen-desk";
      desk.setAttribute("data-theme-preset", slug);
      desk.setAttribute("data-theme", mode);

      var sheet = document.createElement("div");
      sheet.className = "specimen-sheet";
      sheet.setAttribute("data-theme-preset", slug);
      sheet.setAttribute("data-theme", mode);

      var colo = document.createElement("div");
      colo.className = "specimen-colophon";
      var coloL = document.createElement("span");
      coloL.textContent = "N° " + String(idx + 1).padStart(2, "0") + " / " + String(swatches.length).padStart(2, "0") + " · " + stock;
      colo.appendChild(coloL);
      if (slug === "kyoto-washi") {
        var seal = document.createElement("span");
        seal.className = "specimen-seal";
        seal.textContent = "印";
        colo.appendChild(seal);
      } else {
        var coloR = document.createElement("span");
        coloR.textContent = mode.toUpperCase() + " · " + layoutName;
        colo.appendChild(coloR);
      }
      sheet.appendChild(colo);

      var h3 = document.createElement("h3");
      h3.className = "specimen-title";
      appendHeadlineWithItalic(h3, headline);
      sheet.appendChild(h3);

      var p = document.createElement("p");
      p.className = "specimen-note";
      p.textContent = note;
      sheet.appendChild(p);

      /* Embedded playable 3-channel tactile micro-instrument */
      var mini = document.createElement("div");
      mini.className = "specimen-mini";
      var readout = document.createElement("div");
      readout.className = "specimen-mini-readout";

      function syncReadout() {
        while (readout.firstChild) readout.removeChild(readout.firstChild);
        var ch = CHANNELS[activeChannel] || CHANNELS[0];
        var rl = document.createElement("span");
        rl.textContent = "▸ " + ch.note;
        var rr = document.createElement("span");
        rr.textContent = ch.val;
        readout.appendChild(rl);
        readout.appendChild(rr);
      }

      var miniRows = [];
      CHANNELS.forEach(function (ch, cIdx) {
        var mr = document.createElement("button");
        mr.type = "button";
        mr.className = "specimen-mini-row" + (cIdx === activeChannel ? " is-active" : "");
        var mn = document.createElement("span");
        mn.textContent = ch.name;
        var mt = document.createElement("span");
        mt.className = "specimen-mini-track";
        var mf = document.createElement("span");
        mf.className = "specimen-mini-fill";
        mf.style.width = ch.pct + "%";
        mt.appendChild(mf);
        var mv = document.createElement("span");
        mv.className = "specimen-mini-val";
        mv.textContent = ch.pct + "%";
        mr.appendChild(mn);
        mr.appendChild(mt);
        mr.appendChild(mv);
        mr.addEventListener("click", function () {
          activeChannel = cIdx;
          miniRows.forEach(function (rEl, rI) {
            rEl.classList.toggle("is-active", rI === activeChannel);
          });
          syncReadout();
        });
        mini.appendChild(mr);
        miniRows.push(mr);
      });
      mini.appendChild(readout);
      syncReadout();
      sheet.appendChild(mini);

      var specs = document.createElement("div");
      specs.className = "specimen-specs";
      [
        [isZh ? "纸张与表面" : "Material Stock", stock],
        [isZh ? "离线字型搭档" : "Offline Typefaces", fonts],
        [isZh ? "版式骨骼" : "Spatial Skeleton", layoutName]
      ].forEach(function (pair) {
        var sc = document.createElement("div");
        sc.className = "specimen-spec-cell";
        var sLbl = document.createElement("span");
        sLbl.textContent = pair[0];
        var sVal = document.createElement("strong");
        sVal.textContent = pair[1];
        sc.appendChild(sLbl);
        sc.appendChild(sVal);
        specs.appendChild(sc);
      });
      sheet.appendChild(specs);

      desk.appendChild(sheet);
      stage.appendChild(desk);

      var actions = document.createElement("div");
      actions.className = "specimen-actions";
      var syncBtn = document.createElement("button");
      syncBtn.type = "button";
      syncBtn.className = "specimen-sync-btn";
      syncBtn.setAttribute("data-specimen-apply", slug);
      syncBtn.textContent = isZh ? "◐ 将此材质应用至整页 (" + slug + ")" : "◐ Apply " + slug + " to entire page";
      syncBtn.addEventListener("click", function () {
        applyThemeToWholePage(slug, mode);
      });

      var safeHref = safeNavUrl(href);
      var openA = document.createElement("a");
      openA.className = "specimen-open-link";
      openA.href = safeHref ? safeHref.href : ("./themes/" + slug + ".html");
      openA.textContent = isZh ? "打开独立样张单页 ↗" : "Open dedicated edition ↗";

      actions.appendChild(syncBtn);
      actions.appendChild(openA);
      stage.appendChild(actions);
    }

    function selectSwatch(idx, moveFocus) {
      curIdx = (idx + swatches.length) % swatches.length;
      swatches.forEach(function (s, i) {
        var on = i === curIdx;
        s.classList.toggle("active", on);
        s.setAttribute("aria-selected", String(on));
      });
      renderStage(curIdx);
      if (moveFocus && swatches[curIdx]) swatches[curIdx].focus();
    }

    swatches.forEach(function (sw, idx) {
      sw.addEventListener("click", function () { selectSwatch(idx, false); });
      sw.addEventListener("keydown", function (e) {
        var step = 0;
        if (e.key === "ArrowDown" || e.key === "ArrowRight") step = 1;
        else if (e.key === "ArrowUp" || e.key === "ArrowLeft") step = -1;
        if (step !== 0) {
          e.preventDefault();
          var visible = swatches.filter(function (s) { return !s.classList.contains("is-filtered-out"); });
          var pos = visible.indexOf(sw);
          var nextSw = visible[(pos + step + visible.length) % visible.length];
          if (nextSw) selectSwatch(swatches.indexOf(nextSw), true);
        }
      });
    });

    selectSwatch(curIdx, false);
  });
  /* @end-module */

  /* @module table */
  /* 10. Wide table scroll affordance (.table-wrap) */
  var tableWraps = Array.prototype.slice.call(document.querySelectorAll(".table-wrap"));
  if (tableWraps.length > 0) {
    function syncTableScroll(wrap) {
      var maxScroll = wrap.scrollWidth - wrap.clientWidth;
      var scrollable = maxScroll > 2;
      wrap.classList.toggle("is-scrollable", scrollable);
      wrap.classList.toggle("can-scroll-left", scrollable && wrap.scrollLeft > 2);
      wrap.classList.toggle("can-scroll-right", scrollable && wrap.scrollLeft < maxScroll - 2);
      if (scrollable) {
        if (!wrap.hasAttribute("tabindex")) wrap.setAttribute("tabindex", "0");
        if (!wrap.querySelector(".table-scroll-hint")) {
          var hint = document.createElement("div");
          hint.className = "table-scroll-hint";
          hint.setAttribute("aria-hidden", "true");
          hint.textContent = T.tableScrollHint;
          wrap.appendChild(hint);
        }
      }
    }

    tableWraps.forEach(function (wrap) {
      syncTableScroll(wrap);
      wrap.addEventListener("scroll", function () { syncTableScroll(wrap); }, { passive: true });
    });
    window.addEventListener("resize", function () {
      tableWraps.forEach(syncTableScroll);
    }, { passive: true });
  }

  /* 11. Full-row clickable tables ([data-row-links] / tr[data-href]) */
  var rowLinkSet = [];
  function addRowLinkCandidate(tr) {
    if (tr.closest("thead, tfoot")) return;
    if (!tr.querySelector("td") && tr.querySelector("th")) return;
    if (rowLinkSet.indexOf(tr) === -1) rowLinkSet.push(tr);
  }
  document.querySelectorAll(".table-wrap[data-row-links] tr, table[data-row-links] tr, tr[data-href]").forEach(addRowLinkCandidate);

  rowLinkSet.forEach(function (tr) {
    var dataHref = (tr.getAttribute("data-href") || "").trim();
    var primaryLink = tr.querySelector("a[data-row-primary][href]");
    if (!dataHref && !primaryLink) {
      var allLinks = Array.prototype.slice.call(tr.querySelectorAll("a[href]"));
      var uniqueHrefs = [];
      allLinks.forEach(function (a) {
        var h = (a.getAttribute("href") || "").trim();
        if (h && uniqueHrefs.indexOf(h) === -1) uniqueHrefs.push(h);
      });
      if (uniqueHrefs.length === 1) {
        primaryLink = allLinks[0];
      }
    }
    var href = dataHref || (primaryLink ? (primaryLink.getAttribute("href") || "").trim() : "");
    var parsedUrl = safeNavUrl(href);
    if (!parsedUrl) return;

    var openBlank = (tr.getAttribute("data-target") || (primaryLink ? primaryLink.getAttribute("target") : "")) === "_blank";
    tr.classList.add("is-row-link");
    if (!tr.hasAttribute("tabindex")) tr.setAttribute("tabindex", "0");

    function navigate(forceNewTab) {
      if (forceNewTab || openBlank) {
        window.open(parsedUrl.href, "_blank", "noopener,noreferrer");
      } else if (href.charAt(0) === "#") {
        window.location.hash = href;
      } else {
        window.location.href = parsedUrl.href;
      }
    }

    tr.addEventListener("click", function (e) {
      var target = e.target;
      if (target && target.closest && target.closest("a, button, input, select, textarea, summary, label, code")) {
        return;
      }
      if (window.getSelection && String(window.getSelection()).trim().length > 0) {
        return;
      }
      navigate(Boolean(e.metaKey || e.ctrlKey));
    });

    tr.addEventListener("keydown", function (e) {
      if (e.target !== tr) return;
      if (e.key === "Enter") {
        e.preventDefault();
        navigate(Boolean(e.metaKey || e.ctrlKey));
      }
    });
  });
  /* @end-module */

  /* @module ledger */
  /* 12. Dotted-Leader Receipt Calculator ([data-ledger]) & Stepped Parameter Dial ([data-dial]) */
  document.querySelectorAll("[data-ledger]").forEach(function (box) {
    var modesWrap = box.querySelector("[data-ledger-modes]");
    var btns = modesWrap ? Array.prototype.slice.call(modesWrap.querySelectorAll(".ledger-mode-btn")) : [];
    var lines = Array.prototype.slice.call(box.querySelectorAll(".ledger-line"));
    var totalEl = box.querySelector("[data-ledger-total]");
    var noteOut = box.querySelector("[data-ledger-note-out]");
    if (!lines.length) return;

    var currency = box.getAttribute("data-ledger-currency") || "";
    var unit = box.getAttribute("data-ledger-unit") || "";
    var rawDec = box.getAttribute("data-ledger-decimals");
    var reduced = Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    var glide = null;
    var savingTag = null;

    if (modesWrap && btns.length > 0) {
      var topRow = modesWrap.parentElement;
      if (!topRow.classList.contains("ledger-top")) {
        topRow = document.createElement("div");
        topRow.className = "ledger-top";
        box.insertBefore(topRow, modesWrap);
        topRow.appendChild(modesWrap);
      }
      savingTag = document.createElement("span");
      savingTag.className = "ledger-saving-tag";
      topRow.appendChild(savingTag);

      glide = document.createElement("span");
      glide.className = "ledger-mode-glide";
      glide.setAttribute("aria-hidden", "true");
      modesWrap.insertBefore(glide, modesWrap.firstChild);
    }

    function syncGlide() {
      if (!glide || !modesWrap) return;
      var act = modesWrap.querySelector(".ledger-mode-btn.active") || btns[0];
      if (!act || act.offsetWidth <= 0) return;
      glide.style.width = act.offsetWidth + "px";
      glide.style.transform = "translateX(" + (act.offsetLeft - 2) + "px)";
    }

    function fmtVal(v, refTot) {
      var anchor = refTot !== undefined ? refTot : v;
      var dec = rawDec !== null ? Number(rawDec) : (currency ? (Math.abs(anchor) < 1 && anchor !== 0 ? 3 : 2) : 0);
      var numStr = Number(v).toLocaleString("en-US", {
        minimumFractionDigits: dec,
        maximumFractionDigits: dec
      });
      return currency + numStr + (unit ? (" " + unit.trim()) : "");
    }

    var curNums = lines.map(function (ln) { return Number(ln.getAttribute("data-ledger-base") || 0); });
    var curTot = curNums.reduce(function (a, b) { return a + b; }, 0);
    var animId = 0;

    function applyBtn(btn, animate) {
      if ( animId ) { cancelAnimationFrame(animId); animId = 0; }
      var mult = Number(btn ? (btn.getAttribute("data-ledger-mult") || 1) : 1);
      var disc = Number(btn ? (btn.getAttribute("data-ledger-discount") || 0) : 0);
      var slot = btn ? (btn.getAttribute("data-ledger-slot") || "") : "";
      var note = btn ? (btn.getAttribute("data-ledger-note") || "") : "";

      btns.forEach(function (b) {
        var on = b === btn;
        b.classList.toggle("active", on);
        b.setAttribute("aria-pressed", String(on));
      });
      syncGlide();
      if (noteOut && note) noteOut.textContent = note;

      var baseSum = 0;
      var targetNums = lines.map(function (ln) {
        var base = Number(ln.getAttribute("data-ledger-base") || 0);
        baseSum += base * mult;
        var val = base * mult;
        var isDisc = false;
        if (slot === "alt" && ln.hasAttribute("data-ledger-alt")) {
          val = Number(ln.getAttribute("data-ledger-alt") || 0) * mult;
          isDisc = val < base * mult;
        } else if (disc > 0 && ln.getAttribute("data-ledger-cacheable") === "true") {
          val = val * (1 - disc);
          isDisc = true;
        }
        ln.classList.toggle("is-discounted", isDisc);
        return val;
      });
      var targetTot = targetNums.reduce(function (a, b) { return a + b; }, 0);

      if (savingTag) {
        if (baseSum > 0 && targetTot < baseSum - 0.0001) {
          var pct = Math.round(((baseSum - targetTot) / baseSum) * 100);
          savingTag.textContent = "−" + pct + "% (" + (isZh ? "省去 " : "saved ") + fmtVal(baseSum - targetTot, targetTot) + ")";
        } else {
          savingTag.textContent = "";
        }
      }

      if (!animate || reduced) {
        curNums = targetNums.slice();
        curTot = targetTot;
        lines.forEach(function (ln, i) {
          var amtEl = ln.querySelector(".ledger-amt");
          if (amtEl) amtEl.textContent = fmtVal(curNums[i], targetTot);
        });
        if (totalEl) totalEl.textContent = fmtVal(curTot, targetTot);
        return;
      }

      var startNums = curNums.slice();
      var startTot = curTot;
      var t0 = performance.now();
      var dur = 240;

      function step(now) {
        var p = Math.min(1, (now - t0) / dur);
        var ease = 1 - Math.pow(1 - p, 3);
        curTot = startTot + (targetTot - startTot) * ease;
        lines.forEach(function (ln, i) {
          var v = startNums[i] + (targetNums[i] - startNums[i]) * ease;
          curNums[i] = v;
          var amtEl = ln.querySelector(".ledger-amt");
          if (amtEl) amtEl.textContent = fmtVal(v, targetTot);
        });
        if (totalEl) totalEl.textContent = fmtVal(curTot, targetTot);
        if (p < 1) {
          animId = requestAnimationFrame(step);
        } else {
          animId = 0;
        }
      }
      animId = requestAnimationFrame(step);
    }

    btns.forEach(function (b) {
      b.addEventListener("click", function () { applyBtn(b, true); });
    });

    var initBtn = btns.find(function (b) { return b.classList.contains("active"); }) || btns[0] || null;
    applyBtn(initBtn, false);
    window.addEventListener("resize", syncGlide, { passive: true });
  });

  document.querySelectorAll("[data-dial]").forEach(function (box) {
    var groups = Array.prototype.slice.call(box.querySelectorAll(".dial-group"));
    var gauges = Array.prototype.slice.call(box.querySelectorAll(".dial-gauge"));
    var statusEl = box.querySelector("[data-dial-status]");
    if (!groups.length || !gauges.length) return;

    var groupState = groups.map(function (g) {
      var vals = (g.getAttribute("data-dial-values") || "").split(",").map(function (s) { return s.trim(); });
      var lblsRaw = g.getAttribute("data-dial-labels");
      var lbls = lblsRaw ? lblsRaw.split(",").map(function (s) { return s.trim(); }) : vals;
      var suffix = g.getAttribute("data-dial-suffix") || "";
      var slider = g.querySelector(".dial-slider");
      var curEl = g.querySelector("[data-dial-cur]");
      var stops = Array.prototype.slice.call(g.querySelectorAll(".dial-stops span"));
      return { g: g, vals: vals, lbls: lbls, suffix: suffix, slider: slider, curEl: curEl, stops: stops };
    });

    function updateDial() {
      var idxs = groupState.map(function (st) {
        var idx = st.slider ? Math.max(0, Math.min(st.lbls.length - 1, Number(st.slider.value) || 0)) : 0;
        if (st.curEl) st.curEl.textContent = (st.lbls[idx] || "") + st.suffix;
        return idx;
      });

      var anyWarn = false;
      gauges.forEach(function (gg) {
        var rawTbl = gg.getAttribute("data-dial-table") || "[]";
        var tbl = [];
        try { tbl = JSON.parse(rawTbl); } catch (e) { tbl = []; }
        var val = 0;
        if (Array.isArray(tbl)) {
          var row = tbl[idxs[0] || 0];
          val = Array.isArray(row) ? Number(row[idxs[1] || 0] || 0) : Number(row || 0);
        }
        var maxV = Math.max(1, Number(gg.getAttribute("data-dial-max") || 100));
        var warnAttr = gg.getAttribute("data-dial-warn");
        var isWarn = warnAttr !== null && val > Number(warnAttr);
        if (isWarn) anyWarn = true;
        var unit = gg.getAttribute("data-dial-unit") || "";
        var outEl = gg.querySelector("[data-dial-out]");
        var barEl = gg.querySelector("[data-dial-bar]");
        if (outEl) outEl.textContent = val.toLocaleString("en-US") + (unit ? (" " + unit.trim()) : "");
        if (barEl) barEl.style.width = Math.min(100, Math.max(4, (val / maxV) * 100)).toFixed(1) + "%";
        gg.classList.toggle("is-warn", isWarn);
      });

      if (statusEl) {
        var okMsg = statusEl.getAttribute("data-msg-ok") || (isZh ? "✓ 参数处于安全工作包络内" : "✓ NOMINAL · WITHIN HARDWARE ENVELOPE");
        var warnMsg = statusEl.getAttribute("data-msg-warn") || (isZh ? "⚠ 超出硬件预算上限 · 请降低并发或量化精度" : "⚠ OVER BUDGET · REDUCE CONCURRENCY OR QUANTIZE");
        statusEl.textContent = anyWarn ? warnMsg : okMsg;
        statusEl.classList.toggle("is-warn", anyWarn);
      }
    }

    groupState.forEach(function (st) {
      if (st.slider) {
        st.slider.addEventListener("input", updateDial);
        st.slider.addEventListener("change", updateDial);
      }
      st.stops.forEach(function (sp, sIdx) {
        sp.style.cursor = "pointer";
        sp.addEventListener("click", function () {
          if (st.slider) {
            st.slider.value = String(sIdx);
            updateDial();
          }
        });
      });
    });

    updateDial();
  });
  /* @end-module */

  /* @module deck */
  var deckStage = document.querySelector("[data-deck-stage]");
  if (deckStage) {
    var deckSlides = Array.prototype.slice.call(deckStage.children).filter(function (el) {
      return el && el.tagName === "SECTION";
    });
    if (deckSlides.length > 0) {
      var deckPrev = document.querySelector("[data-deck-prev]");
      var deckNext = document.querySelector("[data-deck-next]");
      var deckCount = document.querySelector("[data-deck-count]");
      var deckChap = document.querySelector("[data-deck-chapter]");
      var deckProg = document.querySelector("[data-deck-progress]");
      var deckStrip = document.querySelector("[data-deck-strip]");
      var deckGridBtn = document.querySelector("[data-deck-grid-toggle]");
      var deckFsBtn = document.querySelector("[data-deck-fs-toggle]");
      var deckNotesBox = document.querySelector("[data-deck-notes]");
      var deckNotesBody = document.querySelector("[data-deck-notes-body]");
      var deckNotesBtn = document.querySelector("[data-deck-notes-toggle]");
      var deckEyebrow = deckStage.getAttribute("data-deck-eyebrow") || "SLIDE EDITION";
      var hasAnyNotes = Boolean(deckStage.querySelector(".slide-notes"));
      if (deckNotesBtn && hasAnyNotes) {
        deckNotesBtn.hidden = false;
      }

      function padSlide(n) {
        return n < 10 ? "0" + n : String(n);
      }

      var deckTicks = [];
      var slideLabels = deckSlides.map(function (sec, idx) {
        if (!sec.id) sec.id = "s" + (idx + 1);
        var lbl = (sec.getAttribute("data-toc-title") || "").trim();
        if (!lbl) {
          var h2 = sec.querySelector("h2");
          if (h2) {
            var cl = h2.cloneNode(true);
            var sn = cl.querySelector(".sec-num");
            if (sn && sn.parentNode) sn.parentNode.removeChild(sn);
            lbl = cl.textContent.replace(/\s+/g, " ").trim();
          } else if (sec.querySelector(".hero")) {
            lbl = isZh ? "封面" : "Cover";
          } else {
            lbl = (isZh ? "第 " : "Slide ") + padSlide(idx + 1);
          }
        }
        if (lbl.length > 16) lbl = lbl.slice(0, 15) + "…";

        if (!sec.querySelector(".tpl-deck-stamp")) {
          var stamp = document.createElement("div");
          stamp.className = "tpl-deck-stamp";
          stamp.setAttribute("aria-hidden", "true");
          var sLeft = document.createElement("span");
          sLeft.textContent = deckEyebrow;
          var sRight = document.createElement("span");
          sRight.textContent = "N° " + padSlide(idx + 1) + " / " + padSlide(deckSlides.length);
          stamp.appendChild(sLeft);
          stamp.appendChild(sRight);
          sec.appendChild(stamp);
        }

        if (deckStrip) {
          var tick = document.createElement("button");
          tick.type = "button";
          tick.className = "tpl-deck-tick";
          tick.setAttribute("role", "tab");
          tick.setAttribute("data-deck-tick", String(idx));
          tick.setAttribute("title", padSlide(idx + 1) + " · " + lbl);
          var tNum = document.createElement("span");
          tNum.className = "tpl-deck-tick-num";
          tNum.textContent = padSlide(idx + 1);
          var tLbl = document.createElement("span");
          tLbl.className = "tpl-deck-tick-lbl";
          tLbl.textContent = lbl;
          tick.appendChild(tNum);
          tick.appendChild(tLbl);
          tick.addEventListener("click", function () {
            setGridView(false);
            goToSlide(idx, true);
          });
          deckStrip.appendChild(tick);
          deckTicks.push(tick);
        }

        sec.addEventListener("click", function (ev) {
          if (root.getAttribute("data-deck-view") !== "grid") return;
          if (ev.target && ev.target.closest && ev.target.closest("button, a, input, select, summary")) return;
          setGridView(false);
          goToSlide(idx, true);
        });

        return lbl;
      });

      var curSlide = 0;
      var initHash = (window.location.hash || "").slice(1);
      if (initHash) {
        deckSlides.forEach(function (s, i) {
          if (s.id === initHash) curSlide = i;
        });
      }

      function setGridView(on) {
        var next = Boolean(on);
        root.setAttribute("data-deck-view", next ? "grid" : "stage");
        if (deckGridBtn) deckGridBtn.setAttribute("aria-pressed", String(next));
        requestAnimationFrame(function () {
          window.dispatchEvent(new Event("resize"));
        });
      }

      function setNotesOpen(on) {
        if (!deckNotesBox || !hasAnyNotes) return;
        var next = Boolean(on);
        deckNotesBox.hidden = !next;
        if (deckNotesBtn) deckNotesBtn.setAttribute("aria-pressed", String(next));
      }

      function goToSlide(targetIdx, pushHash) {
        var clamped = Math.max(0, Math.min(deckSlides.length - 1, targetIdx));
        var dir = clamped > curSlide ? "next" : (clamped < curSlide ? "prev" : "");
        curSlide = clamped;
        deckSlides.forEach(function (sec, idx) {
          var active = idx === curSlide;
          sec.classList.toggle("is-active", active);
          sec.classList.toggle("is-dir-next", active && dir === "next");
          sec.classList.toggle("is-dir-prev", active && dir === "prev");
        });
        deckTicks.forEach(function (t, idx) {
          var active = idx === curSlide;
          t.classList.toggle("is-active", active);
          t.setAttribute("aria-selected", String(active));
        });
        var totStr = padSlide(curSlide + 1) + " / " + padSlide(deckSlides.length);
        if (deckCount) deckCount.textContent = totStr;
        if (deckChap) deckChap.textContent = totStr + " · " + slideLabels[curSlide];
        if (deckProg) deckProg.style.width = (((curSlide + 1) / deckSlides.length) * 100).toFixed(1) + "%";
        if (deckPrev) deckPrev.disabled = curSlide === 0;
        if (deckNext) deckNext.disabled = curSlide === deckSlides.length - 1;

        if (deckNotesBody) {
          var noteEl = deckSlides[curSlide].querySelector(".slide-notes");
          deckNotesBody.textContent = noteEl ? noteEl.textContent.replace(/\s+/g, " ").trim() : (isZh ? "（当前页无演讲备注）" : "(No presenter notes for this slide)");
        }
        if (pushHash && window.history && window.history.replaceState) {
          try { window.history.replaceState(null, "", "#" + deckSlides[curSlide].id); } catch (e) {}
        }
        if (root.getAttribute("data-deck-view") !== "grid") {
          window.scrollTo(0, 0);
        }
        requestAnimationFrame(function () {
          window.dispatchEvent(new Event("resize"));
        });
      }

      if (deckPrev) deckPrev.addEventListener("click", function () { setGridView(false); goToSlide(curSlide - 1, true); });
      if (deckNext) deckNext.addEventListener("click", function () { setGridView(false); goToSlide(curSlide + 1, true); });
      if (deckGridBtn) {
        deckGridBtn.addEventListener("click", function () {
          setGridView(root.getAttribute("data-deck-view") !== "grid");
        });
      }
      if (deckNotesBtn) {
        deckNotesBtn.addEventListener("click", function () {
          setNotesOpen(deckNotesBox ? deckNotesBox.hidden : false);
        });
      }
      if (deckFsBtn) {
        deckFsBtn.addEventListener("click", function () {
          if (document.fullscreenElement) {
            document.exitFullscreen().catch(function () {});
          } else if (document.documentElement.requestFullscreen) {
            document.documentElement.requestFullscreen().catch(function () {});
          }
        });
      }

      document.addEventListener("keydown", function (ev) {
        if (ev.defaultPrevented || ev.metaKey || ev.ctrlKey || ev.altKey) return;
        var act = document.activeElement;
        var tag = act && act.tagName ? act.tagName.toUpperCase() : "";
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (act && act.isContentEditable)) return;
        var menu = document.querySelector("[data-theme-menu]");
        if (menu && !menu.hidden) return;

        var k = ev.key;
        if (k === "ArrowRight" || k === "PageDown" || (k === " " && tag !== "BUTTON" && tag !== "A" && tag !== "SUMMARY")) {
          ev.preventDefault();
          if (root.getAttribute("data-deck-view") === "grid") setGridView(false);
          goToSlide(curSlide + 1, true);
        } else if (k === "ArrowLeft" || k === "PageUp") {
          ev.preventDefault();
          if (root.getAttribute("data-deck-view") === "grid") setGridView(false);
          goToSlide(curSlide - 1, true);
        } else if (k === "Home") {
          ev.preventDefault();
          goToSlide(0, true);
        } else if (k === "End") {
          ev.preventDefault();
          goToSlide(deckSlides.length - 1, true);
        } else if (k === "g" || k === "G") {
          ev.preventDefault();
          setGridView(root.getAttribute("data-deck-view") !== "grid");
        } else if ((k === "n" || k === "N") && hasAnyNotes) {
          ev.preventDefault();
          setNotesOpen(deckNotesBox ? deckNotesBox.hidden : false);
        } else if (k === "f" || k === "F") {
          if (document.fullscreenElement) {
            document.exitFullscreen().catch(function () {});
          } else if (document.documentElement.requestFullscreen) {
            document.documentElement.requestFullscreen().catch(function () {});
          }
        } else if (k === "Escape") {
          if (root.getAttribute("data-deck-view") === "grid") {
            ev.preventDefault();
            setGridView(false);
          } else if (deckNotesBox && !deckNotesBox.hidden) {
            ev.preventDefault();
            setNotesOpen(false);
          }
        } else if (/^[1-9]$/.test(k)) {
          var numIdx = Number(k) - 1;
          if (numIdx < deckSlides.length) {
            ev.preventDefault();
            if (root.getAttribute("data-deck-view") === "grid") setGridView(false);
            goToSlide(numIdx, true);
          }
        }
      });

      var touchX0 = 0;
      var touchY0 = 0;
      var touchSkip = false;
      deckStage.addEventListener("touchstart", function (ev) {
        if (!ev.touches || ev.touches.length !== 1) return;
        var tgt = ev.target;
        touchSkip = Boolean(tgt && tgt.closest && tgt.closest("input, .table-wrap, pre"));
        touchX0 = ev.touches[0].clientX;
        touchY0 = ev.touches[0].clientY;
      }, { passive: true });
      deckStage.addEventListener("touchend", function (ev) {
        if (touchSkip || root.getAttribute("data-deck-view") === "grid" || !ev.changedTouches || !ev.changedTouches.length) return;
        var dx = ev.changedTouches[0].clientX - touchX0;
        var dy = ev.changedTouches[0].clientY - touchY0;
        if (Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy) * 1.6) {
          goToSlide(dx < 0 ? curSlide + 1 : curSlide - 1, true);
        }
      }, { passive: true });

      window.addEventListener("hashchange", function () {
        var h = (window.location.hash || "").slice(1);
        deckSlides.forEach(function (s, i) {
          if (s.id === h && i !== curSlide) goToSlide(i, false);
        });
      });

      goToSlide(curSlide, false);
    }
  }
  /* @end-module */
})();
