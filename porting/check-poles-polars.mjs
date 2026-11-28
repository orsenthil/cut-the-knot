#!/usr/bin/env node
"use strict";

/*
 * Logic test for poles-polars/poles-polars-core.js.
 *
 *   node porting/check-poles-polars.mjs
 *
 * The cut-the-knot page states that the four tangents form a circumscribed
 * quadrilateral, gives all eight pole/polar pairs for A..D and A'..D', says
 * that M's polar is KP, K's is MP and P's is KM, that the two outer diagonals
 * meet at P, that K, L, M, N are collinear, and gives three harmonic ratios.
 * Sections 1 and 2 check those claims on hundreds of quadrilaterals with
 * independent exact geometry. Section 3 is a second, literal transcription of
 * DrawConfiguration, GetTangent, NearestPoint, GetOrthocenter,
 * GetCircumcircle and the three drag handlers from the bytecode, compared with
 * the core over a large sweep including the applet's NaN/parallel cut-off.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("poles-polars/poles-polars-core.js", "PolesPolarsCore");
const NAMES = C.VERTEX_NAMES;
const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
const dot = (p, q) => p.x * q.x + p.y * q.y;
const cross = (p, q) => p.x * q.y - p.y * q.x;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const good = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const near = (p, q, eps = 1e-6, scale = 1) =>
  good(p) && good(q) && Math.abs(p.x - q.x) < eps * scale && Math.abs(p.y - q.y) < eps * scale;

/* Independent, scale-free intersection and line algebra for the page's claims. */
function exactInter(a, b, c, d) {
  const r = sub(b, a), s = sub(d, c), den = cross(r, s);
  if (!Number.isFinite(den) || Math.abs(den) < 1e-10) return null;
  const t = cross(sub(c, a), s) / den;
  return add(a, mul(r, t));
}
function coeff(a, b) {
  const v = { x: a.y - b.y, y: b.x - a.x };
  const len = Math.hypot(v.x, v.y);
  return len ? { x: v.x / len, y: v.y / len, c: (a.x * b.y - b.x * a.y) / len } : null;
}
function residual(line, p) {
  return line ? line.x * p.x + line.y * p.y + line.c : NaN;
}
function polarOf(p, centre, radius) {
  const d = sub(p, centre), len = Math.hypot(d.x, d.y);
  return len ? { x: d.x / len, y: d.y / len, c: -(dot(d, centre) + radius * radius) / len } : null;
}
function onLine(line, p, scale) {
  return Number.isFinite(residual(line, p)) && Math.abs(residual(line, p)) < 1e-7 * scale;
}
/** The page's ratio: (AX/AY)/(BX/BY), with X and Y on the same line. */
function cr(a, b, x, y) {
  const direction = sub(b, a);
  const t = (p) => dot(sub(p, a), direction) / dot(direction, direction);
  return ((t(x) - t(a)) / (t(y) - t(a))) / ((t(x) - t(b)) / (t(y) - t(b)));
}

/* Many well-spread quadrilaterals, including the applet's starting angles. */
function randomAngles(seed) {
  const rnd = rng(seed);
  const offsets = [0, 0.3 + rnd() * 1.5, 2.7 + rnd() * 1.9, 4.4 + rnd() * 1.3];
  const jitter = offsets.map((v) => v + (rnd() - 0.5) * 0.25);
  return { A: jitter[0], B: jitter[1], C: jitter[2], D: jitter[3] };
}
function make(seed) {
  return C.start({ angles: randomAngles(seed), center: { x: 235, y: 175 }, radius: 68 });
}

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  equal("the applet's four starting angles keep their order A, B, C, D",
    [s.angles.A, s.angles.B, s.angles.C, s.angles.D],
    [0, Math.PI / 2, 4.1887902047863905, 5.235987755982989]);
  check("the start sits at the board centre with radius min(width,height)/5",
    s.center.x === C.CENTRE.x && s.center.y === C.CENTRE.y && s.radius === C.RADIUS &&
    C.RADIUS === Math.min(C.WIDTH, C.HEIGHT) / 5);
  check("all four checkboxes start on, as in the page's teaching applet",
    C.OPTIONS.every((key) => s.options[key]) && C.result(s) === null && s.moves === 0);
  const p = C.positions(s);
  check("R sits one radius left of O and A..D sit on the circle",
    near(p.R, { x: s.center.x - s.radius, y: s.center.y }) &&
    NAMES.every((n) => Math.abs(dist(p[n], s.center) - s.radius) < 1e-9));
  check("ShowNames=0 reproduces the other applet's four unticked boxes",
    C.OPTIONS.every((key) => !C.start({ showNames: false }).options[key]));

  const movedO = C.movePoint(s, "O", { x: 200, y: 120 });
  check("dragging O translates the circle and keeps every angle",
    movedO && movedO.center.x === 200 && movedO.center.y === 120 &&
    NAMES.every((n) => Math.abs(movedO.angles[n] - s.angles[n]) < 1e-12) &&
    near(C.vertices(movedO).A, { x: 200 + s.radius, y: 120 }) && !s.explored);

  const movedR = C.movePoint(s, "R", { x: s.center.x - 40, y: s.center.y });
  check("dragging R changes the radius and UpdateBPoints snaps A..D radially",
    movedR && Math.abs(movedR.radius - 40) < 1e-12 &&
    NAMES.every((n) => {
      const before = C.vertices(s)[n], after = C.vertices(movedR)[n];
      return Math.abs(dist(after, movedR.center) - 40) < 1e-9 &&
        Math.abs(Math.atan2(after.y - movedR.center.y, after.x - movedR.center.x) -
          Math.atan2(before.y - s.center.y, before.x - s.center.x)) < 1e-9;
    }));

  const movedA = C.movePoint(s, "A", { x: s.center.x, y: s.center.y + s.radius });
  check("dragging A keeps the circle and only changes its angle",
    movedA && Math.abs(movedA.angles.A - Math.PI / 2) < 1e-12 &&
    movedA.radius === s.radius && movedA.center.x === s.center.x &&
    Math.abs(movedA.angles.B - s.angles.B) < 1e-12);

  check("border, centre, unknown handle and non-finite drags are refused",
    C.movePoint(s, "A", { x: 2, y: 100 }) === null &&
    C.movePoint(s, "A", { x: 479, y: 359 }) === null &&
    C.movePoint(s, "A", { x: NaN, y: 100 }) === null &&
    C.movePoint(s, "A", { x: s.center.x, y: s.center.y }) === null &&
    C.movePoint(s, "R", { x: s.center.x, y: s.center.y }) === null &&
    C.movePoint(s, "A′", { x: 300, y: 100 }) === null);

  check("each checkbox toggles on its own and unknown options are refused",
    C.OPTIONS.every((key) => {
      const next = C.setOption(s, key, false);
      return next && !next.options[key] && C.OPTIONS.every((k) => k === key || next.options[k]);
    }) && C.setOption(s, "mode", "x") === null);

  const reset = C.reset(C.setOption(movedA, "magicAxis", false));
  check("Reset restores the picture but keeps the checkboxes, and exploring ends it",
    near(reset.center, C.CENTRE) && reset.radius === C.RADIUS &&
    NAMES.every((n) => Math.abs(reset.angles[n] - s.angles[n]) < 1e-12) &&
    !reset.options.magicAxis && C.result(reset) === "done" && C.result(s) === null);

  check("the applet's label conditions are reproduced for every option set",
    [0, 1, 2, 3].every((mask) => {
      const options = Object.fromEntries(C.OPTIONS.map((k, i) => [k, !!(mask & (1 << i))]));
      const shown = C.visibleLabels(C.start({ options }));
      const order = C.OPTIONS;
      return ["O", "A", "B", "C", "D", "A′", "B′", "C′", "D′", "P"].every((n) => shown.has(n)) &&
        shown.has("L") === !!options[order[2]] && shown.has("N") === !!options[order[2]] &&
        shown.has("K") === (!!options[order[1]] || !!options[order[3]]) &&
        shown.has("M") === (!!options[order[1]] || !!options[order[3]]) &&
        shown.size === 10 + (options.extendLines ? 2 : 0) +
          ((options.showInscribed || options.magicAxis) ? 2 : 0);
    }));

  const collapsed = C.start({ angles: { A: 1, B: 1, C: 2, D: 4 } });
  const collapsedFigure = C.compute(collapsed);
  check("coincident vertices give parallel tangents and the applet skips drawing",
    !collapsedFigure.valid && !good(collapsedFigure.primed.AP) &&
    /parallel/.test(C.describe(collapsed, collapsedFigure)));
  check("the status sentence names the primed points and the common meeting point",
    /A′, B′,\s*C′ and D′/.test(C.describe(s, C.compute(s))) && /meet at P/.test(C.describe(s)));
}

/* ------------------------------------------- 2. every claim on the page */

{
  const cases = [];
  for (let seed = 1; seed <= 320; seed++) {
    const s = make(seed);
    const g = C.compute(s);
    if (g.valid) cases.push({ s, g, p: C.vertices(s), scale: s.radius });
  }
  check("320 generated quadrilaterals give constructible tangent crossings",
    cases.length === 320, `${cases.length} valid`);

  let circumscribed = 0, polePairs = 0, innerPoles = 0, diagonalsMeet = 0;
  let collinear = 0, axisHits = 0, harmonicPairs = 0, orthocentreCircle = 0;
  for (const { s, g, p, scale } of cases) {
    const O = s.center, r = s.radius;
    const primed = { AP: g.primed.AP, BP: g.primed.BP, CP: g.primed.CP, DP: g.primed.DP };

    // A'B'C'D' is circumscribed: each side is the tangent at B, C, D, A.
    const touches = [
      ["B", primed.AP, primed.BP], ["C", primed.BP, primed.CP],
      ["D", primed.CP, primed.DP], ["A", primed.DP, primed.AP],
    ];
    if (touches.every(([name, u, v]) => {
      const line = coeff(u, v), radial = sub(p[name], O);
      // The tangent's unit normal points along the radius, so the signed
      // distance from the centre to the side line is exactly the radius.
      return onLine(line, p[name], scale) &&
        Math.abs(Math.abs(dot(line, radial)) - r) < 1e-7 * scale;
    })) circumscribed++;

    // The page's first table, then its second table.
    const table1 = [
      ["A", primed.DP, primed.AP], ["B", primed.AP, primed.BP],
      ["C", primed.BP, primed.CP], ["D", primed.CP, primed.DP],
      [primed.AP, p.A, p.B], [primed.BP, p.B, p.C],
      [primed.CP, p.C, p.D], [primed.DP, p.D, p.A],
    ];
    for (const [pole, u, v] of table1) {
      const pt = typeof pole === "string" ? p[pole] : pole;
      if (onLine(polarOf(pt, O, r), u, scale) && onLine(polarOf(pt, O, r), v, scale)) polePairs++;
    }
    const table2 = [[g.M, g.K, g.P], [g.K, g.M, g.P], [g.P, g.K, g.M]];
    if (table2.every(([pole, u, v]) =>
      onLine(polarOf(pole, O, r), u, scale) && onLine(polarOf(pole, O, r), v, scale))) innerPoles++;

    // The two diagonals of the outer quadrilateral meet at P.
    if (near(exactInter(primed.AP, primed.CP, primed.BP, primed.DP), g.P, 1e-7, scale)) diagonalsMeet++;

    // K, L, M, N lie on the polar of P, which is KM.
    const axis = polarOf(g.P, O, r);
    if ([g.K, g.L, g.M, g.N].every((pt) => onLine(axis, pt, scale)) &&
        Math.abs(cross(sub(g.L, g.K), sub(g.M, g.K))) < 1e-7 * scale * scale) collinear++;
    // The other two diagonals of the complete quadrilateral meet LN at K, M.
    if (near(exactInter(g.L, g.N, primed.AP, primed.CP), g.K, 1e-7, scale) &&
        near(exactInter(g.L, g.N, primed.BP, primed.DP), g.M, 1e-7, scale)) axisHits++;

    // The page's three harmonic ratios (signed, along the named line).
    const h1 = cr(g.K, g.M, g.L, g.N);
    const h2 = cr(g.K, g.P, primed.CP, primed.AP, sub(primed.AP, primed.CP));
    const h3 = cr(g.M, g.P, primed.DP, primed.BP, sub(primed.BP, primed.DP));
    if ([h1, h2, h3].every((v) => Number.isFinite(v) && Math.abs(v + 1) < 1e-6)) harmonicPairs++;

    // The extra circle the Java applet draws through the four orthocentres.
    if (good(g.orthocentreCircle.centre) && Number.isFinite(g.orthocentreCircle.radius)) {
      const cc = g.orthocentreCircle;
      if (NAMES.every((n) =>
        Math.abs(dist(cc.centre, g.orthocentres[n]) - cc.radius) < 1e-6 * scale)) orthocentreCircle++;
    }
  }
  check("A'B'C'D' has all four sides tangent to the circle, as claimed",
    circumscribed === cases.length, `${circumscribed}/${cases.length}`);
  check("all eight pole/polar pairs in the page's first table hold",
    polePairs === 8 * cases.length, `${polePairs}/${8 * cases.length}`);
  check("M↔KP, K↔MP and P↔KM all hold",
    innerPoles === cases.length, `${innerPoles}/${cases.length}`);
  check("the outer diagonals A'C' and B'D' meet at P, as claimed",
    diagonalsMeet === cases.length, `${diagonalsMeet}/${cases.length}`);
  check("K, L, M, N are collinear on the polar of P",
    collinear === cases.length, `${collinear}/${cases.length}`);
  check("A'C' and B'D' meet LN at K and M respectively",
    axisHits === cases.length, `${axisHits}/${cases.length}`);
  check("all three page ratios equal -1 (harmonic conjugacy)",
    harmonicPairs === cases.length, `${harmonicPairs}/${cases.length}`);
  check("the four applet orthocentres lie on one circle",
    orthocentreCircle > 250, `${orthocentreCircle}/${cases.length}`);

  // The start is a special position: AM and BM are both perpendicular to KM,
  // so two of the orthocentres coincide and the applet's one-pixel test makes
  // its extra circle NaN. This is a harmless quirk, not a broken construction.
  const startFigure = C.compute(C.start());
  check("the starting picture is one of the applet's degenerate-circle cases",
    startFigure.valid && !good(startFigure.orthocentreCircle.centre) &&
    near(startFigure.orthocentres.A, startFigure.orthocentres.B, 1e-9));
}

/* ------------------------------- 3. the applet's own methods, transcribed again */

/* GeoSDoub.Intersect from the bytecode, written with cross products. */
function appletIntersect(a, b, c, d) {
  const r = sub(b, a), s = sub(d, c), p = sub(c, a);
  const det = cross(r, s);
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return add(a, mul(r, cross(p, s) / det));
}
/* PolesPolarsCanvas.GetTangent: p.x - (p.y-circle.y), p.y + (p.x-circle.x). */
function appletTangent(p, centre) {
  return {
    a: p,
    b: { x: p.x - p.y + centre.y, y: p.y + p.x - centre.x },
  };
}
function appletNearestPoint(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if (dot(sub(a, p), sub(a, p)) < 0.1) return p;
  const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
  return { x: a.x + t * dx, y: a.y + t * dy };
}
function appletOrthocenter(k, m, p) {
  const u = appletNearestPoint(p, k, m);
  const v = appletNearestPoint(m, k, p);
  return appletIntersect(p, u, m, v);
}
function appletCircumcircle(a, b, c) {
  const p = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const q = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
  const u = { x: p.x + b.y - a.y, y: p.y - (b.x - a.x) };
  const v = { x: q.x + c.y - b.y, y: q.y - (c.x - b.x) };
  const centre = appletIntersect(p, u, q, v);
  const r = (dist(centre, a) + dist(centre, b) + dist(centre, c)) / 3;
  return { centre, radius: r };
}
/* DrawConfiguration, in the bytecode's own order, for comparison with compute. */
function appletDrawConfiguration(s) {
  const p = C.positions(s), O = s.center;
  const t = Object.fromEntries(NAMES.map((n) => [n, appletTangent(p[n], O)]));
  const AP = appletIntersect(t.A.a, t.A.b, t.B.a, t.B.b);
  const BP = appletIntersect(t.B.a, t.B.b, t.C.a, t.C.b);
  const CP = appletIntersect(t.C.a, t.C.b, t.D.a, t.D.b);
  const DP = appletIntersect(t.D.a, t.D.b, t.A.a, t.A.b);
  if (![AP, BP, CP, DP].every(good)) return { valid: false };
  const s6 = t.B, s7 = t.C, s8 = t.D, s9 = t.A;
  const N = appletIntersect(s6.a, s6.b, s8.a, s8.b);
  const L = appletIntersect(s7.a, s7.b, s9.a, s9.b);
  const K = appletIntersect(p.A, p.D, p.B, p.C);
  const M = appletIntersect(p.A, p.B, p.C, p.D);
  const P = appletIntersect(p.A, p.C, p.B, p.D);
  const H = Object.fromEntries(NAMES.map((n) => [n, appletOrthocenter(K, M, p[n])]));
  return {
    valid: true, AP, BP, CP, DP, N, L, K, M, P, H,
    circle: appletCircumcircle(H.A, H.B, H.C),
  };
}
/* CTKMoveableDoub.RestrictToCircle / MoveableCircle.UpdateBPoints. */
function appletRestrict(centre, radius, p) {
  const dx = p.x - centre.x, dy = p.y - centre.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  return { x: centre.x + radius * (dx / d), y: centre.y + radius * (dy / d) };
}

{
  const rnd = rng(314159);
  let compared = 0, mismatch = 0, finiteCircle = 0, circleMismatch = 0;
  let dragged = 0, dragMismatch = 0, parallelNaN = 0;
  for (let n = 0; n < 1600; n++) {
    const s = n % 5 === 0
      ? C.start()
      : C.start({
        angles: randomAngles(1000 + n),
        center: { x: 150 + rnd() * 180, y: 90 + rnd() * 180 },
        radius: 40 + rnd() * 50,
      });
    const core = C.compute(s);
    const applet = appletDrawConfiguration(s);
    if (core.valid !== applet.valid) { mismatch++; continue; }
    if (core.valid) {
      for (const key of ["AP", "BP", "CP", "DP", "L", "N", "K", "M", "P"]) {
        const corePoint = ["AP", "BP", "CP", "DP"].includes(key) ? core.primed[key] : core[key];
        // Near-parallel cases push intersections thousands of units away, so
        // compare with a relative tolerance (and count NaN against NaN).
        const magnitude = good(corePoint)
          ? Math.max(100, Math.abs(corePoint.x), Math.abs(corePoint.y)) : 1;
        const same = (!good(corePoint) && !good(applet[key])) ||
          near(corePoint, applet[key], 1e-8, magnitude);
        if (!same) mismatch++;
      }
      for (const name of NAMES) {
        const h = core.orthocentres[name];
        const magnitude = good(h) ? Math.max(100, Math.abs(h.x), Math.abs(h.y)) : 1;
        const same = (!good(h) && !good(applet.H[name])) ||
          near(h, applet.H[name], 1e-8, magnitude);
        if (!same) mismatch++;
      }
      if (good(core.orthocentreCircle.centre)) {
        finiteCircle++;
        const cc = core.orthocentreCircle.centre;
        const magnitude = Math.max(100, Math.abs(cc.x), Math.abs(cc.y));
        // Two nearly parallel bisectors put the centre far off the board and
        // amplify rounding; a relative 1e-6 still catches a wrong formula.
        if (!near(cc, applet.circle.centre, 1e-6, magnitude) ||
            Math.abs(core.orthocentreCircle.radius - applet.circle.radius) >
              1e-6 * Math.abs(core.orthocentreCircle.radius)) circleMismatch++;
      } else if (good(applet.circle.centre)) circleMismatch++;
    }
    compared++;

    // The same pointer drag, done the Java way and then the core way.
    const name = C.HANDLES[n % C.HANDLES.length];
    const target = { x: 20 + rnd() * 440, y: 20 + rnd() * 320 };
    const next = C.movePoint(s, name, target);
    if (next) {
      const expected = Object.fromEntries(NAMES.map((v) => [v, C.vertices(next)[v]]));
      const actual = Object.fromEntries(NAMES.map((v) => [v, null]));
      if (name === "O") {
        for (const v of NAMES) actual[v] = add(sub(C.vertices(s)[v], s.center), target);
      } else if (name === "R") {
        for (const v of NAMES) actual[v] = appletRestrict(target, dist(target, s.center), target);
        // UpdateBPoints projects from the old centre onto the new circle.
        for (const v of NAMES) {
          const old = C.vertices(s)[v];
          actual[v] = appletRestrict(s.center, dist(target, s.center), old);
        }
      } else {
        const snapped = appletRestrict(s.center, s.radius, target);
        for (const v of NAMES) actual[v] = v === name ? snapped : C.vertices(s)[v];
      }
      if (NAMES.every((v) => near(expected[v], actual[v], 1e-8, 100))) dragged++;
      else dragMismatch++;
    }
  }
  check("DrawConfiguration's crossings and poles match the core on 1600 positions",
    compared === 1600 && mismatch === 0, `${mismatch} mismatches`);
  check("GetCircumcircle's averaged radius matches the core on finite cases",
    finiteCircle > 100 && circleMismatch === 0,
    `${finiteCircle} finite circles, ${circleMismatch} mismatches`);
  check("all three drag handlers match their Java transcription",
    dragged > 1000 && dragMismatch === 0, `${dragged} drags, ${dragMismatch} mismatches`);

  // The one-unit determinant cut-off really is kept: 0.5 gives NaN, 2 does not.
  const a = { x: 0, y: 0 }, b = { x: 100, y: 0 };
  const nearlyParallel = { x: 0, y: 0.5 }, tilted = { x: 0, y: 2 };
  parallelNaN =
    !good(C.intersect(a, b, nearlyParallel, { x: 100, y: 0.5 })) &&
    !good(appletIntersect(a, b, nearlyParallel, { x: 100, y: 0.5 })) &&
    good(C.intersect(a, b, tilted, { x: 100, y: 4 })) &&
    good(appletIntersect(a, b, tilted, { x: 100, y: 4 }));
  check("the applet's |determinant| < 1 parallel test is faithfully kept", parallelNaN);

  // A tangent crossing that runs off the board is still finite and drawable;
  // the bounding-box test only refuses pointer positions near the canvas edge.
  const wide = C.start({ radius: 60 });
  check("a far pole is finite while an edge drag is refused",
    good(C.compute(wide).N) && C.clampPoint({ x: -5, y: 500 }).x === 2 + 1e-6 &&
    C.eligible({ x: 2, y: 100 }) === false && C.eligible({ x: 100, y: C.HEIGHT - 2 }) === false);
}

done("poles-polars");
