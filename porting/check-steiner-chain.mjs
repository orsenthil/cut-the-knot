#!/usr/bin/env node
"use strict";

/*
 * Logic test for steiner-chain/steiner-chain-core.js.
 *
 *   node porting/check-steiner-chain.mjs
 *
 * 1. A second transcription of the applet's ApolloniusCircle and update loop,
 *    straight from the bytecode, against the core on tens of thousands of
 *    pictures. Every difference must be one of the three documented changes.
 * 2. The page's claims (closing or not, any starting point, inversion), on
 *    concentric and off-centre pairs of circles.
 * 3. Degenerate pictures, the status line and the position.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("steiner-chain/steiner-chain-core.js", "SteinerChainCore");
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

/* ------------------------------------------------ the applet, a second time */

function appletSet(c0, c1, c2) {
  const F = {};
  F.Ci = [c0, c1, c2];
  F.A1 = 2 * (c1.x - c0.x); F.A2 = 2 * (c2.x - c0.x);
  F.B1 = 2 * (c1.y - c0.y); F.B2 = 2 * (c2.y - c0.y);
  const cinfo = (c) => c.x * c.x + c.y * c.y - c.r * c.r;
  F.o = cinfo(c0); F.D1 = F.o - cinfo(c1); F.D2 = F.o - cinfo(c2);
  F.K = F.A1 * F.B2 - F.A2 * F.B1;
  F.G = (F.B1 * F.D2 - F.B2 * F.D1) / F.K;
  F.I = -(F.A1 * F.D2 - F.A2 * F.D1) / F.K;
  return F;
}

function appletCompute(F, i0, i1, i2) {
  if (Math.abs(F.K) < 0.01) return null; // TreatZeroDeterminant: always null
  const [a, b, c] = F.Ci;
  const l3 = 2 * (i0 * a.r - i1 * b.r);
  const l5 = 2 * (i0 * a.r - i2 * c.r);
  const l7 = (F.B1 * l5 - F.B2 * l3) / F.K;
  const l9 = -(F.A1 * l5 - F.A2 * l3) / F.K;
  const l11 = l7 * l7 + l9 * l9 - 1;
  if (Math.abs(l11) < 0.001) return null;
  const l13 = 2 * (l7 * F.G + l9 * F.I - l7 * a.x - l9 * a.y + i0 * a.r);
  const l15 = F.G * F.G + F.I * F.I - 2 * F.G * a.x - 2 * F.I * a.y + F.o;
  let l17 = l13 * l13 - 4 * l11 * l15;
  if (l17 < 0) return null;
  l17 = Math.sqrt(l17);
  const out = [];
  for (const sign of [1, -1]) {
    const l19 = (-l13 + sign * l17) / 2 / l11;
    const l21 = l19 < 0 ? -l19 : l19;
    out.push({ x: l7 * l19 + F.G, y: l9 * l19 + F.I, r: l21 });
  }
  return out;
}

/** update(): the circles drawn, IsClosed, and whether the loop would not end. */
function appletUpdate(a, b, p, cap = 700) {
  const used = [];
  let isClosed = false, hung = false, collinear = false;
  const drawOne = (F) => {
    if (Math.abs(F.K) < 0.01) collinear = true;
    const res = appletCompute(F, 1, -1, 1);
    if (res === null) return null;
    const was = used.some((u) => dist(res[0], u) < 1);
    const pick = was ? res[1] : res[0];
    used.push(pick);
    return pick;
  };
  const cross = () => {
    if (used.length < 3) return false;
    const first = used[0], last = used[used.length - 1];
    const d = Math.sqrt(Math.pow(first.x - last.x, 2) + Math.pow(first.y - last.y, 2));
    isClosed = Math.abs(first.r + last.r - d) < 2;
    return d < first.r + last.r + 3;
  };
  let cur = drawOne(appletSet(a, b, { x: p.x, y: p.y, r: 0 }));
  let stop = false;
  while (!stop && cur !== null) {
    const next = drawOne(appletSet(a, b, cur));
    if (next !== null) { stop = cross(); cur = next; }
    else stop = true;
    if (used.length > cap) { hung = true; break; }
  }
  return { circles: used, isClosed, hung, collinear };
}

const same = (u, v) => Math.hypot(u.x - v.x, u.y - v.y) < 1e-6 && Math.abs(u.r - v.r) < 1e-6;

/* ------------------------------------------------------------ random pictures */

const rand = rng(20261205);
const int = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));

/** A whole-pixel nested ring with P strictly inside it. */
function ringPicture() {
  for (;;) {
    const R = int(60, 200), r = int(8, R - 10);
    const c2 = { x: int(280, 360), y: int(200, 260) };
    const c1 = { x: c2.x + int(-80, 80), y: c2.y + int(-80, 80) };
    if (dist(c1, c2) + r >= R - 8) continue;
    const t = rand() * 2 * Math.PI, s = r + (R - r) * rand() * 1.4;
    const p = { x: Math.round(c1.x + s * Math.cos(t)), y: Math.round(c1.y + s * Math.sin(t)) };
    if (dist(p, c1) <= r + 0.5 || dist(p, c2) >= R - 0.5) continue;
    return { a: { x: c1.x, y: c1.y, r }, b: { x: c2.x, y: c2.y, r: R }, p };
  }
}

function anyPicture() {
  const c = () => ({ x: int(150, 500), y: int(60, 400), r: int(0, 200) });
  return { a: c(), b: c(), p: { x: int(104, 536), y: int(19, 441) } };
}

/** Circles A (radius solved for) inside B with exactly n circles per turn. */
function exactPair(R, e, n, angle = 0) {
  const s = Math.sin(Math.PI / n);
  const k = (1 + s * s) / (1 - s * s);
  const r = k * R - Math.sqrt(k * k * R * R - R * R + e * e);
  const b = { x: 320, y: 235, r: R };
  return { a: { x: 320 + e * Math.cos(angle), y: 235 + e * Math.sin(angle), r }, b };
}

function pointInRing(a, b) {
  for (;;) {
    const t = rand() * 2 * Math.PI, s = b.r * Math.sqrt(rand());
    const p = { x: b.x + s * Math.cos(t), y: b.y + s * Math.sin(t) };
    if (dist(p, a) > a.r + 0.2 && dist(p, b) < b.r - 0.2) return p;
  }
}

const touches = (c, a, b) => ({
  inner: Math.abs(dist(c, a) - (c.r + a.r)),
  outer: Math.abs(dist(c, b) - (b.r - c.r)),
});

/* ------------------------------------------------ 1. core against the applet */

{
  let rings = 0, identical = 0, longer = 0, collinearOnes = 0, otherRing = 0, flagDiff = 0;
  for (let i = 0; i < 20000; i++) {
    const { a, b, p } = ringPicture();
    const theirs = appletUpdate(a, b, p), mine = C.chain(a, b, p);
    rings++;
    const prefix = theirs.circles.every((c, k) => mine.circles[k] && same(c, mine.circles[k]));
    if (prefix && theirs.circles.length === mine.circles.length) {
      identical++;
      const d = C.compute({ c1: a, b1: { x: a.x + a.r, y: a.y }, c2: b, b2: { x: b.x + b.r, y: b.y }, p });
      const small = Math.min(mine.circles[0].r, mine.circles[mine.circles.length - 1].r) < 6;
      if (mine.end === "back" && !small && d.closed !== theirs.isClosed) flagDiff++;
    } else if (theirs.collinear) collinearOnes++;
    else if (prefix && theirs.circles.slice(-1)[0].r < 6) longer++;
    else if (prefix && theirs.circles[0].r < 6) longer++;
    else otherRing++;
  }
  console.log(`  rings ${rings}: identical ${identical}, collinear ${collinearOnes}, small-circle ${longer}, other ${otherRing}`);
  check("core draws the applet's circles in nearly every ring", identical > 19000, String(identical));
  equal("no unexplained difference in any ring", otherRing, 0);
  equal("closed flag equals the applet's eyes for circles of ordinary size", flagDiff, 0);
}

{
  // Whatever the circles are (crossing, apart, swapped), the same drawing.
  let compared = 0, agree = 0, unexplained = 0;
  for (let i = 0; i < 20000; i++) {
    const { a, b, p } = anyPicture();
    const theirs = appletUpdate(a, b, p, 600), mine = C.chain(a, b, p);
    if (theirs.collinear) continue;
    compared++;
    const n = Math.min(theirs.circles.length, mine.circles.length);
    let prefix = true;
    for (let k = 0; k < n; k++) {
      const u = theirs.circles[k], v = mine.circles[k];
      const tol = 1e-6 * Math.max(1, v.r);
      if (Math.hypot(u.x - v.x, u.y - v.y) > tol || Math.abs(u.r - v.r) > tol) prefix = false;
    }
    // The same picture: the applet only draws circles it has already drawn.
    const repeats = prefix && mine.end === "stuck" &&
      theirs.circles.slice(n).every((c) => theirs.circles.slice(0, n).some((u) => dist(u, c) < 1));
    if (prefix && theirs.circles.length === mine.circles.length) agree++;
    else if (repeats) agree++;
    else {
      const explained = prefix && (
        mine.end === "stuck" || // a repeat the applet added again
        theirs.hung || mine.end === "long" ||
        theirs.circles.slice(-1)[0]?.r < 6 || theirs.circles[0]?.r < 6 || // tolerances
        mine.circles.length < theirs.circles.length && !(mine.circles.at(-1)?.r < 1e7) ||
        mine.circles.length < theirs.circles.length && theirs.circles[mine.circles.length].r >= 1e7); // off to infinity
      if (!explained) unexplained++;
    }
  }
  console.log(`  any picture: compared ${compared}, identical ${agree}, unexplained ${unexplained}`);
  equal("no unexplained difference in arbitrary pictures", unexplained, 0);
  check("most arbitrary pictures are identical", agree > compared * 0.97, `${agree}/${compared}`);
}

{
  // solve() against the applet's Compute for every sign choice.
  let bad = 0, count = 0;
  for (let i = 0; i < 4000; i++) {
    const { a, b } = anyPicture(), c = anyPicture().a;
    const F = appletSet(a, b, c);
    if (Math.abs(F.K) < 0.01) continue;
    for (const s of [[1, 1, 1], [1, 1, -1], [1, -1, 1], [1, -1, -1], [-1, 1, 1], [-1, -1, -1]]) {
      const u = appletCompute(F, ...s), v = C.solve([a, b, c], s);
      count++;
      if ((u === null) !== (v === null)) bad++;
      else if (u && !(same(u[0], v[0]) && same(u[1], v[1]))) bad++;
    }
  }
  check("solve() is the applet's Compute for every sign choice", bad === 0 && count > 20000, `${bad}/${count}`);
}

/* ------------------------------------------------------- 2. the page's claims */

{
  // Every link of every chain touches A, B and its neighbour; P is on circle 1.
  let worst = 0, links = 0, offP = 0, counts = 0, ends = 0, thin = 0;
  for (let i = 0; i < 5000; i++) {
    const { a, b, p } = ringPicture();
    const got = C.chain(a, b, p), n = C.perTurn(a, b);
    if (got.end !== "back") { ends++; continue; }
    got.circles.forEach((c, k) => {
      const t = touches(c, a, b);
      worst = Math.max(worst, t.inner, t.outer);
      if (k) worst = Math.max(worst, Math.abs(dist(c, got.circles[k - 1]) - c.r - got.circles[k - 1].r));
      links++;
    });
    offP = Math.max(offP, Math.abs(dist(p, got.circles[0]) - got.circles[0].r));
    const m = got.circles.length;
    if (m < Math.floor(n) || m > Math.ceil(n + 1e-9)) {
      if (got.circles.some((c) => c.r < 6)) thin++; else counts++;
    }
  }
  check("each circle touches A, B and the one before", worst < 1e-4 && links > 20000, `${worst} over ${links}`);
  check("the first circle goes through P", offP < 1e-6, String(offP));
  equal("every ring chain comes back to its start", ends, 0);
  equal("the number of circles is the per-turn count rounded up or down", counts, 0);
  equal("also where the circles are tiny", thin, 0);
}

{
  // Concentric circles: the count is PI / asin((R - r) / (R + r)).
  let bad = 0, exact = 0, tried = 0;
  for (let R = 40; R <= 200; R += 4) {
    for (let r = 10; r < R - 4; r += 3) {
      const a = { x: 320, y: 235, r }, b = { x: 320, y: 235, r: R };
      const n = C.perTurn(a, b);
      if (Math.abs(n - Math.PI / Math.asin((R - r) / (R + r))) > 1e-9) bad++;
      const p = pointInRing(a, b);
      const got = C.chain(a, b, p);
      tried++;
      const whole = Math.abs(n - Math.round(n)) < 1e-9;
      if (whole) exact++;
      if (got.end === "back" && (got.circles.length < Math.floor(n) || got.circles.length > Math.ceil(n))) bad++;
      if (!got.circles.length) bad++;
    }
  }
  check("concentric circles: formula and a chain from any point", bad === 0 && tried > 500, `${bad}/${tried}`);
  check("R = 3r closes with exactly 6", Math.abs(C.perTurn({ x: 0, y: 0, r: 60 }, { x: 0, y: 0, r: 180 }) - 6) < 1e-9 && exact > 0);
  const off = { x: 250, y: 235, r: 50 }, big = { x: 320, y: 235, r: 180 };
  check("an off-centre pair in whole numbers closes with exactly 6", Math.abs(C.perTurn(off, big) - 6) < 1e-9);
}

{
  // Steiner's porism: whole count => closes from every starting point,
  // concentric or not. The page speaks only of concentric circles.
  let bad = 0, tried = 0, worst = 0;
  for (let n = 3; n <= 14; n++) {
    for (const [R, e] of [[190, 0], [190, 25], [180, 60], [150, 8]]) {
      const { a, b } = exactPair(R, e, n, 0.7);
      if (!(a.r > 7 && e + a.r < R)) continue;
      for (let j = 0; j < 60; j++) {
        const got = C.chain(a, b, pointInRing(a, b));
        tried++;
        const first = got.circles[0], last = got.circles.at(-1);
        if (got.end !== "back" || got.circles.length !== n) { bad++; continue; }
        worst = Math.max(worst, Math.abs(dist(first, last) - first.r - last.r));
      }
    }
  }
  check("a whole count closes from every starting point, off-centre too", bad === 0 && tried > 1500, `${bad}/${tried}`);
  // (The applet's formulas lose a few digits when the centres are nearly in line.)
  check("and closes exactly, to a few thousandths of a pixel", worst < C.EXACT / 3, String(worst));
}

{
  // A count that is not whole never closes exactly in one turn.
  let exactly = 0, tried = 0;
  const verdicts = new Set();
  for (const n of [3.5, 6.5, 9.3, 13.78]) {
    const { a, b } = exactPair(190, 30, n);
    for (let j = 0; j < 300; j++) {
      const p = pointInRing(a, b);
      const got = C.chain(a, b, p), first = got.circles[0], last = got.circles.at(-1);
      tried++;
      if (got.end === "back" && Math.abs(dist(first, last) - first.r - last.r) < 1e-6) exactly++;
    }
  }
  equal("a count that is not whole never closes in one turn", exactly, 0);
  // Near a whole number, the applet's 2-pixel eyes depend on where P is.
  const { a, b } = exactPair(190, 60, 12.03);
  for (let j = 0; j < 600; j++) {
    const theirs = appletUpdate(a, b, pointInRing(a, b));
    verdicts.add(theirs.isClosed);
  }
  check("the applet's 'closed' depends on the starting point near a whole count", verdicts.size === 2 && tried === 1200);
}

{
  // "Closed chain" can also take several turns: 7 circles in 2 turns.
  const { a, b } = exactPair(190, 40, 7 / 2);
  const p = pointInRing(a, b);
  const used = [C.solve([a, b, { ...p, r: 0 }])[0]];
  used.push(C.solve([a, b, used[0]])[0]);
  while (used.length < 8) {
    const both = C.solve([a, b, used.at(-1)]);
    used.push(dist(both[0], used.at(-2)) < dist(both[1], used.at(-2)) ? both[1] : both[0]);
  }
  check("with 3.5 per turn the 8th circle is the 1st again", dist(used[7], used[0]) < 1e-6 && dist(used[4], used[0]) > 5);
  const turn = C.chain(a, b, p);
  const gap = dist(turn.circles[0], turn.circles.at(-1)) - turn.circles[0].r - turn.circles.at(-1).r;
  check("but the first turn does not close", turn.circles.length <= 4 && Math.abs(gap) > 1);
}

{
  // The proof by inversion: about a limiting point, A and B become concentric
  // and all the chain circles become equal.
  const { a, b } = exactPair(180, 55, 8);
  const e = a.x - b.x;
  const q = (e * e + b.r * b.r - a.r * a.r) / (2 * e);
  const root = Math.sqrt(q * q - b.r * b.r);
  const lim = { x: b.x + q - Math.sign(q) * root, y: b.y };
  const invert = (c) => {
    const dx = c.x - lim.x, dy = c.y - lim.y;
    const k = 1e4 / (dx * dx + dy * dy - c.r * c.r);
    return { x: lim.x + dx * k, y: lim.y + dy * k, r: Math.abs(k) * c.r };
  };
  const A = invert(a), B = invert(b);
  check("inversion makes A and B concentric", dist(A, B) < 1e-6, String(dist(A, B)));
  const got = C.chain(a, b, pointInRing(a, b)).circles.map(invert);
  const radii = got.map((c) => c.r), far = got.map((c) => dist(c, A));
  const spread = (v) => Math.max(...v) - Math.min(...v);
  check("and every chain circle the same size, at the same distance", got.length === 8 && spread(radii) < 1e-6 && spread(far) < 1e-6);
}

/* -------------------------------------------- 3. the applet's gaps and limits */

{
  // Concentric circles: the applet drew nothing at all.
  const a = { x: 320, y: 235, r: 60 }, b = { x: 320, y: 235, r: 180 };
  const p = { x: 440, y: 235 };
  equal("applet: concentric circles give no chain", appletUpdate(a, b, p).circles.length, 0);
  const got = C.chain(a, b, p);
  check("port: concentric circles give the 6-chain", got.end === "back" && got.circles.length === 6);
  check("with six circles of radius 60", got.circles.every((c) => Math.abs(c.r - 60) < 1e-9 && Math.abs(dist(c, a) - 120) < 1e-9));
  // P on the line of centres of an off-centre pair: also nothing in the applet.
  const off = { x: 250, y: 235, r: 50 }, q = { x: 400, y: 235 };
  equal("applet: P on the line of centres gives no chain", appletUpdate(off, b, q).circles.length, 0);
  const mine = C.chain(off, b, q);
  check("port: it gives the 6-chain", mine.end === "back" && mine.circles.length === 6);
}

{
  // The applet's pixel tolerances close a "chain" of tiny circles early.
  let early = 0, mineEarly = 0;
  const a = { x: 321, y: 235, r: 150 }, b = { x: 320, y: 235, r: 153 };
  for (let j = 0; j < 200; j++) {
    const p = pointInRing(a, b);
    const theirs = appletUpdate(a, b, p), mine = C.chain(a, b, p);
    const n = C.perTurn(a, b);
    if (theirs.circles.length && theirs.circles.length < Math.floor(n)) early++;
    if (mine.end === "back" && mine.circles.length < Math.floor(n)) mineEarly++;
  }
  check("applet: a narrow ring can end after only a few circles", early > 0, String(early));
  equal("port: it always goes right round", mineEarly, 0);
}

{
  const pic = (c1, r, c2, R, p) => ({
    c1, b1: { x: c1.x + r, y: c1.y }, c2, b2: { x: c2.x + R, y: c2.y }, p,
  });
  const o = { x: 320, y: 235 };
  const cases = [
    pic(o, 0, o, 180, { x: 400, y: 235 }),       // A is a point
    pic(o, 60, o, 0, { x: 400, y: 235 }),        // B is a point
    pic(o, 0, o, 0, o),                          // everything coincides
    pic(o, 60, o, 60, { x: 400, y: 235 }),       // A on top of B
    pic({ x: 440, y: 235 }, 60, o, 180, { x: 200, y: 235 }), // A touches B inside
    pic(o, 180, o, 60, { x: 400, y: 235 }),      // swapped
    pic({ x: 150, y: 235 }, 30, { x: 450, y: 235 }, 30, o),  // apart
    pic(o, 60, o, 180, o),                       // P at the centre
    pic(o, 60, o, 180, { x: 380, y: 235 }),      // P on A
    pic(o, 60, o, 180, { x: 500, y: 235 }),      // P on B
    pic(o, 60, o, 180, { x: 536, y: 441 }),      // P outside
    pic(o, 179, o, 180, { x: 499, y: 235 }),     // a hair-thin ring
    pic(o, 1, o, 200, { x: 400, y: 235 }),       // a tiny A
    pic({ x: 322, y: 235 }, 176, o, 180, { x: 142, y: 235 }),
  ];
  let bad = 0;
  for (const s of cases) {
    const d = C.compute(s), text = C.describe(s);
    if (!d.circles.every((c) => [c.x, c.y, c.r].every(Number.isFinite))) bad++;
    if (!text || /NaN|Infinity|undefined|null/.test(text)) bad++;
    if (d.circles.length > C.LIMIT) bad++;
    if (!d.inRing && d.closed && !/not/.test(text)) bad++;
    if ((!d.nested || !d.inRing) && !/not/.test(text)) bad++;
  }
  equal("degenerate pictures: finite, bounded, honestly described", bad, 0);
  check("touching circles are not a ring", /not completely inside/.test(C.describe(cases[4])));
  check("P on a circle is not in the ring", /not inside the ring/.test(C.describe(cases[8])));
}

{
  // Random whole-pixel pictures: nothing throws, nothing is NaN.
  let bad = 0;
  for (let i = 0; i < 3000; i++) {
    const { a, b, p } = anyPicture();
    const s = { c1: a, b1: { x: a.x, y: a.y + a.r }, c2: b, b2: { x: b.x - b.r, y: b.y }, p };
    const d = C.compute(s), text = C.describe(s);
    if (/NaN|Infinity|undefined/.test(text)) bad++;
    if (!d.circles.every((c) => [c.x, c.y, c.r].every(Number.isFinite))) bad++;
  }
  equal("3000 arbitrary pictures are all clean", bad, 0);
}

/* --------------------------------------------- 4. position and the status line */

{
  const s = C.start();
  equal("the applet's opening circles", [dist(s.c1, s.b1), dist(s.c2, s.b2)], [120, 193]);
  const d = C.compute(s);
  console.log(`  start: ${d.circles.length} circles, per turn ${d.perTurn.toFixed(4)}, gap ${d.gap}`);
  console.log(`  ${C.describe(s)}`);
  check("the opening picture has room for just under 14", d.nested && d.inRing && d.circles.length === 14 && d.perTurn > 13.99 && d.perTurn < 14);
  check("so it is very nearly closed, but not closed", d.closed && !d.exact && d.gap < -0.3 && /Very nearly closed/.test(C.describe(s)));
  const theirs = appletUpdate(d.a, d.b, s.p);
  check("and is the applet's opening drawing", theirs.circles.length === d.circles.length && theirs.circles.every((c, k) => same(c, d.circles[k])) && theirs.isClosed);
  const six = { ...s, c1: { x: 250, y: 235 }, b1: { x: 300, y: 235 }, b2: { x: 500, y: 235 } };
  equal("the exact picture says so", C.describe(six), "The chain closes: 6 circles, and the last one touches the first.");
  const near = { ...six, b1: { x: 300, y: 237 } };
  check("a near miss is called very nearly closed", /Very nearly closed/.test(C.describe(near)), C.describe(near));
}

{
  const s = C.start();
  const t = C.withPoint(s, "p", { x: 470.4, y: 230.6 });
  equal("a drag lands on whole pixels", [t.p, t.moves, t.explored], [{ x: 470, y: 231 }, 1, true]);
  equal("the old position is untouched", s.p, { x: 480, y: 225 });
  check("no change, same position", C.withPoint(s, "p", s.p) === s && C.withCircle(s, 1, 0, 0) === s);
  check("bad input is refused", C.withPoint(s, "zz", s.p) === s && C.withPoint(s, "p", { x: NaN, y: 1 }) === s && C.withCircle(s, 3, 1, 1) === s);
  equal("points stay on the board", C.withPoint(s, "p", { x: -50, y: 9999 }).p, { x: 104, y: 441 });
  const moved = C.withCircle(s, 1, 10, -5);
  equal("moving a circle keeps its size", [moved.c1, moved.b1], [{ x: 310, y: 220 }, { x: 430, y: 220 }]);
  const far = C.withCircle(s, 2, 9999, 9999);
  equal("a circle stops with both its points on the board", [dist(far.c2, far.b2), far.b2.x], [193, 536]);
  equal("a centre drag keeps the rim point", C.withPoint(s, "c1", { x: 310, y: 225 }).b1, s.b1);
  equal("press inside A, between A and B, outside", [C.circleAt(s, { x: 300, y: 200 }), C.circleAt(s, { x: 320, y: 70 }), C.circleAt(s, { x: 110, y: 30 })], [1, 2, 0]);
}

done("steiner-chain");
