#!/usr/bin/env node
"use strict";

/*
 * Logic test for orthic-hex/orthic-hex-core.js.
 *
 *   node porting/check-orthic-hex.mjs
 *
 * The first section writes the applet's own methods a second time, straight
 * from the bytecode, and compares them with the core:
 * OrthicHexTriangle.ComputeReflection (including its |b.x - a.x| < 1
 * shortcut), Reflect(int) and Intersect(DoubPoint, DoubPoint). The next
 * checks the opening picture and the helpers, and then every claim on the
 * cut-the-knot page (Fagnano's Problem in Reverse):
 *
 *   - after five reflections side AB is parallel to its original position
 *     with the same orientation;
 *   - P's image in the fifth reflection is P + (A' - A) = P + (B' - B), so PP'
 *     is parallel and equal to AA' and BB';
 *   - when PP' stays inside the six-triangle stripe, folding the stripe back
 *     turns it into a closed hexagon inscribed in ABC - its six corners lie
 *     on the sides of ABC and the folded edges are as long as the pieces of
 *     PP' they come from;
 *   - PP' is parallel to a side of the orthic triangle of ABC, and of each of
 *     the six triangles of the stripe.
 *
 * Every claim is run on thousands of deterministic triangles (acute, right
 * and obtuse), with P swept over the whole of AB.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("orthic-hex/orthic-hex-core.js", "OrthicHexCore");
const rand = rng(20261212);

const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const dot = (a, b) => a.x * b.x + a.y * b.y;
const cross = (a, b) => a.x * b.y - a.y * b.x;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const near = (a, b, eps = 1e-7) => Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));
const nearP = (p, q, eps = 1e-7) => near(p.x, q.x, eps) && near(p.y, q.y, eps);
const parallel = (u, v) => Math.abs(cross(u, v)) <= 1e-7 * Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y);

/* ---------------------------------- 1. the applet's methods, a second time */

/*
 * OrthicHexTriangle.ComputeReflection(p, a, b), from the bytecode:
 *   if (abs(b.x - a.x) < 1) return (2*a.x - p.x, p.y);
 *   d1 = b - p; d2 = a - b; k = -(d1*d2)/(d2*d2);
 *   return (2*(b.x + k*d2.x) - p.x, 2*(b.y + k*d2.y) - p.y);
 */
function javaReflectPoint(p, a, b) {
  if (Math.abs(b.x - a.x) < 1) return { x: 2 * a.x - p.x, y: p.y };
  const d1 = sub(b, p);
  const d2 = sub(a, b);
  const k = -dot(d1, d2) / dot(d2, d2);
  return { x: 2 * (b.x + k * d2.x) - p.x, y: 2 * (b.y + k * d2.y) - p.y };
}

/* Reflect(int): 0 reflects C in AB, 1 reflects A in BC, 2 reflects B in CA. */
function javaRoll(t, k) {
  if (k === 0) return { A: t.A, B: t.B, C: javaReflectPoint(t.C, t.A, t.B) };
  if (k === 1) return { A: javaReflectPoint(t.A, t.B, t.C), B: t.B, C: t.C };
  return { A: t.A, B: javaReflectPoint(t.B, t.C, t.A), C: t.C };
}
function javaChain(s) {
  const all = [{ A: s.A, B: s.B, C: s.C }];
  for (const k of [2, 1, 0, 2, 1, 0]) all.push(javaRoll(all[all.length - 1], k));
  return all;
}

/* Between(p, u, v): p inside the bounding box of u and v. */
function javaBetween(p, u, v) {
  const x = (u.x <= p.x && p.x <= v.x) || (u.x >= p.x && p.x >= v.x);
  const y = (u.y <= p.y && p.y <= v.y) || (u.y >= p.y && p.y >= v.y);
  return x && y;
}

/* Intersect(DoubPoint, DoubPoint): the chord of line pq inside the triangle. */
function javaIntersect(t, p, q) {
  const inter = (u, v) => C.lineIntersection(u, v, p, q);
  const a = inter(t.A, t.B);
  const b = inter(t.B, t.C);
  const c = inter(t.C, t.A);
  let found = null;
  if (javaBetween(a, t.A, t.B)) found = [a];
  if (javaBetween(b, t.B, t.C)) found = found === null ? [b] : [found[0], b];
  if (javaBetween(c, t.C, t.A)) found = found === null ? [c] : [found[0], c];
  if (found === null || found.length !== 2 || found[0] === null || found[1] === null) return null;
  return found;
}

/* A random triangle with a decent area, inside the applet's canvas. */
function triangle() {
  for (;;) {
    const s = {
      A: { x: 5 + rand() * 540, y: 5 + rand() * 390 },
      B: { x: 5 + rand() * 540, y: 5 + rand() * 390 },
      C: { x: 5 + rand() * 540, y: 5 + rand() * 390 },
    };
    const area = Math.abs(cross(sub(s.B, s.A), sub(s.C, s.A))) / 2;
    const sides = [dist(s.A, s.B), dist(s.B, s.C), dist(s.C, s.A)];
    if (area > 1500 && Math.min(...sides) > 30) return s;
  }
}

const triangles = [];
for (let i = 0; i < 600; i++) triangles.push(triangle());

{
  // The true reflection and the Java one agree whenever the shortcut does
  // not fire; near-vertical lines are where the applet's shortcut shows.
  let agree = 0, tested = 0, shortcutFired = 0, shortcutWrong = 0;
  for (let i = 0; i < 4000; i++) {
    const p = { x: rand() * 550, y: rand() * 400 };
    const a = { x: rand() * 550, y: rand() * 400 };
    const b = { x: rand() * 550, y: rand() * 400 };
    if (dist(a, b) < 5) continue;
    tested++;
    const truth = C.reflectPoint(p, a, b);
    const java = javaReflectPoint(p, a, b);
    if (Math.abs(b.x - a.x) < 1) {
      shortcutFired++;
      if (!nearP(java, truth, 1e-6)) shortcutWrong++;
    } else if (nearP(java, truth, 1e-9)) agree++;
  }
  check("Java ComputeReflection equals the true reflection without its shortcut", agree === tested - shortcutFired, `${agree} of ${tested - shortcutFired}`);
  check("the |b.x-a.x| < 1 shortcut fires on near-vertical lines and shifts the point", shortcutFired > 0 && shortcutWrong > 0, `${shortcutWrong} of ${shortcutFired} shifted`);
}
{
  // Reflect(int) chain: the core and the Java agree on every copy when no
  // shortcut fires; the shortcut is the applet's, not the page's claim.
  let chains = 0, exact = 0, viaShortcut = 0, badDivergence = 0;
  for (const s of triangles.slice(0, 300)) {
    const mine = C.chain(s);
    const java = javaChain(s);
    chains++;
    let at = -1;
    for (let i = 0; i < 7 && at < 0; i++) {
      for (const key of ["A", "B", "C"]) if (!nearP(mine[i][key], java[i][key], 1e-6)) { at = i; break; }
    }
    if (at < 0) { exact++; continue; }
    const [u, v] = C.side(mine[at - 1], C.ROLL[at - 1]);
    if (Math.abs(v.x - u.x) < 1) viaShortcut++;
    else badDivergence++;
  }
  check("the Java chain equals the core chain until its near-vertical shortcut",
    badDivergence === 0 && exact + viaShortcut === chains && viaShortcut > 0,
    `${exact} exact, ${viaShortcut} split at a near-vertical side, ${badDivergence} elsewhere`);
}
{
  // Intersect(DoubPoint, DoubPoint): the literal Java and the core's chord
  // give the same chord (or the same null) on random triangles and lines.
  let same = 0, n = 0;
  for (const s of triangles.slice(0, 250)) {
    const t = C.triangle(s);
    for (let i = 0; i < 4; i++) {
      const p = { x: rand() * 550, y: rand() * 400 };
      const q = { x: rand() * 550, y: rand() * 400 };
      const mine = C.chord(t, p, q);
      const java = javaIntersect(t, p, q);
      n++;
      const equalChord = (mine === null && java === null) ||
        (mine && java && nearP(mine[0], java[0]) && nearP(mine[1], java[1]));
      if (equalChord) same++;
    }
  }
  check("Java Intersect(chord) equals the core's chord", same === n, `${same} of ${n}`);
}

/* ---------------------------------------------------- 2. the opening picture */

{
  const s = C.start();
  equal("canvas is the page's 550 x 400", [C.WIDTH, C.HEIGHT], [550, 400]);
  check("corners as init() lays them out for 550 x 400 (s = 50)",
    nearP(s.A, { x: 100, y: 200 }) && nearP(s.B, { x: 50, y: 350 }) && nearP(s.C, { x: 200, y: 300 }),
    JSON.stringify(s));
  check("P starts at 0.3 of AB from B (CreateMidPoint(0.3))", near(s.t, 0.3) && nearP(C.pointOnAB(s), { x: 65, y: 305 }));
  equal("the two options start as the applet's checkboxes: altitudes off, reflections shown", [s.showAltitudes, s.showReflections], [false, true]);

  const moved = C.withPoint(s, { x: 64, y: 305 + 130 }); // a point above AB
  const p = C.pointOnAB(moved);
  check("a dragged P stays on side AB", Math.abs(cross(sub(p, s.A), sub(s.B, s.A))) < 1e-6, JSON.stringify(p));
  equal("withOption sets one flag and leaves the other", [C.withOption(s, "altitudes", true).showAltitudes, C.withOption(s, "altitudes", true).showReflections], [true, true]);
  const corner = C.withCorner(s, "A", { x: -40, y: 900 });
  check("a corner is kept inside the canvas", corner.A.x >= 0 && corner.A.x <= C.WIDTH && corner.A.y >= 0 && corner.A.y <= C.HEIGHT, JSON.stringify(corner.A));
}

/* ------------------------------------------- 3. the page's claims, exhaustively */

{
  // "on the fifth reflection, side AB becomes parallel to its original
  //  position with the same orientation"
  let bad = 0;
  for (const s of triangles) {
    const c = C.chain(s);
    const d0 = sub(s.B, s.A);
    const d5 = sub(c[5].B, c[5].A);
    if (!parallel(d0, d5) || dot(d0, d5) <= 0) bad++;
  }
  check(`claim: after five reflections AB is parallel and equally directed (${triangles.length} triangles)`, bad === 0, `${bad} failed`);
}
{
  // "Connect point P on the original side AB to its image in the fifth
  //  reflection. Line PP is parallel (and equal) to lines AA and BB."
  let worst = 0, worstLen = 0;
  for (const s of triangles) {
    const c = C.chain(s);
    const AA = sub(c[5].A, s.A);
    const BB = sub(c[5].B, s.B);
    worst = Math.max(worst, dist(AA, BB));
    for (let i = 0; i <= 20; i++) {
      const st = { ...s, t: i / 20 };
      const P = C.pointOnAB(st);
      let image = P;
      for (let j = 0; j < 5; j++) {
        const [u, v] = C.side(c[j], C.ROLL[j]);
        image = C.reflectPoint(image, u, v);
      }
      const PP = sub(image, P);
      worstLen = Math.max(worstLen, dist(PP, AA), dist(PP, BB), Math.abs(PP.x - AA.x), Math.abs(PP.y - AA.y));
    }
  }
  check("claim: PP' = AA' = BB' as vectors, for every P on AB", worst < 1e-7 && worstLen < 1e-7, `worst ${worstLen}`);
}
{
  // "line PP folds into a hexagon inscribed into (the original) ABC"
  let valid = 0, closed = 0, onSides = 0, lengthOk = 0, distinct = 0, generic = 0;
  let worstClose = 0, worstLen = 0;
  for (const s of triangles) {
    for (let i = 0; i <= 20; i++) {
      const st = { ...s, t: i / 20 };
      const f = C.fold(st);
      if (!f.valid) continue;
      valid++;
      if (nearP(f.back, f.P, 1e-7)) closed++;
      worstClose = Math.max(worstClose, dist(f.back, f.P));

      // every corner of the hexagon on a side of ABC
      const on = f.verts.every((p) => [0, 1, 2].some((k) => {
        const [u, v] = C.side(s, k);
        const d = sub(v, u);
        const off = Math.abs(cross(d, sub(p, u))) / Math.hypot(d.x, d.y);
        const along = dot(sub(p, u), d) / dot(d, d);
        return off < 1e-6 && along > -1e-6 && along < 1 + 1e-6;
      }));
      if (on) onSides++;

      // the folded edges are as long as the pieces of PP' (the fold is an isometry)
      const pts = f.verts.concat([f.P]);
      let sum = 0;
      for (let j = 0; j + 1 < pts.length; j++) sum += dist(pts[j], pts[j + 1]);
      const seg = dist(f.P, f.P6);
      worstLen = Math.max(worstLen, Math.abs(sum - seg));
      if (Math.abs(sum - seg) < 1e-6) lengthOk++;

      // a generic P (no crossing through a stripe corner) gives six distinct corners
      const ts = f.hits.map((h) => h.t);
      const isGeneric = ts.every((t, j) => j === 0 || t - ts[j - 1] > 1e-6);
      if (isGeneric) {
        generic++;
        const uniq = new Set(f.verts.map((p) => `${p.x.toFixed(6)},${p.y.toFixed(6)}`));
        if (uniq.size === 6) distinct++;
      }
    }
  }
  check("claim: the fold closes back on P", valid > 0 && closed === valid, `${closed} of ${valid}, worst ${worstClose}`);
  check("claim: the hexagon is inscribed in ABC", onSides === valid, `${onSides} of ${valid}`);
  check("the folded edges have the length of PP'", lengthOk === valid, `${lengthOk} of ${valid}, worst ${worstLen}`);
  check("a generic P gives six distinct hexagon corners", generic > 0 && distinct === generic, `${distinct} of ${generic}`);
}
{
  // "line PP is always parallel to a side of the orthic triangle inscribed
  //  into ABC. (And this is true for all 6 triangles involved.)"
  let badOne = 0, badAll = 0;
  for (const s of triangles) {
    const st = { ...s, t: rand() };
    const c = C.chain(st);
    const v = sub(c[6].A, c[0].A);
    const dirs = (t) => {
      const o = C.orthic(t);
      return [sub(o[1], o[0]), sub(o[2], o[1]), sub(o[0], o[2])];
    };
    if (!dirs(s).some((d) => parallel(d, v))) badOne++;
    let all = true;
    for (let i = 0; i < 6; i++) if (!dirs(c[i]).some((d) => parallel(d, v))) all = false;
    if (!all) badAll++;
  }
  check("claim: PP' is parallel to a side of the orthic triangle of ABC", badOne === 0, `${badOne} failed`);
  check("claim: and of each of the six triangles", badAll === 0, `${badAll} failed`);
}
{
  // The altitudes really are perpendicular to the opposite sides, and for an
  // acute triangle the orthic feet lie on the sides.
  let perp = 0, onSide = 0, acute = 0, n = 0;
  for (const s of triangles) {
    const t = C.triangle(s);
    const alts = C.altitudes(t);
    const feet = C.orthic(t);
    n++;
    let ok = true;
    for (let i = 0; i < 3; i++) {
      // the altitude from corner i is perpendicular to the side opposite it
      const [corner, foot] = alts[i];
      const [u, v] = C.side(t, (i + 1) % 3);
      if (Math.abs(dot(sub(foot, corner), sub(v, u))) > 1e-6 * dist(foot, corner) * dist(u, v) + 1e-9) ok = false;
    }
    if (ok) perp++;
    // feet[i] is the foot on side (i+1)%3; acute when every foot is inside its side
    const inside = feet.every((p, i) => {
      const [u, v] = C.side(t, (i + 1) % 3);
      const d = sub(v, u);
      const k = dot(sub(p, u), d) / dot(d, d);
      return k > -1e-9 && k < 1 + 1e-9;
    });
    if (inside) {
      acute++;
      if (feet.every((p, i) => {
        const [u, v] = C.side(t, (i + 1) % 3);
        const d = sub(v, u);
        const off = Math.abs(cross(d, sub(p, u))) / Math.hypot(d.x, d.y);
        return off < 1e-6;
      })) onSide++;
    }
  }
  check("each altitude foot lies on its altitude, perpendicular to the side", perp === n, `${perp} of ${n}`);
  check("in an acute triangle the orthic feet are on the sides", acute > 0 && onSide === acute, `${onSide} of ${acute}`);
}
{
  // A frozen position: any function that changed its input would throw.
  const s = C.start();
  const deepFreeze = (o) => {
    if (o && typeof o === "object") {
      for (const k of Object.keys(o)) deepFreeze(o[k]);
      Object.freeze(o);
    }
    return o;
  };
  deepFreeze(s);
  let threw = false;
  try {
    C.compute(s);
    C.withPoint(s, { x: 10, y: 10 });
    C.withCorner(s, "B", { x: 10, y: 10 });
    C.withOption(s, "altitudes", true);
  } catch (e) {
    threw = true;
  }
  check("the core never changes the position it is given", !threw);
}

done("orthic-hex");
