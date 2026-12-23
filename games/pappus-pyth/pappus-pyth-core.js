"use strict";

/*
 * Pappus Pyth — the parallelogram-shearing proof of Pappus' generalization
 * of Euclid I.47, from Alexander Bogomolny's Java applet PappusPyth
 * (cut-the-knot.org/pythagoras/PappusPyth.shtml; the live page still embeds it).
 *
 * A, B, C are a triangle. E = D + C - A makes ACED a parallelogram on AC,
 * and G = F + C - B makes BFGC one on BC. The far sides DE and FG meet at H.
 * Pressing Move slides each parallelogram's far side along itself (a shear):
 * stage 0 -> 1 puts that side through H, stage 1 -> 2 slides it down to the
 * parallelogram on the third side AB, and stages 2 -> 3 -> 0 slide the same
 * two shapes back. All four slides keep each parallelogram's area. The
 * areas on AC and BC add to the area of the parallelogram A-B-M-L on AB.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * Positions are plain data. The intersection routine follows GeoSDoub.Intersect
 * from the bytecode, including its |determinant| < 1 parallel test; the exact
 * routine is exported for measuring the theorem in the logic test.
 */

const PappusPythCore = (() => {
  // The applet's getParameterInfo says 400 by 300 will do; its own init()
  // derives all five starting points from the canvas width W and height H.
  const WIDTH = 400;
  const HEIGHT = 300;
  const MARGIN = 4;             // SVG handles stay on the board (applet: no clamp)
  const PARALLEL_EPS = 1;       // GeoSDoub.Intersect
  const HANDLES = ["A", "B", "C", "D", "F"];
  const STAGES = [0, 1, 2, 3];
  // Compute()'s T1 and T2 tables: three quadrilateral shapes per side.
  const T1_NAMES = [["A", "C", "E", "D"], ["A", "C", "H", "U"], ["L", "S", "R", "A"]];
  const T2_NAMES = [["B", "F", "G", "C"], ["B", "V", "H", "C"], ["M", "B", "R", "S"]];
  // Step()'s tableswitch: which shape slides from where to where at each stage.
  const SLIDE_FROM = [0, 1, 2, 1];
  const SLIDE_TO = [1, 2, 1, 0];
  const REST = [0, 1, 2, 1];    // the shape left on screen once a slide ends

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const lerp = (p, q, t) => add(p, mul(sub(q, p), t));

  /** TransferPara(p,q,t) = t + q - p: translate p onto t. */
  const transfer = (p, q, t) => ({ x: t.x + q.x - p.x, y: t.y + q.y - p.y });

  /** GeoSDoub.Intersect(a,b,c,d), line by line from the bytecode. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** The same intersection without the applet's pixel-scale parallel cutoff. */
  function intersectExact(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c), den = cross(r, s);
    if (Math.abs(den) < 1e-12) return null;
    return add(a, mul(r, cross(sub(c, a), s) / den));
  }

  /** Signed shoelace area of a polygon, in square board units. */
  function polygonArea(points) {
    if (!points || points.some((p) => !finite(p))) return NaN;
    let sum = 0;
    for (let i = 0; i < points.length; i++) {
      const p = points[i], q = points[(i + 1) % points.length];
      sum += cross(p, q);
    }
    return sum / 2;
  }

  function clampPoint(p, w, h) {
    if (!finite(p)) return null;
    return {
      x: Math.min(w - MARGIN, Math.max(MARGIN, p.x)),
      y: Math.min(h - MARGIN, Math.max(MARGIN, p.y)),
    };
  }

  /** The applet's init(): all five spots come from W/3.8, 2H/3 and W/6, H/8. */
  function opening(w, h) {
    const W = Number.isFinite(w) && w > 0 ? w : WIDTH;
    const H = Number.isFinite(h) && h > 0 ? h : HEIGHT;
    const px = W / 3.8;
    const py = (2 * H) / 3;
    const A = { x: px, y: py };
    const B = { x: W - px, y: py };
    const C = { x: Math.trunc((5 * W) / 11), y: H / 2.5 };
    const D = { x: A.x - Math.trunc(W / 6), y: A.y - Math.trunc(H / 8) };
    const F = { x: B.x + Math.trunc(W / 6), y: A.y - Math.trunc(H / 8) };
    return { A, B, C, D, F };
  }

  /** The position a new illustration starts from. */
  function start(options) {
    const o = options || {};
    const width = Number.isFinite(o.width) && o.width > 0 ? o.width : WIDTH;
    const height = Number.isFinite(o.height) && o.height > 0 ? o.height : HEIGHT;
    const s = { width, height, ...opening(width, height) };
    for (const name of HANDLES) {
      if (finite(o[name])) s[name] = clampPoint(o[name], width, height);
    }
    const stage = Number.isInteger(o.stage) && STAGES.includes(o.stage) ? o.stage : 0;
    return {
      ...s,
      stage,
      showNames: !!o.showNames,   // the applet's Checkbox starts unchecked
      running: false,
      step: 0,
      steps: 0,
      moves: 0,
      explored: false,
    };
  }

  /** Compute(): every derived point and the three quadrilaterals per side. */
  function compute(s) {
    const p = Object.fromEntries(HANDLES.map((n) => [n, s[n]]));
    p.E = transfer(p.A, p.C, p.D);
    p.G = transfer(p.B, p.C, p.F);
    p.H = intersect(p.D, p.E, p.F, p.G);
    p.L = transfer(p.H, p.C, p.A);
    p.M = transfer(p.H, p.C, p.B);
    p.U = transfer(p.C, p.H, p.A);
    p.V = transfer(p.C, p.H, p.B);
    p.R = intersect(p.H, p.C, p.A, p.B);
    p.S = intersect(p.H, p.C, p.L, p.M);
    const t1 = T1_NAMES.map((names) => names.map((n) => p[n]));
    const t2 = T2_NAMES.map((names) => names.map((n) => p[n]));
    return {
      ...p, t1, t2,
      // The union of the two third-side parallelograms is A-B-M-L.
      third: [p.A, p.B, p.M, p.L],
      finite: HANDLES.every((n) => finite(p[n])) &&
        ["E", "G", "H", "L", "M", "R", "S", "U", "V"].every((n) => finite(p[n])),
      areaOne: polygonArea(t1[0]),
      areaTwo: polygonArea(t2[0]),
      areaThird: polygonArea([p.A, p.B, p.M, p.L]),
    };
  }

  /** Step(): MStep = (int)(Dist(A,B)/4), the number of frames in one slide. */
  function stepCount(s) {
    const d = Math.floor(dist(s.A, s.B) / 4);
    return Number.isFinite(d) && d > 0 ? d : 1; // the applet divides by 0 here
  }

  /**
   * SlidingPara.Move(): C[i] = V[i] + (i / MStep) * (Target[i] - V[i]),
   * with i the frame number. The two quadrilaterals drawn now, in stage order.
   */
  function frame(s) {
    const g = compute(s);
    const stage = s.stage;
    if (!s.running) return { one: g.t1[REST[stage]], two: g.t2[REST[stage]], t: 1, g };
    const from = SLIDE_FROM[stage], to = SLIDE_TO[stage];
    const t = Math.max(0, Math.min(1, s.step / (s.steps || stepCount(s))));
    return {
      one: g.t1[from].map((p, i) => lerp(p, g.t1[to][i], t)),
      two: g.t2[from].map((p, i) => lerp(p, g.t2[to][i], t)),
      t, g,
    };
  }

  /** The moves a player can make: five handles, the label checkbox and buttons. */
  function legalMoves(s) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: s[name] })),
      { type: "names" },
      { type: "move" },
      { type: "reset" },
      { type: "stop" },
    ];
  }

  /** The position after a move, or null if the move is not allowed. */
  function move(s, m) {
    if (!s || !m) return null;
    const advance = (extra) => ({ ...s, ...extra, moves: (s.moves || 0) + 1, explored: true });
    if (m.type === "point") {
      if (!HANDLES.includes(m.name)) return null;
      const p = clampPoint(m.point, s.width, s.height);
      if (!p) return null;
      return advance({ [m.name]: p });
    }
    if (m.type === "names") return advance({ showNames: !s.showNames });
    if (m.type === "move") {
      return advance({
        stage: (s.stage + 1) % 4,
        running: true,
        step: 0,
        steps: stepCount(s),
      });
    }
    if (m.type === "tick") {
      if (!s.running) return null;
      const step = s.step + 1;
      if (step > s.steps) return { ...s, running: false, step: s.steps };
      return { ...s, step };
    }
    if (m.type === "stop") {
      // The applet's Reset(): cancel a slide, leaving the picture untouched.
      return { ...s, running: false, step: 0, steps: 0 };
    }
    if (m.type === "reset") {
      // An addition: the applet has no button that restores the five spots.
      const fresh = { ...start({ width: s.width, height: s.height }), showNames: s.showNames };
      return { ...fresh, moves: (s.moves || 0) + 1, explored: true };
    }
    return null;
  }

  /** A picture has nothing to win: it counts as explored after one change. */
  function result(s) {
    return s && s.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, MARGIN, PARALLEL_EPS, HANDLES, STAGES,
    T1_NAMES, T2_NAMES, SLIDE_FROM, SLIDE_TO, REST,
    start, opening, compute, stepCount, frame, legalMoves, move, result,
    intersect, intersectExact, transfer, polygonArea, clampPoint,
    add, sub, mul, dot, cross, dist, finite, lerp,
  };
})();
