"use strict";

/*
 * The home page:
 *
 *   - By default, showcases ONE dynamic featured puzzle ("Play now" +
 *     "Another puzzle") so a visitor is invited straight into doing maths
 *     rather than confronting a wall of 1,276 cards.
 *   - Returning players with history see their next recommended unplayed
 *     puzzle first; new visitors (or clicks on "Another puzzle") cycle
 *     dynamically through curated, immediately playable games.
 *   - Arriving with a #tag, ?q=, ?level=, or clicking "Search all games"
 *     switches seamlessly into the full filterable catalogue (still built
 *     for 1,200+ games with PAGE = 48 pagination).
 *
 * Loaded with defer, after games.js, concepts.js, recommend.js and
 * progress.js.
 */

(function () {
  const PAGE = 48;
  const TAGS_SHOWN = 14;
  const DEFER_AFTER = 12;

  const CURATED_SLUGS = [
    "hex7",
    "coins",
    "hanoi",
    "hourglass",
    "dawsons-kayles",
    "full-house",
    "four-knights",
    "rfwh",
    "kayles",
    "tactix",
    "sliders",
    "seesaw",
    "shuttle-puzzle",
    "vanishing-digit",
    "silver-dollar",
    "skyscrapers",
    "prime-padlock",
    "maths-quiz",
    "ducci",
  ];

  const { games, tags } = window.COOLMATHS;
  const { tagLabel } = window.COOLMATHS_SITE;

  const spotlightWrap = document.getElementById("spotlightWrap");
  const spotlightEl = document.getElementById("spotlight");
  const spotArtLink = document.getElementById("spotArtLink");
  const spotImg = document.getElementById("spotImg");
  const spotEyebrow = document.getElementById("spotEyebrow");
  const spotTitle = document.getElementById("spotTitle");
  const spotBlurb = document.getElementById("spotBlurb");
  const spotTags = document.getElementById("spotTags");
  const spotPlay = document.getElementById("spotPlay");
  const shuffleBtn = document.getElementById("shuffleBtn");
  const spotTopicsLink = document.getElementById("spotTopicsLink");

  const catalogueEl = document.getElementById("catalogue");
  const filtersEl = document.getElementById("filters");
  const headingEl = document.getElementById("heading");
  const gridEl = document.getElementById("grid");
  const moreEl = document.getElementById("more");
  const searchEl = document.getElementById("q");
  const levelButtons = [...document.querySelectorAll("#levels button")];

  const bySlug = new Map(games.map((g) => [g.slug, g]));
  const conceptsOf = (g) => (g.hiddenTags ? g.tags.concat(g.hiddenTags) : g.tags);
  const haystack = new Map(
    games.map((g) => [g, `${g.title} ${g.blurb} ${conceptsOf(g).map(tagLabel).join(" ")} ${conceptsOf(g).join(" ")}`.toLowerCase()]),
  );
  const countFor = (tag) => games.filter((g) => conceptsOf(g).includes(tag)).length;
  const tagsByUse = Object.keys(tags)
    .filter((t) => countFor(t) > 0)
    .sort((a, b) => countFor(b) - countFor(a) || tagLabel(a).localeCompare(tagLabel(b)));

  // Pool for the dynamic spotlight: curated classics + introductory puzzles.
  const spotlightPool = (() => {
    const seen = new Set();
    const out = [];
    for (const s of CURATED_SLUGS) {
      const g = bySlug.get(s);
      if (g && !seen.has(g.slug)) {
        seen.add(g.slug);
        out.push(g);
      }
    }
    for (const g of games) {
      if (g.level === 1 && g.kind !== "demo" && !seen.has(g.slug)) {
        seen.add(g.slug);
        out.push(g);
      }
    }
    return out.length ? out : games.slice(0, 24);
  })();

  let shown = PAGE;
  let allTags = false;
  let completedSlugs = new Set();
  let currentSpotlight = null;
  let progressLoaded = false;
  const recentSlugs = [];

  if (spotTopicsLink) {
    spotTopicsLink.textContent = `Browse all ${games.length.toLocaleString()} games \u2192`;
  }

  /* ------------------------------------------------------------- helpers */

  function node(tag, className, text) {
    const n = document.createElement(tag);
    if (className) n.className = className;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function choice() {
    const params = new URLSearchParams(location.search);
    return {
      tag: decodeURIComponent(location.hash.replace(/^#\/?/, "")).trim().toLowerCase(),
      query: (params.get("q") || "").trim(),
      level: ["1", "2", "3"].includes(params.get("level")) ? Number(params.get("level")) : null,
      all: params.get("all") === "1",
    };
  }

  function isCatalogueMode(picked) {
    return Boolean(picked.tag || picked.query || picked.level || picked.all);
  }

  /* ----------------------------------------------------------- spotlight */

  function pickRandomGame() {
    const unplayed = spotlightPool.filter((g) => !completedSlugs.has(g.slug) && !recentSlugs.includes(g.slug));
    const candidates = unplayed.length
      ? unplayed
      : spotlightPool.filter((g) => !recentSlugs.includes(g.slug));
    const pool = candidates.length ? candidates : spotlightPool;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    recentSlugs.push(picked.slug);
    if (recentSlugs.length > Math.min(8, Math.floor(spotlightPool.length / 2))) recentSlugs.shift();
    return picked;
  }

  function renderSpotlight(game, eyebrowText, animate) {
    if (!game) return;
    currentSpotlight = game;
    const href = `games/${game.slug}/index.html`;

    const apply = () => {
      spotArtLink.href = href;
      spotImg.src = `games/${game.slug}/thumb.svg`;
      spotEyebrow.textContent = eyebrowText || (game.tags && game.tags[0] ? tagLabel(game.tags[0]) : "Featured puzzle");
      spotTitle.textContent = game.title;
      spotTitle.href = href;
      spotBlurb.textContent = game.blurb;
      spotPlay.href = href;
      spotPlay.textContent = game.kind === "demo" ? "Explore now \u2192" : "Play now \u2192";

      spotTags.textContent = "";
      for (const t of game.tags || []) {
        const a = node("a", "tag", tagLabel(t));
        a.href = "#" + t;
        spotTags.appendChild(a);
      }
      spotlightEl.classList.remove("pending");
    };

    if (animate) {
      spotlightEl.classList.add("swapping");
      setTimeout(() => {
        apply();
        spotlightEl.classList.remove("swapping");
      }, 120);
    } else {
      apply();
    }
  }

  /* ----------------------------------------------------------- catalogue */

  function setParam(name, value) {
    const params = new URLSearchParams(location.search);
    if (value) params.set(name, value);
    else params.delete(name);
    const search = params.toString();
    history.replaceState(null, "", `${location.pathname}${search ? `?${search}` : ""}${location.hash}`);
    shown = PAGE;
    render();
  }

  function matching({ tag, query, level }) {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return games.filter(
      (g) =>
        (!tag || conceptsOf(g).includes(tag)) &&
        (!level || g.level === level) &&
        words.every((word) => haystack.get(g).includes(word)),
    );
  }

  function renderFilters(active) {
    filtersEl.textContent = "";
    const all = node("a", "", "All ideas");
    all.href = "?all=1";
    all.setAttribute("aria-current", String(!active));
    filtersEl.appendChild(all);

    const visible = allTags ? tagsByUse : tagsByUse.slice(0, TAGS_SHOWN);
    if (active && tagsByUse.includes(active) && !visible.includes(active)) visible.push(active);
    for (const t of visible) {
      const a = node("a");
      a.href = "#" + t;
      a.append(tagLabel(t), node("span", "count", String(countFor(t))));
      a.setAttribute("aria-current", String(active === t));
      filtersEl.appendChild(a);
    }

    if (tagsByUse.length > TAGS_SHOWN) {
      const toggle = node("button", "", allTags ? "Fewer ideas" : `All ${tagsByUse.length} ideas`);
      toggle.type = "button";
      toggle.setAttribute("aria-expanded", String(allTags));
      toggle.addEventListener("click", () => {
        allTags = !allTags;
        renderFilters(choice().tag);
        filtersEl.querySelector("button").focus();
      });
      filtersEl.appendChild(toggle);
    }
  }

  function card(game, index) {
    const li = node("li", index >= DEFER_AFTER ? "later" : "");
    const article = node("article", "card");

    const img = node("img");
    img.src = `games/${game.slug}/thumb.svg`;
    img.alt = "";
    img.width = 320;
    img.height = 200;
    img.decoding = "async";
    if (index >= 4) img.loading = "lazy";

    const h2 = node("h2");
    const link = node("a", "card-link", game.title);
    link.href = `games/${game.slug}/index.html`;
    h2.appendChild(link);

    const footer = node("footer");
    if (completedSlugs.has(game.slug)) footer.appendChild(node("span", "badge done", "\u2713 Done"));
    if (game.level === 1) footer.appendChild(node("span", "badge start", "Start here"));
    if (game.level === 3) footer.appendChild(node("span", "badge", "Tricky"));
    if (game.kind === "demo") footer.appendChild(node("span", "badge", "Explore"));
    for (const t of game.tags) {
      const a = node("a", "tag", tagLabel(t));
      a.href = "#" + t;
      footer.appendChild(a);
    }

    article.append(img, h2, node("p", "", game.blurb), footer);
    li.appendChild(article);
    return li;
  }

  function describe(count, { tag, query, level }) {
    const parts = [];
    if (tag) parts.push(tagLabel(tag));
    if (level) parts.push(levelButtons.find((b) => Number(b.dataset.level) === level).textContent);
    if (query) parts.push(`\u201C${query}\u201D`);
    const label = `${count} ${count === 1 ? "game" : "games"}`;
    headingEl.textContent = "";
    if (parts.length === 0) {
      headingEl.textContent = label;
    } else {
      headingEl.append(node("strong", "", parts.join(" \u00B7 ")), ` \u00B7 ${label}`);
    }
  }

  function render() {
    const picked = choice();
    const showCat = isCatalogueMode(picked);

    spotlightWrap.hidden = showCat;
    catalogueEl.hidden = !showCat;

    if (!showCat) {
      if (!currentSpotlight && progressLoaded) renderSpotlight(pickRandomGame(), null, false);
      return;
    }

    const list = matching(picked);
    renderFilters(picked.tag);
    if (searchEl.value !== picked.query && document.activeElement !== searchEl) searchEl.value = picked.query;
    for (const b of levelButtons) b.setAttribute("aria-pressed", String((Number(b.dataset.level) || null) === picked.level));
    describe(list.length, picked);

    gridEl.textContent = "";
    if (list.length === 0) {
      const empty = node("li", "empty", "No games match that yet. ");
      const reset = node("a", "", "See all games");
      reset.href = `${location.pathname}?all=1`;
      empty.appendChild(reset);
      gridEl.appendChild(empty);
    } else {
      const fragment = document.createDocumentFragment();
      list.slice(0, shown).forEach((g, i) => fragment.appendChild(card(g, i)));
      gridEl.appendChild(fragment);
    }

    const left = list.length - shown;
    moreEl.hidden = left <= 0;
    if (left > 0) moreEl.textContent = `Show ${Math.min(PAGE, left)} more games`;
  }

  /* --------------------------------------------------------------- events */

  shuffleBtn.addEventListener("click", () => {
    renderSpotlight(pickRandomGame(), null, true);
  });

  let typing = null;
  searchEl.addEventListener("input", () => {
    clearTimeout(typing);
    typing = setTimeout(() => setParam("q", searchEl.value.trim()), 150);
  });
  for (const b of levelButtons) b.addEventListener("click", () => setParam("level", b.dataset.level));

  moreEl.addEventListener("click", () => {
    const first = shown;
    shown += PAGE;
    render();
    const next = gridEl.children[first];
    if (next) next.querySelector("a.card-link").focus();
  });

  window.addEventListener("hashchange", () => {
    shown = PAGE;
    render();
    if (choice().tag) filtersEl.scrollIntoView({ block: "nearest", behavior: "smooth" });
  });
  window.addEventListener("popstate", render);

  searchEl.value = choice().query;
  render();

  /* --------------------------------------- personalize with player's record */

  async function suggestNext() {
    const line = document.getElementById("forYou");
    let progress = {};
    try {
      progress = (await Track.progress()) || {};
    } catch (e) {
      // fall back to guest pick
    }
    const nextDone = new Set(Object.entries(progress).filter(([, d]) => d && d.completed > 0).map(([s]) => s));
    const changed = nextDone.size !== completedSlugs.size || [...nextDone].some((s) => !completedSlugs.has(s));
    completedSlugs = nextDone;

    const [pick] = Object.keys(progress).length ? Recommend.next(progress, games, window.COOLMATHS_CONCEPTS, 1) : [];
    line.textContent = "";
    line.hidden = !pick;
    if (pick) {
      const link = node("a", "", pick.game.title);
      link.href = `games/${pick.game.slug}/index.html`;
      const profile = node("a", "", "Your profile");
      profile.href = "profile/index.html";
      line.append("Next for you: ", link, `. ${Recommend.explain(pick, tagLabel)} `, profile);
    }

    progressLoaded = true;
    // Render the spotlight exactly once on initial load; never auto-swap it
    // later when background progress/account sync finishes.
    if (!currentSpotlight && !isCatalogueMode(choice())) {
      if (pick) {
        recentSlugs.push(pick.game.slug);
        renderSpotlight(pick.game, "Next for you", false);
      } else {
        renderSpotlight(pickRandomGame(), null, false);
      }
    }

    if (changed && isCatalogueMode(choice())) render();
  }

  window.addEventListener("progresschange", suggestNext);
  suggestNext();
})();
