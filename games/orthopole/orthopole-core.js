"use strict";

/*
 * Orthopole — the illustration behind Bogomolny's applet Orthopole, on the
 * page "Orthopole: What is it?" (Curriculum/Geometry/Orthopole.shtml).
 *
 * The picture starts with a triangle ABC and a line m = PQ. From each vertex
 * we drop a perpendicular to m, landing on a, b, c. From a, b, c we drop
 * perpendiculars to the opposite sides BC, AC, AB. Those three new lines meet
 * at one point, the orthopole of the triangle and the line.
 *
 * The one idea the code relies on is the applet's own OrthopoleCanvas.Draw:
 * DrawPerpendicular builds the perpendicular through a vertex with the point
 * (V.x + P.y − Q.y, V.y − P.x + Q.x), then intersects it with PQ;
 * DrawPerpendicular1 uses GeoSDoub.NearestPoint to drop the second set of
 * perpendiculars; Draw intersects those three lines in pairs and marks the
 * barycentre of the three crossings (rounded as Java Math.round does). Every
 * derived value is computed that way, so porting/check-orthopole.mjs can
 * compare it with a second, literal transcription of the bytecode.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, OrthopoleCore, so the page loads it with a
 * plain <script> and the check can load it in Node. Positions are plain data;
 * each function returns a new position and never changes what it was given.
 */
const OrthopoleCore = (() => {
  const VIEW = Object.freeze({ width: 500, height: 450 }); // the applet's WIDTH=500 HEIGHT=450
  const INIT_ANGLES = [-1.6, -4.0, -0.2];
  const LINE_INSET = 20; // init puts P at (width/2 − 20, 20), Q at (width/2 + 20, height − 20)
  const MARGIN = 12; // keep a dragged handle inside the drawing board

  const copy = (p) => ({ x: p.x, y: p.y });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const finite = (p) => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** Java Math.round(double): NaN rounds to 0, not to the JS NaN. */
  function javaRound(v) {
    if (Number.isNaN(v)) return 0;
    if (!Number.isFinite(v)) return v > 0 ? 2147483647 : -2147483648;
    return Math.round(v);
  }

  /**
   * GeoSDoub.Intersect(P1,P2,P3,P4): the two lines in ax+by+c=0 form. The
   * applet returns (NaN,NaN) when |determinant| < 1 (parallel/coincident).
   */
  function intersect(P1, P2, P3, P4) {
    const a1 = P1.y - P2.y, b1 = P2.x - P1.x;
    const c1 = P1.x * P2.y - P1.y * P2.x;
    const a2 = P3.y - P4.y, b2 = P4.x - P3.x;
    const c2 = P3.x * P4.y - P3.y * P4.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.NearestPoint(P,X,Y), including its SqDist(X,P) < 0.1 quirk. */
  function nearest(P, X, Y) {
    if ((X.x - P.x) ** 2 + (X.y - P.y) ** 2 < 0.1) return copy(P);
    const dx = Y.x - X.x, dy = Y.y - X.y;
    const denom = dx * dx + dy * dy;
    if (!denom) return { x: NaN, y: NaN };
    const t = (dx * (P.x - X.x) + dy * (P.y - X.y)) / denom;
    return { x: X.x + dx * t, y: X.y + dy * t };
  }

  /** OrthopoleCanvas.DrawPerpendicular: the perpendicular at V to PQ and its foot on PQ. */
  function vertexPerpendicular(V, P, Q) {
    const other = { x: V.x + P.y - Q.y, y: V.y - P.x + Q.x };
    return { through: copy(V), other, foot: intersect(other, V, P, Q) };
  }

  /** OrthopoleCanvas.DrawPerpendicular1: the line through F perpendicular to XY. */
  function sidePerpendicular(F, X, Y) {
    const foot = nearest(F, X, Y);
    return { through: copy(F), foot };
  }

  function clampPoint(p) {
    return {
      x: clamp(p.x, MARGIN, VIEW.width - MARGIN),
      y: clamp(p.y, MARGIN, VIEW.height - MARGIN),
    };
  }

  /** A position from five arbitrary points, as the applet's canvas allows. */
  function makeState(A, B, C, P, Q, options) {
    const o = options || {};
    const flag = (name, fallback) => (o[name] === undefined ? fallback : Boolean(o[name]));
    return {
      A: copy(A), B: copy(B), C: copy(C), P: copy(P), Q: copy(Q),
      showNames: flag("showNames", true),
      showPerps: flag("showPerps", true),
      showFeet: flag("showFeet", true),
    };
  }

  /** The position the applet's init() draws when the page opens. */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? VIEW.width : o.width;
    const height = o.height === undefined ? VIEW.height : o.height;
    const cx = width / 2, cy = height / 2;
    const radius = Math.floor(Math.min(width, height) / 3); // Java integer division
    const onCircle = (a) => ({ x: cx + radius * Math.cos(a), y: cy + radius * Math.sin(a) });
    const A = onCircle(INIT_ANGLES[0]);
    const B = onCircle(INIT_ANGLES[1]);
    const C = onCircle(INIT_ANGLES[2]);
    const P = { x: cx - LINE_INSET, y: LINE_INSET };
    const Q = { x: cx + LINE_INSET, y: height - LINE_INSET };
    return makeState(A, B, C, P, Q, o);
  }

  /**
   * Everything OrthopoleCanvas.Draw computes and draws, in bytecode order:
   * three feet on m, three perpendiculars to the opposite sides, their three
   * pairwise intersections and the rounded barycentre the applet marks.
   */
  function compute(state) {
    const A = state.A, B = state.B, C = state.C, P = state.P, Q = state.Q;
    const pa = vertexPerpendicular(A, P, Q);
    const pb = vertexPerpendicular(B, P, Q);
    const pc = vertexPerpendicular(C, P, Q);
    const a = pa.foot, b = pb.foot, c = pc.foot;

    const lineA = sidePerpendicular(a, B, C); // from a onto BC
    const lineB = sidePerpendicular(b, C, A); // from b onto AC
    const lineC = sidePerpendicular(c, A, B); // from c onto AB

    // The applet's Draw stores these in the order (b∩c, c∩a, a∩b).
    const bc = intersect(lineB.through, lineB.foot, lineC.through, lineC.foot);
    const ca = intersect(lineC.through, lineC.foot, lineA.through, lineA.foot);
    const ab = intersect(lineA.through, lineA.foot, lineB.through, lineB.foot);

    const sx = bc.x + ca.x + ab.x, sy = bc.y + ca.y + ab.y;
    return {
      a, b, c, pa, pb, pc, lineA, lineB, lineC,
      bc, ca, ab,
      // The page calls a∩b "P" and c∩a "Q"; all three should be one point.
      pointP: ab, pointQ: ca,
      center: { x: javaRound(sx / 3), y: javaRound(sy / 3) },
      centerExact: { x: sx / 3, y: sy / 3 },
      // D is the proof's point: the perpendicular through A to m meets BC.
      D: intersect(A, pa.other, B, C),
    };
  }

  /** A new position with one named handle moved (clamped to the board). */
  function withPoint(state, name, p) {
    if (!["A", "B", "C", "P", "Q"].includes(name) || !p) return state;
    return { ...state, [name]: clampPoint({ x: p.x, y: p.y }) };
  }

  /** Drag a whole shape: "triangle" moves ABC, "line" moves PQ. */
  function shift(state, group, dx, dy) {
    const names = group === "triangle" ? ["A", "B", "C"]
      : group === "line" ? ["P", "Q"] : [];
    if (!names.length) return state;
    const next = { ...state };
    for (const name of names) {
      next[name] = clampPoint({ x: state[name].x + dx, y: state[name].y + dy });
    }
    return next;
  }

  /** A new position with a presentation option changed. */
  function withOption(state, name, value) {
    if (!["showNames", "showPerps", "showFeet"].includes(name)) return state;
    return { ...state, [name]: Boolean(value) };
  }

  /** An illustration has no win, loss or end: the record uses Track.state. */
  function result(state) {
    return null;
  }

  function scaleOf(state) {
    return Math.max(1, dist(state.A, state.B), dist(state.B, state.C), dist(state.C, state.A));
  }

  /** Largest separation of the three pairwise crossings, as a fraction of the triangle. */
  function concurrencyError(state) {
    const d = compute(state);
    if (!finite(d.ab) || !finite(d.bc) || !finite(d.ca)) return Infinity;
    return Math.max(dist(d.ab, d.bc), dist(d.bc, d.ca), dist(d.ab, d.ca)) / scaleOf(state);
  }

  /** Largest |cos| of the six right angles the construction is meant to make. */
  function perpendicularError(state) {
    const d = compute(state);
    const m = { x: state.Q.x - state.P.x, y: state.Q.y - state.P.y };
    const lenM = Math.hypot(m.x, m.y);
    if (lenM < 1) return Infinity;
    const sides = [[state.B, state.C], [state.C, state.A], [state.A, state.B]];
    const pers = [d.pa, d.pb, d.pc];
    const lines = [d.lineA, d.lineB, d.lineC];
    let worst = 0;
    for (let i = 0; i < 3; i++) {
      const u = { x: pers[i].other.x - pers[i].through.x, y: pers[i].other.y - pers[i].through.y };
      const lu = Math.hypot(u.x, u.y);
      if (!lu) return Infinity;
      worst = Math.max(worst, Math.abs(dot(u, m) / (lu * lenM)));
      const v = { x: lines[i].foot.x - lines[i].through.x, y: lines[i].foot.y - lines[i].through.y };
      const lv = Math.hypot(v.x, v.y);
      const s = sides[i];
      const ls = dist(s[0], s[1]);
      if (!lv || !ls) return Infinity;
      worst = Math.max(worst, Math.abs(dot(v, { x: s[1].x - s[0].x, y: s[1].y - s[0].y }) / (lv * ls)));
    }
    return worst;
  }

  /**
   * The article's three length ratios and their product. AD/CD = ab/Pa,
   * BD/AD = Qa/ac, CD/BD = ac/ab. Returns the three differences plus the
   * difference Pa − Qa that the multiplication is meant to establish.
   */
  function ratioErrors(state) {
    const d = compute(state);
    if (!finite(d.D) || !finite(d.pointP) || !finite(d.pointQ)) {
      return { r1: Infinity, r2: Infinity, r3: Infinity, paMinusQa: Infinity };
    }
    const AD = dist(state.A, d.D), CD = dist(state.C, d.D), BD = dist(state.B, d.D);
    const ab = dist(d.a, d.b), ac = dist(d.a, d.c);
    const Pa = dist(d.a, d.pointP), Qa = dist(d.a, d.pointQ);
    const small = 1e-12 * scaleOf(state);
    if (CD < small || AD < small || BD < small || ab < small || ac < small || Pa < small) {
      return { r1: Infinity, r2: Infinity, r3: Infinity, paMinusQa: Infinity };
    }
    return {
      r1: AD / CD - ab / Pa,
      r2: BD / AD - Qa / ac,
      r3: CD / BD - ac / ab,
      paMinusQa: (Pa - Qa) / scaleOf(state),
    };
  }

  return {
    VIEW, INIT_ANGLES, LINE_INSET, MARGIN,
    clamp, clampPoint, copy, dist, finite, javaRound,
    intersect, nearest, vertexPerpendicular, sidePerpendicular,
    start, makeState, compute, withPoint, shift, withOption, result,
    scaleOf, concurrencyError, perpendicularError, ratioErrors,
  };
})();
