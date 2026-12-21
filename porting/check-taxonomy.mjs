#!/usr/bin/env node
"use strict";

/*
 * Unit tests for assets/taxonomy.js against the live catalogue and concept graph.
 *
 *   node porting/check-taxonomy.mjs
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = join(dirname(fileURLToPath(import.meta.url)), "..");

const win = {};
new Function("window", readFileSync(join(REPO, "assets", "games.js"), "utf8"))(win);
new Function("window", readFileSync(join(REPO, "assets", "concepts.js"), "utf8"))(win);
new Function("window", readFileSync(join(REPO, "assets", "taxonomy.js"), "utf8"))(win);

const { games } = win.COOLMATHS;
const concepts = win.COOLMATHS_CONCEPTS;
const T = win.COOLMATHS_TAXONOMY;

let failed = false;
function check(label, ok, detail = "") {
  if (ok) console.log(`ok   ${label}`);
  else {
    console.error(`FAIL ${label}${detail ? `: ${detail}` : ""}`);
    failed = true;
  }
}

// 1. Every concept in assets/concepts.js is placed in a named branch (not fallback "more").
const placed = new Set(T.BRANCHES.flatMap((b) => b.topics));
const missing = Object.keys(concepts).filter((c) => !placed.has(c));
const unknown = [...placed].filter((c) => !(c in concepts));
check("every concept in concepts.js is placed in a branch", missing.length === 0, missing.join(", "));
check("no branch lists an unknown concept", unknown.length === 0, unknown.join(", "));

// 2. Primary-topic mode assigns every game exactly once.
const primary = T.buildTaxonomy(games, concepts, { crossList: false });
const seen = new Set();
let dupes = 0;
for (const b of primary.branches) {
  for (const t of b.topics) {
    for (const g of t.games) {
      if (seen.has(g.slug)) dupes++;
      seen.add(g.slug);
    }
  }
}
check("primary mode: every game appears exactly once", seen.size === games.length && dupes === 0, `seen=${seen.size}, total=${games.length}, dupes=${dupes}`);

// 3. DAG-depth assignment splits geometry into specific sub-topics (no giant geometry dump).
const geoTopic = primary.branches.flatMap((b) => b.topics).find((t) => t.slug === "geometry");
const triTopic = primary.branches.flatMap((b) => b.topics).find((t) => t.slug === "triangles");
const cirTopic = primary.branches.flatMap((b) => b.topics).find((t) => t.slug === "circles");
check(
  "DAG depth splits geometry into specific topics",
  (!geoTopic || geoTopic.games.length < 100) && triTopic && triTopic.games.length > 200 && cirTopic && cirTopic.games.length > 200,
  `geo=${geoTopic?.games.length || 0}, tri=${triTopic?.games.length || 0}, cir=${cirTopic?.games.length || 0}`,
);

// 4. Large topics (> SUBGROUP_THRESHOLD) produce difficulty sub-groups whose total equals topic.games.length.
const triGroupSum = triTopic.groups ? triTopic.groups.reduce((s, g) => s + g.games.length, 0) : 0;
check("large topics sub-group cleanly by difficulty", Boolean(triTopic.groups) && triGroupSum === triTopic.games.length, `groups=${triTopic.groups?.length}, sum=${triGroupSum}`);

// 5. Ordering inside every topic is non-decreasing by level.
let orderOk = true;
for (const b of primary.branches) {
  for (const t of b.topics) {
    for (let i = 1; i < t.games.length; i++) {
      if ((t.games[i].level || 2) < (t.games[i - 1].level || 2)) orderOk = false;
    }
  }
}
check("games inside every topic are ordered by difficulty level", orderOk);

// 6. Cross-list mode includes games under every tag (including hiddenTags).
const crossed = T.buildTaxonomy(games, concepts, { crossList: true });
const vpTopic = crossed.branches.flatMap((b) => b.topics).find((t) => t.slug === "vp-vnp");
check("cross-list mode includes hidden-tag games (Horner's Method in VP != VNP)", Boolean(vpTopic && vpTopic.games.some((g) => g.slug === "horner-method")));

// 7. Completion counter works on Track.progress()-shaped records.
const doneCount = T.countCompleted(
  [{ slug: "a" }, { slug: "b" }, { slug: "c" }],
  { a: { completed: 2 }, b: { completed: 0 }, c: { completed: 1 } },
);
check("countCompleted counts only completed > 0", doneCount === 2, String(doneCount));

process.exit(failed ? 1 : 0);
