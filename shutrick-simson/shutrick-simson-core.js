"use strict";

/*
 * Shutrick Simson — the geometry behind Alexander Bogomolny's applet
 * ShutrickSimson (cut-the-knot.org/Curriculum/Geometry/ShutrickSimson.shtml).
 *
 * A, B, C sit on one circle. P and Q are two more points on it (Q starts
 * opposite P but can be dragged anywhere). The feet of the perpendiculars from
 * P to the three sides lie on one line sP, and the feet from Q on another, sQ;
 * M is their crossing. The article says the two lines meet at an angle equal
 * to an inscribed angle ∠PvQ, and that M, S, V, T are concyclic, where V is
 * the vertex opposite the arcs of P and Q (the third vertex when those arcs
 * differ), S = sP ∩ VQ and T = sQ ∩ VP.
 *
 * The one idea the code relies on is ShutrickSimsonCanvas.Compute: the six feet
 * come from GeoSDoub.NearestPoint, each Simson line from GetLine (which picks
 * the two feet not at an obtuse angle), M from Intersect, the arcs from
 * FindOpposite (line-to-vertex crosses the opposite side segment), and the hint
 * circle from GetCircle(V, LQ, LP). Every derived value is computed in the
 * same order as the bytecode, so porting/check-shutrick-simson.mjs can compare
 * it with a second, literal transcription on thousands of drawings.
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, ShutrickSimsonCore, so the page loads it with a plain
 * <script> and the check loads it in Node. Positions are plain data.
 */

const ShutrickSimsonCore = (() => {
  const VIEW = { width: 400, height: 250 }; // the applet's "400 seems optimal", "250 seems optimal"
  const CENTER = { x: VIEW.width / 2, y: VIEW.height / 2 };
  const RADIUS = Math.floor(Math.min(VIEW.width, VIEW.height) / 3); // Java int / 3
  const INIT_ANGLES = [-1.6, -4.0, -0.2]; // ShutrickSimsonCanvas.init
  const P_ANGLE = Math.PI / 3; // the applet picks Math.random()*PI; a fixed angle in [0,PI] is reproducible
  const DEG = 180 / Math.PI;
  const NAMES = ["A", "B", "C", "P", "Q"];
  const OPTION_KEYS = ["showNames", "showPerps", "showHint"];

  const copy = (p) => ({ x: p.x, y: p.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** GeoSDoub.Intersect: lines in ax+by+c=0 form; |det| < 1 gives DoubPoint's NaN. */
  function intersect(p1, p2, p3, p4) {
    const a1 = p1.y - p2.y, b1 = p2.x - p1.x;
    const c1 = p1.x * p2.y - p1.y * p2.x;
    const a2 = p3.y - p4.y, b2 = p4.x - p3.x;
    const c2 = p3.x * p4.y - p3.y * p4.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.FindCircumcenter with ShutrickSimsonCanvas.GetCircle's mean radius. */
  function circumcircle(a, b, c) {
    const midAB = midpoint(a, b), midBC = midpoint(b, c);
    const p = { x: midAB.x + (b.y - a.y), y: midAB.y - (b.x - a.x) };
    const q = { x: midBC.x + (c.y - b.y), y: midBC.y - (c.x - b.x) };
    const center = intersect(midAB, p, midBC, q);
    if (!finite(center)) return { x: NaN, y: NaN, r: NaN };
    return { x: center.x, y: center.y, r: (dist(center, a) + dist(center, b) + dist(center, c)) / 3 };
  }

  /**
   * GeoSDoub.NearestPoint(P,X,Y): the foot on the line XY. The applet returns
   * P itself when P is within sqrt(0.1) of X (its SqDist check).
   */
  function nearestPoint(p, x, y) {
    if (sqDist(x, p) < 0.1) return copy(p);
    const dx = y.x - x.x, dy = y.y - x.y;
    const denom = dx * dx + dy * dy;
    if (denom < 1e-12) return copy(x);
    const t = (dx * (p.x - x.x) + dy * (p.y - x.y)) / denom;
    return { x: x.x + dx * t, y: x.y + dy * t };
  }

  /** InsideTest.IsInside(A,B,C): (A−B)·(A−C) <= 0, an obtuse or right angle at A. */
  function insideTest(a, b, c) {
    return (a.x - b.x) * (a.x - c.x) + (a.y - b.y) * (a.y - c.y) <= 0;
  }

  /** ShutrickSimsonCanvas.GetLine: draw through the two feet not at the obtuse angle. */
  function simsonEnds(f1, f2, f3) {
    if (insideTest(f1, f2, f3)) return [copy(f2), copy(f3)];
    if (insideTest(f2, f3, f1)) return [copy(f3), copy(f1)];
    return [copy(f1), copy(f2)];
  }

  /** ShutrickSimsonCanvas.DoesCross(P,V,U,W): line PV meets segment UW. */
  function doesCross(p, v, u, w) {
    const m = intersect(p, v, u, w);
    return finite(m) && insideTest(m, u, w);
  }

  /** FindOpposite(P): A when line PA crosses BC, else B when PB crosses CA, else C. */
  function findOpposite(p, a, b, c) {
    if (doesCross(p, a, b, c)) return "A";
    if (doesCross(p, b, c, a)) return "B";
    return "C";
  }

  /** OtherVertex(v1,v2): the vertex that is neither of the two, per the bytecode. */
  function otherVertex(v1, v2) {
    if (v1 === "A") return v2 === "B" ? "C" : "B";
    if (v1 === "B") return v2 === "C" ? "A" : "C";
    return v2 === "A" ? "B" : "A";
  }

  /** CTKMoveableDoub's RestrictToCircle: slide a dragged point onto the circle. */
  function projectOnCircle(p, circle) {
    if (!finite(circle) || !(circle.r > 0)) return copy(p);
    if (!finite(p)) return { x: circle.x + circle.r, y: circle.y };
    const d = dist(p, circle);
    if (d < 1e-9) return { x: circle.x + circle.r, y: circle.y };
    return {
      x: circle.x + ((p.x - circle.x) * circle.r) / d,
      y: circle.y + ((p.y - circle.y) * circle.r) / d,
    };
  }

  /** A point at an angle about the circle, in the applet's screen coordinates. */
  function pointOnCircle(circle, angle) {
    return { x: circle.x + circle.r * Math.cos(angle), y: circle.y + circle.r * Math.sin(angle) };
  }

  /** The opening picture. A fixed P angle stands in for the applet's random one. */
  function start(options) {
    const o = options || {};
    const circle = o.circle ? { x: o.circle.x, y: o.circle.y, r: o.circle.r }
      : circumcircle(
        pointOnCircle({ x: CENTER.x, y: CENTER.y, r: RADIUS }, INIT_ANGLES[0]),
        pointOnCircle({ x: CENTER.x, y: CENTER.y, r: RADIUS }, INIT_ANGLES[1]),
        pointOnCircle({ x: CENTER.x, y: CENTER.y, r: RADIUS }, INIT_ANGLES[2]),
      );
    const base = { x: circle.x, y: circle.y, r: circle.r };
    const state = {
      A: projectOnCircle(pointOnCircle(base, INIT_ANGLES[0]), base),
      B: projectOnCircle(pointOnCircle(base, INIT_ANGLES[1]), base),
      C: projectOnCircle(pointOnCircle(base, INIT_ANGLES[2]), base),
      circle: base,
      showNames: o.showNames === undefined ? false : Boolean(o.showNames),
      showPerps: o.showPerps === undefined ? false : Boolean(o.showPerps),
      showHint: o.showHint === undefined ? false : Boolean(o.showHint),
      moves: 0,
      explored: false,
    };
    const theta = o.angle === undefined ? P_ANGLE : o.angle;
    state.P = o.P ? projectOnCircle(o.P, base) : pointOnCircle(base, theta);
    state.Q = o.Q ? projectOnCircle(o.Q, base)
      : { x: 2 * base.x - state.P.x, y: 2 * base.y - state.P.y };
    return state;
  }

  /** The whole construction, straight from ShutrickSimsonCanvas.Compute. */
  function compute(state) {
    const { A, B, C, P, Q } = state;
    const Pa = nearestPoint(P, B, C);
    const Pb = nearestPoint(P, C, A);
    const Pc = nearestPoint(P, A, B);
    const Qa = nearestPoint(Q, B, C);
    const Qb = nearestPoint(Q, C, A);
    const Qc = nearestPoint(Q, A, B);
    const lineP = simsonEnds(Pa, Pb, Pc);
    const lineQ = simsonEnds(Qa, Qb, Qc);
    const M = intersect(lineP[0], lineP[1], lineQ[0], lineQ[1]);
    const vP = findOpposite(P, A, B, C);
    const vQ = findOpposite(Q, A, B, C);
    const V = vP === vQ ? vP : otherVertex(vP, vQ);
    const Vpt = state[V];
    // The bytecode calls the crossing on sP "LP" and the one on sQ "LQ".
    const S = intersect(lineP[0], lineP[1], Vpt, Q);
    const T = intersect(lineQ[0], lineQ[1], Vpt, P);
    const hintCircle = finite(S) && finite(T) ? circumcircle(Vpt, T, S) : null;
    return {
      Pa, Pb, Pc, Qa, Qb, Qc, lineP, lineQ, M,
      vP, vQ, V, Vpt, S, T, hintCircle,
    };
  }

  /** Angle at v between vp and vq, in radians in [0, PI]. */
  function angleAt(v, p, q) {
    const a = sub(p, v), b = sub(q, v);
    const n = Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y);
    if (n < 1e-12) return NaN;
    return Math.acos(clamp(dot(a, b) / n, -1, 1));
  }

  /** Unsigned angle between two lines, in radians in [0, PI/2]. */
  function angleBetween(p, q, r, s) {
    const u = sub(q, p), v = sub(s, r);
    const n = Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y);
    if (n < 1e-12) return NaN;
    return Math.acos(clamp(Math.abs(dot(u, v)) / n, -1, 1));
  }

  /**
   * A directed angle equality: equal modulo PI, so supplements count too.
   * An unsigned angle a stands for the two directed angles a and -a == PI-a
   * (mod PI); two unsigned angles agree as directed angles when either a-b or
   * a+b is a multiple of PI. The old |a-b| test missed the supplementary
   * (a+b == PI) case, which is common here: an obtuse inscribed angle and the
   * acute angle between two lines are equal only modulo a straight angle.
   */
  function modPi(a, b) {
    if (!Number.isFinite(a) || !Number.isFinite(b)) return Infinity;
    const diff = Math.abs((a - b) % Math.PI);
    const sum = Math.abs((a + b) % Math.PI);
    return Math.min(Math.min(diff, Math.PI - diff), Math.min(sum, Math.PI - sum));
  }

  /** Q is still the antipode of P from init. */
  function isAntipodal(state, tolerance) {
    const tol = tolerance === undefined ? 1e-6 : tolerance;
    const { x, y, r } = state.circle;
    return Math.abs(state.Q.x - (2 * x - state.P.x)) <= tol &&
      Math.abs(state.Q.y - (2 * y - state.P.y)) <= tol && r > 0;
  }

  /**
   * The article's claims as residuals; zero means the claim holds. Angles that
   * the article states as plain equalities (∠PAPc = ∠PPbPc, ∠QcMPb = 180−∠PAQ,
   * SAT+SMT = 180) are directed-angle equalities: they hold "modulo a straight
   * angle", i.e. equal or supplementary, and only in the V=A configuration the
   * article pictures. modPi measures exactly that. The general theorems—the
   * Simson angle equals an inscribed angle modulo PI, and M,S,V,T concyclic—
   * hold on every well-formed drawing.
   */
  function claims(state) {
    const d = compute(state);
    const { A, B, C, P, Q } = state;
    if (![d.M, d.S, d.T].every(finite)) return null;
    const inscribed = ["A", "B", "C"].map((v) => angleAt(state[v], P, Q));
    const simson = angleBetween(d.lineP[0], d.lineP[1], d.lineQ[0], d.lineQ[1]);
    // M,S,V,T are concyclic iff chord MV subtends equal directed angles at S
    // and T. That angle test has no degenerate circumcircle (unlike fitting a
    // circle through one particular triple), so it stays finite whenever the
    // four points are distinct.
    const cyclicError = modPi(angleAt(d.S, d.M, d.Vpt), angleAt(d.T, d.M, d.Vpt));
    return {
      simsonVsVertices: Math.min(...inscribed.map((a) => modPi(simson, a))),
      simsonAngle: simson,
      inscribed,
      perpendicular: Math.abs(simson - Math.PI / 2),
      antipodal: isAntipodal(state),
      cyclic: cyclicError,
      papc: modPi(angleAt(A, P, d.Pc), angleAt(d.Pb, P, d.Pc)),
      qaqb: modPi(angleAt(A, Q, d.Qb), angleAt(d.Qc, Q, d.Qb)),
      qcmpb: modPi(angleAt(d.M, d.Qc, d.Pb), angleAt(A, P, Q)),
      satSmt: modPi(angleAt(A, d.S, d.T), angleAt(d.M, d.S, d.T)),
      rightAngles: Math.max(
        Math.abs(dot(sub(P, d.Pa), sub(C, B))),
        Math.abs(dot(sub(Q, d.Qa), sub(C, B))),
      ) / (dist(B, C) || 1),
    };
  }

  /** The moves a player can make: drag a point, tick a box, or reset. */
  function legalMoves(state) {
    return [
      ...NAMES.map((name) => ({ type: "point", name, point: state[name] })),
      ...OPTION_KEYS.map((key) => ({ type: "option", key, value: !state[key] })),
      { type: "reset" },
    ];
  }

  /** The position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!NAMES.includes(m.name) || !finite(m.point)) return null;
      if (NAMES.some((n) => n !== m.name && dist(m.point, state[n]) < 12)) return null;
      next = { ...state, [m.name]: projectOnCircle(m.point, state.circle) };
    } else if (m.type === "option") {
      if (!OPTION_KEYS.includes(m.key) || typeof m.value !== "boolean") return null;
      next = { ...state, [m.key]: m.value };
    } else if (m.type === "reset") {
      next = start({
        showNames: state.showNames, showPerps: state.showPerps, showHint: state.showHint,
      });
      next.explored = state.explored;
    }
    if (!next) return null;
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** A picture has nothing to win: it counts as played once it has been changed. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /** What the status line says, with the numbers from the current drawing. */
  function describe(state) {
    const d = compute(state);
    if (![d.M, d.S, d.T].every(finite)) {
      return "Move the points apart so the two Simson lines have a crossing.";
    }
    const c = claims(state);
    const angle = (c.simsonAngle * DEG).toFixed(1);
    const paq = (angleAt(state.A, state.P, state.Q) * DEG).toFixed(1);
    if (state.showHint) {
      const first = (angleAt(state.A, state.P, d.Pc) * DEG).toFixed(1);
      const second = (angleAt(d.Pb, state.P, d.Pc) * DEG).toFixed(1);
      return `Hint: ∠PAPc = ∠PPbPc = ${first}°, so the lines meet at ${angle}° `
        + `(∠PAQ = ${paq}°, up to a straight angle), and M, S, V, T share a circle.`;
    }
    if (state.showPerps) {
      return `The six feet are marked. sP and sQ cross at ${angle}° at M; `
        + `∠PAQ is ${paq}°.`;
    }
    return `The two Simson lines cross at ${angle}° at M. Tick the hint to see why.`;
  }

  return {
    VIEW, CENTER, RADIUS, INIT_ANGLES, P_ANGLE, DEG, NAMES, OPTION_KEYS,
    add, sub, mul, dot, cross, dist, sqDist, midpoint, finite, clamp, copy,
    intersect, circumcircle, nearestPoint, insideTest, simsonEnds, doesCross,
    findOpposite, otherVertex, projectOnCircle, pointOnCircle,
    start, compute, angleAt, angleBetween, modPi, isAntipodal, claims,
    legalMoves, move, result, describe,
  };
})();
