#!/usr/bin/env node
"use strict";

/*
 * Logic test for
 * pythagoras-with-vecten-in-japan/pythagoras-with-vecten-in-japan-core.js.
 *
 *   node porting/check-pythagoras-with-vecten-in-japan.mjs
 *
 * Four things are checked:
 *  1. the applet's opening handles, its sort-by-x AssignABC (all six orders and
 *     its stale-order quirk on ties), the drag that levels all three points,
 *     the three checkbox switches and the page-added Reset;
 *  2. a second, literal transcription of AssignABC, FindK, FormSquare,
 *     CornerPoint, GetParallelTo and GeoSDoub.Intersect, compared with the core
 *     over thousands of random positions and drags;
 *  3. every claim on the cut-the-knot page: the five squares, B as midpoint of
 *     XY, the four equal flank triangles, DUIV and its centre O, and
 *     area(KMN) = area(DIK) = area(DUVIK) = area(AEFGHC) = area(BEKH) =
 *     AB^2 + BC^2, on a full lattice sweep and random pictures;
 *  4. the wording differences between the live page and the 2006 archive: the
 *     archive's "IKV" is a typo for "IKH", and both differ from a picture whose
 *     three handles are not levelled.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore(
  "pythagoras-with-vecten-in-japan/pythagoras-with-vecten-in-japan-core.js",
  "PythagorasWithVectenInJapanCore",
);

const W = C.WIDTH, H = C.HEIGHT;
const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);
const nearPoint = (p, q, tol) => {
  const eps = tol || 1e-6;
  const same = (a, b) => (Number.isNaN(a) && Number.isNaN(b)) || Math.abs(a - b) <= eps;
  return same(p.x, q.x) && same(p.y, q.y);
};
const scaleOf = (g) => Math.max(1, ...[g.A, g.B, g.C, g.X, g.Y, g.D, g.E, g.H, g.I, g.K]
  .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y))
  .flatMap((p) => [Math.abs(p.x), Math.abs(p.y)]));
const AREA_TOL = 1e-6;
const POINT_KEYS = [
  "A", "B", "C", "X", "Y", "D", "E", "H", "I", "K", "R", "M", "N", "S",
  "F", "G", "U", "V", "Bs", "Ks", "Es", "Hs", "Xd", "Bd", "Yd", "O",
];

/* ---------------------- a second transcription, straight from the bytecode */

/** AssignABC: six strict orderings, otherwise the fields keep their values. */
function appletAssign(handles, previous) {
  const ap = handles.P.x, bp = handles.Q.x, cp = handles.R.x;
  if (ap < bp && bp < cp) return ["P", "Q", "R"];
  if (bp < cp && cp < ap) return ["Q", "R", "P"];
  if (cp < ap && ap < bp) return ["R", "P", "Q"];
  if (ap < cp && cp < bp) return ["P", "R", "Q"];
  if (cp < bp && bp < ap) return ["R", "Q", "P"];
  if (bp < ap && ap < cp) return ["Q", "P", "R"];
  return previous.slice();
}

/** GeoSDoub.Intersect(a,b,c,d): a1/b1/c1, a2/b2/c2, |det| < 1 -> NaN. */
function appletIntersect(a, b, c, d) {
  const a1 = a.y - b.y;
  const b1 = b.x - a.x;
  const c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y;
  const b2 = d.x - c.x;
  const c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

/** GeoSDoub.Rotate(a, b, pi/2, side), in the applet's own coordinate order. */
function appletRotate(a, b, side) {
  const cs = Math.cos(Math.PI / 2), sn = Math.sin(Math.PI / 2);
  const x = a.x + cs * (b.x - a.x) - side * sn * (b.y - a.y);
  const y = a.y + side * sn * (b.x - a.x) + cs * (b.y - a.y);
  return { x, y };
}

/** Compute(), with the fields assigned in the applet's bytecode order. */
function appletCompute(handles, previous, height) {
  const order = appletAssign(handles, previous);
  const A = handles[order[0]], B = handles[order[1]], C = handles[order[2]];

  const X = { x: A.x - (C.x - B.x), y: A.y };
  const Y = { x: C.x + (B.x - A.x), y: C.y };
  const E = { x: A.x, y: A.y - (C.x - B.x) };
  const D = { x: X.x, y: X.y - (C.x - B.x) };
  const H = { x: C.x, y: C.y - (B.x - A.x) };
  const I = { x: Y.x, y: Y.y - (B.x - A.x) };

  const l1 = { x: E.x + 100 * (B.x - H.x), y: E.y + 100 * (B.y - H.y) };
  const l2 = { x: H.x + 100 * (B.x - E.x), y: H.y + 100 * (B.y - E.y) };
  const K = appletIntersect(E, l1, H, l2);

  const R = appletRotate(D, K, -1);
  const M = appletRotate(K, D, 1);
  const N = appletRotate(K, I, -1);
  const S = appletRotate(I, K, 1);

  const G = { x: K.x, y: H.y };
  const F = { x: K.x, y: E.y };
  const U = { x: B.x, y: E.y };
  const V = { x: B.x, y: G.y };
  const Bs = V.y < U.y ? V : U;
  const Ks = G.y < F.y ? F : G;
  const Es = F.x < U.x ? U : F;
  const Hs = V.x < G.x ? G : V;

  const off = Math.min(height - X.y, 40);
  const Xd = { x: X.x, y: X.y + off };
  const Bd = { x: B.x, y: B.y + off };
  const Yd = { x: Y.x, y: Y.y + off };
  const O = { x: (U.x + V.x) / 2, y: (U.y + V.y) / 2 };

  return { order, A, B, C, X, Y, D, E, H, I, K, R, M, N, S, F, G, U, V,
    Bs, Ks, Es, Hs, Xd, Bd, Yd, O };
}

/** mouseDragged plus the applet's UpdateLocation: the selected point moves,
 *  then the two unselected points take its y. The applet keeps a grab offset;
 *  a key press here supplies the target point directly. */
function appletMove(state, m) {
  if (!m || m.type !== "point" || !C.HANDLES.includes(m.name) || !C.finite(m.point)) return null;
  const handles = {};
  for (const name of C.HANDLES) handles[name] = C.pt(state.handles[name]);
  handles[m.name] = C.pt(m.point);
  for (const name of C.HANDLES) handles[name].y = m.point.y;
  return { ...state, handles, order: appletAssign(handles, state.order),
    moves: state.moves + 1, explored: true };
}

/* --------------------------------------------------------- 1. the rules */

{
  const s = C.start();
  const dx = W / 15, y = H - H / 6;
  equal("the three opening handles come from init's width/2 and width/15",
    [s.handles.P, s.handles.Q, s.handles.R],
    [{ x: W / 2 - 2 * dx, y }, { x: W / 2, y },
      { x: W / 2 + 3 * dx * Math.cos(Math.PI / 3), y }]);
  check("the three handles start level and in left-to-right order",
    s.handles.P.y === s.handles.Q.y && s.handles.Q.y === s.handles.R.y &&
    s.handles.P.x < s.handles.Q.x && s.handles.Q.x < s.handles.R.x &&
    s.order.join() === "P,Q,R");
  check("no switch is on and a fresh picture is unexplored",
    !s.showNames && !s.showHint1 && !s.showHint2 && C.result(s) === null && s.moves === 0);
  const hinted = C.start({ showHint: "1" });
  check("the applet's ShowHint=1 parameter turns both hint switches on",
    hinted.showHint1 && hinted.showHint2 && !hinted.showNames);
  equal("the three draggable points, three switches and Reset are the moves",
    C.legalMoves(s).map((m) => m.type + (m.name || m.option ? ":" + (m.name || m.option) : "")),
    ["point:P", "point:Q", "point:R", "toggle:showNames", "toggle:showHint1",
      "toggle:showHint2", "reset"]);

  const dragged = C.move(s, { type: "point", name: "P", point: { x: 90, y: 120 } });
  check("dragging P puts all three points on its level",
    dragged && dragged.handles.P.x === 90 &&
    C.HANDLES.every((n) => dragged.handles[n].y === 120) &&
    dragged.handles.Q.x === s.handles.Q.x && dragged.handles.R.x === s.handles.R.x);
  const crossed = C.move(dragged, { type: "point", name: "R", point: { x: 30, y: 60 } });
  check("crossing handles reassign A, B and C by x order",
    crossed.order.join() === "R,P,Q" && crossed.handles.R.x === 30 &&
    C.HANDLES.every((n) => crossed.handles[n].y === 60));
  const toggled = C.move(crossed, { type: "toggle", option: "showHint1" });
  check("one checkbox changes only itself; the picture is then explored",
    toggled && toggled.showHint1 && !toggled.showHint2 && !toggled.showNames &&
    C.areas(C.compute(toggled)).KMN === C.areas(C.compute(crossed)).KMN &&
    C.result(toggled) === "done" && toggled.moves === 3);
  const reset = C.move(toggled, { type: "reset" });
  check("Reset restores the handles and keeps the chosen switches",
    reset && C.HANDLES.every((n) => C.pt(reset.handles[n]).x === C.pt(s.handles[n]).x) &&
    reset.showHint1 && !reset.showHint2 && reset.order.join() === "R,P,Q" &&
    reset.moves === 4 && C.result(reset) === "done");
  check("unknown handles, switches, non-finite points and no move are refused",
    C.move(s, { type: "point", name: "Z", point: { x: 1, y: 2 } }) === null &&
    C.move(s, { type: "point", name: "P", point: { x: NaN, y: 2 } }) === null &&
    C.move(s, { type: "toggle", option: "unknown" }) === null &&
    C.move(s, null) === null && C.move(null, { type: "reset" }) === null);
}

/* ------------------------------ 2. AssignABC on every order and on ties */

{
  const perm = [
    [0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0],
  ];
  let sorted = 0, agree = 0;
  for (const p of perm) {
    const xs = [20, 100, 180];
    const handles = {
      P: { x: xs[p[0]], y: 100 },
      Q: { x: xs[p[1]], y: 100 },
      R: { x: xs[p[2]], y: 100 },
    };
    const got = C.assignABC(handles, ["P", "Q", "R"]);
    const want = appletAssign(handles, ["P", "Q", "R"]);
    if (got.join() === want.join()) agree++;
    const sortedXs = got.map((n) => handles[n].x);
    if (sortedXs[0] < sortedXs[1] && sortedXs[1] < sortedXs[2]) sorted++;
  }
  check("all six distinct x orders are sorted A<B<C by core and bytecode",
    agree === 6 && sorted === 6, `${agree} agreeing, ${sorted} sorted`);

  const tieXs = [
    { P: 100, Q: 100, R: 100 },
    { P: 100, Q: 100, R: 180 },
    { P: 100, Q: 180, R: 100 },
    { P: 180, Q: 100, R: 100 },
  ];
  let stale = 0;
  for (const xs of tieXs) {
    const handles = Object.fromEntries(C.HANDLES.map((n) => [n, { x: xs[n], y: 100 }]));
    const previous = ["R", "Q", "P"];
    if (C.assignABC(handles, previous).join() === appletAssign(handles, previous).join() &&
        C.assignABC(handles, previous).join() === "R,Q,P") stale++;
  }
  check("tied x coordinates keep the applet's previous A/B/C references",
    stale === tieXs.length, `${stale}/${tieXs.length}`);
}

/* ------------------------------- 3. the core against the applet's code */

{
  let pictures = 0, moves = 0, mismatches = 0, nonFinite = 0;
  for (let k = 0; k < 5000; k++) {
    const handles = {};
    for (const name of C.HANDLES) {
      handles[name] = {
        x: k % 11 === 0 ? 100 : rnd(-40, 440),
        y: k % 7 === 0 ? rnd(5, 245) : rnd(5, 245),
      };
    }
    const state = C.start({
      P: handles.P, Q: handles.Q, R: handles.R,
      order: ["P", "Q", "R"], showHint: k % 3 === 0 ? "1" : "0",
    });
    const g = C.compute(state);
    const a = appletCompute(handles, ["P", "Q", "R"], H);
    const tol = 1e-6 * Math.max(1, scaleOf(g));
    const badField = POINT_KEYS.find((name) => !nearPoint(g[name], a[name], tol));
    if (badField) {
      if (mismatches++ === 0) {
        check("a construction field differs from the bytecode", false,
          `sample ${k}, ${badField}: ${JSON.stringify(g[badField])} vs ${JSON.stringify(a[badField])}`);
      }
    }
    if (!g.wellFormed) nonFinite++;
    else pictures++;

    const target = { x: rnd(-40, 440), y: rnd(-60, 300) };
    const got = C.move(state, { type: "point", name: C.HANDLES[k % 3], point: target });
    const want = appletMove(state, { type: "point", name: C.HANDLES[k % 3], point: target });
    if (!got || !want || got.order.join() !== want.order.join() ||
        !C.HANDLES.every((n) => nearPoint(got.handles[n], want.handles[n], tol))) {
      if (mismatches++ === 0) {
        check("a drag differs from mouseDragged/UpdateLocation", false, `sample ${k}`);
      }
    }
    moves++;
  }
  check("5000 constructions match a second transcription of Compute",
    pictures > 4000 && mismatches === 0,
    `${pictures} finite pictures, ${nonFinite} degenerate, ${mismatches} mismatches`);
  check("5000 drags match a second transcription of the leveling drag",
    moves === 5000 && mismatches === 0, `${moves} drags, ${mismatches} mismatches`);
}

/* --------------------------- 4. the page's area claims, exhaustively */

{
  const counts = {
    flank: 0, midpoint: 0, parallelogram: 0, centre: 0, bigAreas: 0,
    squares: 0, archiveTypo: 0, unlevelled: 0,
  };
  const worst = {
    flank: 0, midpoint: 0, parallelogram: 0, centre: 0, bigAreas: 0,
    squares: 0, unlevelled: 0,
  };
  const record = (key, error, scale) => { worst[key] = Math.max(worst[key], error / scale); };

  function inspect(g) {
    const a = C.areas(g);
    const sc = scaleOf(g);
    const tol = AREA_TOL * sc * sc;
    // The page's four flank triangles and each of its paired triangles.
    const flanks = [a.ABE, a.DEK, a.BCH, a.KHI];
    const pair1 = [a.DEK, a.ABE, a.BEU];
    const pair2 = [a.IKH, a.BCH, a.BHV];
    const spread = (xs) => Math.max(...xs) - Math.min(...xs);
    if ([...flanks, ...pair1, ...pair2].every((v) =>
      Math.abs(v - g.p * g.q / 2) <= tol) &&
      Math.abs(a.DOU - a.IOV) <= tol) counts.flank++;
    record("flank", Math.max(spread(flanks), spread(pair1), spread(pair2),
      Math.abs(a.DOU - a.IOV), Math.abs(flanks[0] - g.p * g.q / 2)), sc);

    const mid = C.midpoint(g.X, g.Y);
    if (Math.abs(mid.x - g.B.x) <= 1e-6 * sc && Math.abs(mid.y - g.B.y) <= 1e-6 * sc) counts.midpoint++;
    record("midpoint", Math.max(Math.abs(mid.x - g.B.x), Math.abs(mid.y - g.B.y)), sc);

    if (Math.abs(g.D.x + g.I.x - g.U.x - g.V.x) <= 1e-6 * sc &&
        Math.abs(g.D.y + g.I.y - g.U.y - g.V.y) <= 1e-6 * sc) counts.parallelogram++;
    record("parallelogram", Math.max(Math.abs(g.D.x + g.I.x - g.U.x - g.V.x),
      Math.abs(g.D.y + g.I.y - g.U.y - g.V.y)), sc);
    if (Math.abs(g.O.x - (g.U.x + g.V.x) / 2) <= 1e-6 * sc &&
        Math.abs(g.O.y - (g.U.y + g.V.y) / 2) <= 1e-6 * sc &&
        Math.abs(g.O.x - (g.D.x + g.I.x) / 2) <= 1e-6 * sc &&
        Math.abs(g.O.y - (g.D.y + g.I.y) / 2) <= 1e-6 * sc) counts.centre++;
    record("centre", Math.max(Math.abs(g.O.x - (g.U.x + g.V.x) / 2),
      Math.abs(g.O.y - (g.U.y + g.V.y) / 2)), sc);

    const big = [a.KMN, a.BEKH, a.DIK, a.DUVIK, a.AEFGHC];
    if (big.every((v) => Math.abs(v - (g.p * g.p + g.q * g.q)) <= tol)) counts.bigAreas++;
    record("bigAreas", Math.max(spread(big), Math.abs(big[0] - (g.p * g.p + g.q * g.q))), sc);

    // All five squares: equal sides, and a right angle at the first corner.
    let squareOK = true;
    for (const quad of g.squares) {
      const lens = quad.map((p, i) => C.sub(quad[(i + 1) % 4], p));
      const lengths = lens.map((v) => Math.hypot(v.x, v.y));
      if (Math.max(...lengths) - Math.min(...lengths) > 1e-5 * sc ||
          Math.abs(C.dot(lens[0], lens[1])) > 1e-5 * sc * sc) squareOK = false;
    }
    if (squareOK) counts.squares++;
    let sqErr = 0;
    for (const quad of g.squares) {
      const lens = quad.map((p, i) => C.sub(quad[(i + 1) % 4], p));
      const lengths = lens.map((v) => Math.hypot(v.x, v.y));
      sqErr = Math.max(sqErr, (Math.max(...lengths) - Math.min(...lengths)) / sc,
        Math.abs(C.dot(lens[0], lens[1])) / (sc * sc));
    }
    record("squares", sqErr, 1);

    // The 2006 archive writes IKV where the live page writes IKH. It is false.
    const trueIKV = g.q * (g.p + g.q) / 2;
    if (Math.abs(a.IKV - trueIKV) <= tol &&
        Math.abs(a.IKV - g.p * g.q / 2) > 1e-4 * sc * sc) counts.archiveTypo++;
    return a;
  }

  // Every gap pair p,q on a 5-unit lattice, with three left ends and three
  // levels: 2304 level pictures. The drag always levels the three points.
  for (const left of [20, 80, 140]) {
    for (const y of [20, 100, 208]) {
      for (let p = 5; p <= 80; p += 5) {
        for (let q = 5; q <= 80; q += 5) {
          const g = C.compute(C.start({
            P: { x: left, y }, Q: { x: left + p, y }, R: { x: left + p + q, y },
          }));
          if (g.wellFormed) inspect(g);
        }
      }
    }
  }
  check("the four flank triangles and both page pairings hold on the sweep",
    counts.flank > 2000 && worst.flank < AREA_TOL,
    `${counts.flank} pictures, worst scaled error ${worst.flank}`);
  check("B is the midpoint of XY on the sweep",
    counts.midpoint > 2000 && worst.midpoint < 1e-6,
    `${counts.midpoint} pictures, worst ${worst.midpoint}`);
  check("DUIV is a parallelogram with centre O and equal halves",
    counts.parallelogram > 2000 && counts.centre > 2000 &&
    worst.parallelogram < 1e-6 && worst.centre < 1e-6,
    `${counts.parallelogram}/${counts.centre} pictures`);
  check("KMN, BEKH, DIK, DUVIK and AEFGHC all have area AB^2+BC^2",
    counts.bigAreas > 2000 && worst.bigAreas < AREA_TOL,
    `${counts.bigAreas} pictures, worst scaled error ${worst.bigAreas}`);
  check("all five squares of the figure have equal sides and right angles",
    counts.squares > 2000 && worst.squares < 1e-5,
    `${counts.squares} pictures, worst ${worst.squares}`);
  check("the archive's IKV is a typo: IKV = q(p+q)/2, not pq/2",
    counts.archiveTypo > 1800, `${counts.archiveTypo} pictures reject IKV`);

  // Random level pictures, including every permutation of the three handles.
  const permutation = [[0, 1, 2], [1, 0, 2], [0, 2, 1], [2, 1, 0], [1, 2, 0], [2, 0, 1]];
  for (let k = 0; k < 3000; k++) {
    const xs = [rnd(0, 200), rnd(0, 200), rnd(0, 200)].sort((u, v) => u - v);
    const p = xs[permutation[k % 6][0]], q = xs[permutation[k % 6][1]], r = xs[permutation[k % 6][2]];
    const y = rnd(20, 230);
    const state = C.start({ P: { x: p, y }, Q: { x: q, y }, R: { x: r, y } });
    const g = C.compute(state);
    if (g.wellFormed) inspect(g);
  }
  check("the page's claims also hold on 3000 random level pictures",
    counts.flank > 4500 && counts.bigAreas > 4500 && worst.bigAreas < AREA_TOL,
    `${counts.flank} flank and ${counts.bigAreas} area pictures`);

  // A second transcription of the page's formula, independent of the core's
  // areas(): the area of the triangle KMN is the cross product / 2.
  let formula = 0, formulaWorst = 0;
  for (let k = 0; k < 1500; k++) {
    const p = rnd(3, 90), q = rnd(3, 90), y = rnd(20, 230), left = rnd(20, 100);
    const g = C.compute(C.start({
      P: { x: left, y }, Q: { x: left + p, y }, R: { x: left + p + q, y },
    }));
    if (!g.wellFormed) continue;
    const u = { x: g.M.x - g.K.x, y: g.M.y - g.K.y };
    const v = { x: g.N.x - g.K.x, y: g.N.y - g.K.y };
    const crossArea = Math.abs(u.x * v.y - u.y * v.x) / 2;
    const err = Math.abs(crossArea - (p * p + q * q)) / Math.max(1, p * p + q * q);
    formulaWorst = Math.max(formulaWorst, err);
    if (err < 1e-9) formula++;
  }
  check("an independent cross-product gives area(KMN) = AB^2+BC^2",
    formula > 1400 && formulaWorst < 1e-9,
    `${formula} pictures, worst relative error ${formulaWorst}`);

  // The applet levels the handles on a drag. Without that, the four large
  // areas still agree with each other, but not with AB^2+BC^2, and the flank
  // equalities fail: a real limitation of stating the claims without a level
  // baseline, noted on the page.
  for (let k = 0; k < 1200; k++) {
    const xs = [rnd(30, 170), rnd(30, 170), rnd(30, 170)].sort((u, v) => u - v);
    const s = C.start({
      P: { x: xs[0], y: rnd(20, 230) },
      Q: { x: xs[1], y: rnd(20, 230) },
      R: { x: xs[2], y: rnd(20, 230) },
    });
    const g = C.compute(s), a = C.areas(g);
    const sc = scaleOf(g);
    if (Math.max(Math.abs(a.KMN - a.BEKH), Math.abs(a.KMN - a.DIK),
      Math.abs(a.KMN - a.DUVIK)) <= AREA_TOL * sc * sc) counts.unlevelled++;
    record("unlevelled", Math.abs(a.KMN - a.BEKH), sc);
  }
  check("the four big areas agree even when the handles are not levelled",
    counts.unlevelled > 1100 && worst.unlevelled < AREA_TOL,
    `${counts.unlevelled} pictures, worst scaled error ${worst.unlevelled}`);

  let levelNeeded = 0;
  for (let k = 0; k < 400; k++) {
    const s = C.start({
      P: { x: 40, y: 60 }, Q: { x: 100, y: 140 }, R: { x: 160, y: 200 },
    });
    const g = C.compute(s), a = C.areas(g);
    const expect = (g.B.x - g.A.x) * (g.B.x - g.A.x) +
      (g.C.x - g.B.x) * (g.C.x - g.B.x);
    if (Math.abs(a.KMN - expect) > 1 && Math.abs(a.IKH - a.BCH) > 1) levelNeeded++;
  }
  check("unlevelled pictures do not obey the page's AB^2+BC^2 or IKH= BCH wording",
    levelNeeded === 400, `${levelNeeded} pictures contradict the level-only wording`);
}

/* ------------------------------------------------------------- 5. edges */

{
  const g = C.compute(C.start());
  check("the hint drop never exceeds 40 board units",
    Math.abs(g.offset - 40) < 1e-12 &&
    g.Xd.x === g.X.x && g.Bd.x === g.B.x && g.Yd.x === g.Y.x &&
    Math.abs(g.Xd.y - g.X.y - g.offset) < 1e-12 &&
    Math.abs(g.Bd.y - g.B.y - g.offset) < 1e-12 &&
    Math.abs(g.Yd.y - g.Y.y - g.offset) < 1e-12);
  const low = C.compute(C.start({ P: { x: 100, y: 230 }, Q: { x: 160, y: 230 }, R: { x: 220, y: 230 } }));
  check("a point dragged below the board gets the smaller hint drop",
    Math.abs(low.offset - (H - low.X.y)) < 1e-12 && low.offset < 40);

  const chosen = C.compute(C.start({
    P: { x: 40, y: 200 }, Q: { x: 140, y: 200 }, R: { x: 190, y: 200 },
  }));
  check("the hint's four named corners are the applet's own min/max choices",
    chosen.Bs === (chosen.V.y < chosen.U.y ? chosen.V : chosen.U) &&
    chosen.Ks === (chosen.G.y < chosen.F.y ? chosen.F : chosen.G) &&
    chosen.Es === (chosen.F.x < chosen.U.x ? chosen.U : chosen.F) &&
    chosen.Hs === (chosen.V.x < chosen.G.x ? chosen.G : chosen.V));

  const parallel = C.compute(C.start({
    P: { x: 10, y: 100 }, Q: { x: 390, y: 100 }, R: { x: 390.0000001, y: 100 },
  }));
  check("the applet's |det|<1 cut-off keeps the core safe at a flat figure",
    Number.isNaN(parallel.K.x) || parallel.wellFormed);
  check("area of a triangle is measured in board units, not screen pixels",
    Math.abs(C.triangle({ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 0, y: 3 }) - 6) < 1e-12 &&
    Math.abs(C.signedArea([{ x: 1, y: 1 }, { x: 3, y: 1 }, { x: 3, y: 5 }, { x: 1, y: 5 }]) - 8) < 1e-12);
}

done("pythagoras-with-vecten-in-japan");
