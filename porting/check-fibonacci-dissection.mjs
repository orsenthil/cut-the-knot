#!/usr/bin/env node
"use strict";

/*
 * Logic test for fibonacci-dissection/fibonacci-dissection-core.js.
 *
 *   node porting/check-fibonacci-dissection.mjs
 *
 * Every size the applet offers (N = 2 to 10) is checked: the layout and the
 * four pieces against a second, literal transcription of the applet's
 * Fibonacci.GetNum, FibonacciDissectionCanvas.Reset and RotatingPoly; the
 * pieces tiling the square cell sample by cell sample; and the pages' claims
 * (the rectangle F(N) by F(N+2), Cassini's identity, a parallelogram of area
 * exactly 1 with no lattice points but its corners, Pick's theorem, the
 * 3 x 3 to 2 x 5 case, the relative error shrinking).
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("fibonacci-dissection/fibonacci-dissection-core.js", "FibonacciDissectionCore");
const SIZES = [2, 3, 4, 5, 6, 7, 8, 9, 10];
const near = (p, q, e = 1e-6) => Math.hypot(p.x - q.x, p.y - q.y) < e;
const sameSet = (P, Q) => P.length === Q.length && P.every((p) => Q.some((q) => near(p, q)));

/* ------------------------------------------- 1. the applet, written again */

const number = [1, 1];
function GetNum(i) {
  for (let k = number.length; k <= i; k++) number.push(number[k - 2] + number[k - 1]);
  return number[i];
}
const int = Math.trunc;

function reset(FN, width, height) {
  const EyeY = 60;
  let marginY = 10;
  const L2 = 10, L3 = GetNum(FN), L4 = GetNum(FN - 1), L5 = GetNum(FN - 2), L6 = GetNum(FN + 1);
  let A = Math.min(width - 3 * L2, height - EyeY - marginY);
  A = int(A / (L3 + L4));
  const X = int((width - A * (L3 + L4)) / 3);
  const Y = EyeY + int((height - EyeY - A * L3) / 2);
  marginY = EyeY + int((height - EyeY - A * L6) / 2);
  const P = (x, y) => ({ x, y });
  const red = {
    v: [P(X, Y), P(X + A * L3, Y), P(X + A * L3, Y + A * L5)],
    fp: [P(2 * X + A * L3 + A * L4, marginY), P(2 * X + A * L3 + A * L4, marginY + A * L3), P(2 * X + A * L3 + A * L4 - A * L5, marginY + A * L3)],
    turns: true,
  };
  const magenta = {
    v: [P(X, Y), P(X, Y + A * L5), P(X + A * L3, Y + A * L5)],
    fp: [P(2 * X + A * L3, marginY + A * L6), P(2 * X + A * L3, marginY + A * L6 - A * L3), P(2 * X + A * L3 + A * L5, marginY + A * L6 - A * L3)],
    turns: true,
  };
  const blueV = [P(X, Y + A * L5), P(X, Y + A * L3), P(X + A * L5, Y + A * L3), P(X + A * L4, Y + A * L5)];
  const blue = { v: blueV, fp: blueV.map((p) => P(p.x + X + A * L3, p.y + marginY - Y - A * L5)), turns: false };
  const greenV = [P(X + A * L4, Y + A * L5), P(X + A * L5, Y + A * L3), P(X + A * L3, Y + A * L3), P(X + A * L3, Y + A * L5)];
  const green = { v: greenV, fp: greenV.map((p) => P(p.x + X + A * L4, p.y + marginY - Y + A * L4)), turns: false };
  return { A, X, Y, marginY, polys: [red, magenta, blue, green] };
}

const bary = (v) => ({ x: v.reduce((s, p) => s + p.x, 0) / v.length, y: v.reduce((s, p) => s + p.y, 0) / v.length });

/* The applet's draw rule for a piece whose middle has been moved to `focus`
   (RotatingPoly.Draw, MoveablePoly.Draw), with the page's snap distance. */
function appletShape(poly, focus, minDist) {
  const original = bary(poly.v);
  const D = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  if (poly.turns) {
    const goal = bary(poly.fp);
    if (D(focus, goal) < minDist) return poly.fp;
    if (D(focus, original) < minDist) return poly.v;
    const up = ((Math.PI / 2) * D(original, focus)) / D(goal, original);
    return poly.v.map((p) => {
      const r = D(original, p), a = Math.atan2(p.y - original.y, p.x - original.x);
      return { x: focus.x + r * Math.cos(a + up), y: focus.y + r * Math.sin(a + up) };
    });
  }
  const moved = poly.v.map((p) => ({ x: p.x + focus.x - original.x, y: p.y + focus.y - original.y }));
  const total = moved.reduce((s, p, i) => s + D(p, poly.fp[i]), 0);
  return total < poly.v.length * minDist ? poly.fp : moved;
}

for (let i = 0; i < 20; i++) equal(`Fibonacci number ${i} as the applet counts`, C.fib(i), GetNum(i));

const random = rng(7);
for (const n of SIZES) {
  const R = reset(n, C.WIDTH, C.HEIGHT), L = C.layout(n), ps = C.pieces(n);
  equal(`N=${n}: cell, margins`, [L.cell, L.x, L.y, L.rectX, L.rectY], [R.A, R.X, R.Y, 2 * R.X + R.A * L.a, R.marginY]);
  check(`N=${n}: at least 2 pixels a cell`, L.cell >= 2);
  check(`N=${n}: home pieces`, ps.every((p, i) => sameSet(p.home, R.polys[i].v)));
  check(`N=${n}: goal pieces`, ps.every((p, i) => sameSet(p.target, R.polys[i].fp)));
  check(`N=${n}: everything on the board, below the eyes`, ps.every((p) => [...p.home, ...p.target].every((v) => v.x >= C.VIEW_LEFT && v.x <= C.VIEW_RIGHT && v.y >= C.EYE_Y && v.y <= C.HEIGHT)));

  // The same shapes for a few thousand places of each middle.
  let wrong = 0;
  for (let id = 0; id < 4; id++) {
    const p = ps[id];
    const spots = [p.from, p.to, { x: p.to.x + 9.9, y: p.to.y }, { x: p.to.x + 10.1, y: p.to.y }, { x: p.from.x + 3, y: p.from.y - 3 }];
    for (let k = 0; k < 400; k++) spots.push({ x: C.VIEW_LEFT + random() * (C.VIEW_RIGHT - C.VIEW_LEFT), y: random() * C.HEIGHT });
    for (const f of spots) {
      const s = C.move(C.start({ n }), { type: "drag", id, dx: f.x - p.from.x, dy: f.y - p.from.y });
      const mine = C.shape(s, id), theirs = appletShape(R.polys[id], f, C.SNAP);
      const exact = mine === p.target || mine === p.home;
      if (exact ? !sameSet(mine, theirs) : !mine.every((v, i) => near(v, theirs[i], 1e-6))) wrong++;
    }
  }
  equal(`N=${n}: drawn as the applet draws`, wrong, 0);

  // The turned triangle meets its goal: a quarter turn at the goal is the target.
  for (const id of [0, 1]) {
    const p = ps[id];
    check(`N=${n}: ${p.name} turns exactly a quarter by its goal`, Math.abs(C.turnAngle(p, p.to) - Math.PI / 2) < 1e-12);
    const turned = p.home.map((v) => ({ x: p.to.x - (v.y - p.from.y), y: p.to.y + (v.x - p.from.x) }));
    check(`N=${n}: ${p.name} turned a quarter fits its place`, sameSet(turned, p.target));
  }

  /* --------------------------------------------------- the pages' claims */
  const F = C.facts(n);
  const std = (k) => { let a = 0, b = 1; for (let i = 0; i < k; i++) [a, b] = [b, a + b]; return a; };
  equal(`N=${n}: N indexes the smallest of the three numbers`, [F.b, F.a, F.d], [std(n), std(n + 1), std(n + 2)]);
  equal(`N=${n}: Cassini, F(n+1)^2 - F(n)F(n+2) = (-1)^n`, F.a * F.a - F.b * F.d, n % 2 ? -1 : 1);
  equal(`N=${n}: gap for odd N, overlap for even`, F.kind, n % 2 ? "gap" : "overlap");

  const cells = ps.map((p) => p.cells.map(([x, y]) => ({ x, y })));
  const goals = ps.map((p) => p.goalCells.map(([x, y]) => ({ x, y })));
  const total = (list) => list.reduce((s, p) => s + C.area(p), 0);
  equal(`N=${n}: the pieces have the square's area`, [total(cells), total(goals)], [F.square, F.square]);
  check(`N=${n}: each piece keeps its area`, cells.every((p, i) => C.area(p) === C.area(goals[i])));
  // Same side lengths: the goal piece is the cut piece moved, not reshaped.
  const sides = (p) => { const out = []; p.forEach((u, i) => p.slice(i + 1).forEach((v) => out.push((u.x - v.x) ** 2 + (u.y - v.y) ** 2))); return out.sort((x, y) => x - y); };
  check(`N=${n}: goal pieces are congruent to the cut pieces`, cells.every((p, i) => JSON.stringify(sides(p)) === JSON.stringify(sides(goals[i]))));

  const inside = (pt, poly) => {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if (a.y > pt.y !== b.y > pt.y && pt.x < ((b.x - a.x) * (pt.y - a.y)) / (b.y - a.y) + a.x) c = !c;
    }
    return c;
  };
  const sliver = F.sliver.map(([x, y]) => ({ x, y }));
  equal(`N=${n}: the sliver has area exactly 1`, C.area(sliver), 1);
  const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
  check(`N=${n}: no lattice point on a side of the sliver but its corners`, sliver.every((p, i) => { const q = sliver[(i + 1) % 4]; return gcd(p.x - q.x, p.y - q.y) === 1; }));
  let lattice = 0;
  for (let x = 0; x <= F.b; x++) for (let y = 0; y <= F.d; y++) {
    const corner = sliver.some((p) => p.x === x && p.y === y);
    if (!corner && inside({ x: x + 0, y: y + 0 }, sliver)) {
      // a lattice point is never exactly on a side (checked above)
      const onSide = sliver.some((p, i) => { const q = sliver[(i + 1) % 4]; return (q.x - p.x) * (y - p.y) === (q.y - p.y) * (x - p.x) && x >= Math.min(p.x, q.x) && x <= Math.max(p.x, q.x) && y >= Math.min(p.y, q.y) && y <= Math.max(p.y, q.y); });
      if (!onSide) lattice++;
    }
  }
  equal(`N=${n}: none inside it (so Pick gives 0 + 4/2 - 1 = 1)`, lattice, 0);

  // Covering counts at sample points: the square exactly once; the rectangle
  // once except in the sliver, where it is 0 (gap) or 2 (overlap).
  let badSquare = 0, badRect = 0;
  for (let k = 0; k < 4000; k++) {
    const q = { x: random() * F.a, y: random() * F.a };
    if (cells.filter((p) => inside(q, p)).length !== 1) badSquare++;
    const r = { x: random() * F.b, y: random() * F.d };
    const want = inside(r, sliver) ? (F.kind === "gap" ? 0 : 2) : 1;
    if (goals.filter((p) => inside(r, p)).length !== want) badRect++;
  }
  equal(`N=${n}: the four pieces tile the square`, badSquare, 0);
  equal(`N=${n}: the rectangle is covered once except in the sliver`, badRect, 0);

  const L2 = Math.hypot(F.b, F.d);
  check(`N=${n}: the inner corners are 1/diagonal from the diagonal`, [sliver[1], sliver[3]].every((p) => Math.abs(Math.abs(F.d * p.x + F.b * p.y - F.b * F.d) / L2 - 1 / L2) < 1e-9));
}

equal("N=3 turns a 3 x 3 square into 2 x 5", [C.facts(3).a, C.facts(3).b, C.facts(3).d], [3, 2, 5]);
equal("the default is 8 x 8 into 5 x 13", [C.facts(5).square, C.facts(5).rectangle], [64, 65]);
check("the relative error shrinks as N grows", SIZES.slice(1).every((n) => 1 / C.facts(n).square < 1 / C.facts(n - 1).square));
check("the sliver gets thinner in pixels as N grows", SIZES.slice(1).every((n) => C.layout(n).cell / Math.hypot(C.facts(n).b, C.facts(n).d) < C.layout(n - 1).cell / Math.hypot(C.facts(n - 1).b, C.facts(n - 1).d)));
{
  const w = (n) => C.layout(n).cell / Math.hypot(C.facts(n).b, C.facts(n).d);
  check("N=5: inner corners about 1.6 board units off the diagonal", Math.abs(w(5) - 1.58) < 0.01, String(w(5)));
}

/* ------------------------------------------------------------ the position */

for (const n of SIZES) {
  let s = C.start({ n });
  check(`N=${n}: a fresh square is not done and nothing is placed`, C.result(s) === null && C.placedCount(s) === 0);
  // Arrow keys of 5 units can bring every piece home to its place.
  let reachable = true;
  for (const p of C.pieces(n)) {
    const dx = 5 * Math.round((p.to.x - p.from.x) / 5), dy = 5 * Math.round((p.to.y - p.from.y) / 5);
    if (!C.placed(C.move(s, { type: "drag", id: p.id, dx, dy }), p.id)) reachable = false;
  }
  check(`N=${n}: steps of 5 can reach every goal`, reachable);
  for (let id = 0; id < 4; id++) s = C.move(s, { type: "place", id });
  check(`N=${n}: all four placed is done`, C.result(s) === "done" && C.legalMoves(s).length === 0);
  const away = C.move(s, { type: "drag", id: 2, dx: 0, dy: 0 });
  check(`N=${n}: taking one back undoes done`, C.result(away) === null && C.placedCount(away) === 3);
}
{
  const s = C.start({});
  equal("starts at N = 5", s.n, 5);
  equal("range 2 to 10", [C.N_MIN, C.N_MAX, C.start({ n: 1 }).n, C.start({ n: 11 }).n], [2, 10, 2, 10]);
  check("refuses a size out of range", C.move(s, { type: "n", n: 11 }) === null && C.move(s, { type: "n", n: 1 }) === null);
  check("refuses a bad piece or drag", C.move(s, { type: "drag", id: 4, dx: 0, dy: 0 }) === null && C.move(s, { type: "drag", id: 0, dx: NaN, dy: 0 }) === null && C.move(s, { type: "fly", id: 0 }) === null);
  const m = C.move(s, { type: "drag", id: 0, dx: 5000, dy: 5000 });
  equal("a piece's middle stays on the board", [C.centreOf(m, 0).x, C.centreOf(m, 0).y], [C.VIEW_RIGHT, C.HEIGHT]);
  equal("the piece picked up goes on top", m.order, [1, 2, 3, 0]);
  equal("the old position is not changed", s.order, [0, 1, 2, 3]);
  equal("a new size starts afresh", C.move(m, { type: "n", n: 7 }).at, C.start({ n: 7 }).at);
  equal("reset keeps the size", C.move(C.start({ n: 8 }), { type: "reset" }), C.start({ n: 8 }));
}

done("fibonacci-dissection");
