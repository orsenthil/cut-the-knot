#!/usr/bin/env node
"use strict";

/*
 * Logic test for secant-angle/secant-angle-core.js.
 *
 *   node porting/check-secant-angle.mjs
 *
 * 1. The rules of the picture: opening, drags, snaps, switches, presets.
 * 2. The core against a second transcription of the applet's own methods
 *    (SecantAngleCanvas.ComputePoints, Draw and Arc, with GeoSDoub and
 *    InsideTest from its libraries), over a grid of A, B and C.
 * 3. Every claim on the page, with the arcs found here from the order of the
 *    four points round the circle, not by the core's rule: every choice of four
 *    points on a 24-point circle, in every labelling.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const S = loadCore("secant-angle/secant-angle-core.js", "SecantAngleCore");
const { CENTER: O, RADIUS: R, WIDTH, HEIGHT } = S;
const TWO_PI = 2 * Math.PI;
const DEG = 180 / Math.PI;

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const on = (theta) => ({ x: O.x + R * Math.cos(theta), y: O.y + R * Math.sin(theta) });
const mod = (a) => ((a % TWO_PI) + TWO_PI) % TWO_PI;
const angle = (v, p, q) => {
  const ax = p.x - v.x, ay = p.y - v.y, bx = q.x - v.x, by = q.y - v.y;
  return Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by) / Math.hypot(ax, ay) / Math.hypot(bx, by))));
};
const pos = (A, B, C, extra = {}) => ({ A, B, C, ...extra });
const worst = () => { let w = 0; const f = (e) => { w = Math.max(w, Number.isNaN(e) ? Infinity : Math.abs(e)); }; f.get = () => w; return f; };

/* ------------------------------------------------------------ 1. the rules */

{
  const s = S.start();
  check("a new picture is not yet explored", S.result(s) === null && s.moves === 0);
  check("three points, three switches, three presets and a new picture", S.legalMoves(s).length === 10);
  check("every listed move is accepted", S.legalMoves(s).every((m) => S.move(s, m)));

  // The applet's random opening, over the whole range of its three random numbers.
  let ok = true;
  const steps = [0, 0.25, 0.5, 0.75, 0.999999];
  for (const a of steps) for (const b of steps) for (const c of steps) {
    const t = S.start({ u: [a, b, c] });
    const g = S.compute(t);
    const turn = (p) => mod(Math.atan2(p.y - O.y, p.x - O.x)) * DEG;
    ok = ok && Math.abs(turn(t.A) - (135 + 45 * a - 22.5)) < 1e-6 && g.position === "outside";
    ok = ok && t.A.x >= S.MARGIN && t.A.y <= HEIGHT - S.MARGIN;
    // B and C may have been renamed D and E; the lines go through the chosen points.
    for (const [which, base, u] of [["B", 225, b], ["C", 0, c]]) {
      const raw = on((base + 45 * u - 22.5) / DEG);
      const other = which === "B" ? "D" : "E";
      ok = ok && Math.min(dist(raw, g[which]), dist(raw, g[other])) < 1e-9;
    }
  }
  check("openings follow the applet's angles, with A outside", ok);

  equal("bad moves are refused", [
    null, {}, { type: "point", which: "D", point: { x: 1, y: 1 } },
    { type: "point", which: "A", point: { x: NaN, y: 1 } }, { type: "point", which: "A" },
    { type: "toggle", which: "colour" }, { type: "preset", which: "nowhere" },
    { type: "new", u: [2, 0, 0] }, { type: "new" },
  ].map((m) => S.move(s, m)), new Array(9).fill(null));

  const before = JSON.stringify(s);
  const t = S.move(s, { type: "point", which: "A", point: { x: -500, y: 5000 } });
  check("A stays on the board", t.A.x === S.MARGIN && t.A.y === HEIGHT - S.MARGIN);
  check("a move leaves the old position alone", JSON.stringify(s) === before);
  check("one move makes it explored", S.result(t) === "done" && t.moves === 1);
  const r = rng(7);
  let onRim = true, farther = true;
  let u = S.start();
  for (let i = 0; i < 5000; i++) {
    const which = "ABC"[Math.floor(r() * 3)];
    u = S.move(u, { type: "point", which, point: { x: r() * WIDTH, y: r() * HEIGHT }, snap: r() < 0.5 });
    const g = S.compute(u);
    onRim = onRim && [g.B, g.C, g.D, g.E].every((p) => g.position === "on" || Math.abs(dist(p, O) - R) < 1e-6);
    if (g.position === "outside") farther = farther && dist(g.A, g.B) >= dist(g.A, g.D) - 1e-6 && dist(g.A, g.C) >= dist(g.A, g.E) - 1e-6;
  }
  check("after 5000 random drags B, C, D, E are on the circle", onRim);
  check("outside the circle B and C are always the farther points", farther);

  const off = S.move(s, { type: "toggle", which: "arcs" });
  check("a switch flips only itself", off.showArcs === false && off.showNames && off.showAngles);
  const fresh = S.move(off, { type: "new", u: [0.1, 0.9, 0.3] });
  check("a new picture keeps the switches", fresh.showArcs === false && dist(fresh.A, S.start({ u: [0.1, 0.9, 0.3] }).A) < 1e-9);

  const near = { x: O.x + R + 3, y: O.y };
  check("a pointer drag sticks to the circle", S.compute(S.move(s, { type: "point", which: "A", point: near, snap: true })).position === "on");
  check("a keyboard step does not stick", S.compute(S.move(s, { type: "point", which: "A", point: near })).position === "outside");
  const T = S.tangentPoints(s.A)[0];
  const off2 = on(Math.atan2(T.y - O.y, T.x - O.x) + 0.03);
  const snapped = S.compute(S.move(s, { type: "point", which: "B", point: off2, snap: true }));
  check("a pointer drag sticks to the tangent", dist(snapped.B, snapped.D) < 1e-6 && snapped.tangentB);

  let presets = true, diam = true, clear = true;
  for (let i = 0; i < 3000; i++) {
    const base = S.start(pos({ x: S.MARGIN + r() * (WIDTH - 2 * S.MARGIN), y: S.MARGIN + r() * (HEIGHT - 2 * S.MARGIN) }, on(r() * 7), on(r() * 7)));
    const a = S.compute(S.move(base, { type: "preset", which: "onCircle" }));
    clear = clear && a.position === "on" && !a.touching && dist(a.A, a.B) > 1 && dist(a.A, a.C) > 1;
    const b = S.compute(S.move(base, { type: "preset", which: "tangent" }));
    presets = presets && b.position === "outside" && dist(b.B, b.D) < 1e-5 && dist(b.B, b.C) > 1;
    const c = S.compute(S.move(base, { type: "preset", which: "diameter" }));
    diam = diam && dist(c.B, c.D) < 1e-5 && Math.abs(dist(c.B, c.C) - 2 * R) < 1e-6;
  }
  check("the on-circle preset puts A on the circle, clear of B and C", clear);
  check("the tangent preset always makes AB a tangent", presets);
  check("the diameter preset gives a tangent with BC across the circle", diam);
}

/* ------------------------------ 2. a second transcription of the applet */

const applet = (() => {
  const P = (x, y) => ({ x, y });
  const sq = (a, b) => (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y);
  const Dist = (a, b) => Math.sqrt(sq(a, b));
  // GeoSDoub.Intersect(DoubLine, DoubCircle) -> IntersectX / IntersectY
  function roots(k, m, cu, cv) {
    const a = k * k + 1, b = k * (m - cu) - cv, c = cv * cv + (m - cu) * (m - cu) - R * R;
    const disc = b * b - a * c;
    if (disc < 0) return null;
    return [(-b + Math.sqrt(disc)) / a, (-b - Math.sqrt(disc)) / a];
  }
  function intersect(p1, p2) {
    if (Math.abs(p1.y - p2.y) > 1) {
      const k = (p1.x - p2.x) / (p1.y - p2.y), m = p2.x - k * p2.y;
      const y = roots(k, m, O.x, O.y);
      return y && y.map((v) => P(k * v + m, v));
    }
    if (Math.abs(p1.x - p2.x) > 1) {
      const k = (p1.y - p2.y) / (p1.x - p2.x), m = p2.y - k * p2.x;
      const x = roots(k, m, O.y, O.x);
      return x && x.map((v) => P(v, k * v + m));
    }
    return null;
  }
  const other = (pts, p) => (pts === null ? p : Dist(pts[0], p) < 1 ? pts[1] : pts[0]);
  // InsideTest.IsInside(p, a, b)
  const isInside = (p, a, b) => !((p.x - a.x) * (p.x - b.x) + (p.y - a.y) * (p.y - b.y) > 0);
  const swap = (a, b) => { const x = a.x, y = a.y; a.x = b.x; b.x = x; a.y = b.y; b.y = y; };
  // GeoSDoub.ComputeSignedAngle with FindOrientation
  function signed(v, p, q) {
    const c = (sq(v, p) + sq(v, q) - sq(p, q)) / 2 / Dist(v, p) / Dist(v, q);
    const o = q.x * (v.y - p.y) + q.y * (p.x - v.x) + (v.x * p.y - p.x * v.y) > 0 ? 1 : -1;
    const t = Math.acos(c);
    return o === 1 ? t : -t;
  }
  const first = (t) => { while (t < 0) t += TWO_PI; while (t >= TWO_PI) t -= TWO_PI; return t; };
  const Ro = P(O.x + R, O.y);
  function setAngle(p1, p2) {
    return { Value: signed(O, p2, p1), Start: first(signed(O, p1, Ro)) };
  }
  function toComplement(arc) {
    arc.Start += arc.Value;
    arc.Value = arc.Value > 0 ? TWO_PI - arc.Value : -TWO_PI - arc.Value;
  }
  return function run(a, b, c, contains) {
    const A = P(a.x, a.y), B = P(b.x, b.y), C = P(c.x, c.y), D = P(0, 0), E = P(0, 0);
    for (const [X, Y] of [[B, D], [C, E]]) {
      const pts = intersect(A, X);
      if (pts !== null) {
        const q = other(pts, X);
        Y.x = q.x; Y.y = q.y;
        if (isInside(X, A, Y)) swap(X, Y);
      }
    }
    const BC = setAngle(B, C), DE = setAngle(D, E);
    const has = (x, y) => contains(x, y.Start) || contains(x, y.Start + y.Value);
    if (Dist(A, O) < R) {
      if (has(BC, DE)) toComplement(BC);
      else if (has(DE, BC)) toComplement(DE);
    } else if (has(BC, DE)) toComplement(BC);
    const cross = Dist(D, E) > 5;
    const line = (X, Y) => [Dist(Y, X) < 1 || isInside(Y, A, X) ? A : Y, X];
    return {
      A, B, C, D, E, BC, DE,
      names: {
        B: Dist(A, B) > 1, C: Dist(A, C) > 1,
        D: cross && Dist(B, D) > 5, E: cross && Dist(C, E) > 5,
      },
      tangentMark: Dist(D, B) < 2,
      lines: [line(B, D), line(C, E)],
    };
  };
})();

// Arc.Contains(double) as written (no allowance for passing the zero
// direction), and the version that goes round the circle.
const firstTurn = mod;
const containsAsWritten = (arc, t) => {
  t = firstTurn(t);
  return (arc.Value > 0 && t > arc.Start && t < arc.Start + arc.Value) ||
    (arc.Value < 0 && t > arc.Start + arc.Value && t < arc.Start);
};
const containsRound = (arc, t) => {
  const d = arc.Value > 0 ? mod(t - arc.Start) : mod(arc.Start - t);
  return d > 1e-9 && d < Math.abs(arc.Value) - 1e-9;
};

{
  const pointErr = worst(), arcErr = worst(), startErr = worst();
  const nearErr = worst();
  let near = 0, n = 0, nameBad = 0, markBad = 0, lineBad = 0, wrong = 0, wrongWithoutZero = 0;
  const seen = { inside: 0, outside: 0 };
  const thetas = Array.from({ length: 17 }, (_, i) => 0.0371 + (i * TWO_PI) / 17);
  for (let x = 12; x <= 388; x += 13.1) {
    for (let y = 12; y <= 308; y += 13.3) {
      const A = { x, y };
      if (Math.abs(dist(A, O) - R) < 1) continue;
      thetas.forEach((tb, i) => thetas.forEach((tc, j) => {
        if (i === j) return;
        const g = S.compute(pos(A, on(tb), on(tc)));
        const app = applet(A, on(tb), on(tc), containsRound);
        // B and C on one line through A (to within rounding) are tested apart.
        if (g.oneLine || dist(g.B, g.C) < 1e-3 || dist(g.C, g.D) < 1e-3) return;
        // A line that all but touches: the applet takes the two crossings within
        // a pixel of each other for one, in either order. Compared apart.
        if (dist(g.B, g.D) < 1 || dist(g.C, g.E) < 1) {
          near++;
          for (const k of ["B", "C", "D", "E"]) nearErr(Math.max(0, dist(g[k], app[k]) - 1));
          return;
        }
        n++;
        seen[g.position]++;
        for (const k of ["B", "C", "D", "E"]) pointErr(dist(g[k], app[k]));
        for (const k of ["B", "C", "D", "E"]) if (g.names[k] !== app.names[k]) nameBad++;
        if (g.position === "outside" && g.tangentB !== app.tangentMark) markBad++;
        g.lines.forEach((l, k) => { if (dist(l[0], app.lines[k][0]) > 1e-6 || dist(l[1], app.lines[k][1]) > 1e-6) lineBad++; });
        for (const [mine, theirs] of [[g.arcBC, app.BC], [g.arcDE, app.DE]]) {
          arcErr(mine.measure - Math.abs(theirs.Value));
          // Same set of the circle: compare midpoints (Java angles run the other way).
          const m1 = mine.start + mine.sweep / 2, m2 = -(theirs.Start + theirs.Value / 2);
          startErr(Math.min(mod(m1 - m2), mod(m2 - m1)));
        }
        const asWritten = applet(A, on(tb), on(tc), containsAsWritten);
        const bad = Math.abs(Math.abs(asWritten.BC.Value) - g.arcBC.measure) > 1e-4 ||
          Math.abs(Math.abs(asWritten.DE.Value) - g.arcDE.measure) > 1e-4;
        if (bad) {
          wrong++;
          // Does either minor arc pass the three-o'clock direction, where the applet counts from 0?
          const passes = (p, q) => Math.abs(mod(Math.atan2(p.y - O.y, p.x - O.x)) - mod(Math.atan2(q.y - O.y, q.x - O.x))) > Math.PI;
          if (!passes(g.B, g.C) && !passes(g.D, g.E)) wrongWithoutZero++;
        }
      }));
    }
  }
  check(`D, E and the renaming of B, C match the applet over ${n} positions`, n > 150000 && pointErr.get() < 1e-6, `${n}, ${pointErr.get()}`);
  check("the grid has A both inside and outside", seen.inside > 30000 && seen.outside > 60000, JSON.stringify(seen));
  check(`where a line all but touches (${near}), the two stay within a pixel`, near > 0 && nearErr.get() === 0, `${near} ${nearErr.get()}`);
  check("which names are shown matches the applet", nameBad === 0, String(nameBad));
  check("the tangent mark appears when the applet's does", markBad === 0, String(markBad));
  check("the drawn parts of the two lines match the applet", lineBad === 0, String(lineBad));
  check("arcs match the applet's choice once its Contains goes round the circle", arcErr.get() < 1e-6 && startErr.get() < 1e-6, `${arcErr.get()} ${startErr.get()}`);
  check("as written, the applet picks a wrong arc in some positions", wrong > 0 && wrong < n / 5, `${wrong} of ${n}`);
  check("and only when a short arc passes three o'clock", wrongWithoutZero === 0, String(wrongWithoutZero));
  console.log(`     applet's Contains as written: wrong arc in ${wrong} of ${n} positions (${(100 * wrong / n).toFixed(1)}%)`);
}

/* ----------------------------------------------- 3. the claims on the page */

const N = 24;
const spot = (i) => on(0.0123 + (i * TWO_PI) / N);

// The arc between points i and j (indices) that holds neither k nor l.
function arcWithout(i, j, k, l) {
  const span = (j - i + N) % N;
  const inCcw = (m) => { const d = (m - i + N) % N; return d > 0 && d < span; };
  const forward = !inCcw(k) && !inCcw(l);
  return forward ? (span * TWO_PI) / N : -((N - span) * TWO_PI) / N;
}

function lineCross(p1, p2, p3, p4) {
  const rx = p2.x - p1.x, ry = p2.y - p1.y, sx = p4.x - p3.x, sy = p4.y - p3.y;
  const d = rx * sy - ry * sx;
  if (Math.abs(d) < 1e-7) return null;
  const t = ((p3.x - p1.x) * sy - (p3.y - p1.y) * sx) / d;
  return { x: p1.x + t * rx, y: p1.y + t * ry };
}

{
  const inSum = worst(), outDiff = worst(), eat = worst(), inscribed = worst(), signedErr = worst(), coreArcs = worst(), coreAngle = worst(), letters = worst();
  let inside = 0, outside = 0, parallel = 0, inSigns = true, outSigns = true, sumOutside = Infinity, diffInside = Infinity, outPositive = true, through = Infinity;
  for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) for (let c = b + 1; c < N; c++) for (let d = c + 1; d < N; d++) {
    for (const [l1, l2] of [[[a, b], [c, d]], [[a, c], [b, d]], [[a, d], [b, c]]]) {
      const A = lineCross(spot(l1[0]), spot(l1[1]), spot(l2[0]), spot(l2[1]));
      if (!A) { parallel++; continue; }
      const isIn = dist(A, O) < R;
      isIn ? inside++ : outside++;
      // every labelling: either line first, either end of each line as B or C
      for (const [m, n] of [[l1, l2], [l2, l1]]) for (let e = 0; e < 4; e++) {
        let [i, k] = e & 1 ? [m[1], m[0]] : [m[0], m[1]];   // B, D
        let [j, l] = e & 2 ? [n[1], n[0]] : [n[0], n[1]];   // C, E
        if (!isIn) {                                        // outside: B, C are the farther
          if (dist(A, spot(i)) < dist(A, spot(k))) [i, k] = [k, i];
          if (dist(A, spot(j)) < dist(A, spot(l))) [j, l] = [l, j];
        }
        const B = spot(i), C = spot(j), D = spot(k), E = spot(l);
        const sBC = arcWithout(i, j, k, l);
        const sDE = arcWithout(k, l, i, j);
        const bc = Math.abs(sBC), de = Math.abs(sDE);
        const at = angle(A, B, C), atD = angle(D, B, C), atC = angle(C, D, A);
        if (isIn) { inSum(at - (bc + de) / 2); eat(at - (atD + atC)); diffInside = Math.min(diffInside, Math.abs(at - Math.abs(bc - de) / 2)); }
        else { outDiff(at - (bc - de) / 2); eat(at - (atD - atC)); outPositive = outPositive && bc > de; sumOutside = Math.min(sumOutside, Math.abs(at - (bc + de) / 2)); }
        inscribed(atD - bc / 2); inscribed(atC - de / 2);
        // Read "arc(BDC)" as the arc from B through D to C and the formula fails.
        const viaD = TWO_PI - bc;
        if (Math.abs(bc - Math.PI) > 1e-9) through = Math.min(through, Math.abs(atD - viaD / 2));
        // directed arcs and directed angle (screen angles)
        const sA = Math.atan2((B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x), (B.x - A.x) * (C.x - A.x) + (B.y - A.y) * (C.y - A.y));
        signedErr(sA - (sBC + sDE) / 2);
        if (isIn) inSigns = inSigns && Math.sign(sBC) === Math.sign(sDE); else outSigns = outSigns && Math.sign(sBC) === -Math.sign(sDE);
        // the core, handed the same picture
        const g = S.compute(pos(A, B, C));
        coreArcs(g.arcBC.sweep - sBC); coreArcs(g.arcDE.sweep - sDE);
        coreArcs(dist(g.B, B) + dist(g.D, D) + dist(g.C, C) + dist(g.E, E));
        coreAngle(g.angleA - at); coreAngle(g.formula - at); coreAngle(g.angleD - atD); coreAngle(g.angleC - atC);
        coreAngle(g.directed.angle - (g.directed.bc + g.directed.de) / 2);
        letters(g.position === (isIn ? "inside" : "outside") ? 0 : 1);
      }
    }
  }
  console.log(`     four-point pictures: ${inside} with A inside, ${outside} outside, ${parallel} parallel`);
  check("claim: inside, A is half the sum of the arcs (every chord pair, every labelling)", inside === 10626 && inSum.get() < 1e-6, `${inside} ${inSum.get()}`);
  check("claim: outside, A is half the difference, far arc minus near", outside > 19000 && outDiff.get() < 1e-6 && outPositive, `${outside} ${outDiff.get()}`);
  check("sum and difference cannot be traded: neither arc is ever empty", diffInside > 0.1 && sumOutside > 0.1, `${diffInside} ${sumOutside}`);
  check("claim: angles BDC and DCE are inscribed on arcs BC and DE", inscribed.get() < 1e-6, String(inscribed.get()));
  check("claim: exterior angle theorem, A = BDC - DCE outside and BDC + DCE inside", eat.get() < 1e-6, String(eat.get()));
  check("claim: the directed angle is half the sum of the directed arcs in both cases", signedErr.get() < 1e-6, String(signedErr.get()));
  check("claim: directed arcs agree in sign inside and disagree outside", inSigns && outSigns);
  check("the arc BDC cuts off is the one without D, not the arc through D", through > 1e-3, String(through));
  check("the core finds the same arcs and points as the order round the circle", coreArcs.get() < 1e-6 && letters.get() === 0, String(coreArcs.get()));
  check("the core's angles and formula agree", coreAngle.get() < 1e-6, String(coreAngle.get()));
}

{
  // A on the circle: every triple of the 24 points, both ways of naming B and C.
  const err = worst(), core = worst();
  let n = 0;
  for (let a = 0; a < N; a++) for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    if (a === i || a === j || i === j) continue;
    const A = spot(a);
    const bc = Math.abs(arcWithout(i, j, a, a));
    err(angle(A, spot(i), spot(j)) - bc / 2);
    const g = S.compute(pos(A, spot(i), spot(j)));
    core(g.position === "on" ? 0 : 1);
    core(g.arcBC.measure - bc); core(g.arcDE.measure); core(g.formula - g.angleA); core(g.angleD - g.angleA); core(g.angleC);
    core(dist(g.D, g.A) + dist(g.E, g.A));
    n++;
  }
  check(`claim: on the circle, A is half the one arc BC (${n} pictures)`, n === 24 * 23 * 22 && err.get() < 1e-6 && core.get() < 1e-6, `${err.get()} ${core.get()}`);
}

{
  // Tangents from many outside points, with C all round.
  const err = worst(), core = worst(), chordErr = worst();
  let n = 0;
  for (let k = 0; k < 40; k++) {
    for (const reach of [1.05, 1.2, 1.5]) {
      const A = { x: O.x + reach * R * Math.cos(k * TWO_PI / 40), y: O.y + reach * R * Math.sin(k * TWO_PI / 40) };
      for (const B of S.tangentPoints(A)) for (let m = 0; m < 30; m++) {
        const g = S.compute(pos(A, B, on(0.05 + m * TWO_PI / 30)));
        if (g.oneLine || dist(g.B, g.C) < 1 || dist(g.C, g.E) < 0.01) continue;
        const mid = (p, q, w) => { // the arc pq without w, measured through central angles
          const c = angle(O, p, q);
          const half = Math.atan2(p.y - O.y, p.x - O.x) + mod(Math.atan2(q.y - O.y, q.x - O.x) - Math.atan2(p.y - O.y, p.x - O.x)) / 2;
          const holds = angle(O, on(half), w) < mod(Math.atan2(q.y - O.y, q.x - O.x) - Math.atan2(p.y - O.y, p.x - O.x)) / 2;
          const ccwIsShort = mod(Math.atan2(q.y - O.y, q.x - O.x) - Math.atan2(p.y - O.y, p.x - O.x)) <= Math.PI;
          return holds === ccwIsShort ? TWO_PI - c : c;
        };
        const bc = mid(g.B, g.C, g.E), de = mid(g.B, g.E, g.C);
        err(angle(g.A, g.B, g.C) - (bc - de) / 2);
        core(g.tangentB ? 0 : 1); core(g.arcBC.measure - bc); core(g.arcDE.measure - de); core(g.formula - g.angleA);
        core(g.angleD - g.angleC - g.angleA);
        // angle between the tangent and the chord BE is half the arc BE
        chordErr(angle(g.B, g.A, g.E) - de / 2);
        n++;
      }
    }
  }
  check(`claim: with AB a tangent, A is still half the difference (${n} pictures)`, n > 5000 && err.get() < 1e-5 && core.get() < 1e-5, `${n} ${err.get()} ${core.get()}`);
  check("the angle between a tangent and a chord is half the arc between them", chordErr.get() < 1e-5, String(chordErr.get()));
}

{
  // The special case: AB tangent and BC across the circle.
  const right = worst(), equalAngles = worst(), half = worst();
  let whole = Infinity, n = 0;
  for (let k = 0; k < 72; k++) for (const reach of [1.1, 1.35, 1.6]) {
    const A = { x: O.x + reach * R * Math.cos(k * TWO_PI / 72), y: O.y + reach * R * Math.sin(k * TWO_PI / 72) };
    for (const B of S.tangentPoints(A)) {
      const g = S.compute(pos(A, B, { x: 2 * O.x - B.x, y: 2 * O.y - B.y }));
      right(angle(g.B, g.A, g.C) - Math.PI / 2);
      right(angle(g.E, g.B, g.C) - Math.PI / 2);
      equalAngles(angle(g.B, g.A, g.E) - angle(g.C, g.B, g.E));
      const be = angle(O, g.B, g.E);
      half(angle(g.B, g.A, g.E) - be / 2);
      whole = Math.min(whole, Math.abs(angle(g.B, g.A, g.E) - be));
      n++;
    }
  }
  check(`claim: tangent and diameter give right angles ABC and BEC (${n} pictures)`, right.get() < 1e-5, String(right.get()));
  check("claim: angle ABE equals angle BCE", equalAngles.get() < 1e-5, String(equalAngles.get()));
  check("the page's 'same measure as the arc BE' is false: it is half the arc", half.get() < 1e-5 && whole > 0.1, `${half.get()} ${whole}`);
}

{
  // Degenerate pictures.
  const A0 = { x: 40, y: 160 };
  let g = S.compute(pos(A0, on(0), on(Math.PI)));
  check("outside, both lines the same: angle 0 and the arcs cancel", g.oneLine && g.angleA < 1e-9 && Math.abs(g.formula) < 1e-9);
  const err = worst();
  for (let k = 0; k < 36; k++) {
    const B = on(k * TWO_PI / 36 + 0.01), C = on(k * TWO_PI / 36 + 2.2);
    const A = { x: B.x + 0.4 * (C.x - B.x), y: B.y + 0.4 * (C.y - B.y) };
    const h = S.compute(pos(A, B, C));
    err(h.angleA - Math.PI); err(h.formula - Math.PI); err(h.arcBC.measure + h.arcDE.measure - TWO_PI);
    err(h.oneLine ? 0 : 1); err(h.angleD === null && h.angleC === null ? 0 : 1);
  }
  check("inside, one straight line: angle 180 and the arcs make the whole circle", err.get() < 1e-6, String(err.get()));
  g = S.compute(pos({ x: 215, y: 170 }, on(1), on(1)));
  check("B on C: angle 0 and empty arcs", g.angleA < 1e-9 && g.arcBC.measure === 0 && g.arcDE.measure < 1e-6);
  const centre = worst();
  for (let k = 1; k < 36; k++) {
    const h = S.compute(pos({ ...O }, on(0), on(k * Math.PI / 36 * 1.99)));
    centre(h.arcBC.measure - h.arcDE.measure); centre(h.angleA - h.arcBC.measure);
  }
  check("A at the centre: equal arcs, the central angle", centre.get() < 1e-6, String(centre.get()));
  g = S.compute(pos(on(1), on(1), on(3)));
  check("A on top of B: nothing is worked out", g.touching === "B" && g.angleA === null && g.formula === null);
}

done("secant-angle");
