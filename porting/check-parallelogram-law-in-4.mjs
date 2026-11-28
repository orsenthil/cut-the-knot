#!/usr/bin/env node
"use strict";

/*
 * Logic test for parallelogram-law-in-4/parallelogram-law-in-4-core.js.
 *
 *   node porting/check-parallelogram-law-in-4.mjs
 *
 * What is checked:
 *  1. the applet's opening points at its "optimal" 400x250 size, all four
 *     handles, the view and label controls, Reset, and the clamped edges;
 *  2. every claim on the cut-the-knot page: the parallelogram identity over
 *     thousands of random parallelograms, the eight-point four-fold rotation,
 *     and the four piece-by-piece decompositions (including the acute-angle
 *     quirk where two copies overlap instead of tiling the octagon);
 *  3. a second, independent transcription of the applet's init(), Compute(),
 *     FindOrientation(), ComputeAngle(), Rotate() and the translations and
 *     fill lists of Draw/DrawRight/DrawDown/DrawDiagonally, compared with the
 *     core over a lattice sweep and thousands of random pictures.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("parallelogram-law-in-4/parallelogram-law-in-4-core.js", "ParallelogramLawIn4Core");

const W = C.WIDTH, H = C.HEIGHT, EDGE = C.MARGIN;
const close = (a, b, tol = 1e-8) => Math.abs(a - b) <= tol;
const near = (p, q, tol = 1e-8) =>
  !!p && !!q && Number.isFinite(p.x) && Number.isFinite(q.x) &&
  close(p.x, q.x, tol) && close(p.y, q.y, tol);
const pts = (list) => list.map((p) => [p.x, p.y]);
const nearPts = (a, b, tol = 1e-8) =>
  a.length === b.length && a.every((p, i) => near(p, b[i], tol));
const clip = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });

/* ---------------------- a second transcription, straight from the bytecode */

/** ParallelogramLawIn4Canvas.init(): C=(w/3.5,4h/13), A=C+(-60,40), B=C+(50,30). */
function appletOpening() {
  const cx = W / 3.5, cy = (H * 4) / 13;
  const c = { x: cx, y: cy };
  const a = { x: cx - 60, y: cy + 40 };
  const b = { x: cx + 50, y: cy + 30 };
  return { A: a, B: b, C: c, J: { x: a.x + b.x - c.x, y: a.y + b.y - c.y } };
}

/** GeoSDoub.FindOrientation(C,B,A) written out as the bytecode's sum. */
function appletOrientation(s) {
  const { A, B, C: K } = s;
  const value =
    A.x * (K.y - B.y) + A.y * (B.x - K.x) +
    K.x * B.y - B.x * K.y;
  return value > 0 ? 1 : -1;
}

/** GeoSDoub.ComputeAngle(C,A,B): law of cosines, with no JS clamping. */
function appletAngle(s) {
  const { A, B, C: K } = s;
  const ak = Math.hypot(A.x - K.x, A.y - K.y);
  const ab = Math.hypot(A.x - B.x, A.y - B.y);
  const kb = Math.hypot(K.x - B.x, K.y - B.y);
  const value = (ak * ak + ab * ab - kb * kb) / (2 * ak * ab);
  return Math.acos(value);
}

/** GeoSDoub.Rotate(p,q,PI/2,s), a direct matrix multiplication. */
function appletRotate(p, q, s) {
  const co = Math.cos(1.5707963267948966), si = Math.sin(1.5707963267948966);
  const vx = q.x - p.x, vy = q.y - p.y;
  return { x: p.x + co * vx - s * si * vy, y: p.y + s * si * vx + co * vy };
}

/** Compute() plus the three TranslatePoints* methods. */
function appletCompute(s) {
  const direction = appletOrientation(s);
  const switched = appletAngle(s) < 1.5707963267948966;
  const { A, B, C: K } = s;
  const J = { x: A.x + B.x - K.x, y: A.y + B.y - K.y };
  const S = appletRotate(A, K, -direction);
  const T = appletRotate(K, A, direction);
  const R = appletRotate(K, B, -direction);
  const Q = appletRotate(B, K, direction);
  const P = { x: T.x + R.x - K.x, y: T.y + R.y - K.y };
  const M = { x: A.x + P.x - K.x, y: A.y + P.y - K.y };
  const N = { x: B.x + P.x - K.x, y: B.y + P.y - K.y };
  const F = { x: J.x + S.x - A.x, y: J.y + S.y - A.y };
  const Hpt = { x: J.x + Q.x - B.x, y: J.y + Q.y - B.y };
  const G = { x: F.x + Hpt.x - J.x, y: F.y + Hpt.y - J.y };
  const points = { A, B, C: K, J, S, T, R, Q, P, M, N, F, H: Hpt, G };
  const octagon = [A, J, B, Q, N, P, M, S];
  const centre = {
    x: octagon.reduce((t, p) => t + p.x, 0) / 8,
    y: octagon.reduce((t, p) => t + p.y, 0) / 8,
  };
  const right = { x: 2 * Math.floor(W / 2) - centre.x, y: 0 };
  const down = { x: 0, y: 2 * Math.floor(H / 2) - centre.y };
  const diagonal = { x: right.x, y: down.y };
  const shifted = (d) => {
    const out = {};
    for (const n in points) out[n] = { x: points[n].x + d.x, y: points[n].y + d.y };
    return out;
  };
  return {
    points, switched, direction, centre, octagon,
    shifts: { right, down, diagonal },
    copies: {
      base: points, right: shifted(right), down: shifted(down),
      diagonal: shifted(diagonal),
    },
  };
}

/** Draw/DrawRight/DrawDown/DrawDiagonally: [tone, point names] in paint order. */
function appletPieces(sw) {
  const f = (tone, names) => [tone, names];
  return {
    base: [
      f(0, "PCR"), f(0, "PCT"), f(2, "ACBJ"),
      ...(sw ? [f(4, "FJAS"), f(4, "HJBQ")] : [f(4, "MSTP"), f(4, "QNPR")]),
      f(1, "ACTS"), f(1, "BQRC"),
    ],
    right: [
      f(0, "JHGF"), f(2, "MGNP"), f(1, "MSFG"), f(1, "NGHQ"),
      ...(sw ? [f(4, "TPMS"), f(4, "RQNP")] : [f(4, "JBQH"), f(4, "JFSA")]),
    ],
    down: [
      f(3, "ABNM"), f(2, "ABJ"), f(0, "BQN"), f(2, "NPM"), f(0, "MSA"),
      ...(sw ? [f(4, "STPM"), f(4, "PRQN"), f(4, "QHJB"), f(4, "JFSA")] : []),
    ],
    diagonal: [
      f(3, "FHRT"),
      ...(sw ? [] : [f(4, "JBQH"), f(4, "RQNP"), f(4, "PMST"), f(4, "SAJF")]),
      f(0, "JFH"), f(2, "HQR"), f(0, "TRP"), f(2, "TSF"),
    ],
  };
}

/** The intended point moves; J translates the whole shape (see the core note). */
function appletMove(s, m) {
  if (!m) return null;
  if (m.type === "reset") {
    const fresh = appletOpening();
    return { ...fresh, view: s.view, labels: s.labels, explored: true, moves: s.moves + 1 };
  }
  if (m.type === "view") {
    if (!C.VIEWS.includes(m.view)) return null;
    return { ...s, view: m.view, explored: true, moves: s.moves + 1 };
  }
  if (m.type === "labels") return { ...s, labels: !!m.on, explored: true, moves: s.moves + 1 };
  if (m.type !== "point" || !C.HANDLES.includes(m.name) || !m.point ||
      !Number.isFinite(m.point.x) || !Number.isFinite(m.point.y)) return null;
  const p = { x: clip(m.point.x, EDGE, W - EDGE), y: clip(m.point.y, EDGE, H - EDGE) };
  const next = { ...s, moves: s.moves + 1, explored: true };
  if (m.name === "J") {
    const corners = [s.A, s.B, s.C, s.J];
    const loX = Math.min(...corners.map((q) => q.x)), hiX = Math.max(...corners.map((q) => q.x));
    const loY = Math.min(...corners.map((q) => q.y)), hiY = Math.max(...corners.map((q) => q.y));
    const bound = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const dx = bound(p.x - s.J.x, EDGE - loX, W - EDGE - hiX);
    const dy = bound(p.y - s.J.y, EDGE - loY, H - EDGE - hiY);
    for (const n of C.HANDLES) next[n] = add(s[n], { x: dx, y: dy });
  } else {
    next[m.name] = p;
    next.J = { x: next.A.x + next.B.x - next.C.x, y: next.A.y + next.B.y - next.C.y };
  }
  return next;
}

/* ----------------------------------------------------------- 1. the rules */

{
  const s = C.start();
  const opened = appletOpening();
  check("the opening points come from init() at 400x250",
    C.HANDLES.every((n) => near(s[n], opened[n])), JSON.stringify([s, opened]));
  check("a fresh picture is not finished", C.result(s) === null && s.moves === 0);
  check("the default view, labels and all four handles are present",
    s.view === "all" && s.labels === true && C.HANDLES.every((n) => C.finite(s[n])));
  const clamped = C.start({ A: { x: -100, y: 999 }, B: { x: NaN, y: 20 }, C: { x: 500, y: -3 } });
  check("options outside the canvas are clamped, invalid ones ignored",
    clamped.A.x === EDGE && clamped.A.y === H - EDGE &&
    near(clamped.B, s.B) && clamped.C.x === W - EDGE && clamped.C.y === EDGE);
  equal("legalMoves lists every handle, view, label toggle and Reset",
    C.legalMoves(s).map((m) => m.type + ":" + (m.name || m.view || (m.type === "labels" ? String(m.on) : ""))),
    ["point:A", "point:B", "point:C", "point:J", "view:all", "view:one", "labels:false", "reset:"]);
  const refused = [
    { type: "point", name: "A", point: { x: NaN, y: 20 } },
    { type: "point", name: "Z", point: { x: 20, y: 20 } },
    { type: "view", view: "two" }, { type: "nonsense" }, null,
  ];
  check("unknown, non-finite and missing moves are refused", refused.every((m) => C.move(s, m) === null));
  const done = C.move(s, { type: "view", view: "one" });
  check("any real change finishes the demonstration", C.result(done) === "done" && s.explored === false);
  const again = C.move(done, { type: "reset" });
  check("Reset restores the opening points and keeps the view and completed record",
    C.result(again) === "done" && again.view === "one" &&
    C.HANDLES.every((n) => near(again[n], s[n])) && again.moves === done.moves + 1);
}

/* ------------------------------------------ 2. page claims on random boards */

const next = rng(20261128);
const between = (lo, hi) => lo + next() * (hi - lo);
let randomPictures = 0, acute = 0, obtuse = 0, degenerate = 0;
let worstLaw = 0, worstSymmetry = 0, worstArea = 0;
let movesCompared = 0, geometryCompared = 0, piecesCompared = 0;
let badLaw = 0, badSymmetry = 0, badAreas = 0, badAcuteQuirk = 0, branchTotal = 0, branchBad = 0;

for (let i = 0; i < 6000; i++) {
  const A = { x: between(12, W - 12), y: between(12, H - 12) };
  const B = { x: between(12, W - 12), y: between(12, H - 12) };
  const K = { x: between(12, W - 12), y: between(12, H - 12) };
  const s = C.start({ A, B, C: K });
  const core = C.compute(s);
  const reference = appletCompute(s);

  // --- the second transcription agrees everywhere, for both angle cases ---
  if (core.switched === reference.switched && near(core.center, reference.centre) &&
      near(core.shifts.right, reference.shifts.right) &&
      near(core.shifts.down, reference.shifts.down) &&
      near(core.shifts.diagonal, reference.shifts.diagonal) &&
      nearPts(core.octagon, reference.octagon) &&
      Object.keys(reference.points).every((n) => near(core.p[n], reference.points[n]))) {
    geometryCompared++;
  }
  const pieces = appletPieces(reference.switched);
  const corePieces = {};
  for (const copy of core.copies) {
    corePieces[copy.key] = copy.fills.map((f) => [f.tone, f.names.join("")]);
  }
  if (JSON.stringify(corePieces) === JSON.stringify(pieces)) piecesCompared++;

  // --- the page's parallelogram law, measured in board units ---
  const law = C.law(s);
  const scale = Math.max(1, ...[s.A, s.B, s.C, s.J].map((p) => Math.max(Math.abs(p.x), Math.abs(p.y))));
  const err = Math.abs(law.residual) / (scale * scale);
  worstLaw = Math.max(worstLaw, err);
  if (err > 1e-12) badLaw++;

  // --- the eight named points really have four-fold rotational symmetry ---
  const sym = C.symmetryError(core);
  worstSymmetry = Math.max(worstSymmetry, sym);
  if (sym > 1e-8) badSymmetry++;

  // --- the four decompositions ---
  const area = C.decompositionAreas(core);
  const u = sub(A, K), v = sub(B, K);
  // Areas of the first two decompositions in terms of the two side vectors:
  // two half-parallelograms + the blue parallelogram + two squares + two
  // cyan parallelograms of area |u.v|.
  const expected = C.dot(u, u) + C.dot(v, v) +
    2 * (Math.abs(C.cross(u, v)) + Math.abs(C.dot(u, v)));
  const areaErr = Math.max(
    Math.abs(area.base - expected), Math.abs(area.right - expected),
    Math.abs(area.down + area.diagonal - 2 * expected),
    core.switched ? 0 : Math.abs(area.down - area.octagon),
  ) / Math.max(1, expected);
  worstArea = Math.max(worstArea, areaErr);
  if (areaErr > 1e-10) badAreas++;
  // The opening acute picture has the down copy larger and the diagonal copy
  // smaller than the octagon; the applet overlays two cyan pieces there.
  if (core.switched && !(area.down + area.diagonal - 2 * area.base === 0 ||
      close(area.down + area.diagonal, 2 * area.base, 1e-6))) badAcuteQuirk++;

  if (core.switched) acute++; else if (core.angle > 1e-9) obtuse++; else degenerate++;
  randomPictures++;

  // --- each kind of move matches the independent transcription ---
  const target = { x: between(10, W - 10), y: between(10, H - 10) };
  for (const name of C.HANDLES) {
    const mine = C.move(s, { type: "point", name, point: target });
    const theirs = appletMove(s, { type: "point", name, point: target });
    if (mine && theirs && C.HANDLES.every((n) => near(mine[n], theirs[n])) &&
        mine.explored === theirs.explored && mine.moves === theirs.moves) movesCompared++;
  }
}

check("every random construction matches the second bytecode transcription",
  geometryCompared === randomPictures, `${geometryCompared}/${randomPictures}`);
check("all four fill lists and their paint order match the applet's Draw methods",
  piecesCompared === randomPictures, `${piecesCompared}/${randomPictures}`);
check("all point moves match the second transcription",
  movesCompared === randomPictures * C.HANDLES.length, `${movesCompared} moves`);
check("the test covers both angle cases and near-degenerate corners",
  acute > 100 && obtuse > 100 && randomPictures === 6000, `${acute} acute, ${obtuse} obtuse, ${degenerate} flat`);
check("the page's claim holds: diagonal squares total the four side squares",
  badLaw === 0, `${badLaw} failures, worst ${worstLaw.toExponential(2)}`);
check("the octagon has four-fold rotational symmetry about the applet's centre",
  badSymmetry === 0, `${badSymmetry} failures, worst ${worstSymmetry.toExponential(2)}`);
check("the four ways have the area the bytecode's pieces imply, and the down/diagonal pair totals twice the base",
  badAreas === 0, `${badAreas} failures, worst ${worstArea.toExponential(2)}`);
check("the acute-angle overlap quirk keeps the two-copy area identity",
  badAcuteQuirk === 0, `${badAcuteQuirk} failures`);

/* ------------------------------------------- 3. edge cases, exhaustive bits */

// A lattice sweep of A and B around a fixed C crosses the right-angle switch
// in both directions; compare the branch chosen by both transcriptions.
let branchCompared = 0, branchBothWays = new Set();
for (let ax = 20; ax <= 380; ax += 20) {
  for (let ay = 20; ay <= 230; ay += 15) {
    for (let bx = 20; bx <= 380; bx += 60) {
      for (let by = 20; by <= 230; by += 45) {
        const s = C.start({ A: { x: ax, y: ay }, B: { x: bx, y: by }, C: { x: 200, y: 125 } });
        const g = C.compute(s);
        const a = appletCompute(s);
        const refAngle = appletAngle(s);
        // Right angles and the acos domain edge differ only in the last bit;
        // both transcriptions are compared away from that boundary.
        if (!Number.isFinite(g.angle) || !Number.isFinite(refAngle) ||
            Math.abs(g.angle - Math.PI / 2) < 1e-4) continue;
        branchTotal++;
        branchBothWays.add(g.switched);
        if (g.switched !== a.switched || !close(g.angle, refAngle, 1e-6) ||
            !near(g.p.P, a.points.P)) branchBad++;
        else branchCompared++;
      }
    }
  }
}
check("the acute/obtuse branch matches over a full lattice sweep",
  branchCompared === branchTotal && branchTotal > 8000,
  `${branchCompared}/${branchTotal}`);
check("the sweep really exercises both branches", branchBothWays.size === 2);

// Clamped edges and the J translation.
const corner = C.start({ A: { x: 1, y: 1 }, B: { x: 5, y: 30 }, C: { x: 30, y: 5 } });
const pushed = C.move(corner, { type: "point", name: "J", point: { x: -500, y: -500 } });
const before = C.HANDLES.map((n) => sub(corner[n], corner.J));
const after = C.HANDLES.map((n) => sub(pushed[n], pushed.J));
check("J stays on the board and translates without changing the shape",
  pushed.J.x >= EDGE && pushed.J.y >= EDGE && after.every((v, i) => near(v, before[i])) &&
  C.HANDLES.every((n) => pushed[n].x >= EDGE && pushed[n].y >= EDGE));
const far = C.move(corner, { type: "point", name: "A", point: { x: 10000, y: -10000 } });
check("a vertex dragged outside the canvas is clamped to its edge",
  far.A.x === W - EDGE && far.A.y === EDGE && near(far.J, C.move(corner, {
    type: "point", name: "A", point: { x: W - EDGE, y: EDGE },
  }).J));
const flat = C.start({ A: { x: 100, y: 100 }, B: { x: 100, y: 100 }, C: { x: 100, y: 100 } });
check("a collapsed parallelogram does not create NaN in the core",
  Number.isFinite(C.compute(flat).center.x) && Number.isFinite(C.law(flat).sideSum) &&
  C.compute(flat).switched === false);
const squares = C.compute(C.start());
check("the two drawn squares are squares, and all four drawn quads are parallelograms",
  [["A", "C", "T", "S"], ["C", "B", "Q", "R"], ["J", "A", "S", "F"], ["J", "B", "Q", "H"]]
    .every(([a, b, c, d], i) => {
      const p = squares.p;
      const ab = C.sqDist(p[a], p[b]), bc = C.sqDist(p[b], p[c]);
      const cd = C.sqDist(p[c], p[d]), da = C.sqDist(p[d], p[a]);
      const diag = C.sqDist(p[a], p[c]);
      const parallelogram = close(ab, cd, 1e-7) && close(bc, da, 1e-7) &&
        close(diag + C.sqDist(p[b], p[d]), 2 * (ab + bc), 1e-7);
      return parallelogram && (i > 1 || close(ab, bc, 1e-7));
    }));

done("parallelogram-law-in-4");
