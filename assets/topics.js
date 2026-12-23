"use strict";

/*
 * Dense single-page Topic Directory (topics/index.html).
 *
 * Renders all 1,276+ puzzles and demos categorized by mathematical branch and
 * specific topic, ordered by difficulty (Start here -> Next step -> Tricky).
 *
 * Performance:
 *   - Only the ~38 topic headers render on initial paint.
 *   - Each topic's dense link grid is hydrated lazily the first time its
 *     <details> is opened (or when search/filters match it), keeping initial
 *     render fast on both desktop and low-end mobile devices.
 *
 * Loaded with defer after games.js, concepts.js, progress.js and taxonomy.js.
 */

(function () {
  const { games } = window.COOLMATHS;
  const concepts = window.COOLMATHS_CONCEPTS;
  const Taxonomy = window.COOLMATHS_TAXONOMY;
  const { root } = window.COOLMATHS_SITE;

  const searchEl = document.getElementById("topicSearch");
  const levelBtns = [...document.querySelectorAll("#levelFilter button")];
  const kindBtns = [...document.querySelectorAll("#kindFilter button")];
  const crossEl = document.getElementById("crossList");
  const toggleAllEl = document.getElementById("toggleAll");
  const summaryEl = document.getElementById("dirSummary");
  const stripEl = document.getElementById("branchStrip");
  const outlineEl = document.getElementById("outline");
  const dirEl = document.getElementById("directory");

  const labelOf = (slug) => (concepts[slug] && concepts[slug].label) || slug;

  /** Precomputed lower-cased search text per game. */
  const haystack = new Map(
    games.map((g) => {
      const allTags = Taxonomy.conceptsOf(g);
      const text = `${g.title} ${g.blurb} ${allTags.map(labelOf).join(" ")} ${allTags.join(" ")}`.toLowerCase();
      return [g, text];
    }),
  );

  let progress = {};
  let expandedAll = false;
  let topicDataBySlug = new Map();

  /* --------------------------------------------------------------- state */

  function readState() {
    const params = new URLSearchParams(location.search);
    const levelRaw = params.get("level");
    const kindRaw = params.get("kind");
    return {
      query: (params.get("q") || "").trim(),
      level: ["1", "2", "3"].includes(levelRaw) ? Number(levelRaw) : null,
      kind: ["game", "demo"].includes(kindRaw) ? kindRaw : null,
      crossList: params.get("all") === "1",
      hash: decodeURIComponent(location.hash.replace(/^#\/?/, "")).trim().toLowerCase(),
    };
  }

  function writeParam(name, value) {
    const params = new URLSearchParams(location.search);
    if (value) params.set(name, value);
    else params.delete(name);
    const qs = params.toString();
    history.replaceState(null, "", `${location.pathname}${qs ? `?${qs}` : ""}${location.hash}`);
    expandedAll = false;
    render();
  }

  function filterGames({ query, level, kind }) {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return games.filter((g) => {
      if (level && (g.level || 2) !== level) return false;
      if (kind === "demo" && g.kind !== "demo") return false;
      if (kind === "game" && g.kind === "demo") return false;
      if (words.length > 0 && !words.every((w) => haystack.get(g).includes(w))) return false;
      return true;
    });
  }

  /* ------------------------------------------------------------- helpers */

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function buildItemRow(game) {
    const li = document.createElement("li");
    const a = el("a", "item");
    a.href = `${root}games/${game.slug}/index.html`;
    a.title = game.blurb || game.title;

    const lvl = game.level || 2;
    const dot = el("i", `lvl-dot l${lvl}`);
    dot.setAttribute("aria-hidden", "true");
    a.appendChild(dot);

    a.appendChild(el("span", "item-title", game.title));

    if (game.kind === "demo") a.appendChild(el("span", "item-demo", "Demo"));

    if (progress[game.slug] && progress[game.slug].completed > 0) {
      const check = el("span", "item-check", "\u2713");
      check.setAttribute("aria-label", "Completed");
      a.appendChild(check);
    }

    li.appendChild(a);
    return li;
  }

  function buildItemGrid(list) {
    const ul = el("ul", "item-grid");
    const frag = document.createDocumentFragment();
    for (const g of list) frag.appendChild(buildItemRow(g));
    ul.appendChild(frag);
    return ul;
  }

  /** Lazily hydrates a topic's body the first time it is opened. */
  function hydrateTopic(detailsEl) {
    if (detailsEl.dataset.hydrated === "1") return;
    const topic = topicDataBySlug.get(detailsEl.dataset.topic);
    if (!topic) return;
    const body = detailsEl.querySelector(".topic-body");
    body.textContent = "";

    const frag = document.createDocumentFragment();
    if (topic.groups) {
      for (const band of topic.groups) {
        const heading = el("h3", "subgroup-title");
        const dot = el("i", `lvl-dot l${band.level}`);
        dot.setAttribute("aria-hidden", "true");
        heading.append(dot, `${band.label} (${band.games.length})`);
        frag.appendChild(heading);
        frag.appendChild(buildItemGrid(band.games));
      }
    } else {
      frag.appendChild(buildItemGrid(topic.games));
    }
    body.appendChild(frag);
    detailsEl.dataset.hydrated = "1";
  }

  /* ----------------------------------------------------------- rendering */

  function renderOutline(taxonomy, activeHash) {
    outlineEl.textContent = "";
    stripEl.textContent = "";

    const outFrag = document.createDocumentFragment();
    const stripFrag = document.createDocumentFragment();

    for (const branch of taxonomy.branches) {
      // Mobile branch jump pill
      const pill = el("a", "");
      pill.href = `#branch-${branch.id}`;
      pill.append(branch.shortTitle, el("span", "n", String(branch.totalGames)));
      stripFrag.appendChild(pill);

      // Desktop left outline
      outFrag.appendChild(el("div", "outline-branch", branch.shortTitle));
      const ul = document.createElement("ul");
      for (const topic of branch.topics) {
        const li = document.createElement("li");
        const a = el("a", activeHash === topic.slug ? "active" : "");
        a.href = `#${topic.slug}`;
        a.dataset.jumpTopic = topic.slug;
        a.append(el("span", "", topic.label), el("span", "cnt", String(topic.games.length)));
        li.appendChild(a);
        ul.appendChild(li);
      }
      outFrag.appendChild(ul);
    }

    outlineEl.appendChild(outFrag);
    stripEl.appendChild(stripFrag);
  }

  function renderDirectory(taxonomy, state) {
    dirEl.textContent = "";
    topicDataBySlug = new Map();

    if (taxonomy.branches.length === 0) {
      const empty = el("div", "empty-dir", "No puzzles or demos match that filter. ");
      const reset = el("a", "", "Reset filters");
      reset.href = location.pathname;
      empty.appendChild(reset);
      dirEl.appendChild(empty);
      return;
    }

    const isDesktop = window.matchMedia("(min-width: 901px)").matches;
    const isFiltering = Boolean(state.query || state.level || state.kind);
    const autoOpenFiltered = isFiltering && taxonomy.totalTopics <= 12;

    const frag = document.createDocumentFragment();

    for (const branch of taxonomy.branches) {
      const section = el("section", "branch");
      section.id = `branch-${branch.id}`;

      const header = el("div", "branch-header");
      header.append(
        el("h2", "", branch.title),
        el("p", "branch-desc", branch.description),
        el("span", "branch-count", `${branch.totalGames} ${branch.totalGames === 1 ? "item" : "items"}`),
      );
      section.appendChild(header);

      for (const topic of branch.topics) {
        topicDataBySlug.set(topic.slug, topic);

        const details = el("details", "topic");
        details.id = `topic-${topic.slug}`;
        details.dataset.topic = topic.slug;

        const summary = document.createElement("summary");
        summary.appendChild(el("span", "topic-title", topic.label));

        if (topic.prereqs.length > 0) {
          summary.appendChild(el("span", "topic-prereq", `after ${topic.prereqs.map(labelOf).join(", ")}`));
        }

        const meta = el("span", "topic-meta");
        const done = Taxonomy.countCompleted(topic.games, progress);
        if (done > 0) meta.appendChild(el("span", "topic-done", `${done}/${topic.games.length} done`));
        meta.appendChild(el("span", "topic-count", String(topic.games.length)));
        summary.appendChild(meta);

        const body = el("div", "topic-body");
        details.append(summary, body);

        const shouldOpen =
          expandedAll ||
          state.hash === topic.slug ||
          autoOpenFiltered ||
          (!isFiltering && !state.hash && isDesktop && branch.id === "foundations");

        if (shouldOpen) {
          details.open = true;
          hydrateTopic(details);
        }

        details.addEventListener("toggle", () => {
          if (details.open) hydrateTopic(details);
          syncToggleAllLabel();
        });

        section.appendChild(details);
      }

      frag.appendChild(section);
    }

    dirEl.appendChild(frag);
    syncToggleAllLabel();
  }

  function renderSummary(taxonomy, state) {
    const parts = [];
    if (state.level) parts.push(Taxonomy.LEVEL_LABELS[state.level]);
    if (state.kind === "game") parts.push("Puzzles");
    if (state.kind === "demo") parts.push("Demos");
    if (state.query) parts.push(`\u201C${state.query}\u201D`);

    const countText = `${taxonomy.totalGames.toLocaleString()} ${taxonomy.totalGames === 1 ? "item" : "items"} across ${taxonomy.totalTopics} ${taxonomy.totalTopics === 1 ? "topic" : "topics"}`;
    summaryEl.textContent = "";
    if (parts.length > 0) {
      summaryEl.append(el("strong", "", parts.join(" \u00B7 ")), ` \u00B7 ${countText}`);
    } else {
      summaryEl.textContent = countText;
    }
  }

  function syncToggleAllLabel() {
    const all = [...dirEl.querySelectorAll("details.topic")];
    const allOpen = all.length > 0 && all.every((d) => d.open);
    expandedAll = allOpen;
    toggleAllEl.textContent = allOpen ? "Collapse all" : "Expand all";
  }

  function openAndScrollToTopic(slug) {
    const target = document.getElementById(`topic-${slug}`);
    if (!target) return;
    target.open = true;
    hydrateTopic(target);
    target.scrollIntoView({ behavior: "smooth", block: "start" });
    for (const a of outlineEl.querySelectorAll("a[data-jump-topic]")) {
      a.classList.toggle("active", a.dataset.jumpTopic === slug);
    }
    syncToggleAllLabel();
  }

  function render() {
    const state = readState();
    if (searchEl.value !== state.query && document.activeElement !== searchEl) searchEl.value = state.query;
    for (const b of levelBtns) b.setAttribute("aria-pressed", String((Number(b.dataset.level) || null) === state.level));
    for (const b of kindBtns) b.setAttribute("aria-pressed", String((b.dataset.kind || null) === state.kind));
    crossEl.checked = state.crossList;

    const filtered = filterGames(state);
    const taxonomy = Taxonomy.buildTaxonomy(filtered, concepts, { crossList: state.crossList });

    renderSummary(taxonomy, state);
    renderOutline(taxonomy, state.hash);
    renderDirectory(taxonomy, state);
  }

  /* -------------------------------------------------------------- events */

  let typing = null;
  searchEl.addEventListener("input", () => {
    clearTimeout(typing);
    typing = setTimeout(() => writeParam("q", searchEl.value.trim()), 120);
  });

  for (const b of levelBtns) {
    b.addEventListener("click", () => writeParam("level", b.dataset.level));
  }
  for (const b of kindBtns) {
    b.addEventListener("click", () => writeParam("kind", b.dataset.kind));
  }
  crossEl.addEventListener("change", () => writeParam("all", crossEl.checked ? "1" : ""));

  toggleAllEl.addEventListener("click", () => {
    const all = [...dirEl.querySelectorAll("details.topic")];
    const nextOpen = !expandedAll;
    for (const d of all) {
      d.open = nextOpen;
      if (nextOpen) hydrateTopic(d);
    }
    syncToggleAllLabel();
  });

  outlineEl.addEventListener("click", (e) => {
    const a = e.target.closest("a[data-jump-topic]");
    if (!a) return;
    e.preventDefault();
    const slug = a.dataset.jumpTopic;
    history.replaceState(null, "", `${location.pathname}${location.search}#${slug}`);
    openAndScrollToTopic(slug);
  });

  window.addEventListener("hashchange", () => {
    const slug = readState().hash;
    if (slug) openAndScrollToTopic(slug);
  });
  window.addEventListener("popstate", render);

  // Keyboard shortcut: "/" focuses filter, Escape clears it.
  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      e.preventDefault();
      searchEl.focus();
      searchEl.select();
    } else if (e.key === "Escape" && document.activeElement === searchEl && searchEl.value) {
      searchEl.value = "";
      writeParam("q", "");
    }
  });

  render();

  const initialHash = readState().hash;
  if (initialHash) openAndScrollToTopic(initialHash);

  async function loadProgress() {
    if (!window.Track) return;
    try {
      progress = (await window.Track.progress()) || {};
      render();
    } catch (err) {
      // keep rendering without completion marks
    }
  }
  window.addEventListener("progresschange", loadProgress);
  loadProgress();
})();
