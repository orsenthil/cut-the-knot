"use strict";

/*
 * Shared chrome for every coolmaths page. Load it in <head>
 * so the saved theme applies before the page paints. It then adds the header
 * (logo, "All games", "Profile", theme toggle), a skip link, the footer, and,
 * on a game page (<body data-game="slug">), the progress tracker
 * (assets/progress.js). It needs nothing but itself: a game page does not
 * load the catalogue. Its concept tags are written into the page by
 * porting/stamp-pages.mjs. For a signed-in player it
 * also loads sign-in (assets/auth.js), which moves the record to their account.
 *
 * Pages that draw with colours from CSS (like a canvas) can listen for the
 * "themechange" event on window and redraw.
 */

(function () {
  const ROOT = new URL("../", document.currentScript.src).href;
  const KEY = "coolmaths-theme";
  const media = window.matchMedia("(prefers-color-scheme: dark)");

  function storedTheme() {
    try {
      return localStorage.getItem(KEY);
    } catch (e) {
      return null;
    }
  }

  function applyTheme(theme) {
    if (theme === "light" || theme === "dark") {
      document.documentElement.dataset.theme = theme;
    } else {
      delete document.documentElement.dataset.theme;
    }
  }

  function currentTheme() {
    return document.documentElement.dataset.theme || (media.matches ? "dark" : "light");
  }

  applyTheme(storedTheme());

  function toggleTheme() {
    const next = currentTheme() === "dark" ? "light" : "dark";
    applyTheme(next);
    try {
      localStorage.setItem(KEY, next);
    } catch (e) {
      // private windows may block storage; the toggle still works for this page
    }
    window.dispatchEvent(new Event("themechange"));
  }

  media.addEventListener("change", () => {
    if (!document.documentElement.dataset.theme) window.dispatchEvent(new Event("themechange"));
  });

  function el(tag, attrs, html) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) node.setAttribute(k, v);
    if (html !== undefined) node.innerHTML = html;
    return node;
  }

  const SUN =
    '<svg class="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">' +
    '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  const MOON =
    '<svg class="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z"/></svg>';
  const EXPAND =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';
  const BACK_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M15 18l-6-6 6-6"/></svg>';
  const TAB_PLAY =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<polygon points="6 4 20 12 6 20 6 4"/></svg>';
  const TAB_TOPICS =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M4 6h16M4 12h16M4 18h10"/></svg>';
  const TAB_PROFILE =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<circle cx="12" cy="8" r="4"/><path d="M4 20a8 8 0 0 1 16 0"/></svg>';

  function tagLabel(slug) {
    const tags = (window.COOLMATHS && window.COOLMATHS.tags) || {};
    return tags[slug] || slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  }

  function tagLink(slug) {
    const a = el("a", { class: "tag", href: ROOT + "index.html#" + slug });
    a.textContent = tagLabel(slug);
    return a;
  }

  function buildHeader() {
    const header = el("header", { class: "site-header" });
    header.innerHTML =
      `<a class="header-back" href="${ROOT}topics/index.html" aria-label="Back to topics">${BACK_ICON}<span>Back</span></a>` +
      `<a class="brand" href="${ROOT}index.html" aria-label="coolmaths home">` +
      `<img class="logo-light" src="${ROOT}assets/logo-light-sm.webp" alt="coolmaths">` +
      `<img class="logo-dark" src="${ROOT}assets/logo-dark-sm.webp" alt="coolmaths">` +
      `</a>` +
      `<nav><a href="${ROOT}topics/index.html">Topics</a><a href="${ROOT}index.html?all=1">All games</a><a href="${ROOT}latest/index.html">Latest</a><a href="${ROOT}ai-tutor/index.html">AI Tutor</a><a href="${ROOT}profile/index.html">Profile</a><a href="${ROOT}about/index.html">About</a></nav>`;
    const backLink = header.querySelector(".header-back");
    if (backLink) {
      backLink.addEventListener("click", (e) => {
        if (document.referrer && new URL(document.referrer).origin === location.origin && history.length > 1) {
          e.preventDefault();
          history.back();
        }
      });
    }
    const nav = header.querySelector("nav");
    if (document.body.dataset.game) {
      const focusBtn = el(
        "button",
        { class: "focus-toggle", type: "button", "aria-label": "Expand puzzle to fill screen (F)", title: "Focus mode (F)" },
        EXPAND,
      );
      focusBtn.addEventListener("click", () => toggleStageFocus());
      nav.appendChild(focusBtn);
    }
    const toggle = el("button", { class: "theme-toggle", type: "button", "aria-label": "Switch light or dark theme" }, SUN + MOON);
    toggle.addEventListener("click", toggleTheme);
    nav.appendChild(toggle);
    document.body.prepend(header);
  }

  let refitStage = () => {};

  function toggleStageFocus(force) {
    const rootEl = document.documentElement;
    const next = typeof force === "boolean" ? force : !rootEl.classList.contains("stage-focus");
    rootEl.classList.toggle("stage-focus", next);
    requestAnimationFrame(() => refitStage());
  }

  function findReplayButton() {
    return (
      document.getElementById("newBtn") ||
      document.getElementById("resetBtn") ||
      document.querySelector(".controls button.primary") ||
      [...document.querySelectorAll(".controls button, button.primary")].find((b) =>
        /^(new game|reset|play again|try again|restart)$/i.test((b.textContent || "").trim()),
      ) ||
      null
    );
  }

  function aspectOf(graphic) {
    const tag = graphic.tagName.toLowerCase();
    if (tag === "svg") {
      const vb = (graphic.getAttribute("viewBox") || "").trim().split(/[\s,]+/).map(Number);
      if (vb.length === 4 && vb[2] > 0 && vb[3] > 0) return vb[2] / vb[3];
      const w = parseFloat(graphic.getAttribute("width"));
      const h = parseFloat(graphic.getAttribute("height"));
      if (w > 0 && h > 0) return w / h;
    } else if (tag === "canvas") {
      if (graphic.width > 0 && graphic.height > 0) return graphic.width / graphic.height;
    }
    const rect = graphic.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 ? rect.width / rect.height : null;
  }

  function initGameStage() {
    if (!document.body.dataset.game) return;

    // Floating exit button when in Focus Mode
    const exitBtn = el("button", { class: "focus-exit", type: "button", "aria-label": "Exit focus mode (Esc)" });
    exitBtn.textContent = "Exit focus";
    exitBtn.addEventListener("click", () => toggleStageFocus(false));
    document.body.appendChild(exitBtn);

    // Collapsible rules toggle on narrow phones so repeat players reclaim vertical space
    const rules = document.getElementById("rules");
    if (rules) {
      const rulesBtn = el("button", { class: "rules-toggle", type: "button", "aria-expanded": "true" });
      rulesBtn.textContent = "Hide rules";
      rulesBtn.addEventListener("click", () => {
        const collapsed = rules.classList.toggle("is-collapsed");
        rulesBtn.setAttribute("aria-expanded", String(!collapsed));
        rulesBtn.textContent = collapsed ? "Show rules" : "Hide rules";
        requestAnimationFrame(() => refitStage());
      });
      rules.parentNode.insertBefore(rulesBtn, rules);
    }

    // Dynamic viewport-filling stage for any stage with one primary SVG / Canvas board
    const stage = document.querySelector(".stage");
    let graphic = null;
    if (stage) {
      const stageTag = stage.tagName.toLowerCase();
      if (stageTag === "svg" || stageTag === "canvas") {
        graphic = stage;
      } else {
        const candidates = [...stage.querySelectorAll("svg, canvas")].filter(
          (node) => !node.closest("button") && getComputedStyle(node).position !== "absolute",
        );
        if (candidates.length === 1) {
          const only = candidates[0];
          const rect = only.getBoundingClientRect();
          if (Math.max(rect.width, rect.height) >= 120 || only.hasAttribute("viewBox") || only.tagName.toLowerCase() === "canvas") {
            graphic = only;
          }
        }
      }
    }

    if (stage && graphic) {
      const hasInnerExtras = stage !== graphic && stage.children.length > 1;
      refitStage = () => {
        const ratio = aspectOf(graphic);
        if (!ratio) return;
        const vw = window.innerWidth;
        const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
        const inFocus = document.documentElement.classList.contains("stage-focus");
        const controls = document.querySelector(".controls");
        const status = document.getElementById("status");
        const belowH =
          (controls ? controls.offsetHeight + 18 : 54) +
          (status ? Math.max(status.offsetHeight, 28) + 14 : 36) +
          (hasInnerExtras ? 44 : 0);
        const topOffset = inFocus ? 16 : Math.min(stage.getBoundingClientRect().top + window.scrollY, vh * 0.42);
        const minH = Math.min(340, Math.round(vh * 0.52));
        const maxH = Math.round(inFocus ? vh - belowH - 24 : vh * 0.74);
        const availH = Math.max(minH, Math.min(maxH, Math.round(vh - topOffset - belowH - 16)));
        const padX = vw <= 640 ? 20 : 48;
        const maxW = Math.min(vw - padX, inFocus ? 1160 : 1040);
        const fitW = Math.max(240, Math.min(maxW, Math.round(availH * ratio)));

        stage.dataset.stageFit = "1";
        graphic.dataset.stageGraphic = "1";
        stage.style.setProperty("--stage-fit-w", `${fitW}px`);
        stage.style.setProperty("--stage-box-w", `${Math.min(maxW, fitW + 24)}px`);
        stage.style.setProperty("--stage-max-h", `${availH}px`);
      };

      refitStage();
      window.addEventListener("load", refitStage);
      window.addEventListener("resize", refitStage);
      window.addEventListener("orientationchange", refitStage);
      new MutationObserver(() => refitStage()).observe(graphic, { attributes: true, attributeFilter: ["viewBox", "width", "height"] });
    }

    // Effortless replay: calm post-round state + "Look for the math" jump
    const status = document.getElementById("status");
    const math = document.getElementById("math");
    if (status) {
      const postLinks = el("div", { class: "post-round-links", hidden: "" });
      if (math) {
        const mathLink = el("a", { href: "#math" });
        mathLink.textContent = "Look for the math \u2193";
        mathLink.addEventListener("click", (e) => {
          e.preventDefault();
          toggleStageFocus(false);
          math.open = true;
          math.scrollIntoView({ behavior: "smooth", block: "start" });
        });
        postLinks.appendChild(mathLink);
      }
      if (postLinks.childElementCount > 0) status.insertAdjacentElement("afterend", postLinks);

      const syncStatus = () => {
        const ended = status.classList.contains("win") || status.classList.contains("lose") || status.classList.contains("done");
        const replay = findReplayButton();
        if (replay) replay.classList.toggle("replay-ready", ended);
        if (postLinks.childElementCount > 0) postLinks.hidden = !ended;
      };
      new MutationObserver(syncStatus).observe(status, { attributes: true, attributeFilter: ["class"] });
      syncStatus();
    }

    // Keyboard shortcuts: R replays, F toggles focus mode, Escape exits focus mode
    document.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const active = document.activeElement;
      const tag = active && active.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (active && active.isContentEditable)) return;

      if (e.key === "Escape" && document.documentElement.classList.contains("stage-focus")) {
        e.preventDefault();
        toggleStageFocus(false);
      } else if ((e.key === "f" || e.key === "F") && !e.repeat) {
        e.preventDefault();
        toggleStageFocus();
      } else if ((e.key === "r" || e.key === "R") && !e.repeat) {
        const replay = findReplayButton();
        if (replay && !replay.disabled) {
          e.preventDefault();
          replay.click();
        }
      }
    });
  }

  function buildMobileTabBar() {
    if (document.body.dataset.game) return;
    const page = document.body.dataset.page || "";
    const bar = el("nav", { class: "app-tabbar", "aria-label": "Main navigation" });
    const tabs = [
      { id: "home", href: `${ROOT}index.html`, label: "Play", icon: TAB_PLAY },
      { id: "topics", href: `${ROOT}topics/index.html`, label: "Topics", icon: TAB_TOPICS },
      { id: "profile", href: `${ROOT}profile/index.html`, label: "Profile", icon: TAB_PROFILE },
    ];
    for (const t of tabs) {
      const a = el("a", { href: t.href }, `${t.icon}<span>${t.label}</span>`);
      if (page === t.id) a.setAttribute("aria-current", "page");
      bar.appendChild(a);
    }
    document.body.appendChild(bar);
  }

  function loadNativeBridge() {
    if (!window.Capacitor) return;
    document.head.appendChild(el("script", { src: ROOT + "assets/native.js" }));
  }

  // A keyboard or screen-reader user's first Tab lands here: straight past
  // the header to the page's content. Every page has one <main id="main">.
  function addSkipLink() {
    if (!document.getElementById("main")) return;
    const link = el("a", { class: "skip-link", href: "#main" });
    link.textContent = document.body.dataset.game ? "Skip to the game" : "Skip to the page";
    document.body.prepend(link);
  }

  // Offline use and installing as an app (sw.js at the site's root). Only
  // over https: the local test server must never keep copies between runs.
  function registerServiceWorker() {
    if (!("serviceWorker" in navigator) || location.protocol !== "https:") return;
    window.addEventListener("load", () => {
      navigator.serviceWorker.register(ROOT + "sw.js").catch(() => {
        // not installable here; the site works the same without it
      });
    });
  }

  // Every game page keeps the player's record (assets/progress.js). A page
  // that reports its own plays includes the script itself, ahead of its game
  // script; for every other page it is added here.
  function loadProgress() {
    if (!document.body.dataset.game || window.Track) return;
    document.head.appendChild(el("script", { src: ROOT + "assets/progress.js" }));
  }

  // Sign-in (assets/auth.js) brings the Firebase SDK with it, so it is only
  // loaded where it is needed: on the pages that offer sign-in (profile/ and
  // signin/), and everywhere once the player has signed in on this browser.
  function loadAccount() {
    let signedIn = false;
    try {
      signedIn = localStorage.getItem("coolmaths-account") === "1";
    } catch (e) {
      // storage blocked: treat as a guest
    }
    const offersSignIn = ["profile", "signin"].includes(document.body.dataset.page);
    if (!signedIn && !offersSignIn) return;
    document.head.appendChild(el("script", { type: "module", src: ROOT + "assets/auth.js" }));
  }

  window.COOLMATHS_SITE = { root: ROOT, tagLabel, tagLink, currentTheme };

  document.addEventListener("DOMContentLoaded", () => {
    buildHeader();
    buildMobileTabBar();
    addSkipLink();
    initGameStage();
    loadNativeBridge();
    loadProgress();
    loadAccount();
  });

  registerServiceWorker();
})();
