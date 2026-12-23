"use strict";

/*
 * Parpolygon — the construction in Alexander Bogomolny's Java applet
 * Parpolygon (cut-the-knot.org/Curriculum/Geometry/Parpolygon.shtml; the live
 * page still embeds Parpolygon.class with WIDTH=500 HEIGHT=400).
 *
 * The left half of the applet holds a six-sided parpolygon P[0..5]: opposite
 * sides parallel. Dragging one corner runs AdjustSides(), which slides the
 * two corners P[i+2] and P[i+4] along their own sides so the three parallel
 * pairs survive. Every repaint runs Compute(): the polygon is copied twice
 * into the right half, the even-numbered corners into Qu and the odd ones
 * into Qd, each copy translated so that it fits in its own band. The two
 * triangles Qu[0]Qu[2]Qu[4] and Qd[1]Qd[3]Qd[5] are filled pale yellow.
 * With Hint checked, the applet also draws, for every i, the longest side of
 * the little triangle Q[i] T[i] T[i+4], where T[i] is the intersection of the
 * line through Q[i] parallel to side i+1 with the line through Q[i+2]
 * parallel to side i+3. Those lines cut each yellow triangle into three
 * parallelograms and one small triangle.
 *
 * The page says each yellow triangle has area (polygon + small triangle)/2,
 * and the small triangle has sides equal to the absolute differences of the
 * opposite side lengths. Both claims are checked exhaustively in
 * porting/check-parpolygon.mjs (and both are true for a convex parpolygon).
 *
 * Faithful quirks transcribed here: the 100x extent in GetParallelTo, the
 * |determinant| < 1 near-parallel cut-off in Intersect, and the dot-product
 * test in DrawLine that picks the longest side. The applet seeds six
 * independent random angles in successive 60-degree wedges, which need not
 * make a parpolygon at all; the port applies the applet's own AdjustSides to
 * all six corners once (the page's "dragged in a sensible manner") so the
 * opening picture and every New picture are genuine parpolygons. The Reset
 * button is new: the applet only has a Hint checkbox.
 *
 * This file touches no DOM, window or storage. It defines one global,
 * ParpolygonCore, and every position is plain data.
 */

const ParpolygonCore = (() => {
  const N = 6;                     // ParpolygonCanvas.N
  const WIDTH = 500;               // the page's WIDTH parameter
  const HEIGHT = 360;              // 400 from the applet tag, less its South panel
  const RADIUS = Math.min(WIDTH, HEIGHT) / 4;  // Reset(): min(w, h) / 4
  const CX = WIDTH / 4;            // Reset(): centre of the left picture
  const CY = HEIGHT / 2;
  const WEDGE = Math.PI / (N / 2); // Reset(): PI / 3
  const EDGE = 8;                  // keep a dragged handle inside the SVG
  const PARALLEL_EPS = 1;          // GeoSDoub.Intersect
  const EXTENT = 100;              // GeoSDoub.GetParallelTo
  const MIDDLE = [0.5, 0.5, 0.5, 0.5, 0.5, 0.5];
  // One of the applet's possible random starts, after its own AdjustSides has
  // been applied to every corner; it has unequal opposite sides, so the small
  // dissection triangle is visible rather than collapsed.
  const OPENING = [0.10, 0.60, 0.35, 0.85, 0.20, 0.90];
  const NAMES = ["P1", "P2", "P3", "P4", "P5", "P6"];

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const mod = (i) => ((i % N) + N) % N;
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const copy = (p) => ({ x: p.x, y: p.y });

  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: Math.min(WIDTH - EDGE, Math.max(EDGE, p.x)),
      y: Math.min(HEIGHT - EDGE, Math.max(EDGE, p.y)),
    };
  }

  /** GeoSDoub.GetParallelTo(a,b,c): a + 100*(b-c), a point on the parallel. */
  function getParallelTo(a, b, c) {
    return {
      x: a.x + EXTENT * (b.x - c.x),
      y: a.y + EXTENT * (b.y - c.y),
    };
  }

  /** GeoSDoub.Intersect(a,b,c,d), line by line, including its NaN cut-off. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** An ordinary intersection, without the applet's pixel-scale cut-off. */
  function intersectExact(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c), den = cross(r, s);
    if (Math.abs(den) < 1e-12) return null;
    return add(a, mul(r, cross(sub(c, a), s) / den));
  }

  /** MinMax(P): [minX, maxX, minY, maxY], starting from the extreme canvas
   *  corners (rect.x+width, rect.x, rect.y+height, rect.y) and tightened to
   *  the points, exactly as the applet's loop does. */
  function minMax(P) {
    const out = [WIDTH, 0, HEIGHT, 0];
    for (const p of P) {
      if (p.x < out[0]) out[0] = p.x;
      if (p.y < out[2]) out[2] = p.y;
      if (p.x > out[1]) out[1] = p.x;
      if (p.y > out[3]) out[3] = p.y;
    }
    return out;
  }

  /** ParpolygonCanvas.AdjustSides(i): the two corners moved after a drag. */
  function adjustSides(P, i) {
    if (!Array.isArray(P) || P.length !== N || !Number.isInteger(i) || i < 0 || i >= N) return null;
    const j = mod(i + N / 2);
    const n1 = mod(i + 1), n4 = mod(i + N - 1);
    const n5 = mod(j + 1), n6 = mod(j + 2);
    const p = P[i], opposite = P[j], prev = P[n4];

    if (dist(p, P[n1]) > 1) {
      const through = getParallelTo(opposite, p, P[n1]);
      const at = intersect(opposite, through, P[n5], P[n6]);
      if (finite(at)) P[n5] = at;
    }
    const n15 = mod(j + N - 1), n16 = mod(j + N - 2);
    if (dist(p, prev) > 1) {
      const through = getParallelTo(opposite, p, prev);
      const at = intersect(opposite, through, P[n15], P[n16]);
      if (finite(at)) P[n15] = at;
    }
    return P.map(copy);
  }

  /** Reset(): one random angle in each wedge, radius min(w,h)/4. */
  function fromJitters(jitters) {
    return (jitters || MIDDLE).map((u, i) => {
      const angle = WEDGE * i + WEDGE * u;
      return { x: CX + RADIUS * Math.cos(angle), y: CY + RADIUS * Math.sin(angle) };
    });
  }

  /** Independent wedge angles, exactly as the applet's Reset draws them. */
  function randomJitters(random) {
    const rnd = typeof random === "function" ? random : Math.random;
    return Array.from({ length: N }, () => rnd());
  }

  /** The port's opening and New picture: the applet's own random angles, then
   *  its own AdjustSides applied to all six corners ("dragged in a sensible
   *  manner", as the page puts it), retrying until the hexagon is convex and
   *  inside the canvas. This makes every picture a real 6-parpolygon. */
  function parpolygonFromJitters(jitters) {
    const P = fromJitters(jitters).map(copy);
    for (let i = 0; i < N; i++) adjustSides(P, i);
    return P;
  }

  function convex(P) {
    for (let i = 0; i < N; i++) {
      const a = sub(P[mod(i + 1)], P[i]);
      const b = sub(P[mod(i + 2)], P[mod(i + 1)]);
      if (cross(a, b) <= 0) return false;
    }
    return true;
  }

  function freshParpolygon(random) {
    for (let attempt = 0; attempt < 40; attempt++) {
      const jitters = randomJitters(random);
      const P = parpolygonFromJitters(jitters);
      if (convex(P) && P.every((p) => p.x >= EDGE && p.x <= WIDTH - EDGE &&
          p.y >= EDGE && p.y <= HEIGHT - EDGE)) return { P, jitters };
    }
    return { P: parpolygonFromJitters(OPENING), jitters: OPENING.slice() };
  }

  function start(options) {
    const o = options || {};
    const jitters = Array.isArray(o.jitters) && o.jitters.length === N
      ? o.jitters.slice() : OPENING.slice();
    return {
      P: parpolygonFromJitters(jitters),
      jitters,
      hint: !!o.hint,
      moves: 0,
      explored: false,
    };
  }

  /** One control; a drag calls the applet's AdjustSides on the moved corner. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!Number.isInteger(m.index) || m.index < 0 || m.index >= N) return null;
      const p = clampPoint(m.point);
      if (!p) return null;
      const P = state.P.map(copy);
      P[m.index] = p;
      adjustSides(P, m.index);
      next = { ...state, P };
    } else if (m.type === "hint") {
      next = { ...state, hint: m.value === undefined ? !state.hint : !!m.value };
    } else if (m.type === "reset") {
      const fresh = freshParpolygon(m.random);
      next = { ...start({ jitters: fresh.jitters }), hint: state.hint };
    } else {
      return null;
    }
    return { ...next, moves: state.moves + 1, explored: true };
  }

  function legalMoves(state) {
    return [
      ...state.P.map((_, index) => ({ type: "point", index })),
      { type: "hint" },
      { type: "reset" },
    ];
  }

  /** InsideTest.IsInside(p,a,b): (p-a).(p-b) <= 0. */
  function insideTest(p, a, b) {
    return dot(sub(p, a), sub(p, b)) <= 0;
  }

  /** DrawLine(g, Q, T, U): the longest side of triangle Q T U. */
  function drawLine(q, t, u) {
    if (insideTest(u, q, t)) return { a: q, b: t };
    if (insideTest(t, q, u)) return { a: q, b: u };
    return { a: t, b: u };
  }

  /** Compute(): the two translated copies, their lines and intersections. */
  function compute(state) {
    const P = state.P;
    const [minX, maxX, minY, maxY] = minMax(P);
    const dx = WIDTH / 2;
    const up = (HEIGHT - 2 * (maxY - minY)) / 3;
    const down = 2 * up + maxY - minY;
    const Qu = P.map((p) => ({ x: p.x + dx, y: p.y + up - minY }));
    const Qd = P.map((p) => ({ x: p.x + dx, y: p.y + down - minY }));
    const Q = [];
    const dir = [];
    const T = [];
    for (let i = 0; i < N; i++) {
      const copyP = i % 2 === 0 ? Qu : Qd;
      Q.push(copyP);
      dir.push(getParallelTo(copyP[i], copyP[mod(i + 1)], copyP[mod(i + 2)]));
    }
    for (let i = 0; i < N; i++) {
      T.push(intersect(Q[i][i], dir[i], Q[i][mod(i + 2)], dir[mod(i + 2)]));
    }
    const hintLines = [];
    for (let i = 0; i < N; i++) {
      const k = mod(i + 4);
      hintLines.push(drawLine(Q[i][i], T[i], T[k]));
    }
    return {
      P, bounds: { minX, maxX, minY, maxY }, dx, up, down,
      Qu, Qd, dir, T, hintLines,
      triangles: [
        { name: "even", vertices: [Qu[0], Qu[2], Qu[4]] },
        { name: "odd", vertices: [Qd[1], Qd[3], Qd[5]] },
      ],
    };
  }

  /** Shoelace area of any polygon, always non-negative. */
  function polygonArea(points) {
    let twice = 0;
    for (let i = 0; i < points.length; i++) {
      twice += cross(points[i], points[(i + 1) % points.length]);
    }
    return Math.abs(twice) / 2;
  }

  function triangleArea(a, b, c) {
    return Math.abs(cross(sub(b, a), sub(c, a))) / 2;
  }

  /**
   * Measurements behind the page's claims. u, v, w are the sums of the three
   * opposite edge vectors; for a convex parpolygon their lengths are the
   * absolute differences of the opposite side lengths and u+v+w = 0.
   */
  function claims(state) {
    const P = state.P;
    const edges = P.map((p, i) => sub(P[mod(i + 1)], p));
    const u = add(edges[0], edges[3]);
    const v = add(edges[1], edges[4]);
    const w = add(edges[2], edges[5]);
    const g = compute(state);
    const polygon = polygonArea(P);
    const small = triangleArea({ x: 0, y: 0 }, u, v);
    const even = triangleArea(g.triangles[0].vertices[0], g.triangles[0].vertices[1], g.triangles[0].vertices[2]);
    const odd = triangleArea(g.triangles[1].vertices[0], g.triangles[1].vertices[1], g.triangles[1].vertices[2]);
    // The little triangle's three sides are |u|, |v| and |w| = |u+v|.
    const smallSides = [Math.hypot(u.x, u.y), Math.hypot(v.x, v.y), Math.hypot(w.x, w.y)];
    const oppositeDifferences = [0, 1, 2].map((i) =>
      Math.abs(Math.hypot(edges[i].x, edges[i].y) - Math.hypot(edges[i + 3].x, edges[i + 3].y)));
    let parallel = 0;
    for (let i = 0; i < 3; i++) {
      const a = edges[i], b = edges[i + 3];
      const la = Math.hypot(a.x, a.y), lb = Math.hypot(b.x, b.y);
      if (la && lb) parallel = Math.max(parallel, Math.abs(cross(a, b)) / (la * lb));
    }
    const scale = Math.max(1, ...P.map((p) => Math.max(Math.abs(p.x), Math.abs(p.y))));
    return {
      polygon, small, even, odd, average: (polygon + small) / 2,
      smallSides, oppositeDifferences, parallel, scale,
      evenError: Math.abs(even - (polygon + small) / 2) / scale,
      oddError: Math.abs(odd - (polygon + small) / 2) / scale,
      equalityError: Math.abs(even - odd) / scale,
      sideError: Math.max(...smallSides.map((s, i) =>
        Math.abs(s - oppositeDifferences[i]))) / scale,
    };
  }

  /** Largest sine of the angle between each pair of opposite sides. */
  function parallelResidual(P) {
    let worst = 0;
    for (let i = 0; i < 3; i++) {
      const a = sub(P[mod(i + 1)], P[i]);
      const b = sub(P[mod(i + 4)], P[mod(i + 3)]);
      const la = Math.hypot(a.x, a.y), lb = Math.hypot(b.x, b.y);
      if (la && lb) worst = Math.max(worst, Math.abs(cross(a, b)) / (la * lb));
    }
    return worst;
  }

  /** A picture has nothing to win: it counts as explored after one change. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    N, WIDTH, HEIGHT, RADIUS, CX, CY, WEDGE, EDGE, PARALLEL_EPS, EXTENT, MIDDLE, NAMES,
    MIDDLE, OPENING,
    start, move, legalMoves, result, compute, claims,
    adjustSides, fromJitters, parpolygonFromJitters, randomJitters, freshParpolygon,
    convex, minMax, clampPoint,
    getParallelTo, intersect, intersectExact, insideTest, drawLine,
    polygonArea, triangleArea, parallelResidual,
    add, sub, mul, cross, dot, dist, mod, finite, copy,
  };
})();
