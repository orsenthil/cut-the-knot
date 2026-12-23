"use strict";

/*
 * Native Capacitor bridge (loaded by site.js only when window.Capacitor exists).
 *
 * Adds platform classes (html.is-native, html.platform-ios, html.platform-android),
 * syncs the native Status Bar with the active light/dark theme, handles the
 * Android hardware Back button cleanly, and exposes subtle haptics + native share.
 *
 * Complete no-op on regular web browsers.
 */

(function () {
  const Cap = window.Capacitor;
  if (!Cap || typeof Cap.isNativePlatform !== "function" || !Cap.isNativePlatform()) {
    window.COOLMATHS_NATIVE = {
      isNative: false,
      platform: "web",
      haptic: () => {},
      share: () => Promise.resolve(false),
    };
    return;
  }

  const platform = typeof Cap.getPlatform === "function" ? Cap.getPlatform() : "web";
  const plugins = Cap.Plugins || {};
  const rootEl = document.documentElement;

  rootEl.classList.add("is-native");
  if (platform === "ios") rootEl.classList.add("platform-ios");
  if (platform === "android") rootEl.classList.add("platform-android");

  /* ---- Status bar theme sync ---- */
  function syncStatusBar() {
    const StatusBar = plugins.StatusBar;
    if (!StatusBar) return;
    const isDark = window.COOLMATHS_SITE && window.COOLMATHS_SITE.currentTheme() === "dark";
    try {
      // Capacitor StatusBar Style: DARK = light text for dark bg; LIGHT = dark text for light bg.
      StatusBar.setStyle({ style: isDark ? "DARK" : "LIGHT" }).catch(() => {});
      if (platform === "android" && typeof StatusBar.setBackgroundColor === "function") {
        StatusBar.setBackgroundColor({ color: isDark ? "#0d1015" : "#ffffff" }).catch(() => {});
      }
    } catch (e) {
      // ignore if plugin unavailable
    }
  }

  window.addEventListener("themechange", syncStatusBar);
  syncStatusBar();

  /* ---- Subtle tactile haptics ---- */
  function haptic(kind) {
    const Haptics = plugins.Haptics;
    if (!Haptics) return;
    try {
      if (kind === "success") {
        Haptics.notification({ type: "SUCCESS" }).catch(() => {});
      } else if (kind === "error") {
        Haptics.notification({ type: "ERROR" }).catch(() => {});
      } else {
        Haptics.impact({ style: "LIGHT" }).catch(() => {});
      }
    } catch (e) {
      // ignore
    }
  }

  // Subtle haptic on primary button taps and round completion.
  document.addEventListener(
    "click",
    (e) => {
      if (e.target && e.target.closest && e.target.closest("button.primary, .play-cta")) {
        haptic("light");
      }
    },
    { passive: true },
  );

  const statusEl = document.getElementById("status");
  if (statusEl) {
    let lastWon = false;
    new MutationObserver(() => {
      const won = statusEl.classList.contains("win");
      if (won && !lastWon) haptic("success");
      lastWon = won;
    }).observe(statusEl, { attributes: true, attributeFilter: ["class"] });
  }

  /* ---- Native share sheet ---- */
  async function share({ title, text, url, dialogTitle }) {
    const Share = plugins.Share;
    if (!Share || typeof Share.share !== "function") return false;
    try {
      await Share.share({
        title: title || document.title,
        text: text || "",
        url: url || location.href,
        dialogTitle: dialogTitle || "Share",
      });
      return true;
    } catch (e) {
      return false;
    }
  }

  /* ---- Universal Links / App Links deep-link routing ---- */
  if (plugins.App && typeof plugins.App.addListener === "function") {
    plugins.App.addListener("appUrlOpen", ({ url }) => {
      if (!url) return;
      try {
        const parsed = new URL(url);
        if (!/^(www\.)?coolmaths\.ai$/i.test(parsed.hostname)) return;
        const cleanPath = parsed.pathname.replace(/^\/+|\/+$/g, "");
        const root = window.COOLMATHS_SITE ? window.COOLMATHS_SITE.root : "/";
        const topDirs = new Set(["games", "topics", "latest", "profile", "privacy", "signin", "about", "ai-tutor"]);
        const first = cleanPath.split("/")[0];
        const target = !cleanPath
          ? `${root}index.html${parsed.search}${parsed.hash}`
          : cleanPath.endsWith(".html")
            ? `${root}${topDirs.has(first) ? cleanPath : `games/${cleanPath}`}${parsed.search}${parsed.hash}`
            : `${root}${topDirs.has(first) ? cleanPath : `games/${cleanPath}`}/index.html${parsed.search}${parsed.hash}`;
        location.href = target;
      } catch (e) {
        // ignore malformed deep links
      }
    });
  }

  /* ---- Android hardware Back button ---- */
  if (platform === "android" && plugins.App && typeof plugins.App.addListener === "function") {
    plugins.App.addListener("backButton", ({ canGoBack }) => {
      if (document.documentElement.classList.contains("stage-focus")) {
        document.documentElement.classList.remove("stage-focus");
        return;
      }
      if (canGoBack || history.length > 1) {
        history.back();
      } else if (document.body.dataset.game) {
        location.href = (window.COOLMATHS_SITE ? window.COOLMATHS_SITE.root : "../") + "topics/index.html";
      } else if (typeof plugins.App.exitApp === "function") {
        plugins.App.exitApp();
      }
    });
  }

  window.COOLMATHS_NATIVE = {
    isNative: true,
    platform,
    haptic,
    share,
  };
})();
