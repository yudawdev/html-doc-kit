/* html-doc-kit Layer 1: Shared Core Runtime
 * Features: configurable theme persistence (data-theme-key / localStorage), code copy,
 * tabs, multi-facet/preset filter, auto-toc, grid/list view switcher,
 * candidate compare tray & prompt copy-back, lightweight SVG charts.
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
  var THEME_KEY = root.getAttribute("data-theme-key") || "html_doc_theme";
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
    function applyPreset(slug) {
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
      if (!matched) return;
      root.setAttribute("data-theme-preset", slug);
      root.setAttribute("data-default-mode", mode);
      if (mode === "dark" || mode === "light") {
        applyTheme(mode);
      }
    }
    try {
      var qTheme = new URLSearchParams(window.location.search).get("theme");
      if (qTheme) applyPreset(qTheme);
    } catch (e) {}
    presetSelects.forEach(function (sel) {
      sel.addEventListener("change", function () {
        applyPreset(this.value);
      });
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
        btn.textContent = T.copied;
        setTimeout(function () { btn.textContent = T.copy; }, 1400);
      });
    });
    bar.appendChild(btn);
  });
  /* @end-module */

  /* @module tabs */
  /* 3. Multi-group WAI-ARIA tab switcher ([data-tabs]) with keyboard arrows */
  document.querySelectorAll("[data-tabs]").forEach(function (group, gIdx) {
    var tablist = group.querySelector(".tabs");
    if (tablist && !tablist.getAttribute("role")) tablist.setAttribute("role", "tablist");
    var btns = Array.prototype.slice.call(group.querySelectorAll(".tab-btn[data-tab]"));
    var panels = Array.prototype.slice.call(group.querySelectorAll(".tab-panel[data-panel]"));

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

    function runFilter() {
      var q = filterInput ? (filterInput.value || "").trim().toLowerCase() : "";
      var shown = 0;

      itemMeta.forEach(function (m) {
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
        if (match) shown += 1;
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
    }

    if (filterInput) {
      filterInput.addEventListener("input", runFilter);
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
          runFilter();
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
            runFilter();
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
          runFilter();
        });
      });
    }

    resetBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (filterInput) filterInput.value = "";
        activeFacets = {};
        clearPresetUI();
        syncFacetUI();
        runFilter();
      });
    });

    syncFacetUI();
    runFilter();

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
        runFilter();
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
  if (tocs.length > 0 && tocSections.length === 0) {
    root.setAttribute("data-no-toc", "true");
  }
  if (tocs.length > 0 && tocSections.length > 0) {
    tocs.forEach(function (toc) {
      var itemClass = toc.getAttribute("data-toc-item-class") || "nav-pill";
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

    function setActiveToc(id) {
      Object.keys(tocLinkMap).forEach(function (k) {
        tocLinkMap[k].forEach(function (a) {
          a.classList.toggle("is-active", k === id);
        });
      });
    }

    setActiveToc(tocSections[0].id);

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

    chartCards.forEach(function (card) {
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
          console.error("[html-doc-kit] Invalid data-chart-items JSON:", e);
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
        var barW = Math.max(14, Math.min(28, Math.round(slotW * 0.36)));

        items.forEach(function (it, idx) {
          var val = Number(it.value) || 0;
          var bh = topTick > 0 ? Math.max(val > 0 ? 4 : 0, (val / topTick) * plotH) : 0;
          var cx = padL + slotW * idx + slotW / 2;
          var bx = cx - barW / 2;
          var by = padT + plotH - bh;
          var color = pickColor(it, idx, singleTone || "accent");
          var pct = total > 0 ? Math.round((val / total) * 100) : 0;

          var rect = svgEl("rect", {
            class: "chart-bar-rect",
            x: bx,
            y: by,
            width: barW,
            height: bh,
            rx: 5,
            fill: color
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
        var strokeW = 20;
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
        items.forEach(function (it, idx) {
          var val = Number(it.value) || 0;
          var pct = maxVal > 0 ? Math.round((val / maxVal) * 100) : 0;
          var color = pickColor(it, idx, singleTone || "accent");
          var hRow = document.createElement("div");
          hRow.className = "chart-hbar-row";
          var nEl = document.createElement("span");
          nEl.className = "chart-hbar-name";
          nEl.textContent = it.label;
          nEl.title = it.label;
          var trk = document.createElement("div");
          trk.className = "chart-hbar-track";
          var fill = svgEl("svg", { class: "chart-hbar-fill", width: "100%", height: "100%", "aria-hidden": "true" });
          fill.style.display = "block";
          fill.appendChild(svgEl("rect", { width: pct + "%", height: "100%", rx: 5, fill: color }));
          trk.appendChild(fill);
          var numEl = document.createElement("span");
          numEl.className = "chart-hbar-num";
          numEl.textContent = formatUnitVal(val, unit);
          hRow.appendChild(nEl);
          hRow.appendChild(trk);
          hRow.appendChild(numEl);
          wireClick(hRow, it);
          hList.appendChild(hRow);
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
  /* 9. Interactive Waterfall Timeline ([data-waterfall]) */
  document.querySelectorAll("[data-waterfall]").forEach(function (box) {
    var rows = Array.prototype.slice.call(box.querySelectorAll(".wf-row"));
    var detailEl = box.querySelector("[data-wf-detail]");
    if (!rows.length) return;
    var unit = box.getAttribute("data-wf-unit") || "ms";
    var total = rows.reduce(function (mx, r) {
      var s = Number(r.getAttribute("data-wf-start") || 0);
      var d = Number(r.getAttribute("data-wf-dur") || 0);
      return Math.max(mx, s + d);
    }, 1);

    rows.forEach(function (r) {
      var s = Number(r.getAttribute("data-wf-start") || 0);
      var d = Number(r.getAttribute("data-wf-dur") || 0);
      var bar = r.querySelector(".wf-bar");
      if (bar) {
        bar.style.left = ((s / total) * 100).toFixed(2) + "%";
        bar.style.width = Math.max(4, (d / total) * 100).toFixed(2) + "%";
      }
      r.setAttribute("tabindex", "0");
      r.setAttribute("role", "button");
    });

    function selectRow(idx) {
      rows.forEach(function (r, i) {
        var on = i === idx;
        r.classList.toggle("active", on);
        r.setAttribute("aria-pressed", String(on));
      });
      if (!detailEl) return;
      var r = rows[idx];
      var s = Number(r.getAttribute("data-wf-start") || 0);
      var d = Number(r.getAttribute("data-wf-dur") || 0);
      var share = ((d / total) * 100).toFixed(1) + "%";
      var titleEl = r.querySelector(".wf-label strong");
      var title = titleEl ? titleEl.textContent.trim() : ("Stage " + (idx + 1));
      var proto = r.getAttribute("data-wf-proto") || "";
      var sub = r.getAttribute("data-wf-sub") || "";
      var desc = r.getAttribute("data-wf-desc") || "";

      while (detailEl.firstChild) detailEl.removeChild(detailEl.firstChild);

      var top = document.createElement("div");
      var tag = document.createElement("div");
      tag.className = "wf-det-tag";
      tag.textContent = (isZh ? "阶段 " : "STAGE ") + String(idx + 1).padStart(2, "0") + " · " + share;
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

      var grid = document.createElement("dl");
      grid.className = "wf-det-grid";
      var kvs = [
        [isZh ? "时间窗" : "Window", s + " → " + (s + d) + " " + unit],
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

    var initIdx = rows.findIndex(function (r) { return r.classList.contains("active"); });
    if (initIdx < 0) initIdx = 0;
    selectRow(initIdx);

    rows.forEach(function (r, idx) {
      r.addEventListener("click", function () { selectRow(idx); });
      r.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); selectRow(idx); }
      });
    });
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
})();
