"use strict";

/*
 * Para In Triangle — the geometry of Alexander Bogomolny's Java applet
 * ParaInTriangle (cut-the-knot.org/Curriculum/Geometry/ParaInTriangle.shtml).
 *
 * Four draggable points A, B, C and O: from O lines are drawn parallel to the
 * three sides of ABC, meeting the other sides at L, M, N and at L', M', N'.
 * The small corner triangles BOL, COM and AON have equal area only when O is
 * the centroid T = (A+B+C)/3, which the applet marks as a target. Its Hint
 * checkbox is disabled until O is within 2 pixels of T, then reveals the
 * primed triangles O-L'-C, O-M'-A and O-N'-B used in the page's proof.
 *
 * The code follows ParaInTriangleCanvas: init() for the starting positions
 * and coefficients (0.3, 0.3, 0.4), Compute() for GeoSDoub.GetParallelTo and
 * GeoSDoub.Intersect, UpgradePoints/UpgradeO/UpgradeCoefs for dragging,
 * Inside() for the 1.05 sum tolerance, and Area() for Heron's formula. The
 * Heron areas are unsigned, which is a genuine applet quirk: a point outside
 * the triangle can still get positive barycentric coefficients. The port keeps
 * it and says so in the maths section.
 *
 * No document, no window, no storage: one global, plain-data positions.
 */

const ParaInTriangleCore = (() => {
  // The historic page embeds the applet at WIDTH=450 HEIGHT=400; the border
  // layout gave the canvas a little less room, but the declared size is the
  // natural board for the SVG replacement.
  const WIDTH = 450;
  const HEIGHT = 400;
  const EDGE = 2;              // keep handles a fingertip from the SVG edge
  const HIT = 2;               // Compute(): Dist(T, O) < 2 enables Hint
  const PARALLEL_EPS = 1;      // GeoSDoub.Intersect: |det| < 1 gives NaN
  const RAY = 100;             // GeoSDoub.GetParallelTo: p + 100*(q-r)
  const START_COEFS = { a: 0.3, b: 0.3, c: 0.4 };
  const HANDLES = ["A", "B", "C", "O"];
  const OPTIONS = ["names", "hint"];

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const centroid = (s) => ({
    x: (s.A.x + s.B.x + s.C.x) / 3,
    y: (s.A.y + s.B.y + s.C.y) / 3,
  });

  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: Math.min(WIDTH - EDGE, Math.max(EDGE, p.x)),
      y: Math.min(HEIGHT - EDGE, Math.max(EDGE, p.y)),
    };
  }

  /** DoubPointSubscriptNice-style start: w/5 and h/5 offsets. */
  function startingTriangle() {
    const ux = WIDTH / 5, uy = HEIGHT / 5;
    return {
      A: { x: ux, y: HEIGHT - uy },
      B: { x: 4.5 * ux, y: HEIGHT - uy },
      C: { x: WIDTH - ux, y: 2 * uy },
    };
  }

  /** GeoSDoub.GetParallelTo(p, q, r) = p + 100*(q-r). */
  function parallelThrough(p, q, r) {
    return { x: p.x + RAY * (q.x - r.x), y: p.y + RAY * (q.y - r.y) };
  }

  /** GeoSDoub.Intersect, including its pixel-scale |det| < 1 parallel test. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** The same intersection with no parallel cut-off; used to check claims. */
  function intersectExact(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c), den = cross(r, s);
    if (Math.abs(den) < 1e-12) return null;
    return add(a, mul(r, cross(sub(c, a), s) / den));
  }

  /** ParaInTriangleCanvas.Area(): Heron from the three side lengths. */
  function heron(p, q, r) {
    const a = dist(q, r), b = dist(r, p), c = dist(p, q);
    const s = (a + b + c) / 2;
    return Math.sqrt(s * (s - a) * (s - b) * (s - c));
  }

  /** The signed area, used by the logic test to judge Heron's rounding. */
  function signedArea(p, q, r) {
    return Math.abs(cross(sub(q, p), sub(r, p))) / 2;
  }

  /** UpgradeCoefs(): unsigned Heron area ratios, in the applet's order. */
  function coefficients(s) {
    const total = heron(s.A, s.B, s.C);
    if (!Number.isFinite(total) || total === 0) return null;
    return {
      a: heron(s.O, s.B, s.C) / total,
      b: heron(s.O, s.A, s.C) / total,
      c: heron(s.O, s.A, s.B) / total,
    };
  }

  /** UpgradeO(): the coefficients are kept when a vertex is dragged. */
  function pointFromCoefficients(s) {
    return {
      x: s.a * s.A.x + s.b * s.B.x + s.c * s.C.x,
      y: s.a * s.A.y + s.b * s.B.y + s.c * s.C.y,
    };
  }

  /** Make the rest of a position from the four points and the coefficients. */
  function withDerived(raw) {
    const s = { ...raw };
    s.T = centroid(s);
    s.atTarget = finite(s.T) && finite(s.O) && dist(s.T, s.O) < HIT;
    s.inside = inside(s);
    return s;
  }

  /** Inside(): strict 0<coefficient<1 per corner, sum below 1.05. */
  function inside(s) {
    const ok = (v) => Number.isFinite(v) && v >= 0 && v < 1;
    return ok(s.a) && ok(s.b) && ok(s.c) && s.a + s.b + s.c < 1.05;
  }

  function start(options) {
    const o = options || {};
    const s = { ...startingTriangle() };
    s.a = START_COEFS.a;
    s.b = START_COEFS.b;
    s.c = START_COEFS.c;
    if (Number.isFinite(o.a)) s.a = o.a;
    if (Number.isFinite(o.b)) s.b = o.b;
    if (Number.isFinite(o.c)) s.c = o.c;
    for (const name of ["A", "B", "C"]) {
      if (finite(o[name])) s[name] = clampPoint(o[name]);
    }
    if (o.a !== undefined || o.b !== undefined || o.c !== undefined) {
      s.O = pointFromCoefficients(s);
    } else if (finite(o.O)) {
      s.O = clampPoint(o.O);
      const c = coefficients(s);
      if (c) Object.assign(s, c);
    } else {
      s.O = pointFromCoefficients(s);
    }
    s.names = o.names !== false;   // the explanation applet uses show=1
    s.hint = o.hint === true;
    s.moves = 0;
    s.explored = false;
    return withDerived(s);
  }

  /**
   * Compute(): six intersections of the three parallels through O with the
   * sides (and their extensions). NaN means GeoSDoub.Intersect found a
   * near-parallel pair; the page hides such points rather than drawing them.
   */
  function compute(s) {
    const lineL = parallelThrough(s.O, s.B, s.C); // OL and OL' || BC
    const lineM = parallelThrough(s.O, s.C, s.A); // OM and OM' || CA
    const lineN = parallelThrough(s.O, s.A, s.B); // ON and ON' || AB
    const points = {
      L: intersect(s.O, lineL, s.A, s.B),
      Lp: intersect(s.O, lineL, s.A, s.C),
      M: intersect(s.O, lineM, s.B, s.C),
      Mp: intersect(s.O, lineM, s.B, s.A),
      N: intersect(s.O, lineN, s.C, s.A),
      Np: intersect(s.O, lineN, s.C, s.B),
    };
    const visible = (p) => finite(p) && s.inside && !(
      p.x < -WIDTH || p.x > 2 * WIDTH || p.y < -HEIGHT || p.y > 2 * HEIGHT);
    const shown = {};
    for (const key of ["L", "Lp", "M", "Mp", "N", "Np"]) shown[key] = visible(points[key]);
    return {
      A: s.A, B: s.B, C: s.C, O: s.O, T: s.T,
      points,
      visible: shown,
      triangles: {
        BOL: [s.B, s.O, points.L],
        COM: [s.C, s.O, points.M],
        AON: [s.A, s.O, points.N],
        COLp: [s.C, s.O, points.Lp],
        AOMp: [s.A, s.O, points.Mp],
        BONp: [s.B, s.O, points.Np],
      },
      atTarget: s.atTarget,
      inside: s.inside,
      hint: s.hint && s.atTarget,
      names: s.names,
    };
  }

  /** The three corner areas, in the page's BOL / COM / AON order. */
  function areas(s) {
    const g = compute(s);
    const S = heron(s.A, s.B, s.C);
    return {
      S,
      BOL: heron(g.triangles.BOL[0], g.triangles.BOL[1], g.triangles.BOL[2]),
      COM: heron(g.triangles.COM[0], g.triangles.COM[1], g.triangles.COM[2]),
      AON: heron(g.triangles.AON[0], g.triangles.AON[1], g.triangles.AON[2]),
      COLp: heron(g.triangles.COLp[0], g.triangles.COLp[1], g.triangles.COLp[2]),
    };
  }

  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: state[name] })),
      { type: "option", name: "names", value: !state.names },
      { type: "option", name: "hint", value: true },
      { type: "reset" },
    ];
  }

  /** Apply a move; an illegal or degenerate move leaves the caller's state. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name)) return null;
      const p = clampPoint(m.point);
      if (!p) return null;
      next = { ...state, [m.name]: p };
      if (m.name === "O") {
        const c = coefficients(next);
        if (!c) return null; // a collapsed triangle has no barycentric ratios
        Object.assign(next, c);
      } else {
        // UpgradeO: A, B or C moves keep the coefficients, so O follows.
        next.O = pointFromCoefficients(next);
      }
    } else if (m.type === "option") {
      if (!OPTIONS.includes(m.name)) return null;
      if (m.name === "hint" && !state.atTarget) return null; // disabled checkbox
      next = { ...state, [m.name]: !!m.value };
    } else if (m.type === "reset") {
      next = start({ names: state.names });
      next.moves = state.moves + 1;
      next.explored = true;
      return next;
    } else {
      return null;
    }
    next = withDerived(next);
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** An illustration has no winner: the first change marks it explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  function describe(state) {
    const g = compute(state);
    if (!g.inside) return "O is outside ABC, so the three parallels are hidden. Drag O back inside.";
    if (g.hint) return "At the target: the hint shows how the matching pieces prove O is the centroid.";
    if (g.atTarget) return "O is on the target point. Tick Hint to see the proof.";
    const a = areas(state);
    if (Number.isFinite(a.BOL) && Number.isFinite(a.COM) && Number.isFinite(a.AON)) {
      const f = (v) => (v / a.S).toFixed(3);
      return `Areas BOL, COM, AON are ${f(a.BOL)}, ${f(a.COM)}, ${f(a.AON)} of ABC. Move O onto the small target to make them equal.`;
    }
    return "Move O onto the small target to make the three corner areas equal.";
  }

  return {
    WIDTH, HEIGHT, EDGE, HIT, PARALLEL_EPS, RAY, START_COEFS, HANDLES, OPTIONS,
    start, compute, areas, legalMoves, move, result, describe,
    add, sub, mul, cross, dist, finite, centroid, clampPoint,
    parallelThrough, intersect, intersectExact, heron, signedArea,
    coefficients, pointFromCoefficients, inside, withDerived,
  };
})();
