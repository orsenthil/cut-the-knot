#!/usr/bin/env node
"use strict";

/*
 * Logic test for parallelogram-identity/parallelogram-identity-core.js.
 *
 *   node porting/check-parallelogram-identity.mjs
 *
 * Three things are checked:
 *  1. the applet's opening position, its corner drags (TranslateT), its
 *     whole-parallelogram drag (the V.x-only quirk) and its three checkboxes;
 *  2. the cut-the-knot page's claims, exhaustively over a lattice of integer
 *     vectors and over thousands of random parallelograms: the vector
 *     identity, both polarization formulas, the squares on sides = squares on
 *     diagonals statement and the Pythagorean rectangle case. The page's
 *     wording that a rectangle's diagonals "coincide" is false and is tested
 *     as false: they are equal in length but are different segments;
 *  3. a second transcription of Compute, ShiftPoints, DrawI and DrawII,
 *     compared with the core point by point and piece by piece.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("parallelogram-identity/parallelogram-identity-core.js", "ParallelogramIdentityCore");

const near = (a, b, tol = 1e-8) => Math.abs(a - b) <= tol;
const nearPoint = (p, q, tol = 1e-8) =>
  near(p.x, q.x, tol) && near(p.y, q.y, tol);
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const len2 = (p) => p.x * p.x + p.y * p.y;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const dot = (p, q) => p.x * q.x + p.y * q.y;
const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);

/* --------------------- a second transcription of the applet's own methods */

const W = 600, H = 500;

/** ParallelogramIdentityCanvas.init(): cx ± cx/6 ± cx/8, cy ± cy/8. */
function appletStart() {
  const cx = W / 2, cy = H / 2;
  const dx = cx / 6, dy = cy / 9, ex = cx / 8, fy = cy / 8;
  return {
    A: { x: cx - dx + ex, y: cy - fy },
    B: { x: cx + dx + ex, y: cy - fy },
    C: { x: cx + dx - ex, y: cy + fy },
    D: { x: cx - dx - ex, y: cy + fy },
    V: { x: 0, y: 0 },
    show1: true, show2: false, showColors: false,
    explored: false, moves: 0,
  };
}

/** GeoSDoub.Rotate(centre, point, PI/2, 1), transcribed from its bytecode. */
function appletRotate(centre, point) {
  const theta = Math.PI / 2;
  const cs = Math.cos(theta), sn = Math.sin(theta);
  const px = centre.x, py = centre.y;
  const qx = point.x, qy = point.y;
  return {
    x: px + cs * (qx - px) - 1 * sn * (qy - py),
    y: py + 1 * sn * (qx - px) + cs * (qy - py),
  };
}

/** ParallelogramIdentityCanvas.Translate(p,q,r): p.x + r.x - q.x. */
function appletTranslate(p, q, r) {
  return { x: p.x + r.x - q.x, y: p.y + r.y - q.y };
}

function appletTranslateBy(p, v) {
  return { x: p.x + v.x, y: p.y + v.y };
}

/** Compute(), ShiftPoints() and the point lists used by DrawI and DrawII. */
function appletCompute(s) {
  const g = { A: s.A, B: s.B, C: s.C, D: s.D, V: s.V };
  g.E = appletRotate(s.B, s.A);
  g.F = appletTranslate(g.E, s.B, s.A);
  g.G = appletRotate(s.C, s.B);
  g.H = appletTranslate(g.G, s.C, s.B);
  g.I = appletRotate(s.D, s.C);
  g.J = appletTranslate(g.I, s.D, s.C);
  g.K = appletRotate(s.A, s.D);
  g.L = appletTranslate(g.K, s.A, s.D);
  g.N = appletTranslate(g.L, s.C, s.A);
  g.M = appletTranslate(g.N, g.K, g.F);
  for (const name of ["D", "E", "F", "G", "H", "I", "J", "L", "N", "M"]) {
    g[name + "p"] = appletTranslateBy(g[name], s.V);
  }
  g.S = appletRotate(g.Ep, g.Hp);
  g.T = appletTranslate(g.S, g.Ep, g.Hp);
  g.squares = [
    [s.A, s.B, g.E, g.F], [s.B, s.C, g.G, g.H],
    [s.C, s.D, g.I, g.J], [s.D, s.A, g.K, g.L],
  ];
  g.outline = [
    [g.E, g.H], [g.G, g.J], [g.L, g.N], [g.N, g.M],
    [g.M, g.F], [g.F, g.K], [g.K, g.N],
  ];
  g.diagonal = [s.B, s.D];
  g.secondSquares = [[g.Hp, g.Ep, g.S, g.T], [g.S, g.Mp, g.Np, g.Lp]];
  g.secondLines = [
    [g.Ep, g.Fp], [g.Hp, g.Gp], [g.Gp, g.Jp], [g.Jp, g.Ip],
    [g.Ip, g.Dp], [g.Dp, g.Lp], [g.Fp, g.Mp],
    [g.S, g.Fp], [g.Ip, g.T], [g.Gp, g.T], [g.Dp, g.T], [g.Dp, g.S],
  ];
  g.fills1 = [
    ["tri", [g.K, g.L, g.N], 4], ["tri", [s.A, g.F, g.K], 0],
    ["tri", [s.C, g.G, g.J], 0], ["quad", [g.K, g.F, g.M, g.N], 1],
    ["quad", [s.A, s.B, g.E, g.F], 2], ["quad", [s.B, s.C, g.G, g.H], 2],
    ["quad", [s.C, s.D, g.I, g.J], 2], ["quad", [s.D, s.A, g.K, g.L], 2],
    ["quad", [s.A, s.B, s.C, s.D], 3], ["tri", [s.B, g.E, g.H], 3],
  ];
  g.fills2 = [
    ["tri", [g.S, g.Fp, g.Mp], 4], ["tri", [g.S, g.Lp, g.Dp], 0],
    ["tri", [g.Dp, g.Ip, g.T], 0], ["quad", [g.T, g.Ip, g.Jp, g.Gp], 1],
    ["quad", [g.Hp, g.Ep, g.S, g.T], 2], ["quad", [g.S, g.Mp, g.Np, g.Lp], 2],
    ["tri", [g.Ep, g.Fp, g.S], 3], ["tri", [g.Dp, g.S, g.T], 3],
    ["tri", [g.T, g.Gp, g.Hp], 3],
  ];
  return g;
}

/** TranslateT(target, p, r, t) sets target = p + r - t, then UpdateLocation. */
function appletCornerDrag(s, name, point) {
  const n = Object.assign({}, s, { [name]: { x: point.x, y: point.y } });
  const p = n[name];
  if (name === "A") n.B = appletTranslate(p, s.D, s.C);
  if (name === "B") n.C = appletTranslate(p, s.A, s.D);
  if (name === "C") n.D = appletTranslate(p, s.B, s.A);
  if (name === "D") n.A = appletTranslate(p, s.C, s.B);
  return n;
}

/** mouseDragged on MoveablePoly: all corners move; only V.x is recomputed. */
function appletShapeDrag(s, delta) {
  const n = Object.assign({}, s);
  for (const name of ["A", "B", "C", "D"]) {
    n[name] = { x: s[name].x + delta.x, y: s[name].y + delta.y };
  }
  const cx = ["A", "B", "C", "D"].reduce((sum, name) => sum + n[name].x, 0) / 4;
  n.V = { x: 2 * (Math.floor(W / 2) - cx), y: s.V.y };
  return n;
}

function randomState() {
  // Keep well inside the margin so the port's UI clamp never changes a drag.
  const centreX = rnd(240, 360), centreY = rnd(210, 300);
  const ux = rnd(-110, 110), uy = rnd(-80, 80);
  const vx = rnd(-80, 80), vy = rnd(-70, 70);
  const A = { x: centreX - (ux + vx) / 2, y: centreY - (uy + vy) / 2 };
  return C.start({
    A,
    B: add(A, { x: ux, y: uy }),
    D: add(A, { x: vx, y: vy }),
    C: add(add(A, { x: ux, y: uy }), { x: vx, y: vy }),
    show1: next() > 0.5, show2: next() > 0.5, showColors: next() > 0.5,
  });
}

function pointsMatch(g, h) {
  for (const name of ["E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "S", "T",
    "Dp", "Ep", "Fp", "Gp", "Hp", "Ip", "Jp", "Lp", "Mp", "Np"]) {
    if (!nearPoint(g[name], h[name], 1e-7)) return name;
  }
  return null;
}

function listsMatch(g, h) {
  for (const key of ["squares", "outline", "secondSquares", "secondLines"]) {
    if (g[key].length !== h[key].length) return key;
    for (let i = 0; i < g[key].length; i++) {
      for (let j = 0; j < g[key][i].length; j++) {
        if (!nearPoint(g[key][i][j], h[key][i][j], 1e-7)) return key + "[" + i + "][" + j + "]";
      }
    }
  }
  for (const key of ["fills1", "fills2"]) {
    if (g[key].length !== h[key].length) return key;
    for (let i = 0; i < g[key].length; i++) {
      if (g[key][i].colour !== h[key][i][2] ||
          g[key][i].points.length !== h[key][i][1].length) return key + "[" + i + "]";
      for (let j = 0; j < g[key][i].points.length; j++) {
        if (!nearPoint(g[key][i].points[j], h[key][i][1][j], 1e-7)) return key + "[" + i + "]";
      }
    }
  }
  return null;
}

/** A quadrilateral p,q,r,s is a square when all sides match and are square. */
function isSquare(p, q, r, s) {
  const sides = [dist(p, q), dist(q, r), dist(r, s), dist(s, p)];
  const equal = sides.every((d) => near(d, sides[0], 1e-7));
  const right = near(dot(sub(q, p), sub(r, q)), 0, 1e-6 * Math.max(1, sides[0] * sides[0]));
  return equal && right && sides[0] > 1e-6;
}

/* -------------------------------------------- 1. the applet's opening rules */

{
  const s = C.start();
  const a = appletStart();
  check("the opening corners match the applet's five offsets",
    ["A", "B", "C", "D"].every((name) => nearPoint(s[name], a[name])));
  equal("the corner handles, whole-shape handle and panel options",
    C.HANDLES, ["A", "B", "C", "D", "M"]);
  check("the panel starts with #1 on and #2 and colors off",
    s.show1 === true && s.show2 === false && s.showColors === false);
  check("the opening quadrilateral is a parallelogram",
    nearPoint(add(s.A, s.C), add(s.B, s.D)));
  check("a fresh picture has no result yet", C.result(s) === null && s.moves === 0);
  check("the legal moves are four corners, a whole-shape drag, three boxes and reset",
    C.legalMoves(s).map((m) => m.type).join(",") ===
      "point,point,point,point,shape,option,option,option,reset");
  check("unknown moves and non-finite points are refused",
    C.move(s, { type: "point", name: "X", point: s.A }) === s &&
    C.move(s, { type: "point", name: "A", point: { x: NaN, y: 3 } }) === s &&
    C.move(s, { type: "option", key: "size", value: 8 }) === s);
  const clamped = C.movePoint(s, "A", { x: -999, y: 9999 });
  check("a corner stays on the board when dragged far out",
    clamped.A.x === C.MARGIN && clamped.A.y === C.HEIGHT - C.MARGIN);
}

/* ------------------------------------- 2. drags against a second transcription */

{
  let cornerMoves = 0, shapeMoves = 0, worst = 0;
  for (let k = 0; k < 4000; k++) {
    const s = randomState();
    const name = C.CORNERS[k % 4];
    const target = { x: rnd(C.MARGIN, W - C.MARGIN), y: rnd(C.MARGIN, H - C.MARGIN) };
    const got = C.movePoint(s, name, target);
    const want = appletCornerDrag(s, name, target);
    if (!C.CORNERS.every((n) => nearPoint(got[n], want[n], 1e-9))) {
      check("corner drag matches TranslateT", false, `sample ${k}, ${name}`);
      break;
    }
    if (!nearPoint(add(got.A, got.C), add(got.B, got.D), 1e-8)) {
      check("A+C = B+D after a corner drag", false, `sample ${k}`);
      break;
    }
    cornerMoves++;
    const delta = { x: rnd(-14, 14), y: rnd(-12, 12) };
    const moved = C.moveShape(s, delta);
    const expected = appletShapeDrag(s, delta);
    if (!C.CORNERS.every((n) => nearPoint(moved[n], expected[n], 1e-9)) ||
        !nearPoint(moved.V, expected.V, 1e-9) || moved.V.y !== s.V.y) {
      check("whole-shape drag matches the applet's V.x quirk", false, `sample ${k}`);
      break;
    }
    worst = Math.max(worst, Math.abs(moved.V.x - expected.V.x));
    shapeMoves++;
  }
  check("every corner drag matches a second transcription of TranslateT",
    cornerMoves === 4000, `${cornerMoves} drags`);
  check("every whole-shape drag updates V.x only, as mouseDragged does",
    shapeMoves === 4000 && worst < 1e-9, `${shapeMoves} drags, worst V error ${worst}`);

  const s = C.start();
  const toggled = C.setOption(C.setOption(s, "show2", true), "showColors", true);
  check("each checkbox only changes itself and marks the picture explored",
    toggled.show1 === true && toggled.show2 === true && toggled.showColors === true &&
    C.result(toggled) === "done" && C.result(s) === null);
  const reset = C.reset(toggled);
  check("reset restores the corners but keeps the panel choices",
    ["A", "B", "C", "D"].every((name) => nearPoint(reset[name], C.start()[name])) &&
    reset.show2 === true && reset.showColors === true);
}

/* -------------------------- 3. the construction against the applet's bytecode */

{
  let pointSamples = 0, listSamples = 0, squareSamples = 0;
  for (let k = 0; k < 4000; k++) {
    const s = randomState();
    const v = { x: rnd(-200, 200), y: rnd(-200, 200) };
    s.V = v;
    const g = C.compute(s), h = appletCompute(s);
    const badPoint = pointsMatch(g, h);
    if (badPoint) {
      check("Compute/ShiftPoints match the bytecode point by point", false,
        `${badPoint} at sample ${k}`);
      break;
    }
    pointSamples++;
    const badList = listsMatch(g, h);
    if (badList) {
      check("DrawI/DrawII piece order matches the bytecode", false, `${badList} at sample ${k}`);
      break;
    }
    listSamples++;
    if (g.squares.every((q) => isSquare(...q)) &&
        g.secondSquares.every((q) => isSquare(...q)) &&
        isSquare(g.Hp, g.Ep, g.S, g.T)) squareSamples++;
  }
  check("all 22 derived points match a second transcription of Compute",
    pointSamples === 4000, `${pointSamples} pictures`);
  check("the four side squares and all DrawI/DrawII pieces match the bytecode",
    listSamples === 4000, `${listSamples} pictures`);
  check("the four side squares and both DrawII squares are genuine squares",
    squareSamples === 4000, `${squareSamples} pictures`);
}

/* ----------------------------------------- 4. every claim on the live page */

{
  /* Formula (1) over every integer vector pair with coordinates -24..24. */
  let lattice = 0, worstVector = 0, worstPolar1 = 0, worstPolar2 = 0;
  for (let ux = -24; ux <= 24; ux++) {
    for (let uy = -24; uy <= 24; uy++) {
      const u = { x: ux, y: uy };
      for (let vx = -24; vx <= 24; vx++) {
        for (let vy = -24; vy <= 24; vy++) {
          const v = { x: vx, y: vy };
          const up = add(u, v), um = sub(u, v);
          const left = len2(um) + len2(up);
          const right = 2 * (len2(u) + len2(v));
          worstVector = Math.max(worstVector, Math.abs(left - right));
          worstPolar1 = Math.max(worstPolar1,
            Math.abs((len2(up) - len2(um)) / 4 - dot(u, v)));
          worstPolar2 = Math.max(worstPolar2,
            Math.abs((len2(up) - len2(u) - len2(v)) / 2 - dot(u, v)));
          lattice++;
        }
      }
    }
  }
  check("the page's formula (1) holds for all 2,401² integer vector pairs",
    lattice === 2401 * 2401 && worstVector === 0,
    `${lattice} pairs, worst error ${worstVector}`);
  check("u.v = (||u+v||² - ||u-v||²)/4 for every tested pair",
    worstPolar1 === 0, `worst error ${worstPolar1}`);
  check("u.v = (||u+v||² - ||u||² - ||v||²)/2 for every tested pair",
    worstPolar2 === 0, `worst error ${worstPolar2}`);
}

{
  let pictures = 0, worstGeometry = 0, rects = 0, coincident = 0;
  for (let k = 0; k < 5000; k++) {
    const s = randomState();
    const m = C.measurements(s);
    worstGeometry = Math.max(worstGeometry, Math.abs(m.sides - m.diagonals));
    pictures++;
    /* A rectangle has v perpendicular to u; use the page's own wording. */
    if (k % 5 === 0) {
      const u = { x: 90 + (k % 7) * 3, y: 40 - (k % 5) * 4 };
      const len = Math.hypot(u.x, u.y);
      const perp = { x: -u.y / len, y: u.x / len };
      const scale = len * rnd(0.4, 1.6);
      const v = { x: perp.x * scale, y: perp.y * scale };
      const base = { x: 150, y: 150 };
      const rect = C.start({
        A: base,
        B: add(base, u),
        D: add(base, v),
        C: add(add(base, u), v),
      });
      const rm = C.measurements(rect);
      const diagA = dist(rect.A, rect.C), diagB = dist(rect.B, rect.D);
      if (near(diagA, diagB, 1e-8) &&
          near(diagA * diagA, len2(u) + len2(v), 1e-7) &&
          !nearPoint(rect.A, rect.C) && !nearPoint(rect.B, rect.D)) rects++;

    }
    if (k % 97 === 0) {
      const degenerate = C.start({ A: { x: 100, y: 100 }, B: { x: 100, y: 100 },
        C: { x: 100, y: 100 }, D: { x: 100, y: 100 } });
      const g = C.compute(degenerate);
      if (["E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "S", "T"]
          .every((name) => C.finite(g[name]))) coincident++;
    }
  }
  check("squares on four sides equal squares on two diagonals in 5,000 pictures",
    pictures === 5000 && worstGeometry < 1e-8,
    `${pictures} pictures, worst difference ${worstGeometry}`);
  check("a rectangle has equal diagonals and obeys Pythagoras, but its diagonals do not coincide",
    rects === 1000, `${rects} rectangular cases (the page says 'coincide')`);
  check("coincident corners still produce finite construction points",
    coincident === 52, `${coincident} degenerate cases`);
  const s = C.start();
  const said = C.describe(s);
  const m = C.measurements(s);
  check("the spoken status reports the two matching totals",
    said.includes(String(Math.round(m.sides))) &&
    said.includes(String(Math.round(m.diagonals))) && said.includes("the same"));
  const shifted = C.moveShape(s, { x: 40, y: -20 });
  check("the spoken status mentions the shifted second picture",
    C.describe(shifted).includes("units left") && shifted.V.y === 0);
}

done("parallelogram-identity");
