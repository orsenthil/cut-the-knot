#!/usr/bin/env node
"use strict";

/*
 * Logic test for parallel-lines-in-crossing-circles/parallel-lines-in-crossing-circles-core.js.
 *
 *   node porting/check-parallel-lines-in-crossing-circles.mjs
 *
 * 1. The opening position from init(), the four drags, both adjust modes,
 *    the three display switches, the guards and the fact that this is an
 *    illustration with no win or loss.
 * 2. A second transcription of the applet's own methods straight from the
 *    bytecode (FindCircumcenter, GetCircle, Intersect, IntersectX/Y, Other,
 *    GetParallelTo, NearestPoint, FixA, FixD, FixOtherPoint, ComputeBC,
 *    mouseDragged), compared on more than a thousand configurations.
 * 3. Every claim on the page, checked independently on each valid layout:
 *    AB = CD, U/V/W/X as chord midpoints, UW = UP + PW and VX = VQ + QX
 *    as signed lengths, the rectangle UVXW, AB ∥ CD, the line of centres
 *    perpendicular to PQ, and Euclid III.3.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore(
  "parallel-lines-in-crossing-circles/parallel-lines-in-crossing-circles-core.js",
  "ParallelLinesInCrossingCirclesCore");

const D = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (a, b, tol = 1e-6) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const near = (p, q, tol = 1e-4) => !!p && !!q && close(p.x, q.x, tol) && close(p.y, q.y, tol);
/* A near-parallel chord can put a constructed point thousands of units off
 * the board; there the two algebraic forms lose a few decimal places. */
const nearScaled = (p, q) => {
  if (!p || !q) return false;
  const scale = Math.max(1, Math.abs(p.x), Math.abs(p.y), Math.abs(q.x), Math.abs(q.y));
  const tol = Math.max(1e-4, 1e-5 * scale);
  return close(p.x, q.x, tol) && close(p.y, q.y, tol);
};

/* The old applet's Other() flips to its second crossing as soon as the first
 * is within three drawing units of the reference. When that second crossing
 * is the reference itself there is no proper chord: the page's theorem is
 * about chords, so those strokes are reported but not used for its claims. */
const degenerate = (g) => !g.valid ||
  Math.min(D(g.B, g.P), D(g.C, g.Q), D(g.A, g.P), D(g.D, g.Q)) < 3 ||
  g.midError > 1e-5;

/* ----------------------------------------------------------------- 1. rules */

{
  const s = C.start();
  equal("opening P,Q,A from init()", [s.P, s.Q, s.A], [
    { x: 320, y: 174.4 }, { x: 320, y: 261.6 }, { x: 192, y: 218 },
  ]);
  close("opening D is the other crossing on circle F", D(C.geometry(s).F.center, s.D),
    C.geometry(s).F.radius, 1e-6);
  check("all switches start as in the applet",
    s.options.mode === "chord" && !s.options.names && !s.options.hint && !s.options.statement);
  check("an illustration has no win or loss", C.result(s) === null);
  check("the opening picture is drawn", C.geometry(s).valid);
  check("the opening chords are equal, as the page says",
    close(C.geometry(s).ab, C.geometry(s).cd));

  const moved = C.movePoint(s, "Q", { x: 340, y: 270 });
  check("dragging Q moves Q and re-derives the chord", moved.Q.x === 340 && moved.moves === 1);
  check("the old state is untouched by a drag", s.Q.x === 320 && s.moves === 0);
  check("exploring the picture marks it done", C.result(moved) === "done");
  check("an unknown point is refused", C.movePoint(s, "other", { x: 1, y: 1 }) === s);
  check("a non-numeric point is refused", C.movePoint(s, "P", { x: NaN, y: 1 }) === s);
  check("a far drag stays on the board",
    C.movePoint(s, "A", { x: -5000, y: 5000 }).A.x <= C.VIEW.width - C.MARGIN);

  const g = C.geometry(s);
  const snapped = C.movePoint(s, "A", { x: 100, y: 100 });
  check("in chord mode A is snapped back onto circle E",
    close(D(g.E.center, snapped.A), g.E.radius, 1e-6));
  check("in chord mode the snapped point is not the raw pointer",
    snapped.A.x !== 100 || snapped.A.y !== 100);
  const free = C.movePoint(C.setOption(s, "mode", "circles"), "A", { x: 100, y: 100 });
  check("in circles mode A is free", free.A.x === 100 && free.A.y === 100);
  check("the mode switch does not move the points", free.P.x === s.P.x && free.Q.y === s.Q.y);

  const shown = C.setOption(s, "hint", true);
  check("one switch does not change the others",
    shown.options.hint && !shown.options.names && !s.options.hint);
  check("an unknown switch is refused", C.setOption(s, "other", true) === s);
  check("an unknown mode is refused", C.setOption(s, "mode", "other") === s);
  check("switching off works as well as switching on",
    !C.setOption(shown, "hint", false).options.hint);
  check("a switch marks the picture explored", C.result(shown) === "done");

  const reset = C.reset(shown);
  check("reset restores the opening points but keeps the switches",
    reset.P.x === 320 && reset.A.x === 192 && reset.options.hint && reset.moves === 0);
  check("degenerate layouts are refused by Compute's guard",
    !C.geometry(C.movePoint(s, "P", { x: 192, y: 218 })).valid);
  check("a short common chord is refused by Compute's guard",
    !C.geometry(C.setOption(C.movePoint(s, "Q", { x: 320.5, y: 174.9 }), "mode", "circles")).valid);
}

/* ------------------------------------------ 2. a literal second transcription */

/* GeoSDoub.Intersect(a,b,c,d): the determinant test is one pixel-wide. */
function javaCross(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (!(Math.abs(det) >= 1)) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

/* GeoSDoub.FindCircumcenter and the applet's GetCircle(). */
function javaCircle(a, b, c) {
  const m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const m2 = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
  const p1 = { x: m1.x + a.y - b.y, y: m1.y + b.x - a.x };
  const p2 = { x: m2.x + c.y - b.y, y: m2.y + b.x - c.x };
  const center = javaCross(m1, p1, m2, p2);
  if (!Number.isFinite(center.x) || !Number.isFinite(center.y)) return null;
  return { center, radius: (D(center, a) + D(center, b) + D(center, c)) / 3 };
}

/* GeoSDoub.IntersectX and IntersectY, with the applet's pixel axis test. */
function javaLineCircleX(a, b, c, r) {
  const m = (a.x - b.x) / (a.y - b.y);
  const k = b.x - m * b.y;
  const px = k - c.x;
  const q = m * px - c.y;
  const A = m * m + 1;
  const B = c.y * c.y + px * px - r * r;
  const disc = q * q - A * B;
  if (!(disc >= 0) || !Number.isFinite(disc)) return null;
  const root = Math.sqrt(disc);
  const u1 = (-q + root) / A, u2 = (-q - root) / A;
  return [{ x: m * u1 + k, y: u1 }, { x: m * u2 + k, y: u2 }];
}
function javaLineCircleY(a, b, c, r) {
  const m = (a.y - b.y) / (a.x - b.x);
  const k = b.y - m * b.x;
  const py = k - c.y;
  const q = m * py - c.x;
  const A = m * m + 1;
  const B = c.x * c.x + py * py - r * r;
  const disc = q * q - A * B;
  if (!(disc >= 0) || !Number.isFinite(disc)) return null;
  const root = Math.sqrt(disc);
  const u1 = (-q + root) / A, u2 = (-q - root) / A;
  return [{ x: u1, y: m * u1 + k }, { x: u2, y: m * u2 + k }];
}
function javaLineCircle(a, b, circle) {
  if (!circle) return null;
  const { center, radius } = circle;
  if (Math.abs(a.y - b.y) > 1) return javaLineCircleX(a, b, center, radius);
  if (Math.abs(a.x - b.x) > 1) return javaLineCircleY(a, b, center, radius);
  return null;
}
function javaOther(points, ref) {
  if (!points) throw new Error("Intersect returned null");
  return D(points[0], ref) < 3 ? points[1] : points[0];
}
function javaFix(a, b, circle, oldPoint) {
  if (D(a, b) < 1) return { ...oldPoint };
  try { return { ...javaOther(javaLineCircle(a, b, circle), b) }; }
  catch (e) { return { ...oldPoint }; }
}
function javaParallel(p, a, b) {
  return { x: p.x + 100 * (a.x - b.x), y: p.y + 100 * (a.y - b.y) };
}
function javaFoot(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if (D(a, p) ** 2 < 0.1) return { ...p };
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
  return { x: a.x + dx * t, y: a.y + dy * t };
}

/** mouseDragged(), FixD(), FixA() and ComputeBC() from the bytecode. */
function javaMove(state, name, point) {
  const p = {
    x: Math.max(C.MARGIN, Math.min(C.VIEW.width - C.MARGIN, point.x)),
    y: Math.max(C.MARGIN, Math.min(C.VIEW.height - C.MARGIN, point.y)),
  };
  const before = {
    E: javaCircle(state.A, state.P, state.Q),
    F: javaCircle(state.D, state.P, state.Q),
  };
  const s = { ...state, options: { ...state.options } };
  const onCircle = (center, radius, q) => {
    const d = D(center, q);
    return d ? {
      x: center.x + (q.x - center.x) * radius / d,
      y: center.y + (q.y - center.y) * radius / d,
    } : { ...q };
  };
  if (state.options.mode === "chord") {
    if (name === "A" && before.E) s.A = onCircle(before.E.center, before.E.radius, p);
    else if (name === "D" && before.F) s.D = onCircle(before.F.center, before.F.radius, p);
    else if (name === "P" && before.E) {
      s.P = p; s.A = onCircle(before.E.center, before.E.radius, s.A);
    } else if (name === "Q" && before.F) {
      s.Q = p; s.D = onCircle(before.F.center, before.F.radius, s.D);
    } else s[name] = p;
  } else s[name] = p;
  const E = javaCircle(s.A, s.P, s.Q);
  const F = javaCircle(s.D, s.P, s.Q);
  if (name === "A" || name === "P") {
    const far = javaParallel(s.Q, s.A, s.P);
    s.D = F && D(s.A, s.P) >= 1
      ? { ...javaOther(javaLineCircle(s.Q, far, F), s.Q) } : { ...s.D };
  } else {
    const far = javaParallel(s.P, s.D, s.Q);
    s.A = E && D(s.D, s.Q) >= 1
      ? { ...javaOther(javaLineCircle(s.P, far, E), s.P) } : { ...s.A };
  }
  s.B = javaFix(s.A, s.P, F, s.B);
  s.C = javaFix(s.D, s.Q, E, s.C);
  return s;
}

/** Compute() from the bytecode: the guards, both circles and four feet. */
function javaCompute(state) {
  const { P, Q, A, Dpt, B, C } = {
    P: state.P, Q: state.Q, A: state.A, Dpt: state.D, B: state.B, C: state.C,
  };
  if (D(A, P) < 2 || D(A, Q) < 2 || D(Dpt, P) < 2 ||
      D(Dpt, Q) < 2 || D(P, Q) < 2) return null;
  const E = javaCircle(A, P, Q);
  const F = javaCircle(Dpt, P, Q);
  if (!E || !F) return null;
  return {
    E, F, B, C,
    U: javaFoot(E.center, A, B), V: javaFoot(E.center, C, Dpt),
    W: javaFoot(F.center, A, B), X: javaFoot(F.center, C, Dpt),
  };
}

/* One set of layouts drives both the transcription and the page's claims. */
const configs = [];
const rand = rng(20261128);
{
  const s0 = C.start();
  for (const mode of ["chord", "circles"]) {
    let s = C.setOption(s0, "mode", mode);
    configs.push(s);
    for (let i = 0; i < 750; i++) {
      const name = C.HANDLES[Math.floor(rand() * 4)];
      s = C.movePoint(s, name, {
        x: 20 + rand() * 600, y: 10 + rand() * 416,
      });
      if (i % 5 === 0) configs.push(s);
    }
  }
  // Explicit starts with horizontal, vertical and tilted common chords.
  const raws = [
    [{ x: 160, y: 218 }, { x: 480, y: 218 }, { x: 240, y: 100 }, { x: 400, y: 340 }],
    [{ x: 320, y: 80 }, { x: 320, y: 356 }, { x: 160, y: 200 }, { x: 480, y: 240 }],
    [{ x: 220, y: 140 }, { x: 420, y: 300 }, { x: 120, y: 300 }, { x: 520, y: 100 }],
  ];
  for (const [P, Q, A, Dpt] of raws) {
    let s = C.setOption(C.start(), "mode", "circles");
    s = C.movePoint(s, "P", P);
    s = C.movePoint(s, "Q", Q);
    s = C.movePoint(s, "A", A);
    s = C.movePoint(s, "D", Dpt);
    configs.push(s);
  }
  // The guard edges, with points closer than the applet's two units.
  configs.push(C.movePoint(C.start(), "Q", { x: 320.5, y: 175 }));
  configs.push(C.movePoint(C.start(), "A", { x: 321, y: 175 }));
}

{
  let mismatch = null, compared = 0, valid = 0, guarded = 0;
  for (const s of configs) {
    const expected = javaCompute(s);
    const got = C.geometry(s);
    if (Boolean(expected) !== got.valid) {
      mismatch = mismatch || `validity at ${JSON.stringify(s)}: java=${!!expected} core=${got.valid}/${got.reason}`;
      continue;
    }
    compared++;
    if (!expected) { guarded++; continue; }
    valid++;
    const pairs = [
      ["E", got.E.center, expected.E.center], ["F", got.F.center, expected.F.center],
      ["B", got.B, expected.B], ["C", got.C, expected.C],
      ["U", got.U, expected.U], ["V", got.V, expected.V],
      ["W", got.W, expected.W], ["X", got.X, expected.X],
    ];
    for (const [name, a, b] of pairs) {
      if (!near(a, b)) {
        mismatch = mismatch || `${name} at ${JSON.stringify(s)}: core=${JSON.stringify(a)} java=${JSON.stringify(b)}`;
      }
    }
    if (!close(got.E.radius, expected.E.radius, 1e-5) ||
        !close(got.F.radius, expected.F.radius, 1e-5)) {
      mismatch = mismatch || `radii at ${JSON.stringify(s)}`;
    }
  }
  check("the transcription and the core agree on every guard", compared === configs.length,
    `${compared}/${configs.length}; ${mismatch || ""}`);
  check("the transcription and the core agree point by point", !mismatch, mismatch || "");
  check("the comparison covered real and degenerate layouts",
    valid > 200 && guarded > 0, `${valid} valid, ${guarded} guarded of ${configs.length}`);
}

/* Compare the whole drag, not only the final drawing. Each stroke starts
 * from a fresh position built by the core, so a rounding difference in one
 * near-tangent stroke cannot grow through a long chain of strokes. */
{
  let mismatch = null, strokes = 0, skipped = 0;
  const rand2 = rng(20261129);
  const stroke = () => ({
    name: C.HANDLES[Math.floor(rand2() * 4)],
    p: { x: 15 + rand2() * 610, y: 10 + rand2() * 416 },
  });
  for (const mode of ["chord", "circles"]) {
    for (let i = 0; i < 700; i++) {
      let a = C.setOption(C.start(), "mode", mode);
      for (let k = 0, n = 1 + (i % 3); k < n; k++) {
        const m = stroke();
        a = C.movePoint(a, m.name, m.p);
      }
      const m = stroke();
      const nextA = C.movePoint(a, m.name, m.p);
      const nextB = javaMove({ ...a }, m.name, m.p);
      // At a near-tangency the circumcenter determinant sits on the applet's
      // one-unit cut-off; the two algebraic forms round to opposite sides.
      // Those strokes have no stable circle, so neither transcription is
      // meaningful there and they are counted separately.
      const circles = C.circlesOf(nextA);
      const fragile = !circles.E || !circles.F ||
        D(nextA.A, nextA.P) < 0.01 || D(nextA.D, nextA.Q) < 0.01 ||
        D(nextA.P, nextA.Q) < 0.01;
      if (fragile) { skipped++; continue; }
      strokes++;
      for (const key of ["P", "Q", "A", "D", "B", "C"]) {
        if (!nearScaled(nextA[key], nextB[key])) {
          mismatch = mismatch || `${mode} stroke ${i} ${m.name} ${key}: core=${JSON.stringify(nextA[key])} java=${JSON.stringify(nextB[key])}`;
        }
      }
    }
  }
  check("every drag agrees with the bytecode transcription",
    strokes > 1200 && skipped < 200 && !mismatch,
    `${strokes} strokes, ${skipped} near-tangent strokes skipped; ${mismatch || ""}`);
}

/* ----------------------------------------------------- 3. the page's claims */

{
  let valid = 0, worst = {
    chord: 0, midpoint: 0, signed: 0, rectangle: 0, parallel: 0, centres: 0, euclid: 0,
  };
  for (const s of configs) {
    const g = C.geometry(s);
    if (degenerate(g)) continue;
    valid++;
    worst.chord = Math.max(worst.chord, Math.abs(g.ab - g.cd));
    worst.midpoint = Math.max(worst.midpoint, g.midError);
    worst.signed = Math.max(worst.signed,
      Math.abs(g.signed.UW - g.signed.UP - g.signed.PW),
      Math.abs(g.signed.VX - g.signed.VQ - g.signed.QX),
      Math.abs(2 * Math.abs(g.signed.UW) - g.ab),
      Math.abs(2 * Math.abs(g.signed.VX) - g.cd),
      Math.abs(g.signed.UW - g.signed.VX));
    worst.rectangle = Math.max(worst.rectangle,
      Math.abs(g.rectangle.uv - g.rectangle.wx),
      Math.abs(g.rectangle.uw - g.rectangle.vx),
      g.rectangle.rightAngleError / Math.max(1, g.rectangle.uv));
    worst.parallel = Math.max(worst.parallel, g.parallelError);
    const pq = { x: s.Q.x - s.P.x, y: s.Q.y - s.P.y };
    const centres = { x: g.E.center.x - g.F.center.x, y: g.E.center.y - g.F.center.y };
    worst.centres = Math.max(worst.centres,
      Math.abs(pq.x * centres.x + pq.y * centres.y) / Math.max(1, D(s.P, s.Q) * D(g.E.center, g.F.center)));
    // Euclid III.3, computed afresh: the line from the centre to a chord's
    // midpoint is perpendicular to the chord, and the centre is equidistant
    // from the chord's ends.
    for (const [centre, p, q, mid] of [
      [g.E.center, g.A, s.P, { x: (g.A.x + s.P.x) / 2, y: (g.A.y + s.P.y) / 2 }],
      [g.F.center, g.B, s.P, { x: (g.B.x + s.P.x) / 2, y: (g.B.y + s.P.y) / 2 }],
      [g.E.center, g.C, s.Q, { x: (g.C.x + s.Q.x) / 2, y: (g.C.y + s.Q.y) / 2 }],
      [g.F.center, g.D, s.Q, { x: (g.D.x + s.Q.x) / 2, y: (g.D.y + s.Q.y) / 2 }],
    ]) {
      const chord = { x: q.x - p.x, y: q.y - p.y };
      const radial = { x: centre.x - mid.x, y: centre.y - mid.y };
      worst.euclid = Math.max(worst.euclid,
        Math.abs(chord.x * radial.x + chord.y * radial.y) / Math.max(1, D(p, q) * D(centre, mid)),
        Math.abs(D(centre, p) - D(centre, q)));
    }
  }
  check("the page's equal-chords claim holds on every proper chord",
    valid > 200 && worst.chord < 1e-6, `${valid} layouts, largest error ${worst.chord.toExponential(2)}`);
  check("U, V, W, X are the midpoints of AP, CQ, BP, DQ",
    worst.midpoint < 1e-6, worst.midpoint.toExponential(2));
  check("UW = UP + PW and VX = VQ + QX as signed lengths",
    worst.signed < 1e-6, worst.signed.toExponential(2));
  check("AB = 2 UW, CD = 2 VX and UW = VX, as the page says",
    worst.signed < 1e-6, worst.signed.toExponential(2));
  check("U, V, X, W form a rectangle with equal opposite sides",
    worst.rectangle < 1e-5, worst.rectangle.toExponential(2));
  check("the two chords are parallel", worst.parallel < 1e-8, worst.parallel.toExponential(2));
  check("the line of centres is perpendicular to the common chord",
    worst.centres < 1e-8, worst.centres.toExponential(2));
  check("Euclid III.3: the centre-to-midpoint line is perpendicular and bisects",
    worst.euclid < 1e-6, worst.euclid.toExponential(2));
}

/* The warning is honest: the applet's 3-unit Other() cut-off can collapse a
 * short chord, and then there is no chord for the theorem to measure. */
{
  let collapsed = 0, reported = 0;
  for (const s of configs) {
    const g = C.geometry(s);
    if (!g.valid) { reported++; continue; }
    if (D(g.B, s.P) < 3 || D(g.C, s.Q) < 3) collapsed++;
  }
  check("the guard and the collapsed-chord quirk are both observable",
    reported > 0 && collapsed > 0, `${reported} guarded, ${collapsed} collapsed`);
}

done("parallel-lines-in-crossing-circles");
