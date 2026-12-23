"use strict";

/*
 * Parallels Through Point — the geometry of Alexander Bogomolny's Java applet
 * ParallelsThroughPoint (cut-the-knot.org/Curriculum/Geometry/ParallelsThroughPoint.shtml).
 *
 * The picture has four draggable points: the corners A, B, C of a triangle and
 * a point R. Through R we draw three lines, parallel to BC, AB and AC. They
 * meet the other sides in J,Q; K,M; N,P respectively, and six small triangles
 * appear. The page's claim is the multiplicative area identity
 *
 *     (JMR)(PQR)(KNR) = (JNR)(KQR)(MPR).
 *
 * The key idea the code relies on is barycentric coordinates: for R inside ABC
 * with weights (alpha, beta, gamma), the six triangle areas are beta^2, gamma^2,
 * alpha^2, alpha*beta, alpha*gamma and beta*gamma times the area of ABC, so
 * both products equal (alpha*beta*gamma)^2 * area(ABC)^3. The three corner
 * parallelograms have areas 2*alpha*beta, 2*beta*gamma and 2*alpha*gamma
 * times area(ABC), giving the page's second identity.
 *
 * The construction itself follows ParallelsThroughPointCanvas: init() for the
 * opening circle points and the -30,-10 offset of R, Compute() for the six
 * GeoSDoub.GetParallelTo / GeoSDoub.Intersect crossings and the one-pixel
 * proximity guard, and the panel's three checkboxes for the two fill views and
 * the names. No document, no window, no storage: one global, plain-data
 * positions, and functions that return new positions.
 */
const ParallelsThroughPointCore = (() => {
  // The historic page declared WIDTH=600 HEIGHT=500 for the applet.
  const WIDTH = 600;
  const HEIGHT = 500;
  const EDGE = 4;                 // keep a handle a fingertip from the SVG edge
  const HIT = 1;                  // Compute(): a point within 1px is suppressed
  const RAY = 100;                // GeoSDoub.GetParallelTo: p + 100*(q-r)
  const PARALLEL_EPS = 1;         // GeoSDoub.Intersect: |det| < 1 gives NaN
  const CENTER = { x: WIDTH / 2, y: (HEIGHT * 11) / 20 };
  const RADIUS = Math.min(WIDTH, HEIGHT) / 2;
  // The three angles in canvas.init(), in radians, as written in the class.
  const ANGLES = {
    A: 0.39269908169872414,      // pi/8
    B: 2.5132741228718345,       // 4*pi/5
    C: 3.8397243543875246,       // 11*pi/9
  };
  const R_OFFSET = { x: -30, y: -10 }; // centroid - (30, 10)
  const HANDLES = ["A", "B", "C", "R"];
  const VIEWS = ["parallelograms", "triangles"];
  const TRIANGLE_NAMES = ["JMR", "PQR", "KNR", "JNR", "KQR", "MPR"];
  const PARALLELOGRAM_NAMES = ["BKRQ", "AMRP", "CJRN"];

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const area = (p, q, r) => Math.abs(cross(sub(q, p), sub(r, p))) / 2;
  const signedArea = (p, q, r) => cross(sub(q, p), sub(r, p)) / 2;

  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: Math.min(WIDTH - EDGE, Math.max(EDGE, p.x)),
      y: Math.min(HEIGHT - EDGE, Math.max(EDGE, p.y)),
    };
  }

  /** canvas.init(): FromCircle(circle, angle) for A, B, C, then R near the middle. */
  function startingPoints() {
    const onCircle = (angle) => ({
      x: CENTER.x + RADIUS * Math.cos(angle),
      y: CENTER.y + RADIUS * Math.sin(angle),
    });
    const A = onCircle(ANGLES.A);
    const B = onCircle(ANGLES.B);
    const C = onCircle(ANGLES.C);
    const middle = { x: (A.x + B.x + C.x) / 3, y: (A.y + B.y + C.y) / 3 };
    return { A, B, C, R: add(middle, R_OFFSET) };
  }

  /** GeoSDoub.GetParallelTo(p, q, r) = p + 100*(q-r). */
  function parallelThrough(p, q, r) {
    return { x: p.x + RAY * (q.x - r.x), y: p.y + RAY * (q.y - r.y) };
  }

  /** GeoSDoub.Intersect: line-line form, with its pixel-scale |det| < 1 test. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** The same crossing without the parallel cut-off; used by the logic test. */
  function intersectExact(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c), den = cross(r, s);
    if (!Number.isFinite(den) || Math.abs(den) < 1e-12) return null;
    return add(a, mul(r, cross(sub(c, a), s) / den));
  }

  /** GeoSDoub.Dist(DoubPoint, DoubLine): distance to the infinite line. */
  function distToLine(p, a, b) {
    const d = sub(b, a);
    if (dot(d, d) < 0.1) return 0;
    const t = dot(sub(p, a), d) / dot(d, d);
    const foot = add(a, mul(d, t));
    return dist(p, foot);
  }

  /** canvas.FindIntersection(p,u,v,w,z): the parallel through p, meeting w-z. */
  function findIntersection(p, u, v, w, z) {
    return intersect(p, parallelThrough(p, u, v), w, z);
  }

  /** R in (alpha, beta, gamma): alpha at A, beta at B, gamma at C. */
  function barycentric(s) {
    const den = cross(sub(s.B, s.A), sub(s.C, s.A));
    if (!Number.isFinite(den) || Math.abs(den) < 1e-9) return null;
    return {
      alpha: cross(sub(s.B, s.R), sub(s.C, s.R)) / den,
      beta: cross(sub(s.C, s.R), sub(s.A, s.R)) / den,
      gamma: cross(sub(s.A, s.R), sub(s.B, s.R)) / den,
    };
  }

  function start(options) {
    const o = options || {};
    const p = startingPoints();
    const s = { ...p, names: o.names === true, view: "parallelograms", moves: 0, explored: false };
    if (VIEWS.includes(o.view)) s.view = o.view;
    for (const name of HANDLES) {
      if (finite(o[name])) s[name] = clampPoint(o[name]);
    }
    return s;
  }

  /**
   * canvas.Compute(): six intersections and the one-pixel guard. A degenerate
   * position is reported with valid=false and no derived points, as the applet
   * returns without updating J..P in that case.
   */
  function compute(s) {
    const empty = {
      A: s.A, B: s.B, C: s.C, R: s.R, valid: false,
      points: {}, lines: {}, triangles: {}, parallelograms: {},
      names: s.names, view: s.view,
    };
    if (!HANDLES.every((name) => finite(s[name]))) return empty;
    const close = (p, q) => dist(p, q) < HIT;
    if (close(s.R, s.A) || close(s.R, s.B) || close(s.R, s.C) ||
        distToLine(s.R, s.A, s.B) < HIT ||
        distToLine(s.R, s.B, s.C) < HIT ||
        distToLine(s.R, s.C, s.A) < HIT) return empty;

    const points = {
      J: findIntersection(s.R, s.B, s.C, s.A, s.C),
      Q: findIntersection(s.R, s.B, s.C, s.A, s.B),
      K: findIntersection(s.R, s.A, s.B, s.B, s.C),
      M: findIntersection(s.R, s.A, s.B, s.A, s.C),
      N: findIntersection(s.R, s.C, s.A, s.B, s.C),
      P: findIntersection(s.R, s.C, s.A, s.B, s.A),
    };
    const shown = Object.values(points).every(finite);
    const at = (n) => points[n];
    const triangles = shown ? {
      JMR: [at("J"), at("M"), s.R],
      PQR: [at("P"), at("Q"), s.R],
      KNR: [at("K"), at("N"), s.R],
      JNR: [at("J"), at("N"), s.R],
      KQR: [at("K"), at("Q"), s.R],
      MPR: [at("M"), at("P"), s.R],
    } : {};
    const parallelograms = shown ? {
      BKRQ: [s.B, at("K"), s.R, at("Q")],
      AMRP: [s.A, at("M"), s.R, at("P")],
      CJRN: [s.C, at("J"), s.R, at("N")],
    } : {};
    return {
      A: s.A, B: s.B, C: s.C, R: s.R,
      valid: shown,
      points,
      lines: shown ? { JQ: [at("J"), at("Q")], KM: [at("K"), at("M")], NP: [at("N"), at("P")] } : {},
      triangles,
      parallelograms,
      names: s.names,
      view: s.view,
    };
  }

  /** The ten areas the page talks about, measured from the drawn crossings. */
  function areas(s) {
    const g = compute(s);
    const out = { ABC: area(s.A, s.B, s.C) };
    if (!g.valid) return out;
    for (const name of TRIANGLE_NAMES) {
      const t = g.triangles[name];
      out[name] = area(t[0], t[1], t[2]);
    }
    for (const name of PARALLELOGRAM_NAMES) {
      const q = g.parallelograms[name];
      out[name] = area(q[0], q[1], q[2]) + area(q[0], q[2], q[3]);
    }
    return out;
  }

  /** lambda = MR/KM in the page's second proof, with KM || AB. */
  function lambda(s) {
    const b = barycentric(s);
    if (!b || Math.abs(b.alpha + b.beta) < 1e-12) return null;
    return b.beta / (b.alpha + b.beta);
  }

  const rel = (x, y) => Math.abs(x - y) / Math.max(1e-12, Math.abs(x), Math.abs(y));

  /** The page's four area claims and their product, as relative errors. */
  function claims(s) {
    const a = areas(s);
    const b = barycentric(s);
    const need = ["ABC", ...TRIANGLE_NAMES, ...PARALLELOGRAM_NAMES];
    if (!b || need.some((n) => !Number.isFinite(a[n]))) return null;
    const S = a.ABC;
    const sq = {
      MPR: rel(a.MPR * a.MPR, a.JMR * a.PQR),
      JNR: rel(a.JNR * a.JNR, a.JMR * a.KNR),
      KQR: rel(a.KQR * a.KQR, a.PQR * a.KNR),
    };
    const para = {
      CJRN: rel(a.CJRN * a.CJRN, 4 * a.JMR * a.KNR),
      AMRP: rel(a.AMRP * a.AMRP, 4 * a.PQR * a.JMR),
      BKRQ: rel(a.BKRQ * a.BKRQ, 4 * a.KNR * a.PQR),
    };
    return {
      areas: a, barycentric: b, sq, para,
      main: rel(a.JMR * a.PQR * a.KNR, a.JNR * a.KQR * a.MPR),
      parallelogram: rel(a.AMRP * a.BKRQ * a.CJRN, 8 * a.JMR * a.PQR * a.KNR),
      // The page's lambda ratios, all expressed in the same triangle CKM.
      lambda: lambda(s),
      // The form the page actually prints: CJRN/CMK = 2*lambda*(1-lambda).
      lambdaRatio: rel(a.JMR / ((1 - b.gamma) * (1 - b.gamma) * S),
        (lambda(s) || 0) * (lambda(s) || 0)),
      lambdaRatio2: rel(a.KNR / ((1 - b.gamma) * (1 - b.gamma) * S),
        (1 - (lambda(s) || 0)) * (1 - (lambda(s) || 0))),
      lambdaRatio3: rel(a.CJRN / ((1 - b.gamma) * (1 - b.gamma) * S),
        2 * (lambda(s) || 0) * (1 - (lambda(s) || 0))),
      formula: {
        JMR: rel(a.JMR, b.beta * b.beta * S),
        PQR: rel(a.PQR, b.gamma * b.gamma * S),
        KNR: rel(a.KNR, b.alpha * b.alpha * S),
        JNR: rel(a.JNR, b.alpha * b.beta * S),
        KQR: rel(a.KQR, b.alpha * b.gamma * S),
        MPR: rel(a.MPR, b.beta * b.gamma * S),
        CJRN: rel(a.CJRN, 2 * b.alpha * b.beta * S),
        AMRP: rel(a.AMRP, 2 * b.beta * b.gamma * S),
        BKRQ: rel(a.BKRQ, 2 * b.alpha * b.gamma * S),
      },
    };
  }

  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: state[name] })),
      { type: "names", value: !state.names },
      { type: "view", value: state.view === "triangles" ? "parallelograms" : "triangles" },
      { type: "reset" },
    ];
  }

  /** Apply a move; an illegal move leaves the caller's state untouched. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name)) return null;
      const p = clampPoint(m.point);
      if (!p) return null;
      next = { ...state, [m.name]: p };
    } else if (m.type === "names") {
      next = { ...state, names: !!m.value };
    } else if (m.type === "view") {
      if (!VIEWS.includes(m.value)) return null;
      next = { ...state, view: m.value };
    } else if (m.type === "reset") {
      const fresh = start({ names: state.names, view: state.view });
      fresh.moves = (state.moves || 0) + 1;
      fresh.explored = true;
      return fresh;
    } else {
      return null;
    }
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** The illustration cannot be won or lost: the first change marks it done. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  function describe(state) {
    const g = compute(state);
    if (!g.valid) return "Move R away from the corners and sides to see the three parallels.";
    const c = claims(state);
    if (!c) return "The triangle has collapsed; drag a corner apart to see the parallels.";
    const f = (v) => (v / c.areas.ABC).toFixed(3);
    if (c.barycentric.alpha <= 0 || c.barycentric.beta <= 0 || c.barycentric.gamma <= 0) {
      return "R is outside the triangle. The three parallels still cross the side lines, but the area products use unsigned pieces.";
    }
    return `Areas JMR, PQR, KNR are ${f(c.areas.JMR)}, ${f(c.areas.PQR)}, ${f(c.areas.KNR)} of ABC; both products match to ${Math.max(c.main, c.parallelogram).toExponential(1)}.`;
  }

  return {
    WIDTH, HEIGHT, EDGE, HIT, RAY, PARALLEL_EPS, CENTER, RADIUS, ANGLES, R_OFFSET,
    HANDLES, VIEWS, TRIANGLE_NAMES, PARALLELOGRAM_NAMES,
    start, compute, areas, claims, lambda, barycentric, legalMoves, move, result, describe,
    add, sub, mul, dot, cross, dist, distToLine, finite, area, signedArea,
    clampPoint, startingPoints, parallelThrough, intersect, intersectExact, findIntersection, rel,
  };
})();
