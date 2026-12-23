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

  function setTheme(pref) {
    const next = pref === "light" || pref === "dark" ? pref : null;
    applyTheme(next);
    try {
      if (next) localStorage.setItem(KEY, next);
      else localStorage.removeItem(KEY);
    } catch (e) {
      // private windows may block storage; the choice still applies for this page
    }
    window.dispatchEvent(new Event("themechange"));
  }

  function themePreference() {
    const t = document.documentElement.dataset.theme;
    return t === "light" || t === "dark" ? t : "system";
  }

  function toggleTheme() {
    setTheme(currentTheme() === "dark" ? "light" : "dark");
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
  const TAB_PLAY =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<polygon points="6 4 20 12 6 20 6 4"/></svg>';
  const TAB_TOPICS =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M4 6h16M4 12h16M4 18h10"/></svg>';
  const TAB_PROFILE =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<circle cx="12" cy="8" r="4"/><path d="M4 20a8 8 0 0 1 16 0"/></svg>';
  const GRID_MENU =
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
    '<circle cx="5" cy="5" r="2"/><circle cx="12" cy="5" r="2"/><circle cx="19" cy="5" r="2"/>' +
    '<circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/>' +
    '<circle cx="5" cy="19" r="2"/><circle cx="12" cy="19" r="2"/><circle cx="19" cy="19" r="2"/></svg>';
  const ICO_ALL =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>';
  const ICO_LATEST =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  const ICO_TUTOR =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
  const ICO_ABOUT =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/></svg>';
  const ICO_HEART =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';
  const ICO_SHARE =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/>' +
    '<path d="M8.59 13.51l6.83 3.98M15.41 6.51l-6.82 3.98"/></svg>';

  function tagLabel(slug) {
    const tags = (window.COOLMATHS && window.COOLMATHS.tags) || {};
    return tags[slug] || slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  }

  function tagLink(slug) {
    const a = el("a", { class: "tag", href: ROOT + "index.html#" + slug });
    a.textContent = tagLabel(slug);
    return a;
  }

  function favTitleCache() {
    try {
      return JSON.parse(localStorage.getItem("coolmaths-fav-titles") || "{}") || {};
    } catch (e) {
      return {};
    }
  }

  function rememberFavTitle(slug, title) {
    if (!slug || !title) return;
    try {
      const map = favTitleCache();
      if (map[slug] === title) return;
      map[slug] = title;
      localStorage.setItem("coolmaths-fav-titles", JSON.stringify(map));
    } catch (e) {
      // ignore
    }
  }

  function titleForSlug(slug) {
    if (window.COOLMATHS && Array.isArray(window.COOLMATHS.games)) {
      const found = window.COOLMATHS.games.find((g) => g.slug === slug);
      if (found && found.title) return found.title;
    }
    const cached = favTitleCache()[slug];
    if (cached) return cached;
    return slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  }

  function readCachedFavorites() {
    const out = [];
    const seen = new Set();
    const collect = (progress) => {
      if (!progress || typeof progress !== "object") return;
      for (const [slug, doc] of Object.entries(progress)) {
        if (doc && doc.favorite === true && !seen.has(slug)) {
          seen.add(slug);
          out.push([slug, doc.lastAt || 0]);
        }
      }
    };
    try {
      if (localStorage.getItem("coolmaths-account") === "1") {
        collect(JSON.parse(localStorage.getItem("coolmaths-progress-cache") || "null"));
      }
      const local = JSON.parse(localStorage.getItem("coolmaths-profile-v1") || "null");
      if (local && local.progress) collect(local.progress);
    } catch (e) {
      // ignore
    }
    return out.sort((a, b) => b[1] - a[1]).map(([slug]) => slug);
  }

  async function currentFavoriteSlugs() {
    if (window.Track && typeof window.Track.favorites === "function") {
      try {
        const list = await window.Track.favorites();
        if (list.length > 0 || (window.Track.backend && window.Track.backend().name === "firebase")) {
          return list;
        }
      } catch (e) {
        // fall back to cache
      }
    }
    return readCachedFavorites();
  }

  function buildHeader() {
    const header = el("header", { class: "site-header" });
    header.innerHTML =
      `<a class="brand" href="${ROOT}index.html" aria-label="coolmaths home">` +
      `<img class="logo-light" src="${ROOT}assets/logo-light-sm.webp" alt="coolmaths">` +
      `<img class="logo-dark" src="${ROOT}assets/logo-dark-sm.webp" alt="coolmaths">` +
      `</a>` +
      `<nav aria-label="Site navigation"></nav>`;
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

    const menuBtn = el(
      "button",
      {
        class: "menu-toggle",
        type: "button",
        "aria-label": "Open menu",
        "aria-expanded": "false",
        "aria-haspopup": "true",
        title: "Menu",
      },
      GRID_MENU,
    );

    const menu = el("div", { class: "app-menu", hidden: "" });
    const items = [
      { href: `${ROOT}topics/index.html`, label: "Topics", icon: TAB_TOPICS },
      { href: `${ROOT}index.html?all=1`, label: "All games", icon: ICO_ALL },
      { href: `${ROOT}latest/index.html`, label: "Latest", icon: ICO_LATEST },
      { href: `${ROOT}ai-tutor/index.html`, label: "AI Tutor", icon: ICO_TUTOR },
      { href: `${ROOT}profile/index.html`, label: "Profile", icon: TAB_PROFILE },
      { href: `${ROOT}about/index.html`, label: "About", icon: ICO_ABOUT },
    ];
    for (const item of items) {
      const a = el("a", { href: item.href }, `<span class="menu-ico">${item.icon}</span><span>${item.label}</span>`);
      menu.appendChild(a);
    }

    const favSection = el("div", { class: "menu-favs", hidden: "" });
    const favHead = el("div", { class: "menu-favs-head" });
    favHead.appendChild(el("span", {}, `${ICO_HEART} Favorites`));
    const favAll = el("a", { class: "menu-favs-all", href: `${ROOT}profile/index.html#favoritesSection` }, "View all");
    favHead.appendChild(favAll);
    const favList = el("div", { class: "menu-favs-list" });
    favSection.append(favHead, favList);
    menu.appendChild(favSection);

    const syncMenuFavs = async () => {
      const slugs = await currentFavoriteSlugs();
      favSection.hidden = slugs.length === 0;
      if (slugs.length === 0) return;
      favList.textContent = "";
      for (const slug of slugs.slice(0, 8)) {
        const a = el("a", { class: "menu-fav-link", href: `${ROOT}games/${slug}/index.html` });
        a.textContent = titleForSlug(slug);
        favList.appendChild(a);
      }
    };
    window.addEventListener("progresschange", syncMenuFavs);
    window.addEventListener("authchange", syncMenuFavs);

    const themeRow = el("div", { class: "menu-theme" });
    themeRow.appendChild(el("span", {}, "Theme"));
    const themeSeg = el("div", { class: "menu-theme-seg", role: "group", "aria-label": "Theme" });
    const themeBtns = [
      ["system", "Auto"],
      ["light", "Light"],
      ["dark", "Dark"],
    ].map(([pref, label]) => {
      const b = el("button", { type: "button", "data-theme-pref": pref, "aria-pressed": "false" }, label);
      b.addEventListener("click", () => setTheme(pref));
      themeSeg.appendChild(b);
      return b;
    });
    const syncMenuTheme = () => {
      const pref = themePreference();
      for (const b of themeBtns) b.setAttribute("aria-pressed", String(b.dataset.themePref === pref));
    };
    window.addEventListener("themechange", syncMenuTheme);
    syncMenuTheme();
    themeRow.appendChild(themeSeg);
    menu.appendChild(themeRow);

    const setMenuOpen = (open) => {
      menu.hidden = !open;
      menuBtn.setAttribute("aria-expanded", String(open));
      if (open) syncMenuFavs();
    };
    menuBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      setMenuOpen(menu.hidden);
    });
    document.addEventListener("click", (e) => {
      if (!menu.hidden && !nav.contains(e.target)) setMenuOpen(false);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !menu.hidden) {
        setMenuOpen(false);
        menuBtn.focus();
      }
    });

    nav.appendChild(menuBtn);
    nav.appendChild(menu);

    // Rightmost profile avatar chip, shown only when signed in (like Google's top bar).
    const profileChip = el("button", { class: "profile-chip", type: "button", hidden: "", "aria-label": "Your profile", title: "Your profile" });
    profileChip.addEventListener("click", () => {
      location.href = `${ROOT}profile/index.html`;
    });
    const syncProfileChip = () => {
      let cached = false;
      let cachedName = "";
      try {
        cached = localStorage.getItem("coolmaths-account") === "1";
        if (cached) {
          const info = JSON.parse(localStorage.getItem("coolmaths-account-cache") || "null");
          if (info && typeof info.displayName === "string") cachedName = info.displayName.trim();
        }
      } catch (e) {
        // ignore
      }
      const user = window.COOLMATHS_AUTH && window.COOLMATHS_AUTH.user;
      const signedIn = Boolean(user) || (cached && !window.COOLMATHS_AUTH);
      profileChip.hidden = !signedIn;
      if (!signedIn) return;
      const name = (user && user.displayName && user.displayName.trim()) || cachedName;
      if (name) {
        profileChip.textContent = name[0].toUpperCase();
        profileChip.title = `${name} — Profile`;
        profileChip.setAttribute("aria-label", `Profile (${name})`);
      } else {
        profileChip.innerHTML = TAB_PROFILE;
        profileChip.title = "Your profile";
        profileChip.setAttribute("aria-label", "Your profile");
      }
    };
    window.addEventListener("authchange", syncProfileChip);
    syncProfileChip();
    nav.appendChild(profileChip);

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

  function gameSharePayload() {
    const slug = document.body.dataset.game;
    const canonical = document.querySelector('link[rel="canonical"]');
    const canonicalHref = canonical && canonical.getAttribute("href");
    const url =
      canonicalHref && /^https?:\/\//i.test(canonicalHref)
        ? canonicalHref
        : `https://coolmaths.ai/games/${slug}/`;
    const h1 = document.querySelector("main h1, h1");
    const title = (h1 && h1.textContent.trim()) || document.title.replace(/\s*[\u2014-]\s*coolmaths\s*$/i, "").trim() || slug;
    const metaDesc = document.querySelector('meta[name="description"]');
    const blurb = (metaDesc && metaDesc.getAttribute("content") || "").trim();
    const status = document.getElementById("status");
    const won = Boolean(status && status.classList.contains("win"));
    const text = won
      ? `I just solved "${title}" on coolmaths! Can you beat it?`
      : blurb
        ? `Try "${title}" on coolmaths \u2014 ${blurb}`
        : `Try "${title}" \u2014 an interactive math puzzle on coolmaths!`;
    return { slug, title, text, url };
  }

  let shareModal = null;
  let shareReturnFocus = null;

  function closeShareDialog() {
    if (!shareModal || shareModal.hidden) return;
    shareModal.hidden = true;
    if (shareReturnFocus && typeof shareReturnFocus.focus === "function") shareReturnFocus.focus();
    shareReturnFocus = null;
  }

  function copyToClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      return navigator.clipboard.writeText(text).then(
        () => true,
        () => false,
      );
    }
    try {
      const ta = el("textarea", { "aria-hidden": "true", tabindex: "-1" });
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return Promise.resolve(ok);
    } catch (e) {
      return Promise.resolve(false);
    }
  }

  async function openShareDialog(trigger) {
    const payload = gameSharePayload();
    if (window.COOLMATHS_NATIVE && window.COOLMATHS_NATIVE.isNative) {
      const ok = await window.COOLMATHS_NATIVE.share({
        title: `${payload.title} \u2014 coolmaths`,
        text: payload.text,
        url: payload.url,
        dialogTitle: "Share puzzle",
      });
      if (ok) return;
    }

    shareReturnFocus = trigger || document.activeElement;
    if (!shareModal) {
      shareModal = el("div", { class: "share-backdrop", hidden: "" });
      const dialog = el("div", {
        class: "share-dialog",
        role: "dialog",
        "aria-modal": "true",
        "aria-labelledby": "shareDialogTitle",
      });
      dialog.innerHTML =
        '<div class="share-head">' +
        '<h2 id="shareDialogTitle">Share this puzzle</h2>' +
        '<button type="button" class="share-close" aria-label="Close share dialog">\u00d7</button>' +
        "</div>" +
        '<p class="share-preview" id="sharePreview"></p>' +
        '<div class="share-url-row">' +
        '<input type="text" id="shareUrlInput" readonly aria-label="Direct play link">' +
        '<button type="button" class="primary" id="shareCopyBtn">Copy link</button>' +
        "</div>" +
        '<div class="share-socials" id="shareSocials"></div>' +
        '<button type="button" class="share-native-btn" id="shareNativeBtn" hidden>More apps\u2026</button>';
      shareModal.appendChild(dialog);
      shareModal.addEventListener("click", (e) => {
        if (e.target === shareModal) closeShareDialog();
      });
      dialog.querySelector(".share-close").addEventListener("click", closeShareDialog);
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && shareModal && !shareModal.hidden) {
          e.preventDefault();
          closeShareDialog();
        }
      });
      document.body.appendChild(shareModal);
    }

    const preview = shareModal.querySelector("#sharePreview");
    const urlInput = shareModal.querySelector("#shareUrlInput");
    const copyBtn = shareModal.querySelector("#shareCopyBtn");
    const socials = shareModal.querySelector("#shareSocials");
    const nativeBtn = shareModal.querySelector("#shareNativeBtn");

    preview.textContent = payload.text;
    urlInput.value = payload.url;
    copyBtn.textContent = "Copy link";
    copyBtn.onclick = async () => {
      const copied = await copyToClipboard(payload.url);
      copyBtn.textContent = copied ? "Copied!" : "Select & copy";
      if (!copied) urlInput.select();
      setTimeout(() => {
        if (copyBtn.textContent === "Copied!") copyBtn.textContent = "Copy link";
      }, 2000);
    };

    const encodedUrl = encodeURIComponent(payload.url);
    const encodedText = encodeURIComponent(payload.text);
    const encodedBoth = encodeURIComponent(`${payload.text} ${payload.url}`);
    const targets = [
      { name: "X", href: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}` },
      { name: "WhatsApp", href: `https://wa.me/?text=${encodedBoth}` },
      { name: "Reddit", href: `https://www.reddit.com/submit?url=${encodedUrl}&title=${encodedText}` },
      { name: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedText}` },
      { name: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}` },
    ];
    socials.textContent = "";
    for (const t of targets) {
      const a = el("a", {
        class: "share-social",
        href: t.href,
        target: "_blank",
        rel: "noopener noreferrer",
      });
      a.textContent = t.name;
      socials.appendChild(a);
    }

    const canWebShare = typeof navigator.share === "function";
    nativeBtn.hidden = !canWebShare;
    nativeBtn.onclick = canWebShare
      ? () => {
          navigator
            .share({ title: `${payload.title} \u2014 coolmaths`, text: payload.text, url: payload.url })
            .then(closeShareDialog)
            .catch(() => {});
        }
      : null;

    shareModal.hidden = false;
    copyBtn.focus();
  }

  function initGameActions() {
    const slug = document.body.dataset.game;
    if (!slug) return;

    const math = document.getElementById("math");
    const byline = document.querySelector("main > p.byline, p.byline");
    const main = document.getElementById("main") || document.querySelector("main") || document.body;

    const bar = el("div", { class: "game-actions", role: "group", "aria-label": "Game actions" });

    const favBtn = el(
      "button",
      { class: "action-pill fav-btn", type: "button", "aria-pressed": "false" },
      `${ICO_HEART}<span class="action-label">Favorite</span>`,
    );
    const favLabel = favBtn.querySelector(".action-label");

    const applyFav = (isFav) => {
      favBtn.setAttribute("aria-pressed", String(Boolean(isFav)));
      favLabel.textContent = isFav ? "Favorited" : "Favorite";
      favBtn.setAttribute("aria-label", isFav ? "Remove from favorites" : "Add to favorites");
    };

    const syncFav = () => {
      if (!window.Track || typeof window.Track.progress !== "function") {
        try {
          if (localStorage.getItem("coolmaths-account") === "1") {
            const cached = JSON.parse(localStorage.getItem("coolmaths-progress-cache") || "null");
            if (cached && cached[slug] && cached[slug].favorite === true) applyFav(true);
          }
        } catch (e) {
          // ignore
        }
        return;
      }
      window.Track.progress()
        .then((all) => {
          let isFav = Boolean(all && all[slug] && all[slug].favorite);
          if (!isFav && window.Track.backend && window.Track.backend().name === "local") {
            try {
              if (localStorage.getItem("coolmaths-account") === "1") {
                const cached = JSON.parse(localStorage.getItem("coolmaths-progress-cache") || "null");
                if (cached && cached[slug] && cached[slug].favorite === true) isFav = true;
              }
            } catch (e) {
              // ignore
            }
          }
          applyFav(isFav);
        })
        .catch(() => {});
    };

    favBtn.addEventListener("click", () => {
      if (!window.Track || typeof window.Track.toggleFavorite !== "function") return;
      const h1 = document.querySelector("main h1, h1");
      const title = (h1 && h1.textContent.trim()) || "";
      if (title) rememberFavTitle(slug, title);
      window.Track.toggleFavorite(slug)
        .then((isFav) => {
          applyFav(isFav);
          try {
            if (localStorage.getItem("coolmaths-account") === "1") {
              const cache = JSON.parse(localStorage.getItem("coolmaths-progress-cache") || "{}") || {};
              cache[slug] = { ...(cache[slug] || { slug }), favorite: isFav, lastAt: Date.now() };
              localStorage.setItem("coolmaths-progress-cache", JSON.stringify(cache));
            }
          } catch (e) {
            // ignore
          }
          if (window.COOLMATHS_NATIVE && window.COOLMATHS_NATIVE.haptic) window.COOLMATHS_NATIVE.haptic("light");
        })
        .catch(() => {});
    });

    const shareBtn = el(
      "button",
      { class: "action-pill share-btn", type: "button", "aria-label": "Share this puzzle" },
      `${ICO_SHARE}<span class="action-label">Share</span>`,
    );
    shareBtn.addEventListener("click", () => openShareDialog(shareBtn));

    bar.append(favBtn, shareBtn);
    if (math) math.insertAdjacentElement("afterend", bar);
    else if (byline) byline.insertAdjacentElement("beforebegin", bar);
    else main.appendChild(bar);

    window.addEventListener("progresschange", syncFav);
    syncFav();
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
      const postShare = el("button", { type: "button", class: "post-share-link" });
      postShare.textContent = "Share this puzzle";
      postShare.addEventListener("click", () => openShareDialog(postShare));
      postLinks.appendChild(postShare);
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
    const script = el("script", { src: ROOT + "assets/progress.js" });
    script.addEventListener("load", () => window.dispatchEvent(new Event("progresschange")));
    document.head.appendChild(script);
  }

  // Sign-in (assets/auth.js) brings the Firebase SDK with it, so it is only
  // loaded where it is needed: on the pages that offer sign-in (profile/ and
  // signin/), and everywhere once the player has signed in on this browser.
  // Start it immediately from <head> so module fetching overlaps HTML parsing.
  let accountScriptAdded = false;
  function loadAccount() {
    if (accountScriptAdded) return;
    let signedIn = false;
    try {
      signedIn = localStorage.getItem("coolmaths-account") === "1";
    } catch (e) {
      // storage blocked: treat as a guest
    }
    const page = document.body && document.body.dataset.page;
    const offersSignIn =
      ["profile", "signin"].includes(page) || /\/(profile|signin)(\/|$)/.test(location.pathname);
    if (!signedIn && !offersSignIn) return;
    accountScriptAdded = true;
    const preconnect = el("link", { rel: "preconnect", href: "https://www.gstatic.com", crossorigin: "" });
    document.head.appendChild(preconnect);
    document.head.appendChild(el("script", { type: "module", src: ROOT + "assets/auth.js" }));
  }

  window.COOLMATHS_SITE = { root: ROOT, tagLabel, tagLink, currentTheme, setTheme, themePreference, openShareDialog, gameSharePayload };

  loadAccount();

  document.addEventListener("DOMContentLoaded", () => {
    buildHeader();
    buildMobileTabBar();
    addSkipLink();
    initGameActions();
    initGameStage();
    loadNativeBridge();
    loadProgress();
    loadAccount();
  });

  registerServiceWorker();
})();
