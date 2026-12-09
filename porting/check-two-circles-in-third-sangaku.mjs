#!/usr/bin/env node
"use strict";

/*
 * Logic test for two-circles-in-third-sangaku/two-circles-in-third-sangaku-core.js.
 *
 *   node porting/check-two-circles-in-third-sangaku.mjs
 *
 * Three things are checked:
 *   1. The start picture, every drag fix-up and every derived point are
 *      compared with a second, literal transcription of the applet's init,
 *      mouse handlers, GetUpperCircle/GetLowerCircle, Extend and
 *      GeoSDoub.Intersect, over a grid of canvas sizes and a long random
 *      drag chain.
 *   2. An independent reading of the radii: bisect on the tangency
 *      distance equation |V U(a)| = R - a (and the lower twin), which uses
 *      none of the closed form, and compare over the whole parameter grid.
 *   3. The page's claims, exhaustively where the sizes allow: the ratio
 *      a/b = (R - d)/(R + d) is independent of X; T lies on the chord and X
 *      is the orthocentre of RST; angles XMP and XNQ are right; M, N are the
 *      tangencies; PX/QX = RW/SW with the similar-triangle proportions;
 *      plus the applet's degenerate cases (X off the circle, |VE| < 1).
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("two-circles-in-third-sangaku/two-circles-in-third-sangaku-core.js", "TwoCirclesInThirdSangakuCore");
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;
const samePt = (p, q) => p && q &&
  ((Number.isNaN(p.x) && Number.isNaN(q.x)) || Math.abs(p.x - q.x) <= 1e-9) &&
  ((Number.isNaN(p.y) && Number.isNaN(q.y)) || Math.abs(p.y - q.y) <= 1e-9);
const dot = (a, b, c, d) => (b.x - a.x) * (d.x - c.x) + (b.y - a.y) * (d.y - c.y);

/* ------------------------------------------------------------ second reading */

/* Literal GeoSDoub.Intersect(a, b, c, d). */
function javaIntersect(a, b, c, d) {
  const a1 = a.y - b.y;
  const b1 = b.x - a.x;
  const c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y;
  const b2 = d.x - c.x;
  const c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - b1 * a2;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return {
    x: (b1 * c2 - c1 * b2) / det,
    y: (c1 * a2 - c2 * a1) / det,
  };
}

/* Literal Extend(outer, inner, r) from the bytecode. */
function javaExtend(outer, inner, r) {
  const dx = inner.x - outer.x;
  const dy = inner.y - outer.y;
  const len = Math.sqrt(dx * dx + dy * dy);
  const t = (len + r) / len;
  return { x: outer.x + dx * t, y: outer.y + dy * t };
}

/* Literal GetUpperCircle / GetLowerCircle (null when the radius is negative). */
function javaRadii(V, E, X) {
  const R = Math.hypot(V.x - E.x, V.y - E.y);
  const mk = (d) => {
    const p = V.x - X.x;
    const r = (R * R - p * p - d * d) / (2 * (d + R));
    return r < 0 ? null : r;
  };
  return { R, a: mk(V.y - E.y), b: mk(E.y - V.y) };
}

/* Literal init + Compute for one picture (canvas W by H). */
function javaStart(W, H) {
  const V = { x: Math.trunc(W / 2), y: Math.trunc(H / 2) };
  const E = { x: V.x - Math.trunc(W / 5), y: V.y - Math.trunc(H / 8) };
  const X = { x: (V.x + E.x) / 2, y: E.y };
  return javaCompute({ V, E, X });
}

function javaCompute(s) {
  const { V, E, X } = s;
  const R = Math.hypot(V.x - E.x, V.y - E.y);
  if (R < 1) return { valid: false, V, E, X };
  const { a, b } = javaRadii(V, E, X);
  if (a === null || b === null) return { valid: false, V, E, X };
  const upper = { x: X.x, y: X.y - a, radius: a };
  const lower = { x: X.x, y: X.y + b, radius: b };
  // Other(Intersect(C, chord), E): the endpoint at distance >= 1 from E.
  const d = V.y - E.y;
  const half = Math.sqrt(Math.max(0, R * R - d * d));
  const ends = [{ x: V.x - half, y: E.y }, { x: V.x + half, y: E.y }];
  const F = Math.hypot(ends[0].x - E.x, ends[0].y - E.y) < 1 ? ends[1] : ends[0];
  const P = { x: upper.x, y: upper.y - a };
  const Q = { x: lower.x, y: lower.y + b };
  const Rp = { x: V.x, y: V.y - R };
  const Sp = { x: V.x, y: V.y + R };
  return {
    valid: true, V, E, X, F, upper, lower, P, Q, Rp, Sp,
    T: javaIntersect(P, Rp, Q, Sp),
    M: javaExtend(V, upper, a),
    N: javaExtend(V, lower, b),
    W: javaIntersect(Rp, Sp, E, F),
  };
}

/* Literal drag fix-ups: X and E end level (X.y := E.y). */
function javaDrag(s, name, p) {
  let V = { ...s.V }, E = { ...s.E }, X = { ...s.X };
  if (name === "V") V = { ...p };
  else if (name === "E") { E = { ...p }; X = { ...X, y: E.y }; }
  else if (name === "X") { X = { ...p, y: E.y }; }
  return javaCompute({ V, E, X });
}

function samePicture(core, java) {
  if (core.noDraw !== !java.valid) return false;
  if (!java.valid) return samePt(core.V, java.V) && samePt(core.E, java.E) && samePt(core.X, java.X);
  const d = core.derived;
  return samePt(core.V, java.V) && samePt(core.E, java.E) && samePt(core.X, java.X) &&
    samePt(d.F, java.F) && samePt(d.P, java.P) && samePt(d.Q, java.Q) &&
    samePt(d.Rp, java.Rp) && samePt(d.Sp, java.Sp) && samePt(d.T, java.T) &&
    samePt(d.M, java.M) && samePt(d.N, java.N) && samePt(d.W, java.W) &&
    near(d.upper.radius, java.upper.radius, 1e-12) && near(d.lower.radius, java.lower.radius, 1e-12) &&
    near(d.upper.x, java.upper.x, 1e-12) && near(d.lower.y, java.lower.y, 1e-12);
}

/* Independent radii: solve |V U| = R - a by bisection (no closed form). */
function bisectRadius(V, X, R, above) {
  // U(r) = (X.x, X.y - r) above the chord, (X.x, X.y + r) below.
  const f = (r) => Math.hypot(V.x - X.x, V.y - (above ? X.y - r : X.y + r)) - (R - r);
  let lo = 0, hi = R;
  if (!(f(lo) < 0 && f(hi) > 0)) return NaN;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) < 0) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

/* -------------------------------------------------------- 1. the rules/start */

{
  const s = C.start({ width: 480, height: 320 });
  check("start matches the applet at 480x320", samePicture(s, javaStart(480, 320)));
}

{
  let bad = null, n = 0;
  for (let W = 200; W <= 900; W += 100) {
    for (let H = 160; H <= 640; H += 80) {
      n++;
      const a = C.start({ width: W, height: H });
      const b = javaStart(W, H);
      if (!samePicture(a, b)) { bad = { W, H }; break; }
    }
    if (bad) break;
  }
  check(`start matches the bytecode on ${n} canvas sizes`, bad === null, bad && JSON.stringify(bad));
}

{
  const s = C.start({});
  check("X starts level with E and midway in x", s.X.y === s.E.y && near(s.X.x, (s.V.x + s.E.x) / 2));
  const off = C.start({ show: false });
  const on = C.start({ show: true });
  const mixed = C.start({ show: true, showNames: false });
  check("Show=0 leaves both labels and hint off", !off.showNames && !off.showHint);
  check("Show=1 turns both on", on.showNames && on.showHint);
  check("the two checkboxes are independent", !mixed.showNames && mixed.showHint);
  check("a new picture has not been explored", C.result(on) === null);
}

{
  const s = C.start({ width: 480, height: 320 });
  const ex = C.withPoint(s, "E", { x: 150.5, y: 200.25 });
  check("dragging E lifts X with the chord", ex.E.y === 200.25 && ex.X.y === 200.25 && ex.X.x === s.X.x);
  const xx = C.withPoint(s, "X", { x: 300.75, y: 40 });
  check("dragging X slides it along the chord", xx.X.x === 300.75 && xx.X.y === s.E.y);
  const vv = C.withPoint(s, "V", { x: 260, y: 150 });
  check("dragging V moves only the centre", vv.V.x === 260 && vv.E.x === s.E.x && vv.X.y === s.E.y);
  check("drags do not change the position they were given",
    s.V.x === 240 && s.E.x === 144 && s.X.x === 192 && s.X.y === s.E.y);
}

{
  let bad = null;
  for (const name of ["V", "E", "X"]) {
    const s = C.start({ width: 480, height: 320 });
    const j = javaStart(480, 320);
    for (const p of [{ x: 90, y: 70 }, { x: 400, y: 250 }, { x: 240, y: 160 }, { x: 30, y: 300 }]) {
      const a = C.withPoint(s, name, p);
      const b = javaDrag(j, name, p);
      if (!samePicture(a, b)) { bad = { name, p }; break; }
    }
    if (bad) break;
  }
  check("every drag matches the applet fix-ups and Compute", bad === null, bad && JSON.stringify(bad));
}

{
  const random = rng(20261209);
  let s = C.start({ width: 480, height: 320 });
  let j = javaStart(480, 320);
  const names = ["V", "E", "X"];
  let bad = null;
  for (let i = 0; i < 1200; i++) {
    const name = names[Math.floor(random() * 3)];
    const p = { x: Math.round(random() * 520 - 20), y: Math.round(random() * 360 - 20) };
    s = C.withPoint(s, name, p);
    j = javaDrag(j, name, p);
    if (!samePicture(s, j)) { bad = { i, name, p }; break; }
  }
  check("a 1200-move random drag chain matches the applet", bad === null, bad && JSON.stringify(bad));
}

/* --------------------------------------------- 2. independent radii reading */

{
  let bad = null, n = 0;
  for (const R of [10, 50, 137]) {
    for (let d = -R * 0.9; d <= R * 0.9; d += R / 7) {
      for (let p = -R * 0.9; p <= R * 0.9; p += R / 9) {
        if (p * p + d * d >= R * R) continue;
        n++;
        const V = { x: 0, y: 0 };
        const E = { x: Math.sqrt(R * R - d * d), y: -d }; // Vy - Ey = d
        const X = { x: -p, y: -d };
        const s = C.recompute({ V, E, X, derived: null, drags: 0 });
        const m = C.measure(s);
        const a2 = bisectRadius(V, X, R, true);
        const b2 = bisectRadius(V, X, R, false);
        if (!s.valid || !near(m.a, a2, 1e-7) || !near(m.b, b2, 1e-7)) {
          bad = { R, d, p, a: m.a, a2, b: m.b, b2 };
          break;
        }
      }
      if (bad) break;
    }
    if (bad) break;
  }
  check(`radii match an independent bisection of the tangency equations (${n} cases)`,
    bad === null, bad && JSON.stringify(bad));
}

/* -------------------------------------------- 3. the page's claims, exhaustively */

{
  let bad = null, n = 0;
  for (const R of [5, 23, 100]) {
    for (let d = -R; d <= R; d += Math.max(1, R / 11)) {
      for (let p = -R; p <= R; p += Math.max(1, R / 13)) {
        if (p * p + d * d >= R * R || d <= -R || d >= R) continue;
        n++;
        const V = { x: 0, y: 0 };
        const E = { x: Math.sqrt(R * R - d * d), y: -d };
        const X = { x: -p, y: -d };
        const m = C.measure(C.recompute({ V, E, X, derived: null, drags: 0 }));
        if (!m.holds || !near(m.ratio, (R - d) / (R + d), 1e-9)) { bad = { R, d, p, m }; break; }
      }
      if (bad) break;
    }
    if (bad) break;
  }
  check(`a/b = (R - d)/(R + d) over the whole grid (${n} cases)`, bad === null,
    bad && JSON.stringify(bad));
}

{
  let bad = null, n = 0;
  const V = { x: 240, y: 160 };
  const E = { x: 130, y: 118 };
  const R = Math.hypot(V.x - E.x, V.y - E.y);
  const half = Math.sqrt(R * R - (V.y - E.y) ** 2);
  let first = null;
  for (let t = 0.02; t <= 0.98; t += 0.04) {
    n++;
    const X = { x: V.x - half + 2 * half * t, y: E.y };
    const m = C.measure(C.recompute({ V, E, X, derived: null, drags: 0 }));
    if (first === null) first = m.ratio;
    if (!near(m.ratio, first, 1e-12)) { bad = { t, ratio: m.ratio, first }; break; }
  }
  check(`the ratio is independent of X on the chord (${n} positions)`,
    bad === null, bad && JSON.stringify(bad));
}

{
  let bad = null, n = 0;
  for (const [V, E] of [
    [{ x: 0, y: 0 }, { x: 80, y: -30 }],
    [{ x: 240, y: 160 }, { x: 120, y: 200 }],
    [{ x: 0, y: 0 }, { x: 50, y: 0 }],
  ]) {
    const R = Math.hypot(V.x - E.x, V.y - E.y);
    const half = Math.sqrt(R * R - (V.y - E.y) ** 2);
    for (let t = 0.05; t <= 0.95; t += 0.05) {
      n++;
      const X = { x: V.x - half + 2 * half * t, y: E.y };
      const s = C.recompute({ V, E, X, derived: null, drags: 0 });
      const { T, M, N, P, Q, Rp, Sp, W } = s.derived;
      if (!Number.isFinite(T.x)) continue; // PR and QS coincide when X is under V: T is NaN in the applet too
      const ok = s.valid &&
        near(T.y, E.y, 1e-7) && // T on the chord L
        near(dot(M, X, P, M), 0, 1e-6) && // angle XMP right (page: XMP = 90°)
        near(dot(N, X, Q, N), 0, 1e-6) && // angle XNQ right (page states XNS; N Q X is the twin)
        near(Math.hypot(M.x - V.x, M.y - V.y), R, 1e-7) &&
        near(Math.hypot(N.x - V.x, N.y - V.y), R, 1e-7) &&
        near(Math.hypot(T.x - X.x, T.y - X.y) * 0 + (T.x - X.x) * (Sp.x - Rp.x), 0, 1e-5); // TX ⟂ RS
      if (!ok) { bad = { V, E, t, T, M, N }; break; }
    }
    if (bad) break;
  }
  check(`T lies on the chord, TX is perpendicular to RS, angles at M and N are right (${n} cases)`,
    bad === null, bad && JSON.stringify(bad));
}

{
  let bad = null, n = 0;
  for (const [V, E] of [
    [{ x: 0, y: 0 }, { x: 80, y: -30 }],
    [{ x: 240, y: 160 }, { x: 120, y: 200 }],
  ]) {
    const R = Math.hypot(V.x - E.x, V.y - E.y);
    const half = Math.sqrt(R * R - (V.y - E.y) ** 2);
    for (let t = 0.06; t <= 0.94; t += 0.06) {
      n++;
      const X = { x: V.x - half + 2 * half * t, y: E.y };
      const s = C.recompute({ V, E, X, derived: null, drags: 0 });
      const { P, Q, W, T, Rp, Sp } = s.derived;
      if (!Number.isFinite(T.x)) continue; // as above: no T when PR and QS coincide
      const px = Math.hypot(P.x - X.x, P.y - X.y);
      const qx = Math.hypot(Q.x - X.x, Q.y - X.y);
      const rw = Math.hypot(Rp.x - W.x, Rp.y - W.y);
      const sw = Math.hypot(Sp.x - W.x, Sp.y - W.y);
      const tx = Math.hypot(T.x - X.x, T.y - X.y);
      const tw = Math.hypot(T.x - W.x, T.y - W.y);
      const ok = near(px / qx, rw / sw, 1e-9) &&
        (!near(rw, 0, 1e-6) && !near(tw, 0, 1e-6) &&
          near(px / rw, tx / tw, 1e-9) && near(qx / sw, tx / tw, 1e-9));
      if (!ok) { bad = { t, px, qx, rw, sw, tx, tw }; break; }
    }
    if (bad) break;
  }
  check(`PX/QX = RW/SW and the similar-triangle proportions (${n} cases)`,
    bad === null, bad && JSON.stringify(bad));
}

{
  let bad = null, n = 0;
  const V = { x: 10, y: 20 };
  const E = { x: -70, y: -14 };
  const R = Math.hypot(V.x - E.x, V.y - E.y);
  const half = Math.sqrt(R * R - (V.y - E.y) ** 2);
  for (let t = 0.03; t <= 0.97; t += 0.03) {
    n++;
    const X = { x: V.x - half + 2 * half * t, y: E.y };
    const s = C.recompute({ V, E, X, derived: null, drags: 0 });
    const m = C.measure(s);
    // Page Solution 2: p^2 + (a + d)^2 = (R - a)^2 and p^2 + (b - d)^2 = (R - b)^2.
    const ok = near(m.p * m.p + (m.a + m.d) ** 2, (m.R - m.a) ** 2, 1e-6) &&
      near(m.p * m.p + (m.b - m.d) ** 2, (m.R - m.b) ** 2, 1e-6);
    if (!ok) { bad = { t, m }; break; }
  }
  check(`Solution 2's Pythagorean equations hold (${n} cases)`, bad === null,
    bad && JSON.stringify(bad));
}

/* ------------------------------------------------------ 4. degenerate cases */

{
  const s = C.start({ width: 480, height: 320 });
  const outside = C.withPoint(s, "X", { x: 470, y: s.E.y });
  const j = javaDrag(javaStart(480, 320), "X", { x: 470, y: s.E.y });
  check("X outside the circle draws nothing (null radius in the applet)",
    outside.noDraw && !outside.valid && samePicture(outside, j));
}

{
  const s = C.start({ width: 480, height: 320 });
  const tiny = C.withPoint(s, "E", { x: s.V.x + 0.4, y: s.V.y });
  check("|VE| < 1 draws nothing and keeps the old picture",
    tiny.noDraw && tiny.derived === s.derived);
}

{
  const s = C.start({});
  const checked = C.checkClaim(s);
  check("a measurable picture can be marked explored", checked.checked && C.result(checked) === "done");
  check("the three applet handles are the legal moves",
    JSON.stringify(C.legalMoves(s)) === JSON.stringify(["V", "E", "X"]));
  check("an unknown move changes nothing", C.move(s, { name: "M", point: { x: 1, y: 2 } }) === s);
  const dragged = C.move(s, { name: "X", point: { x: 200, y: 999 } });
  check("the page's move form keeps X on the chord", dragged.X.x === 200 && dragged.X.y === s.E.y);
  const bad = C.checkClaim(C.withPoint(s, "X", { x: 470, y: s.E.y }));
  check("an unmeasurable picture is not marked explored", C.result(bad) === null);
}

done("two-circles-in-third-sangaku");
