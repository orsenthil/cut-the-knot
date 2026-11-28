#!/usr/bin/env node
"use strict";

/*
 * Logic test for parabola-mesh/parabola-mesh-core.js.
 *
 *   node porting/check-parabola-mesh.mjs
 *
 * Four things are checked:
 *  1. the applet's opening spots, its three handles, its N spinner (2..100,
 *     starting at 5), Add point, Remove last and its two unlabelled checkboxes;
 *  2. a second, literal transcription of the bytecode's reset(), AddPoint(),
 *     RemovePoint(), Draw() and DrawOneMesh(), compared with the core over the
 *     whole N range and thousands of random positions and option combinations;
 *  3. the page's geometry claims, checked algebraically and numerically: the
 *     labelled lines have intercepts k/n and (n+1-k)/n, so their sum is
 *     (n+1)/n and they are tangent to one parabola (Apollonius' envelope);
 *  4. the page's claim that the envelope touches the two segments at A and B:
 *     the test finds it true only in the limit n -> infinity. For the finite
 *     n the applet actually draws, the tangency is 1/n of the way beyond A
 *     and B. The truth is asserted, not the page's wording.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("parabola-mesh/parabola-mesh-core.js", "ParabolaMeshCore");

const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;
const nearPoint = (p, q, tol = 1e-9) =>
  !!p && !!q && near(p.x, q.x, tol) && near(p.y, q.y, tol);
const sameState = (a, b, tol = 1e-9) =>
  a.n === b.n && a.alternate1 === b.alternate1 && a.alternate2 === b.alternate2 &&
  nearPoint(a.O, b.O, tol) && a.points.length === b.points.length &&
  a.points.every((p, i) => nearPoint(p, b.points[i], tol));

/* ------------------------------------------ a second transcription of the code */

const W = 600, H = 500;

/** ParabolaMeshCanvas.reset(): the three MoveablePoints and their stack. */
function appletReset() {
  const O = { x: W / 2, y: H / 2 };
  const A = { x: Math.trunc(W / 3), y: Math.trunc(H / 4) };
  const B = { x: Math.trunc((2 * W) / 3), y: Math.trunc(H / 4) };
  return { O, points: [A, B], n: 5, alternate1: false, alternate2: false, moves: 0 };
}

/** ParabolaMeshCanvas.RemovePoint(): pops only while the stack has >= 3. */
function appletRemove(s) {
  return s.points.length < 3 ? null : { ...s, points: s.points.slice(0, -1) };
}

/** ParabolaMeshCanvas.Draw(): its pair loop and blue/red swapping. */
function appletPairs(s) {
  const out = [];
  const size = s.points.length;
  for (let i = 0; i < size; i++) {
    out.push([i, (i + 1) % size]);
    if (size === 2) break;
  }
  return out;
}

/**
 * DrawOneMesh(), line by line from the bytecode: Math.round of
 * O + (k+1)*(P-O)/N and O + (N-k)*(Q-O)/N. Its last colour parameter is
 * never used; only the pair colour passed from Draw() reaches drawLine().
 */
function appletMesh(s, pairIndex, color4, round) {
  const pair = appletPairs(s)[pairIndex];
  const P = s.points[pair[0]], Q = s.points[pair[1]];
  const px = (v) => (round === false ? v : Math.round(v));
  const lines = [];
  for (let k = 0; k < s.n; k++) {
    lines.push({
      k,
      from: {
        x: px(s.O.x + ((k + 1) * (P.x - s.O.x)) / s.n),
        y: px(s.O.y + ((k + 1) * (P.y - s.O.y)) / s.n),
      },
      to: {
        x: px(s.O.x + ((s.n - k) * (Q.x - s.O.x)) / s.n),
        y: px(s.O.y + ((s.n - k) * (Q.y - s.O.y)) / s.n),
      },
      color: s.alternate1 && k % 2 ? "green" : color4,
    });
  }
  return lines;
}

function appletDraw(s) {
  const result = [];
  appletPairs(s).forEach((_, i) => {
    const color4 = s.alternate2 && i % 2 ? "red" : "base";
    for (const line of appletMesh(s, i, color4, true)) result.push({ ...line, pair: i });
  });
  return result;
}

/* ------------------------------------------------------------------- sample */

const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  equal("the opening centre is the canvas midpoint",
    s.O, { x: W / 2, y: H / 2 });
  equal("the opening points are W/3,H/4 and 2W/3,H/4",
    s.points, [{ x: 200, y: 125 }, { x: 400, y: 125 }]);
  check("the spinner starts at 5 with both checkboxes off",
    s.n === 5 && s.alternate1 === false && s.alternate2 === false);
  check("a fresh illustration has no result yet", C.result(s) === null && s.moves === 0);
  equal("the three draggable spots plus every control are legal moves",
    C.legalMoves(s).map((m) => m.type + (m.name ? ":" + m.name : "")),
    ["point:O", "point:A", "point:B", "n", "add", "remove", "toggle1", "toggle2", "reset"]);
  check("unknown handles, bad points and a pop below three points are refused",
    C.move(s, { type: "point", name: "Z", point: { x: 1, y: 1 } }) === null &&
    C.move(s, { type: "point", name: "A", point: { x: NaN, y: 1 } }) === null &&
    C.move(s, { type: "remove" }) === null &&
    C.move(s, { type: "nonsense" }) === null);
  const dragged = C.move(s, { type: "point", name: "A", point: { x: 123.7, y: 88.2 } });
  check("dragging A changes only A and marks the picture explored",
    dragged && nearPoint(dragged.points[0], { x: 123.7, y: 88.2 }) &&
    nearPoint(dragged.O, s.O) && nearPoint(dragged.points[1], s.points[1]) &&
    C.result(dragged) === "done" && dragged.moves === 1);
  const far = C.move(s, { type: "point", name: "O", point: { x: 9999, y: -9999 } });
  check("a point dragged off the board stays in view here",
    far && far.O.x === W && far.O.y === 0);
  const added = C.move(s, { type: "add", rng: () => 0.25 });
  check("Add point appends at (rng*W, rng*H) and enables Remove last",
    added && added.points.length === 3 && nearPoint(added.points[2], { x: 150, y: 125 }) &&
    C.move(added, { type: "remove" }) !== null);
  const popped = C.move(added, { type: "remove" });
  check("Remove last pops the newest point but never the original two",
    popped && popped.points.length === 2 &&
    C.move(popped, { type: "remove" }) === null);
  const toggled = C.move(C.move(s, { type: "toggle1" }), { type: "toggle2", on: true });
  check("the two checkboxes are independent and remember their state",
    toggled.alternate1 === true && toggled.alternate2 === true &&
    C.move(toggled, { type: "toggle1", on: false }).alternate2 === true);
  const reset = C.move(toggled, { type: "reset" });
  check("Reset restores the opening spots and keeps the options",
    reset && sameState(reset, C.start({ n: 5, alternate1: true, alternate2: true })) &&
    reset.O.x === W / 2 && reset.points.length === 2 &&
    reset.alternate1 === true && reset.alternate2 === true && reset.moves === 3);
  const many = Array.from({ length: 28 }, () => 0).reduce(
    (st) => C.move(st, { type: "add", rng: () => 0.5 }), s);
  check("handle names continue past Z as P27, P28, ...",
    C.pointName(25) === "Z" && C.pointName(26) === "P27" &&
    C.pointIndex("P28") === 27 && many.points.length === 30);
}

/* ---------------------------------------------- 2. the applet's N range */

{
  const vals = [1, 2, 3, 4, 5, 7, 50, 99, 100, 101, 1000, NaN, 2.7, -4];
  const want = [2, 2, 3, 4, 5, 7, 50, 99, 100, 100, 100, 5, 3, 2];
  equal("NEdit clamps N to the integer range 2..100, defaulting to 5",
    vals.map((v) => C.clampN(v)), want);
  let ok = true;
  for (let n = C.MIN_N; n <= C.MAX_N; n++) {
    const s = C.start({ n });
    const moved = C.move(s, { type: "n", n });
    if (s.n !== n || moved.n !== n || moved.moves !== 1) ok = false;
  }
  check("every N from 2 to 100 survives start() and the spinner move", ok);
  check("out-of-range typed N is clamped, not rejected",
    C.move(C.start(), { type: "n", n: 0 }).n === 2 &&
    C.move(C.start(), { type: "n", n: 1e9 }).n === 100);
}

/* --------------------------- 3. second transcription over the whole space */

{
  let mismatches = 0, compared = 0;
  /* Every n, every checkbox combination, 2..7 points, random positions. */
  for (let n = C.MIN_N; n <= C.MAX_N; n++) {
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
      const count = 2 + ((n + a + b) % 6);
      const pts = [{ x: rnd(-80, W + 80), y: rnd(-60, H + 60) }];
      for (let i = 1; i < count; i++) pts.push({ x: rnd(-80, W + 80), y: rnd(-60, H + 60) });
      const o = { x: rnd(-80, W + 80), y: rnd(-60, H + 60) };
      const core = C.start({
        n, O: o, points: pts, alternate1: !!a, alternate2: !!b,
      });
      // The core keeps draggable spots in view; give the transcription the
      // same clamped spots so the comparison is apples to apples.
      const app = { O: { ...core.O }, points: core.points.map((p) => ({ ...p })), n,
        alternate1: !!a, alternate2: !!b };
      const coreLines = C.compute(core).lines;
      const appLines = appletDraw(app);
      compared++;
      if (coreLines.length !== appLines.length) { mismatches++; continue; }
      for (let i = 0; i < coreLines.length; i++) {
        const x = coreLines[i], y = appLines[i];
        if (x.k !== y.k || x.pair !== y.pair || x.color !== y.color ||
            !nearPoint(x.from, y.from) || !nearPoint(x.to, y.to)) mismatches++;
      }
    }
  }
  check(`DrawOneMesh/Draw agree with the core on ${compared} option combinations (${C.MAX_N - C.MIN_N + 1} values of n, both checkboxes, 2..7 points)`,
    mismatches === 0, `${mismatches} lines differed`);

  /* Random move sequences: point drags, adds, pops, toggles, reset. */
  let seqBad = 0;
  for (let trial = 0; trial < 4000; trial++) {
    let core = C.start({ n: 2 + Math.floor(next() * 99) });
    let app = appletReset();
    app.n = core.n;
    let seed = (trial * 2654435761) >>> 0;
    const r = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let step = 0; step < 5; step++) {
      const which = Math.floor(r() * 6);
      if (which === 0) {
        const p = { x: r() * W, y: r() * H };
        core = C.move(core, { type: "point", name: "O", point: p });
        app = { ...app, O: p };
      } else if (which === 1) {
        const i = Math.floor(r() * app.points.length);
        const p = { x: r() * W, y: r() * H };
        core = C.move(core, { type: "point", name: C.pointName(i), point: p });
        app = { ...app, points: app.points.map((q, j) => (j === i ? p : q)) };
      } else if (which === 2) {
        // Draw the two random numbers once and feed both transcriptions the
        // same stream; otherwise the second one gets a different pair.
        const pair = [r(), r()];
        let at = 0;
        core = C.move(core, { type: "add", rng: () => pair[at++] });
        app = { ...app, points: [...app.points, { x: pair[0] * W, y: pair[1] * H }] };
      } else if (which === 3) {
        const c = C.move(core, { type: "remove" });
        const a = appletRemove(app);
        if (!c !== !a) { seqBad++; break; }
        if (c) { core = c; app = a; }
      } else if (which === 4) {
        const on = r() < 0.5;
        core = C.move(core, { type: "toggle1", on });
        app = { ...app, alternate1: on };
      } else {
        const on = r() < 0.5;
        core = C.move(core, { type: "toggle2", on });
        app = { ...app, alternate2: on };
      }
    }
    if (!sameState(core, app)) seqBad++;
    const cl = C.compute(core).lines, al = appletDraw(app);
    if (cl.length !== al.length) seqBad++;
    else for (let i = 0; i < cl.length; i++) {
      if (!nearPoint(cl[i].from, al[i].from) || !nearPoint(cl[i].to, al[i].to) ||
          cl[i].color !== al[i].color || cl[i].pair !== al[i].pair) { seqBad++; break; }
    }
  }
  check("4000 random move sequences match the applet transcription point for point",
    seqBad === 0, `${seqBad} mismatches`);

  /* Unrounded endpoints too, including negative coordinates and half-integers. */
  let rawBad = 0;
  for (let i = 0; i < 2000; i++) {
    const s = C.start({ n: 2 + Math.floor(next() * 99),
      O: { x: rnd(-50, 650), y: rnd(-50, 550) },
      points: [0, 1, 2].map(() => ({ x: rnd(-50, 650), y: rnd(-50, 550) })) });
    const a = { O: s.O, points: s.points, n: s.n, alternate1: false, alternate2: false };
    for (let p = 0; p < C.pairs(s).length; p++) {
      const x = C.meshLines(s, p, false), y = appletMesh(a, p, "base", false);
      if (x.length !== y.length || x.some((l, k) =>
        !near(l.from.x, y[k].from.x) || !near(l.from.y, y[k].from.y) ||
        !near(l.to.x, y[k].to.x) || !near(l.to.y, y[k].to.y))) rawBad++;
    }
  }
  check("the unrounded line endpoints agree with the bytecode too", rawBad === 0);
}

/* -------------------------------------------- 4. the page's claims, checked */

{
  /* Pairing: two points give one mesh; three points give the wrap pair too. */
  const two = C.start();
  const three = C.move(two, { type: "add", rng: () => 0.25 });
  equal("two points make one mesh of n lines; not the reverse pair",
    C.pairs(two), [{ first: 0, second: 1 }]);
  equal("three points make three meshes, including the wrap-around pair",
    C.pairs(three), [{ first: 0, second: 1 }, { first: 1, second: 2 }, { first: 2, second: 0 }]);
  check("the line count is n times the number of meshes",
    C.compute(two).lines.length === 5 && C.compute(three).lines.length === 15 &&
    C.compute(C.start({ n: 100 })).lines.length === 100);

  /* The labelled division points: k-th from S on SP and k-th from Q on SQ. */
  let labelBad = 0;
  for (let trial = 0; trial < 3000; trial++) {
    const s = C.start({ n: 2 + Math.floor(next() * 99),
      O: { x: rnd(50, 550), y: rnd(50, 450) },
      points: [{ x: rnd(50, 550), y: rnd(50, 450) }, { x: rnd(50, 550), y: rnd(50, 450) }] });
    const A = C.affine(s, 0, C.meshLines(s, 0, false)[0].from);
    const B = C.affine(s, 0, C.meshLines(s, 0, false)[0].to);
    const Z = C.affine(s, 0, C.meshLines(s, 0, false)[s.n - 1].from);
    const Y = C.affine(s, 0, C.meshLines(s, 0, false)[s.n - 1].to);
    if (!A || !B || !Z || !Y ||
        !near(A.u, 1 / s.n) || !near(B.v, 1) ||
        !near(Z.u, 1) || !near(Y.v, 1 / s.n)) labelBad++;
  }
  check("line 1 joins the first tick from S to B; line n joins A to the first tick from B",
    labelBad === 0, `${labelBad} positions wrong`);
  check("the page's counting convention gives intercepts k/n and (n+1-k)/n",
    [2, 3, 5, 100].every((n) => {
      const s = C.start({ n });
      return Array.from({ length: n }, (_, k) => {
        const it = C.intercepts(s, k);
        return near(it.u, (k + 1) / n) && near(it.v, (n - k) / n);
      }).every(Boolean);
    }));

  /* Every line's intercepts add to the same constant: Apollonius' theorem. */
  let sumBad = 0;
  for (let n = 2; n <= 100; n++) {
    const s = C.start({ n });
    const want = (n + 1) / n;
    for (let k = 0; k < n; k++) {
      const it = C.intercepts(s, k);
      if (!near(it.u + it.v, want) || !near(C.interceptSum(s), want)) sumBad++;
    }
  }
  check("for every n from 2 to 100 every line has the same intercept sum (n+1)/n",
    sumBad === 0);

  /* Tangency: point on the line, and the curve's slope equals the line's. */
  let tangentBad = 0, worst = 0;
  for (let trial = 0; trial < 2500; trial++) {
    const s = C.start({ n: 2 + Math.floor(next() * 99),
      O: { x: rnd(-40, 640), y: rnd(-40, 540) },
      points: [{ x: rnd(-40, 640), y: rnd(-40, 540) }, { x: rnd(-40, 640), y: rnd(-40, 540) }] });
    if (!C.affine(s, 0, s.points[0])) continue;
    for (let k = 0; k < s.n; k++) {
      const uv = C.tangentAffine(s, k);
      const a = C.intercepts(s, k);
      const onLine = uv.u / a.u + uv.v / a.v;
      const slopeLine = -a.v / a.u;
      const slopeCurve = uv.t === 0 || uv.t === 1 ? slopeLine : -(1 - uv.t) / uv.t;
      const root = Math.sqrt(uv.u) + Math.sqrt(uv.v) - Math.sqrt(C.interceptSum(s));
      worst = Math.max(worst, Math.abs(onLine - 1), Math.abs(slopeLine - slopeCurve));
      if (!near(onLine, 1, 1e-9) || !near(slopeLine, slopeCurve, 1e-9) ||
          !near(root, 0, 1e-9)) tangentBad++;
    }
  }
  check("thousands of random figures: each line is tangent to sqrt(u)+sqrt(v)=sqrt((n+1)/n)",
    tangentBad === 0, `${tangentBad} failures, worst residual ${worst}`);

  /* The page's "touch at A and B" claim, tested honestly. */
  const n2 = C.start({ n: 2 }), n5 = C.start({ n: 5 }), n100 = C.start({ n: 100 });
  const c2 = C.interceptSum(n2), c5 = C.interceptSum(n5), c100 = C.interceptSum(n100);
  check("the envelope's touch spots sit at cA and cB with c=(n+1)/n, not at A and B",
    near(c2, 1.5) && near(c5, 1.2) && near(c100, 1.01) &&
    c2 > 1 && c5 > 1 && c100 > 1);
  check("the first and last drawn lines still pass through B and A exactly",
    nearPoint(C.meshLines(n5, 0, false)[0].to, n5.points[1]) &&
    nearPoint(C.meshLines(n5, 0, false)[4].from, n5.points[0]));
  check("the page's claim is a limit, true only as n grows",
    Math.abs(c100 - 1) < Math.abs(c5 - 1) / 10 &&
    Math.abs(c5 - 1) < Math.abs(c2 - 1));
  const ideal = (s, k) => {
    const q = C.crossingAffine(s, k);
    return Math.sqrt(q.u) + Math.sqrt(q.v) - 1;
  };
  const maxError = (n) => {
    const s = C.start({ n });
    return Math.max(...Array.from({ length: n - 1 }, (_, k) => Math.abs(ideal(s, k))));
  };
  check("consecutive crossings approach the parabola through A and B as n grows",
    maxError(100) < maxError(5) / 10 && maxError(5) < 0.2,
    `n=5 ${maxError(5).toFixed(4)}, n=100 ${maxError(100).toFixed(4)}`);
  const inside = [2, 5, 20, 100].every((n) => {
    const s = C.start({ n });
    const c = C.interceptSum(s);
    return Array.from({ length: n - 1 }, (_, k) => {
      const q = C.crossingAffine(s, k);
      const sum = Math.sqrt(q.u) + Math.sqrt(q.v);
      return sum <= Math.sqrt(c) + 1e-12 && sum > 0;
    }).every(Boolean);
  });
  check("crossings of consecutive lines sit inside the finite-n envelope", inside);

  /* Degenerate geometry: collinear O,A,B must not produce NaN on screen. */
  const flat = C.start({ points: [{ x: 100, y: 100 }, { x: 300, y: 100 }], O: { x: 200, y: 100 } });
  check("a flat, collinear figure draws finite lines and reports no envelope",
    C.compute(flat).lines.every((l) => Number.isFinite(l.from.x) && Number.isFinite(l.to.y)) &&
    C.affine(flat, 0, flat.points[0]) === null);
  const coincident = C.start({ points: [{ x: 300, y: 250 }, { x: 400, y: 125 }] });
  check("putting A on S leaves finite pixels and a null affine frame",
    C.compute(coincident).lines.every((l) => Number.isFinite(l.from.x) && Number.isFinite(l.to.y)) &&
    C.affine(coincident, 0, coincident.points[0]) === null);
  check("drawing with the smallest and largest N stays finite",
    [2, 100].every((n) => C.compute(C.start({ n })).lines.every((l) =>
      Number.isFinite(l.from.x) && Number.isFinite(l.from.y) &&
      Number.isFinite(l.to.x) && Number.isFinite(l.to.y))));
}

done("parabola-mesh");
