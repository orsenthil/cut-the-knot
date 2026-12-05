#!/usr/bin/env node
"use strict";

/*
 * Logic test for sperner/sperner-core.js.
 *
 *   node porting/check-sperner.mjs
 *
 * A second transcription of the applet's click is compared with the core over
 * every pixel of the canvas for several positions and over long random runs.
 * The claims of the applet's page and of its Explanation page are tested:
 * Sperner's lemma and the index lemma on every labelling of several
 * triangulations, the segment count on every side up to 14 inner dots, the
 * sphere version on every labelling of the octahedron and icosahedron, and the
 * direction labelling used for Brouwer's theorem (which needs acute base
 * angles, a condition the page leaves out).
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("sperner/sperner-core.js", "SpernerCore");
const clone = (v) => JSON.parse(JSON.stringify(v));

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  equal("the applet's original triangle", s.nodes, [[375, 215, 0], [25, 52, 1], [25, 366, 2]]);
  equal("one triangle, letter A selected", [s.tris, s.letter], [[[0, 1, 2]], 0]);
  equal("the opening line", C.describe(s),
    "Total number of complete triangles is 1. This is a Sperner labelling, so the number is odd.");
  equal("Reset keeps the selected letter", C.start(2).letter, 2);
  equal("only A, B, C can be selected", [C.start(7).letter, C.setLetter(s, 3).letter, C.setLetter(s, 1).letter], [0, 0, 1]);

  const before = JSON.stringify(s);
  const added = C.click(C.setLetter(s, 1), 140, 210);
  equal("a press inside adds a dot with the selected letter", added.state.nodes[3], [140, 210, 1]);
  equal("and cuts that triangle in three", added.state.tris.length, 3);
  check("the position given is not changed", JSON.stringify(s) === before);

  let t = added.state;
  const letters = [];
  for (let i = 0; i < 3; i++) { t = C.click(t, 143, 212).state; letters.push(t.nodes[3][2]); }
  equal("pressing a dot cycles B, C, A, B", letters, [2, 0, 1]);
  equal("a press 7 units off still hits the dot", C.click(added.state, 147, 210).event.type, "cycled");
  equal("a press 8 units off adds a new dot", C.click(added.state, 148, 210).event.type, "added");
  const corner = C.click(s, 375, 215);
  equal("big corners can be relabelled too", [corner.event.type, corner.state.nodes[0][2]], ["cycled", 1]);

  for (const [x, y] of [[0, 0], [399, 429], [200, 40], [24, 200], [390, 215], [-50, 9999], [NaN, 3], [3, Infinity]]) {
    const r = C.click(s, x, y);
    check(`a press at ${x},${y} is refused`, r.event.type === "outside" && r.state === s);
  }
  equal("the applet's refusal", C.MSG_OUTSIDE, "Please point inside the original triangle");
}

/* ----------------------------- 3. the same answers as the applet's own method */

/* java.awt.Polygon.contains, stated another way: a point counts as inside if
   it is strictly inside after a nudge to the right (and a far smaller nudge
   down). Exact in integers. */
function nudged(pts, x, y) {
  const [a, b, c] = pts;
  if ((b[0] - a[0]) * (c[1] - a[1]) === (b[1] - a[1]) * (c[0] - a[0])) return false;
  const signs = [[a, b], [b, c], [c, a]].map(([p, q]) =>
    Math.sign((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])) ||
    Math.sign(p[1] - q[1]) || Math.sign(q[0] - p[0]));
  return signs.every((v) => v === signs[0]);
}

function tooCloseApplet(nodes, i1, i2, i3) {
  const l4 = nodes[i1], l5 = nodes[i2], l6 = nodes[i3];
  const l7 = l5[0] - l4[0], l8 = l5[1] - l4[1];
  const l9 = l7 * (l6[0] - l4[0]) + l8 * (l6[1] - l4[1]);
  const l11 = l9 / (l7 * l7 + l8 * l8);
  const l13 = l4[0] - l6[0] + l7 * l11;
  const l15 = l4[1] - l6[1] + l8 * l11;
  return Math.sqrt(l13 * l13 + l15 * l15) < 2.0;
}

function removeAdjacentApplet(trian, tri, l2, l3) {
  for (const l5 of trian) {
    let l6 = -1;
    for (let k = 0; l6 === -1 && k < 3; k++) if (l5[k] === tri[l2]) l6 = k;
    if (l6 === -1) continue;
    let l7 = -1;
    for (let k = 0; l7 === -1 && k < 3; k++) if (l5[k] === tri[l3]) l7 = k;
    if (l7 === -1) continue;
    if (l5[3 - l6 - l7] !== tri[3 - l2 - l3]) {
      trian.splice(trian.indexOf(l5), 1);
      return l5[3 - l6 - l7];
    }
  }
  return -1;
}

function appletClick(app, x, y) {
  const hit = app.nodes.find((n) => (x - n[0]) * (x - n[0]) + (y - n[1]) * (y - n[1]) < 64);
  if (hit) { hit[2] = (hit[2] + 1) % 3; return "cycled"; }
  const at = app.tris.findIndex((t) => nudged(t.map((i) => app.nodes[i]), x, y));
  if (at === -1) return "outside";
  const old = app.tris[at];
  app.tris.splice(at, 1);
  app.nodes.push([x, y, app.letter]);
  const n = app.nodes.length - 1;
  for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) {
    if (tooCloseApplet(app.nodes, old[i], old[j], n)) {
      const w = removeAdjacentApplet(app.tris, old, i, j);
      if (w === -1) continue;
      app.tris.push([old[i], w, n]);
      app.tris.push([old[j], w, n]);
    } else {
      app.tris.push([old[i], old[j], n]);
    }
  }
  return "added";
}

/* An independent test that triangles tile their outline without overlapping:
   no two outline edges cross, and the triangle areas add up to the area the
   outline encloses. */
const cr = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
function tiles(state) {
  const sd = C.sides(state);
  if (!sd) return false;
  const loop = sd.flatMap((arc) => arc.slice(0, -1));
  const pts = loop.map((i) => state.nodes[i]);
  let shoelace = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    shoelace += p[0] * q[1] - p[1] * q[0];
    for (let j = i + 2; j < pts.length; j++) {
      if (i === 0 && j === pts.length - 1) continue;
      const r = pts[j], s = pts[(j + 1) % pts.length];
      if (cr(p, q, r) * cr(p, q, s) < 0 && cr(r, s, p) * cr(r, s, q) < 0) return false;
    }
  }
  let sum = 0;
  for (const t of state.tris) {
    const a = Math.abs(cr(...t.map((i) => state.nodes[i])));
    if (!a) return false;
    sum += a;
  }
  return sum === Math.abs(shoelace) && new Set(state.tris.flat()).size === state.nodes.length;
}

/** A press, often near an edge, where the applet's special rule applies. */
function press(s, r) {
  if (r() < 0.5) return [Math.floor(r() * 400), Math.floor(r() * 430)];
  const t = s.tris[Math.floor(r() * s.tris.length)];
  const i = Math.floor(r() * 3), u = r();
  const p = s.nodes[t[i]], q = s.nodes[t[(i + 1) % 3]];
  return [Math.round(p[0] + (q[0] - p[0]) * u + r() * 4 - 2), Math.round(p[1] + (q[1] - p[1]) * u + r() * 4 - 2)];
}

const samples = [];
{
  let differ = "", presses = 0, same = 0, repaired = 0, crowded = 0, broken = 0, parity = 0, lemma = 0, spernerSeen = 0;
  const kinds = new Set();
  for (let seed = 1; seed <= 300 && !differ; seed++) {
    const r = rng(seed * 7919);
    let s = C.start();
    for (let k = 0; k < 120; k++) {
      s = C.setLetter(s, Math.floor(r() * 3));
      const [x, y] = press(s, r);
      const app = clone(s);
      const kind = appletClick(app, x, y);
      const at = C.findTriangle(s, x, y);
      const got = C.click(s, x, y);
      presses++;
      kinds.add(`${kind}/${got.event.sides}/${got.event.splits}`);
      if (kind !== "added") {
        if (got.event.type !== kind || JSON.stringify(got.state) !== JSON.stringify(app)) differ = `seed ${seed} step ${k}: ${kind}`;
      } else {
        const raw = C.insert(s, at, x, y, C.closeEdges(s, at, x, y)).state;
        if (JSON.stringify(raw) !== JSON.stringify(app)) differ = `seed ${seed} step ${k}: insert`;
        if (tiles(app)) {
          same++;
          if (JSON.stringify(got.state) !== JSON.stringify(app) || got.event.eased) differ = `seed ${seed} step ${k}: changed a good result`;
        } else if (got.event.type === "crowded") {
          crowded++;
        } else {
          repaired++;
          if (!got.event.eased) differ = `seed ${seed} step ${k}: kept a bad result`;
        }
      }
      s = got.state;
      if (k % 10 === 9 && !tiles(s)) broken++;
      const j = C.judge(s);
      if (j.complete % 2 !== j.doors % 2) parity++;
      if (j.sperner) { spernerSeen++; if (j.complete % 2 !== 1) lemma++; }
    }
    if (!tiles(s)) broken++;
    if (seed <= 12) samples.push(s);
  }
  check("the core presses exactly as the applet does", !differ, differ);
  check("the runs reach every kind of edge case", kinds.size >= 8 && same > 10000 && repaired > 50,
    `${[...kinds].join(" ")} same ${same} repaired ${repaired}`);
  check("the applet itself can make overlapping triangles", repaired + crowded > 0);
  check("the core's triangles always tile the outline", broken === 0, `${broken}`);
  check("complete triangles and AB outline edges have the same parity", parity === 0, `${parity}`);
  check("every Sperner labelling met on the way has an odd count", lemma === 0 && spernerSeen > 100, `${lemma}/${spernerSeen}`);
  console.log(`     ${presses} presses: ${same} new dots as the applet, ${repaired} repaired, ${crowded} refused`);
}

{
  // Uniform presses (what a player does): how often the repair is needed.
  let added = 0, eased = 0, crowded = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const r = rng(seed * 104729);
    let s = C.start();
    for (let k = 0; k < 60; k++) {
      const got = C.click(s, Math.floor(r() * 400), Math.floor(r() * 430));
      s = got.state;
      if (got.event.type === "added") { added++; if (got.event.eased) eased++; }
      if (got.event.type === "crowded") crowded++;
    }
  }
  check("scattered presses rarely need the repair", added > 1000 && eased / added < 0.02 && !crowded, `${eased}/${added} ${crowded}`);
}

{
  // Every pixel: containment and the first triangle found.
  let bad = 0, n = 0;
  const flat = [[10, 10], [20, 20], [30, 30]];
  for (const s of [C.start(), samples[0], samples[1]]) {
    const tris = s === samples[0] || s === samples[1] ? s.tris.slice(0, 40) : s.tris;
    for (const t of tris) {
      const pts = t.map((i) => s.nodes[i]);
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      for (let x = Math.min(...xs) - 2; x <= Math.max(...xs) + 2; x++) {
        for (let y = Math.min(...ys) - 2; y <= Math.max(...ys) + 2; y++) {
          n++;
          if (C.contains(pts, x, y) !== nudged(pts, x, y)) bad++;
        }
      }
    }
  }
  check("containment agrees with Java's half-open rule at every pixel", bad === 0 && n > 100000, `${bad}/${n}`);
  check("a flat triangle contains nothing", [10, 15, 20, 30].every((v) => !C.contains(flat, v, v)));
  let close = 0, m = 0;
  const r = rng(5);
  for (let i = 0; i < 100000; i++) {
    const p = [0, 1, 2].map(() => [Math.floor(r() * 30), Math.floor(r() * 30)]);
    if (p[0][0] === p[1][0] && p[0][1] === p[1][1]) continue;
    m++;
    if (C.tooClose(...p) !== tooCloseApplet(p, 0, 1, 2)) close++;
  }
  check("the 2-unit test agrees with the applet's", close === 0 && m > 90000, `${close}`);
}

/* ------------------------------------------- 2. every case, where it is small */

/** Small triangulations: inner dots, dots on each side, and mixtures. */
function build(points) {
  let s = C.start();
  for (const at of points) {
    const [x, y] = typeof at === "function" ? at(s) : at;
    const got = C.click(s, x, y);
    if (got.event.type !== "added") throw new Error(`no dot at ${x},${y}: ${got.event.type}`);
    s = got.state;
  }
  return s;
}
/** The inside point one unit off the big side from corner a to corner b. */
function onSide(a, b, u) {
  return (s) => {
    const p = s.nodes[a], q = s.nodes[b];
    const x = p[0] + (q[0] - p[0]) * u, y = p[1] + (q[1] - p[1]) * u;
    const got = C.snap(s, Math.round(x), Math.round(y));
    return [got.x, got.y];
  };
}
const shapes = [
  build([[140, 210]]),
  build([onSide(0, 1, 0.5), onSide(1, 2, 0.5), onSide(2, 0, 0.5)]),
  build([[140, 210], [220, 200], [80, 150], [80, 280], onSide(0, 1, 0.3), onSide(0, 1, 0.7), onSide(1, 2, 0.4), onSide(2, 0, 0.6)]),
  build([onSide(0, 1, 0.2), onSide(0, 1, 0.4), onSide(0, 1, 0.6), onSide(0, 1, 0.8), [140, 210], [90, 120], [200, 250]]),
];

{
  let total = 0, sperner = 0, even = 0, index = 0, onlyAB = 0, zero = 0, mismatch = 0;
  for (const shape of shapes) {
    const n = shape.nodes.length;
    const arcs = C.sides(shape);
    // Orient every triangle and every outline edge the same way as the big one.
    const big = Math.sign(cr(shape.nodes[0], shape.nodes[1], shape.nodes[2]));
    const oriented = shape.tris.map((t) => (Math.sign(cr(...t.map((i) => shape.nodes[i]))) === big ? t : [t[0], t[2], t[1]]));
    const loop = arcs.flatMap((arc) => arc.slice(0, -1));
    for (let code = 0; code < 3 ** n; code++) {
      const L = [];
      for (let i = 0, v = code; i < n; i++, v = Math.trunc(v / 3)) L.push(v % 3);
      const s = { nodes: shape.nodes.map((p, i) => [p[0], p[1], L[i]]), tris: shape.tris, letter: 0 };
      total++;
      let content = 0;
      for (const t of oriented) {
        const w = t.map((i) => L[i]).join("");
        if (w === "012" || w === "120" || w === "201") content++;
        else if (w === "021" || w === "210" || w === "102") content--;
      }
      let I = 0;
      loop.forEach((a, k) => {
        const b = loop[(k + 1) % loop.length];
        if (L[a] === 0 && L[b] === 1) I++;
        if (L[a] === 1 && L[b] === 0) I--;
      });
      if (content !== I) index++;
      // The definition, from scratch.
      const distinct = new Set([L[0], L[1], L[2]]).size === 3;
      const good = distinct && arcs.every((arc) => arc.every((i) => L[i] === L[arc[0]] || L[i] === L[arc[arc.length - 1]]));
      const j = C.judge(s);
      if (j.sperner !== good || (distinct && (j.offenders.length === 0) !== good)) mismatch++;
      if (j.complete === 0) zero++;
      if (good) {
        sperner++;
        if (j.complete % 2 !== 1 || Math.abs(I) % 2 !== 1) even++;
        for (const arc of arcs) {
          const ends = [L[arc[0]], L[arc[arc.length - 1]]].sort().join("");
          if (ends === "01") continue;
          for (let k = 1; k < arc.length; k++) if ([L[arc[k - 1]], L[arc[k]]].sort().join("") === "01") onlyAB++;
        }
      }
    }
  }
  check("judge() matches the definition on every labelling", mismatch === 0 && total > 200000, `${mismatch}/${total}`);
  check("lemma: every Sperner labelling has an odd number of complete triangles", even === 0 && sperner > 1000, `${even}/${sperner}`);
  check("index equals content for every labelling", index === 0, `${index}`);
  check("in a Sperner labelling only side AB has AB segments", onlyAB === 0);
  check("without the side rule there can be no complete triangle", zero > 0);
  check("the side shapes really put dots on the sides",
    C.sides(shapes[1]).every((a) => a.length === 3) && C.sides(shapes[3])[0].length === 6);
}

{
  let bad = 0;
  for (let k = 0; k <= 14; k++) {
    for (let code = 0; code < 2 ** k; code++) {
      const word = [0];
      for (let i = 0; i < k; i++) word.push((code >> i) & 1);
      word.push(1);
      let a = 0, b = 0, c = 0;
      for (let i = 1; i < word.length; i++) {
        if (word[i] !== word[i - 1]) b++;
        else if (word[i] === 0) a++;
      }
      for (let i = 1; i <= k; i++) if (word[i] === 0) c++;
      if (2 * a + b !== 2 * c + 1 || b % 2 !== 1) bad++;
    }
  }
  check("on side AB, 2a + b = 2c + 1, so b is odd", bad === 0);
}

{
  const octa = [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]];
  const ico = [[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 5], [0, 5, 1], [1, 6, 2], [2, 7, 3], [3, 8, 4], [4, 9, 5], [5, 10, 1],
    [6, 7, 2], [7, 8, 3], [8, 9, 4], [9, 10, 5], [10, 6, 1], [11, 7, 6], [11, 8, 7], [11, 9, 8], [11, 10, 9], [11, 6, 10]];
  for (const [name, faces, n] of [["octahedron", octa, 6], ["icosahedron", ico, 12]]) {
    const L = new Array(n).fill(0);
    let odd = 0;
    for (let code = 0; code < 3 ** n; code++) {
      for (let i = 0, v = code; i < n; i++, v = Math.trunc(v / 3)) L[i] = v % 3;
      let k = 0;
      for (const f of faces) if (L[f[0]] + L[f[1]] + L[f[2]] === 3 && L[f[0]] !== L[f[1]] && L[f[1]] !== L[f[2]]) k++;
      if (k % 2) odd++;
    }
    check(`sphere (${name}): always an even number of ABC triangles`, odd === 0);
  }
}

{
  // The labelling used for Brouwer's theorem: v = f(P) - P, y upwards.
  const labels = (vx, vy) => (vx > 0 && vy >= 0 ? "A" : vx < 0 && vy >= 0 ? "B" : vx === 0 && vy > 0 ? "AB" : "C");
  /* Are the labels allowed at the corners and on the sides of this triangle,
     whatever point of the triangle each boundary point is sent to? */
  function breaks(T) {
    const names = ["A", "B", "C"], N = 12, targets = [];
    for (let i = 0; i <= N; i++) {
      for (let j = 0; i + j <= N; j++) {
        targets.push([0, 1].map((d) => (i * T[0][d] + j * T[1][d] + (N - i - j) * T[2][d]) / N));
      }
    }
    const found = new Set();
    for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
      for (let k = 0; k <= N; k++) {
        const P = [0, 1].map((d) => (T[a][d] * (N - k) + T[b][d] * k) / N);
        const allowed = k === 0 ? names[a] : k === N ? names[b] : names[a] + names[b];
        for (const Q of targets) {
          const snapZero = (v) => (Math.abs(v) < 1e-9 ? 0 : v);
          const vx = snapZero(Q[0] - P[0]), vy = snapZero(Q[1] - P[1]);
          if (!vx && !vy) continue;
          for (const l of labels(vx, vy)) if (!allowed.includes(l)) found.add(`${l} on ${allowed}`);
        }
      }
    }
    return [...found];
  }
  const r = rng(11);
  let acute = 0;
  for (let i = 0; i < 200; i++) {
    // Base from (0,0) to (12,0), apex strictly above its inside.
    const T = [[0, 0], [12, 0], [1 + Math.floor(r() * 11), 1 + Math.floor(r() * 12)]];
    if (breaks(T).length) acute++;
  }
  check("Brouwer: with both base angles acute the direction labelling is Sperner", acute === 0, `${acute}`);
  check("correction: an obtuse base angle breaks it", breaks([[0, 0], [12, 0], [-12, 12]]).includes("B on CA"));
  check("correction: so does a right base angle, if north is labelled B", breaks([[0, 0], [12, 0], [0, 12]]).includes("B on CA"));
}

/* --------------------------------------------- 4. sides, snapping and limits */

{
  const s = C.start();
  const onGrid = [[0, 1], [2, 0]].map(([a, b]) => {
    const p = s.nodes[a], q = s.nodes[b];
    let n = 0;
    for (let x = 26; x < 375; x++) for (let y = 40; y < 380; y++) if (cr(p, q, [x, y]) === 0) n++;
    return n;
  });
  equal("no whole-number point lies exactly on the two slanted sides", onGrid, [0, 0]);
  const left = C.click(s, 25, 200);
  equal("a press exactly on the left side counts as on it", [left.event.type, left.event.sides], ["added", 1]);
  equal("one unit outside it is refused", C.click(s, 24, 200).event.type, "outside");
  equal("three units inside it makes an ordinary inner dot", C.click(s, 28, 200).event.sides, 0);

  let missed = 0, tried = 0;
  for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
    const p = s.nodes[a], q = s.nodes[b];
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    for (let u = 0.05; u < 0.96; u += 0.01) {
      for (const off of [-6, -3, 0, 3, 6]) {
        const x = p[0] + (q[0] - p[0]) * u - ((q[1] - p[1]) / len) * off;
        const y = p[1] + (q[1] - p[1]) * u + ((q[0] - p[0]) / len) * off;
        const to = C.snap(s, Math.round(x), Math.round(y));
        const got = C.click(s, to.x, to.y);
        tried++;
        if (got.event.type !== "added" || got.event.sides !== 1 || Math.hypot(to.x - x, to.y - y) > 10) missed++;
      }
    }
  }
  check("snapping puts a press near a side onto that side", missed === 0 && tried > 1000, `${missed}/${tried}`);
  equal("snapping leaves inner presses alone", C.snap(s, 140, 210), { x: 140, y: 210, snapped: false });
  equal("and far outside ones", C.snap(s, 300, 40), { x: 300, y: 40, snapped: false });
  equal("and presses on a dot", C.snap(s, 25, 55), { x: 25, y: 55, snapped: false });
  equal("and nonsense", C.snap(s, NaN, 1).snapped, false);

  let bad = 0;
  for (const base of samples) {
    const r = rng(base.nodes.length);
    for (let i = 0; i < 200; i++) {
      const x = Math.floor(r() * 400), y = Math.floor(r() * 430);
      const to = C.snap(base, x, y);
      if (to.snapped && C.click(base, to.x, to.y).event.type !== "added") bad++;
      if (!Number.isInteger(to.x) || !Number.isInteger(to.y)) bad++;
    }
  }
  check("a snapped press in a crowded triangle still adds a dot", bad === 0, `${bad}`);
}

done("sperner");
