#!/usr/bin/env node
"use strict";

/*
 * Logic test for parahexagon/parahexagon-core.js.
 *
 *   node porting/check-parahexagon.mjs
 *
 * What is checked:
 *  1. init()'s six jittered circle points, the Hint checkbox and the Cycle
 *     button's seven positions, dragging, and the refused controls;
 *  2. the cut-the-knot page's claims: the six window centroids make a
 *     hexagon with parallel, equal opposite sides; consecutive centres are
 *     one third of the corresponding opposite-corner displacement; the
 *     centroid divides each median 2:1; the same identity gives Varignon's
 *     parallelogram. The first three are checked on all 9^6 hexagons from a
 *     3-by-3 lattice and on thousands of continuous hexagons;
 *  3. a second, literal transcription of BaryCenter(int), BaryCenter(point,
 *     point), DrawHint, DrawBarycenter, DrawPara, DrawPolygon and the Panel
 *     buttons, compared with the core over thousands of random states.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("parahexagon/parahexagon-core.js", "ParahexagonCore");
const N = 6, W = 400, H = 300;
const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);

const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
const mod = (i) => ((i % N) + N) % N;
const near = (p, q, tol = 1e-9) =>
  (Number.isNaN(p.x) && Number.isNaN(q.x) && Number.isNaN(p.y) && Number.isNaN(q.y)) ||
  (Number.isFinite(p.x) && Number.isFinite(q.x) &&
    Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol);
const nearP = (P, Q, tol = 1e-9) => P.every((p, i) => near(p, Q[i], tol));
const nearState = (a, b, tol = 1e-9) =>
  nearP(a.P, b.P, tol) && a.cycle === b.cycle && a.hint === b.hint;

/* ------------------------------ the applet's own methods, written again */

/** init(): rectangle (0,0,W,H), radius min(W,H)/4, angle i*PI/3 + u*PI/3. */
function appletInit(jitters) {
  const cx = W / 2, cy = H / 2, radius = Math.min(W, H) / 4;
  return jitters.map((u, i) => {
    const angle = (Math.PI / 3) * i + (Math.PI / 3) * u;
    return { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) };
  });
}

/** BaryCenter(int) from the bytecode: k = i-1, i, i+1; (k+N)%N; divide by 3. */
function appletCentroid(P, i) {
  let sx = 0, sy = 0;
  for (let k = i - 1; k <= i + 1; k++) {
    const p = P[(k + N) % N];
    sx += p.x;
    sy += p.y;
  }
  return { x: sx / 3, y: sy / 3 };
}

/** BaryCenter(DoubPoint,DoubPoint): the midpoint. */
function appletMid(p, q) {
  return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
}

/** GeoSDoub.Intersect(a,b,c,d), instruction by instruction. */
function appletIntersect(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

/** DrawPara then DrawPolygon, in the bytecode's order. */
function appletPara(P) {
  const Q = P.map((_, i) => appletCentroid(P, i));
  return {
    Q,
    para: Q.map((q, i) => [q, Q[(i + 1) % N]]),
    polygon: P.map((p, i) => [p, P[(i + 1) % N]]),
  };
}

/** DrawHint(g, Cycle-1): three opposite diagonals, then two medians if n>=0. */
function appletHint(P, hint, n) {
  if (!hint) return { diagonals: [], medians: [] };
  const diagonals = [];
  for (let j = 0; j < N / 2; j++) diagonals.push([P[j], P[(j + N / 2) % N]]);
  if (n < 0) return { diagonals, medians: [] };
  const k4 = (n + 5) % N, k5 = (n + 1) % N, k6 = (n + 2) % N;
  const M = appletMid(P[n], P[k5]);
  return { diagonals, medians: [[P[k4], M], [P[k6], M]] };
}

/** DrawBarycenter(g, Cycle-1): four medians/sides and their intersection dot. */
function appletBarycenter(P, n) {
  if (n < 0) return null;
  const k3 = (n + 1) % N, k4 = (n + 5) % N;
  const s5 = appletMid(P[k3], P[k4]);
  const s6 = appletMid(P[k4], P[n]);
  const s7 = appletMid(P[n], P[k3]);
  return {
    sides: [[P[k3], P[k4]], [s6, P[k3]], [s5, P[n]], [s7, P[k4]]],
    dot: appletIntersect(s5, P[n], s7, P[k4]),
  };
}

/** Panel.actionPerformed / itemStateChanged: (Cycle+1)%7, checkbox, no reset. */
function appletControl(state, m) {
  if (m.type === "cycle") return { ...state, cycle: (state.cycle + 1) % 7 };
  if (m.type === "hint") return { ...state, hint: m.value === undefined ? !state.hint : !!m.value };
  if (m.type === "point") {
    const P = state.P.slice();
    P[m.index] = { x: m.point.x, y: m.point.y };
    return { ...state, P };
  }
  return null;
}

/* ------------------------------------------------------------- 1. the rules */

{
  const s = C.start();
  check("the six opening corners are init()'s wedge midpoints",
    nearP(s.P, appletInit(C.MIDDLE), 1e-12));
  check("the opening picture has cycle 0, no hint and no result",
    s.cycle === 0 && s.hint === false && C.result(s) === null && s.moves === 0);
  equal("six draggable corners, a Cycle button and a Hint checkbox are legal",
    C.legalMoves(s).map((m) => m.type + (m.index === undefined ? "" : ":" + m.index)),
    ["point:0", "point:1", "point:2", "point:3", "point:4", "point:5", "cycle", "hint", "reset"]);
  check("the applet's parameters are 400 by 300 with a circle radius of 75",
    C.WIDTH === W && C.HEIGHT === H && C.RADIUS === 75 && C.WEDGE === Math.PI / 3);
  check("a fresh set of jitters can reproduce any init() picture",
    nearP(C.fromJitters([0, 0.2, 0.4, 0.6, 0.8, 0.99]),
      appletInit([0, 0.2, 0.4, 0.6, 0.8, 0.99])));
  check("refused controls leave the state alone",
    C.move(s, { type: "point", index: 6, point: s.P[0] }) === null &&
    C.move(s, { type: "point", index: -1, point: s.P[0] }) === null &&
    C.move(s, { type: "point", index: 0, point: { x: NaN, y: 4 } }) === null &&
    C.move(s, { type: "sideways" }) === null && s.moves === 0);

  let walked = s;
  const cycles = [];
  for (let i = 0; i < 7; i++) { walked = C.move(walked, { type: "cycle" }); cycles.push(walked.cycle); }
  equal("Cycle walks all seven positions and wraps back to zero", cycles, [1, 2, 3, 4, 5, 6, 0]);
  const on = C.move(walked, { type: "hint" });
  const off = C.move(on, { type: "hint" });
  const forced = C.move(off, { type: "hint", value: true });
  check("Hint toggles in both directions and accepts an explicit value",
    on.hint && !off.hint && forced.hint);
  check("Hint with Cycle 0 shows only the three opposite-corner lines",
    C.compute(on).diagonals.length === 3 && C.compute(on).medians.length === 0 && C.compute(on).triangle === null);
  const h3 = C.move(on, { type: "cycle" });
  const g3 = C.compute(h3);
  check("Hint with Cycle 1 adds the two medians to the midpoint of P1P2",
    g3.medians.length === 2 && near(g3.medians[0].b, C.midpoint(h3.P[0], h3.P[1])) &&
    near(g3.medians[1].a, h3.P[2]));
  check("Cycle 1 highlights triangle P6, P1, P2 and its centroid",
    g3.n === 0 && g3.triangle.vertices.length === 3 &&
    near(g3.triangle.vertices[0], h3.P[5]) && near(g3.triangle.vertices[1], h3.P[0]) &&
    near(g3.triangle.vertices[2], h3.P[1]));
  const dragged = C.move(s, { type: "point", index: 2, point: { x: 123, y: 45 } });
  check("a drag moves only its own corner and marks the picture explored",
    dragged && near(dragged.P[2], { x: 123, y: 45 }) &&
    dragged.P.every((p, i) => i === 2 || near(p, s.P[i])) &&
    C.result(dragged) === "done" && dragged.moves === 1);
  const outside = C.move(s, { type: "point", index: 0, point: { x: -50, y: 999 } });
  check("a drag outside the canvas is clamped inside it",
    outside && near(outside.P[0], { x: C.EDGE, y: H - C.EDGE }));
  const reset = C.move(h3, { type: "reset", random: () => 0.25 });
  check("New picture jitters the corners but keeps the two option settings",
    reset && reset.cycle === h3.cycle && reset.hint === h3.hint &&
    nearP(reset.P, appletInit(Array(6).fill(0.25))));
}

/* ------------------------- 2. the page's claims, over all small hexagons */

{
  const grid = [20, 160, 380];
  const P = Array.from({ length: N }, () => ({ x: 0, y: 0 }));
  let cases = 0, failures = 0, worstPara = 0, worstThird = 0, worstMedian = 0;
  function visit(i) {
    if (i === N) {
      const Q = P.map((_, k) => C.centroid(P, k));
      const scale = Math.max(1, ...P.map((p) => Math.max(Math.abs(p.x), Math.abs(p.y))));
      for (let k = 0; k < N; k++) {
        const side = sub(Q[mod(k + 1)], Q[k]);
        const opposite = sub(Q[mod(k + 4)], Q[mod(k + 3)]);
        const want = mul(sub(P[mod(k + 2)], P[mod(k - 1)]), 1 / 3);
        const M = C.midpoint(P[mod(k - 1)], P[mod(k + 1)]);
        const expect = add(P[k], mul(sub(M, P[k]), 2 / 3));
        const e1 = Math.hypot(side.x + opposite.x, side.y + opposite.y) / scale;
        const e2 = Math.hypot(side.x - want.x, side.y - want.y) / scale;
        const e3 = Math.hypot(Q[k].x - expect.x, Q[k].y - expect.y) / scale;
        worstPara = Math.max(worstPara, e1);
        worstThird = Math.max(worstThird, e2);
        worstMedian = Math.max(worstMedian, e3);
        if (e1 > 1e-12 || e2 > 1e-12 || e3 > 1e-12) failures++;
      }
      cases++;
      return;
    }
    for (const x of grid) for (const y of grid) {
      P[i] = { x, y };
      visit(i + 1);
    }
  }
  visit(0);
  check("all 9^6 hexagons on the lattice have opposite parahexagon sides parallel and equal",
    cases === 9 ** 6 && failures === 0 && worstPara < 1e-12,
    `${cases} hexagons, worst relative error ${worstPara}`);
  check("centres of consecutive triangles differ by one third of P[i+2]-P[i-1] on every lattice hexagon",
    failures === 0 && worstThird < 1e-12, `worst relative error ${worstThird}`);
  check("the centroid divides every median 2:1 on every lattice hexagon",
    failures === 0 && worstMedian < 1e-12, `worst relative error ${worstMedian}`);

  let randomCases = 0, randomWorst = 0;
  for (let k = 0; k < 6000; k++) {
    const s = C.start({ jitters: Array.from({ length: N }, () => rnd(0, 1)) });
    const P = s.P.map((p) => ({ x: rnd(1, W - 1), y: rnd(1, H - 1) }));
    const Q = P.map((_, i) => C.centroid(P, i));
    const scale = Math.max(1, ...P.map((p) => Math.max(Math.abs(p.x), Math.abs(p.y))));
    for (let i = 0; i < N; i++) {
      const side = sub(Q[mod(i + 1)], Q[i]);
      const opposite = sub(Q[mod(i + 4)], Q[mod(i + 3)]);
      randomWorst = Math.max(randomWorst,
        Math.hypot(side.x + opposite.x, side.y + opposite.y) / scale);
    }
    randomCases++;
    if (randomWorst > 1e-12) break;
  }
  check("the parahexagon identity also holds on thousands of continuous hexagons",
    randomCases === 6000 && randomWorst < 1e-12,
    `${randomCases} hexagons, worst relative error ${randomWorst}`);

  // The page's opposite side Q4-Q5: one third of P1-P4, and the negative of
  // the side Q1-Q2. In zero-based indices this is Q[4]-Q[5] vs Q[1]-Q[2].
  let oppositeCases = 0, oppositeWorst = 0;
  for (let k = 0; k < 2000; k++) {
    const P = Array.from({ length: N }, () => ({ x: rnd(0, W), y: rnd(0, H) }));
    const Q = P.map((_, i) => C.centroid(P, i));
    const oneThird = mul(sub(P[0], P[3]), 1 / 3);
    const got = sub(Q[5], Q[4]);
    const scale = Math.max(1, ...P.map((p) => Math.max(Math.abs(p.x), Math.abs(p.y))));
    oppositeWorst = Math.max(oppositeWorst,
      Math.hypot(got.x - oneThird.x, got.y - oneThird.y) / scale);
    oppositeCases++;
  }
  check("the page's opposite side joins P4P5P6 and P5P6P1 centres and equals one third of P1P4",
    oppositeCases === 2000 && oppositeWorst < 1e-12, `worst relative error ${oppositeWorst}`);

  // Varignon is the same construction for a quadrilateral with windows of 2.
  let varignon = 0, varignonWorst = 0;
  for (let k = 0; k < 1000; k++) {
    const P = Array.from({ length: 4 }, () => ({ x: rnd(0, W), y: rnd(0, H) }));
    const Q = P.map((_, i) => C.windowCentroid(P, i, 2));
    const scale = Math.max(1, ...P.map((p) => Math.max(Math.abs(p.x), Math.abs(p.y))));
    for (let i = 0; i < 4; i++) {
      const side = sub(Q[(i + 1) % 4], Q[i]);
      const opposite = sub(Q[(i + 3) % 4], Q[(i + 2) % 4]);
      varignonWorst = Math.max(varignonWorst,
        Math.hypot(side.x + opposite.x, side.y + opposite.y) / scale);
    }
    varignon++;
  }
  check("the page's Varignon case: midpoints of a quadrilateral's sides form a parallelogram",
    varignon === 1000 && varignonWorst < 1e-12, `worst relative error ${varignonWorst}`);
  check("distanceToLine is measured in board units",
    Math.abs(C.distanceToLine({ x: 2, y: 3 }, { x: 0, y: 0 }, { x: 4, y: 0 }) - 3) < 1e-12);
  const collinear = { P: [20, 90, 160, 230, 300, 380].map((x) => ({ x, y: 100 })) };
  const rr = C.residuals(collinear);
  check("a collinear hexagon still satisfies the identity, even when the dot is NaN",
    rr.para < 1e-12 && rr.third < 1e-12 && rr.median < 1e-12);
}

/* ----------------------- 3. the same answers as the applet's own bytecode */

{
  let drags = 0, controls = 0, pictures = 0, dots = 0, nanDots = 0;
  for (let k = 0; k < 8000; k++) {
    const jitters = Array.from({ length: N }, () => rnd(0, 1));
    let s = C.start({ jitters });
    let a = { P: appletInit(jitters), cycle: 0, hint: false };
    check: {
      if (!nearP(s.P, a.P)) { check("init() matches the second transcription", false, `sample ${k}`); break check; }

      // Panel: press every control in a plausible player order.
      const m = k % 3 === 0
        ? { type: "point", index: k % N, point: { x: rnd(5, W - 5), y: rnd(5, H - 5) } }
        : k % 3 === 1 ? { type: "cycle" } : { type: "hint" };
      const got = C.move(s, m);
      const want = appletControl(a, m);
      if (!got || !nearState(got, want)) {
        check("each control matches the applet's Panel", false, `${JSON.stringify(m)} at sample ${k}`);
        break check;
      }
      if (m.type === "point") drags++; else controls++;
      s = got; a = want;

      // DrawPara + DrawPolygon + DrawHint + DrawBarycenter.
      const g = C.compute(s);
      const h = appletPara(a.P);
      const hint = appletHint(a.P, a.hint, a.cycle - 1);
      const bary = appletBarycenter(a.P, a.cycle - 1);
      if (!nearP(g.Q, h.Q) ||
          !g.paraEdges.every((e, i) => near(e.a, h.para[i][0]) && near(e.b, h.para[i][1])) ||
          !g.polygonEdges.every((e, i) => near(e.a, h.polygon[i][0]) && near(e.b, h.polygon[i][1]))) {
        check("DrawPara and DrawPolygon match the core", false, `sample ${k}`);
        break check;
      }
      if (g.diagonals.length !== hint.diagonals.length ||
          !g.diagonals.every((e, i) => near(e.a, hint.diagonals[i][0]) && near(e.b, hint.diagonals[i][1])) ||
          g.medians.length !== hint.medians.length ||
          !g.medians.every((e, i) => near(e.a, hint.medians[i][0]) && near(e.b, hint.medians[i][1]))) {
        check("DrawHint matches the core, including Cycle 0", false, `sample ${k}`);
        break check;
      }
      if (bary) {
        if (!g.triangle || g.triangle.sides.length !== bary.sides.length ||
            !g.triangle.sides.every((e, i) => near(e.a, bary.sides[i][0]) && near(e.b, bary.sides[i][1])) ||
            !near(g.marker.point, bary.dot)) {
          check("DrawBarycenter's four medians and dot match the core", false, `sample ${k}`);
          break check;
        }
        if (g.marker.nan) nanDots++; else dots++;
      } else if (g.triangle || g.marker) {
        check("no triangle is drawn at Cycle 0", false, `sample ${k}`);
        break check;
      }
      pictures++;
    }
  }
  check("8000 random init() pictures match the second transcription", pictures > 7600, `${pictures} pictures`);
  check("drags and both Panel controls match the applet's own methods",
    drags > 2500 && controls > 5000, `${drags} drags, ${controls} control presses`);
  check("the medians' intersection dot matches GeoSDoub.Intersect, NaN cases included",
    dots > 1000 && nanDots >= 0, `${dots} finite dots, ${nanDots} parallel-median dots`);

  // A triangle with a zero-area median pair makes the applet draw NaN; the
  // port hides the dot instead of drawing it at infinity.
  let flat = C.start();
  for (const [index, point] of [[5, { x: 100, y: 100 }], [0, { x: 200, y: 100 }], [1, { x: 300, y: 100 }]]) {
    flat = C.move(flat, { type: "point", index, point });
  }
  const withCycle = C.move(flat, { type: "cycle" });
  const g = C.compute(withCycle), h = appletBarycenter(withCycle.P, 0);
  check("a flat triangle gives a NaN dot in the applet and in the core",
    g.marker.nan && Number.isNaN(h.dot.x) && Number.isNaN(h.dot.y));
  check("intersect uses the applet's pixel-scale parallel test",
    Number.isNaN(C.intersect({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 0.2 }, { x: 10, y: 0.2 }).x) &&
    C.intersectExact({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 0.2 }, { x: 10, y: 0.2 }) === null);
  check("an explored picture stays marked done after any control",
    C.result(C.move(withCycle, { type: "hint" })) === "done" && C.result(withCycle) === "done");
}

done("parahexagon");
