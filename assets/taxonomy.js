"use strict";

/*
 * Taxonomy: organizes the catalogue into ordered mathematical branches and
 * specific topics for dense, single-page exploration and study.
 *
 * Pure logic with no DOM dependencies so it runs identically in the browser
 * and in Node tests (porting/check-taxonomy.mjs).
 *
 * Key ideas:
 *   - Every concept in COOLMATHS_CONCEPTS belongs to one of 5 subject branches,
 *     ordered from foundations to advanced frontiers.
 *   - By default, each game is placed once under its most-specific tag using
 *     the prerequisite graph's depth (e.g. "triangles" is deeper than
 *     "geometry", so a triangle puzzle appears under Triangles rather than a
 *     giant Geometry bucket). Callers can also enable cross-listing to see a
 *     game under every concept it illustrates.
 *   - Within each topic, games are ordered for learning: level 1 ("Start
 *     here") -> level 2 ("Next step") -> level 3 ("Tricky"), puzzles before
 *     exploratory demos, then catalogue order and title.
 */

window.COOLMATHS_TAXONOMY = (() => {
  const LEVEL_LABELS = {
    1: "Start here",
    2: "Next step",
    3: "Tricky",
  };

  /** Large topics split into difficulty sub-groups for fast scanning. */
  const SUBGROUP_THRESHOLD = 60;

  /**
   * Ordered mathematical branches. Concepts within each branch follow a
   * gentle prerequisite progression. Any concept added to COOLMATHS_CONCEPTS
   * later that is not listed here falls into a trailing "More Topics" branch
   * so nothing is ever hidden.
   */
  const BRANCHES = [
    {
      id: "foundations",
      title: "Foundations & Logic",
      shortTitle: "Foundations",
      description: "Arithmetic, counting, place value, fractions, and logical deduction.",
      topics: ["arithmetic", "mental-math", "place-value", "fractions", "counting", "logic"],
    },
    {
      id: "strategy",
      title: "Games, Strategy & Discrete Math",
      shortTitle: "Strategy",
      description: "Winning strategies, parity, invariants, permutations, algorithms, and graphs.",
      topics: ["game-strategy", "parity", "invariants", "permutations", "algorithms", "graph-theory"],
    },
    {
      id: "number-algebra",
      title: "Number Theory & Algebra",
      shortTitle: "Number & Algebra",
      description: "Divisibility, primes, cryptography, algebra, sequences, series, and induction.",
      topics: ["divisibility", "number-theory", "rsa", "algebra", "sequences", "series", "induction"],
    },
    {
      id: "geometry",
      title: "Geometry & Visual Proof",
      shortTitle: "Geometry",
      description: "Coordinates, area, triangles, circles, constructions, curves, and visual paradoxes.",
      topics: ["coordinates", "area", "geometry", "triangles", "circles", "constructions", "curves", "paradoxes"],
    },
    {
      id: "frontiers",
      title: "Probability, Analysis & Frontiers",
      shortTitle: "Frontiers",
      description: "Probability, limits, differential equations, physics, and modern mathematical problems.",
      topics: [
        "probability",
        "limits",
        "differential-equations",
        "physics",
        "fluid-dynamics",
        "complex-analysis",
        "black-scholes",
        "riemann-hypothesis",
        "unit-distance",
        "vp-vnp",
        "lattice-crypto",
      ],
    },
  ];

  /** Computes the DAG depth of every concept (roots have depth 0). */
  function conceptDepths(concepts) {
    const memo = Object.create(null);
    const visiting = new Set();

    function depth(slug) {
      if (slug in memo) return memo[slug];
      const def = concepts[slug];
      if (!def || !Array.isArray(def.prereqs) || def.prereqs.length === 0) {
        memo[slug] = 0;
        return 0;
      }
      if (visiting.has(slug)) return 0; // guard against malformed cyclic input
      visiting.add(slug);
      let maxPrereq = -1;
      for (const p of def.prereqs) {
        const d = depth(p);
        if (d > maxPrereq) maxPrereq = d;
      }
      visiting.delete(slug);
      memo[slug] = maxPrereq + 1;
      return memo[slug];
    }

    for (const slug of Object.keys(concepts || {})) depth(slug);
    return memo;
  }

  /** All concepts a game illustrates (visible tags plus any hiddenTags). */
  function conceptsOf(game) {
    const tags = Array.isArray(game.tags) ? game.tags : [];
    const hidden = Array.isArray(game.hiddenTags) ? game.hiddenTags : [];
    if (hidden.length === 0) return tags;
    const seen = new Set(tags);
    const out = tags.slice();
    for (const t of hidden) {
      if (!seen.has(t)) {
        seen.add(t);
        out.push(t);
      }
    }
    return out;
  }

  /**
   * Assigns a game to its single most-specific topic (highest DAG depth among
   * its visible tags, preserving tag order on ties).
   */
  function primaryTopicOf(game, concepts, depths) {
    const d = depths || conceptDepths(concepts || {});
    const tags = Array.isArray(game.tags) && game.tags.length > 0 ? game.tags : conceptsOf(game);
    if (tags.length === 0) return null;
    let best = tags[0];
    let bestDepth = d[best] ?? -1;
    for (let i = 1; i < tags.length; i++) {
      const candidate = tags[i];
      const candDepth = d[candidate] ?? -1;
      if (candDepth > bestDepth) {
        best = candidate;
        bestDepth = candDepth;
      }
    }
    return best;
  }

  /** Learning order inside a topic: level -> puzzle before demo -> order -> title. */
  function compareGames(a, b) {
    const la = a.level || 2;
    const lb = b.level || 2;
    if (la !== lb) return la - lb;
    const da = a.kind === "demo" ? 1 : 0;
    const db = b.kind === "demo" ? 1 : 0;
    if (da !== db) return da - db;
    const oa = Number.isFinite(a.order) ? a.order : Number.MAX_SAFE_INTEGER;
    const ob = Number.isFinite(b.order) ? b.order : Number.MAX_SAFE_INTEGER;
    if (oa !== ob) return oa - ob;
    return String(a.title || "").localeCompare(String(b.title || ""), undefined, { sensitivity: "base" });
  }

  /** Splits a large sorted list into difficulty bands; returns null for compact topics. */
  function subGroupsOf(sortedGames) {
    if (sortedGames.length <= SUBGROUP_THRESHOLD) return null;
    const bands = [];
    for (const level of [1, 2, 3]) {
      const list = sortedGames.filter((g) => (g.level || 2) === level);
      if (list.length > 0) bands.push({ level, label: LEVEL_LABELS[level], games: list });
    }
    return bands.length > 1 ? bands : null;
  }

  /**
   * Builds the full branch -> topic -> ordered games tree.
   *
   * @param {Array} games      COOLMATHS.games (or a filtered subset)
   * @param {Object} concepts  COOLMATHS_CONCEPTS
   * @param {Object} [options] { crossList?: boolean, includeEmpty?: boolean }
   */
  function buildTaxonomy(games, concepts, options = {}) {
    const crossList = Boolean(options.crossList);
    const includeEmpty = Boolean(options.includeEmpty);
    const depths = conceptDepths(concepts || {});

    const buckets = Object.create(null);
    for (const slug of Object.keys(concepts || {})) buckets[slug] = [];

    for (const g of games || []) {
      if (crossList) {
        for (const t of conceptsOf(g)) {
          if (!buckets[t]) buckets[t] = [];
          buckets[t].push(g);
        }
      } else {
        const primary = primaryTopicOf(g, concepts, depths);
        if (primary) {
          if (!buckets[primary]) buckets[primary] = [];
          buckets[primary].push(g);
        }
      }
    }

    const placed = new Set();
    const branchSpecs = BRANCHES.map((b) => ({ ...b, topics: b.topics.slice() }));
    for (const b of branchSpecs) {
      for (const t of b.topics) placed.add(t);
    }
    const unplaced = Object.keys(buckets).filter((t) => !placed.has(t)).sort();
    if (unplaced.length > 0) {
      branchSpecs.push({
        id: "more",
        title: "More Topics",
        shortTitle: "More",
        description: "Additional mathematical topics.",
        topics: unplaced,
      });
    }

    const branches = [];
    let totalTopics = 0;

    for (const spec of branchSpecs) {
      const topics = [];
      const uniqueSlugs = new Set();

      for (const slug of spec.topics) {
        const list = (buckets[slug] || []).slice().sort(compareGames);
        if (!includeEmpty && list.length === 0) continue;
        const def = (concepts && concepts[slug]) || {};
        for (const g of list) uniqueSlugs.add(g.slug);
        topics.push({
          slug,
          label: def.label || slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
          prereqs: Array.isArray(def.prereqs) ? def.prereqs.slice() : [],
          depth: depths[slug] ?? 0,
          branchId: spec.id,
          games: list,
          groups: subGroupsOf(list),
        });
      }

      if (!includeEmpty && topics.length === 0) continue;
      totalTopics += topics.length;
      branches.push({
        id: spec.id,
        title: spec.title,
        shortTitle: spec.shortTitle,
        description: spec.description,
        totalGames: uniqueSlugs.size,
        topics,
      });
    }

    return {
      branches,
      totalGames: (games || []).length,
      totalTopics,
    };
  }

  /** Factual count of completed games in a list given Track.progress(). */
  function countCompleted(gamesList, progress) {
    if (!progress) return 0;
    let done = 0;
    for (const g of gamesList) {
      if (progress[g.slug] && progress[g.slug].completed > 0) done++;
    }
    return done;
  }

  return {
    BRANCHES,
    LEVEL_LABELS,
    SUBGROUP_THRESHOLD,
    conceptDepths,
    conceptsOf,
    primaryTopicOf,
    compareGames,
    buildTaxonomy,
    countCompleted,
  };
})();
