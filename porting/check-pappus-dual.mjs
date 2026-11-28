#!/usr/bin/env node
"use strict";

/*
 * Logic test for pappus-dual/pappus-dual-core.js.
 *
 *   node porting/check-pappus-dual.mjs
 *
 * Four things are checked:
 *  1. the applet's opening grid, its nine handles, its two name views and
 *     the row/column propagation of a drag (a second, literal transcription
 *     of Canvas.init and mouseDragged);
 *  2. the page's claims over a lattice sweep and thousands of random grids:
 *     the two triples the applet draws really are concurrent, and there are
 *     more concurrent triples than the two it draws;
 *  3. the page's two printed triples, under all 36 possible labellings of the
 *     three upright and three sideways lines, on three different grids —
 *     neither is concurrent, so the test corrects that claim;
 *  4. degenerate and refused moves, and the "explored" result.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pappus-dual/pappus-dual-core.js", "PappusDualCore");

const W = 400, H = 300;
const near = (p, q, tol = 1e-9) =>
  p && q && Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol;
const nearArrays = (a, b, tol = 1e-9) =>
  a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= tol);
const scale = (s) => Math.max(1, ...s.xs.map(Math.abs), ...s.ys.map(Math.abs));

/* ----------- a second transcription of Canvas.init() and mouseDragged() ---- */

const APPLET_NAMES = ["A", "B", "C", "D", "E", "F", "G", "H", "I"];
const K = [0, 1, 3];       // Canvas.init(): i==0 ? 0 : i==1 ? i : 3
const OTHER = [[1, 2], [0, 2], [0, 1]];

/** P[row][col] and m_Line2, exactly as Canvas.init() builds them. */
function appletInit() {
  const dx = W / 5, dy = H / 5;
  const P = [[], [], []];
  for (let col = 0; col < 3; col++) {
    for (let row = 0; row < 3; row++) {
      P[row][col] = {
        x: dx + dx * K[col],
        y: H - dy - dy * K[row] - 20 * (row === 0 ? 1 : 0),
        name: APPLET_NAMES[3 * col + row],
      };
    }
  }
  // m_Line2[0] (drawn red) and m_Line2[1] (drawn blue), in bytecode order.
  const Line = [
    [[2, 0], [1, 2]], [[0, 0], [1, 1]], [[2, 1], [0, 2]],
    [[1, 0], [2, 1]], [[0, 0], [2, 2]], [[0, 1], [1, 2]],
  ];
  return { P: P, Line: Line };
}

/** mouseDragged(): Mover.UpdateLocation then copy x into the column and y into the row. */
function appletDrag(a, col, row, p) {
  const selected = a.P[row][col];
  selected.x = p.x;
  selected.y = p.y;
  for (let u = 0; u < 2; u++) {
    a.P[row][OTHER[col][u]].y = selected.y;
    a.P[OTHER[row][u]][col].x = selected.x;
  }
  return a;
}

function appletState(a) {
  return {
    xs: [a.P[0][0].x, a.P[0][1].x, a.P[0][2].x],
    ys: [a.P[0][0].y, a.P[1][0].y, a.P[2][0].y],
  };
}

function appletLines(a) {
  return a.Line.map((pair) => {
    const p = a.P[pair[0][0]][pair[0][1]];
    const q = a.P[pair[1][0]][pair[1][1]];
    return { a: { x: p.x, y: p.y }, b: { x: q.x, y: q.y } };
  });
}

/* ------------------------------- geometry helpers for the page's claims ---- */

/** Line coefficients aX+bY+c=0 through p and q. */
function coeff(p, q) {
  return { a: p.y - q.y, b: q.x - p.x, c: p.x * q.y - p.y * q.x };
}
function det3(l, m, n) {
  return l.a * (m.b * n.c - m.c * n.b)
    - l.b * (m.a * n.c - m.c * n.a)
    + l.c * (m.a * n.b - m.b * n.a);
}
/** Scale-free concurrency test: the three lines' coefficient determinant. */
function concurrency(triple) {
  const ends = (l) => (Array.isArray(l) ? l : [l.a, l.b]);
  const lines = triple.map(ends);
  const d = det3(
    coeff(...lines[0]), coeff(...lines[1]), coeff(...lines[2]));
  const norm = Math.max(1, ...lines.flat().map((p) => Math.max(Math.abs(p.x), Math.abs(p.y))));
  return Math.abs(d) / (norm * norm * norm);
}
function meetPoint(s, group) {
  const g = C.meet(s, group);
  return g ? g.point : null;
}
function wellConditioned(lines) {
  const vec = (l) => ({ x: l.b.x - l.a.x, y: l.b.y - l.a.y });
  const sine = (l, m) => {
    const r = vec(l), s = vec(m);
    const den = Math.hypot(r.x, r.y) * Math.hypot(s.x, s.y);
    return den ? Math.abs(r.x * s.y - r.y * s.x) / den : 0;
  };
  return Math.min(sine(lines[0], lines[1]), sine(lines[0], lines[2]), sine(lines[1], lines[2])) > 1e-8;
}

const GRIDS = [
  C.start(),
  C.start({ xs: [10, 75, 390], ys: [280, 110, 25] }),
  C.start({ xs: [30, 200, 260], ys: [270, 150, 40] }),
];

const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);
const randomGrid = () => C.start({
  xs: [rnd(5, 395), rnd(5, 395), rnd(5, 395)],
  ys: [rnd(5, 295), rnd(5, 295), rnd(5, 295)],
});

/* ------------------------------------------------------ 1. the applet's rules */

{
  const s = C.start();
  const a = appletInit();
  equal("the opening x positions are W/5, 2W/5 and 4W/5", s.xs, [80, 160, 320]);
  equal("the opening y positions keep the applet's 20-pixel bottom offset", s.ys, [220, 180, 60]);
  check("the second transcription's opening grid is the core's start",
    nearArrays(s.xs, appletState(a).xs) && nearArrays(s.ys, appletState(a).ys));
  check("A B C are the bottom, middle and top points of the first column",
    C.GRID.filter((g) => g.col === 0).map((g) => g.name + g.row).join(",") === "A0,B1,C2" &&
    C.GRID.filter((g) => g.col === 1).map((g) => g.name).join("") === "DEF" &&
    C.GRID.filter((g) => g.col === 2).map((g) => g.name).join("") === "GHI");
  check("the opening point names match Names[3*i+j]",
    C.points(s).every((p) => p.name === a.P[p.row][p.col].name &&
      Math.abs(p.x - a.P[p.row][p.col].x) < 1e-9 &&
      Math.abs(p.y - a.P[p.row][p.col].y) < 1e-9));
  equal("nine handles, two name views and a new grid are available",
    C.legalMoves(s).map((m) => m.type + (m.name ? ":" + m.name : m.mode ? ":" + m.mode : "")),
    ["point:A", "point:B", "point:C", "point:D", "point:E", "point:F",
      "point:G", "point:H", "point:I", "mode:points", "mode:lines", "reset"]);
  check("invalid handles, views, non-finite points and missing moves are refused",
    C.move(s, { type: "point", name: "Z", point: { x: 10, y: 10 } }) === null &&
    C.move(s, { type: "mode", mode: "both" }) === null &&
    C.move(s, { type: "point", name: "A", point: { x: NaN, y: 10 } }) === null &&
    C.move(s, null) === null && C.move(null, { type: "reset" }) === null);
  check("a fresh picture has no result and no moves", C.result(s) === null && s.moves === 0);

  const dragged = C.move(s, { type: "point", name: "E", point: { x: 210, y: 100 } });
  check("dragging E sets one x and one y; the whole row and column follow",
    dragged && dragged.xs[1] === 210 && dragged.ys[1] === 100 &&
    dragged.xs[0] === s.xs[0] && dragged.xs[2] === s.xs[2] &&
    dragged.ys[0] === s.ys[0] && dragged.ys[2] === s.ys[2] &&
    near(C.points(dragged).find((p) => p.name === "B"), { x: 80, y: 100 }) &&
    near(C.points(dragged).find((p) => p.name === "D"), { x: 210, y: 220 }) &&
    near(C.points(dragged).find((p) => p.name === "F"), { x: 210, y: 60 }));
  const outside = C.move(s, { type: "point", name: "I", point: { x: -999, y: 9999 } });
  check("a drag is clamped into the viewBox so every handle stays reachable",
    outside && outside.xs[2] === C.EDGE && outside.ys[2] === C.HEIGHT - C.EDGE);
  const lines = C.move(dragged, { type: "mode", mode: "lines" });
  check("switching the name view leaves the geometry untouched",
    lines && lines.mode === "lines" && nearArrays(lines.xs, dragged.xs) &&
    nearArrays(lines.ys, dragged.ys) && C.result(lines) === "done" && lines.moves === 2);
  const reset = C.move(lines, { type: "reset" });
  check("a new grid restores the start spots but keeps the chosen view",
    reset && reset.mode === "lines" && nearArrays(reset.xs, C.start().xs) &&
    nearArrays(reset.ys, C.start().ys) && reset.explored && reset.moves === 3);
  check("the six joins keep the applet's colour grouping and drawing order",
    C.JOINS.map((j) => j.group + ":" + j.name).join(",") ===
      "red:Ac·Cb,red:Aa·Bb,red:Bc·Ca,blue:Ab·Bc,blue:Aa·Cc,blue:Ba·Cb");
  check("gridLines span each column and each row",
    C.gridLines(s).upright.every((l, i) => l.a.x === s.xs[i] && l.b.x === s.xs[i]) &&
    C.gridLines(s).sideways.every((l, i) => l.a.y === s.ys[i] && l.b.y === s.ys[i]));
}

/* ------------------------------- 2. the page's concurrency claim, exhaustively */

{
  const xs = [12, 40, 80, 160, 240, 320, 388];
  const ys = [12, 60, 100, 180, 220, 288];
  const ordered = (vals) => {
    const out = [];
    for (const a of vals) for (const b of vals) for (const c of vals)
      if (a !== b && b !== c && a !== c) out.push([a, b, c]);
    return out;
  };
  const X = ordered(xs), Y = ordered(ys);
  let tested = 0, skipped = 0, worst = 0;
  for (const xx of X) for (const yy of Y) {
    const s = C.start({ xs: xx, ys: yy });
    const lines = C.joins(s);
    if (!wellConditioned(lines)) { skipped++; continue; }
    const r = C.meet(s, "red"), b = C.meet(s, "blue");
    if (!r || !b) { skipped++; continue; }
    tested++;
    worst = Math.max(worst, r.residual / scale(s), b.residual / scale(s));
  }
  check("both triples stay concurrent across the whole lattice sweep",
    tested > 20000 && worst < 1e-8,
    `${tested} grids, ${skipped} ill-conditioned skipped, max residual ${worst}`);

  let random = 0, randomWorst = 0;
  for (let k = 0; k < 6000; k++) {
    const s = randomGrid();
    if (!wellConditioned(C.joins(s))) continue;
    const r = C.meet(s, "red"), b = C.meet(s, "blue");
    if (!r || !b) continue;
    random++;
    randomWorst = Math.max(randomWorst, r.residual / scale(s), b.residual / scale(s));
    if (r.residual / scale(s) >= 1e-8 || b.residual / scale(s) >= 1e-8) break;
  }
  check("both triples stay concurrent on thousands of random grids",
    random > 5500 && randomWorst < 1e-8,
    `${random} grids, max residual ${randomWorst}`);

  check("the two meeting points are reported in board units",
    near(meetPoint(C.start(), "red"), { x: 240, y: 140 }) &&
    near(meetPoint(C.start(), "blue"), { x: 32, y: 252 }));

  /* "and there are more of such concurrencies": count all non-trivial triples
     of joins between crossings that are concurrent on three different grids,
     excluding the nine trivial triples through a grid point. */
  function allJoins(s) {
    const p = C.points(s), out = [];
    for (let i = 0; i < 9; i++) for (let j = i + 1; j < 9; j++)
      out.push({ a: p[i], b: p[j], names: p[i].name + p[j].name });
    return out;
  }
  const sets = GRIDS.map(allJoins);
  const meetResidual = (lines) => {
    if (!wellConditioned(lines)) return Infinity;
    const p = C.intersect(lines[0].a, lines[0].b, lines[1].a, lines[1].b);
    const q = C.intersect(lines[0].a, lines[0].b, lines[2].a, lines[2].b);
    const r = C.intersect(lines[1].a, lines[1].b, lines[2].a, lines[2].b);
    if (!p || !q || !r) return Infinity;
    return Math.max(Math.hypot(p.x - q.x, p.y - q.y),
      Math.hypot(p.x - r.x, p.y - r.y), Math.hypot(q.x - r.x, q.y - r.y));
  };
  const found = new Map();
  for (let i = 0; i < 36; i++) for (let j = i + 1; j < 36; j++) for (let k = j + 1; k < 36; k++) {
    const triple = (n) => [sets[n][i], sets[n][j], sets[n][k]];
    if (GRIDS.some((_, n) => meetResidual(triple(n)) > 1e-6 * W)) continue;
    const p = C.intersect(sets[0][i].a, sets[0][i].b, sets[0][j].a, sets[0][j].b);
    if (!p || C.points(GRIDS[0]).some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 1e-4)) continue;
    found.set([sets[0][i].names, sets[0][j].names, sets[0][k].names].sort().join("|"), true);
  }
  const drawn = GRIDS.flatMap((g) => ["red", "blue"].map((group) =>
    C.joins(g).filter((l) => l.group === group).map((l) => {
      const p = C.points(g).find((q) => q.x === l.a.x && q.y === l.a.y);
      const r = C.points(g).find((q) => q.x === l.b.x && q.y === l.b.y);
      return p.name + r.name;
    }).sort().join("|")));
  check("the page's 'more such concurrencies' is true: six non-trivial triples",
    found.size === 6 && drawn.every((d) => found.has(d)),
    `${found.size} triples; drawn: ${drawn.join(" / ")}`);
}

/* ----------------- 3. the page's printed triples, checked under every naming */

{
  const perms = (a) => a.length < 2 ? [a] :
    a.flatMap((v, i) => perms(a.slice(0, i).concat(a.slice(i + 1))).map((p) => [v, ...p]));
  const P = (s, up, low, u, l) => {
    const col = up["ABC".indexOf(u)], row = low["abc".indexOf(l)];
    return { x: s.xs[col], y: s.ys[row] };
  };
  const L = (s, up, low, p, q) => [P(s, up, low, p[0], p[1]), P(s, up, low, q[0], q[1])];
  const page1 = (s, up, low) => [
    L(s, up, low, ["A", "a"], ["C", "b"]),
    L(s, up, low, ["B", "a"], ["C", "c"]),
    L(s, up, low, ["C", "a"], ["B", "b"]),
  ];
  const page2 = (s, up, low) => [
    L(s, up, low, ["A", "b"], ["B", "a"]),
    L(s, up, low, ["A", "a"], ["C", "c"]),
    L(s, up, low, ["B", "c"], ["C", "b"]),
  ];
  let labelings = 0, good1 = 0, good2 = 0, natural1 = 0, natural2 = 0;
  for (const up of perms([0, 1, 2])) for (const low of perms([0, 1, 2])) {
    labelings++;
    const d1 = Math.max(...GRIDS.map((s) => concurrency(page1(s, up, low))));
    const d2 = Math.max(...GRIDS.map((s) => concurrency(page2(s, up, low))));
    if (d1 < 1e-6) good1++;
    if (d2 < 1e-6) good2++;
    if (up.join("") === "012" && low.join("") === "012") { natural1 = d1; natural2 = d2; }
  }
  check("the page's first printed triple is not concurrent under any naming",
    labelings === 36 && good1 === 0 && natural1 > 1e-3,
    `${good1}/${labelings} labellings, natural residual ${natural1}`);
  check("the page's second printed triple is not concurrent under any naming",
    good2 === 0 && natural2 > 1e-3,
    `${good2}/${labelings} labellings, natural residual ${natural2}`);
  check("the page's labels Aa, Cb, ... are crossings, not the point names A..I",
    C.points(C.start()).find((p) => p.name === "H" && p.col === 2 && p.row === 1) !== undefined);
}

/* ------------------------- 4. the core against the applet's own bytecode ----- */

{
  const s0 = C.start(), a0 = appletInit();
  check("the applet's Draw uses exactly the core's six joins",
    appletLines(a0).every((l, i) => near(l.a, C.joins(s0)[i].a) && near(l.b, C.joins(s0)[i].b)));

  let moves = 0, linesOk = 0;
  for (let k = 0; k < 9000; k++) {
    const s = randomGrid();
    const a = appletInit();
    appletDrag(a, 0, 0, { x: s.xs[0], y: s.ys[0] });
    appletDrag(a, 1, 0, { x: s.xs[1], y: s.ys[0] });
    appletDrag(a, 2, 0, { x: s.xs[2], y: s.ys[0] });
    for (let row = 1; row < 3; row++) for (let col = 0; col < 3; col++)
      appletDrag(a, col, row, { x: s.xs[col], y: s.ys[row] });
    if (!nearArrays(appletState(a).xs, s.xs) || !nearArrays(appletState(a).ys, s.ys)) {
      check("the second transcription can build any grid the core starts from", false, `sample ${k}`);
      break;
    }
    const g = C.BY_NAME[C.NAMES[k % 9]];
    const target = { x: rnd(2.1, 397.9), y: rnd(2.1, 297.9) };
    const got = C.move(s, { type: "point", name: g.name, point: target });
    appletDrag(a, g.col, g.row, target);
    const st = appletState(a);
    if (!got || !nearArrays(got.xs, st.xs) || !nearArrays(got.ys, st.ys)) {
      check("a drag matches mouseDragged's row and column copying", false, `${g.name} ${JSON.stringify(target)}`);
      break;
    }
    moves++;
    const coreLines = C.joins(got), appletDs = appletLines(a);
    if (!coreLines.every((l, i) => near(l.a, appletDs[i].a) && near(l.b, appletDs[i].b))) {
      check("the six joins match the applet's m_Line2 after a drag", false, `sample ${k}`);
      break;
    }
    linesOk++;
  }
  check("9000 random drags match a second transcription of mouseDragged", moves === 9000, `${moves} drags`);
  check("every resulting m_Line2 matches the core's joins", linesOk === 9000, `${linesOk} pictures`);

  // A coincident column makes some joins parallel; the port hides that meet
  // rather than drawing a point at infinity, and never emits NaN coordinates.
  const flat = C.start({ xs: [80, 80, 320], ys: [220, 180, 60] });
  const fg = C.compute(flat);
  check("coincident grid lines leave finite points and no false meeting dot",
    fg.points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)) &&
    (fg.meets.red === null || Number.isFinite(fg.meets.red.point.x)) &&
    (fg.meets.blue === null || Number.isFinite(fg.meets.blue.point.x)));
  check("a refused move leaves the grid alone and does not mark it explored",
    C.move(s0, { type: "point", name: "B", point: { x: Infinity, y: 4 } }) === null &&
    s0.moves === 0 && s0.explored === false);
  check("the view buttons and reset are the only additions to the applet",
    C.legalMoves(s0).filter((m) => m.type !== "point").map((m) => m.type + (m.mode ? ":" + m.mode : "")).join(",") ===
      "mode:points,mode:lines,reset");
}

done("pappus-dual");
