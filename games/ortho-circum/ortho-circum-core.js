"use strict";

/*
 * Ortho Circum — the illustration behind Bogomolny's applet OrthoCircum, on
 * "Circumcevian Triangle" (Curriculum/Geometry/OrthoCircum.shtml).
 *
 * A, B, C and P are four draggable points. Extend AP, BP and CP until they
 * meet the circumcircle again: the three new points X_A, X_B, X_C form the
 * circumcevian (circumpedal) triangle of P. Dropping perpendiculars from P to
 * the sides gives its pedal triangle. The page says the two triangles are
 * similar, and that for P = H (the orthocenter) the three cevians bisect the
 * angles of the circumcevian triangle. Both claims hold; the logic test
 * checks them over hundreds of configurations.
 *
 * The one idea the code relies on is the applet's own OrthoCircumCanvas:
 * circumcircle = GeoSDoub.FindCircumcenter with the mean of the three radii;
 * the second intersection of VP with the circle is the reflection of V in
 * GeoSDoub.NearestPoint(O, V, P); the pedal feet are
 * GeoSDoub.NearestPoint(P, V_i, V_j). Every value is computed the same way as
 * the bytecode, so porting/check-ortho-circum.mjs can compare the core with a
 * second literal transcription over the whole drawing space.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, OrthoCircumCore. Positions are plain data;
 * every function returns a new position and never changes what it was given.
 */
const OrthoCircumCore = (() => {
  const EPS = 1e-9;
  const VIEW = { width: 400, height: 250 }; // the applet's "400 seems optimal", "250 seems optimal"
  const ANGLE_STEP = 2.0943951023931953; // the applet's 2π/3
  // init puts V[i+1] at centre + r·(cos(i·2π/3), sin(i·2π/3)) for i = −1,0,1.
  const INIT_ANGLES = [-ANGLE_STEP, 0, ANGLE_STEP];
  const OPTIONS = ["showNames", "showPedal", "showCircum", "hint1", "hint2"];

  const copy = (p) => ({ x: p.x, y: p.y });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** GeoSDoub.Intersect: lines in ax+by+c=0 form, |det|<1 gives NaN. */
  function intersect(P1, P2, P3, P4) {
    const a1 = P1.y - P2.y, b1 = P2.x - P1.x;
    const c1 = P1.x * P2.y - P1.y * P2.x;
    const a2 = P3.y - P4.y, b2 = P4.x - P3.x;
    const c2 = P3.x * P4.y - P3.y * P4.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.FindCircumcenter + OrthoCircumCanvas.DrawCircumcircle's mean radius. */
  function circumcircle(A, B, C) {
    const midAB = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
    const midBC = { x: (B.x + C.x) / 2, y: (B.y + C.y) / 2 };
    const p = { x: midAB.x + B.y - A.y, y: midAB.y - B.x + A.x };
    const q = { x: midBC.x + C.y - B.y, y: midBC.y - C.x + B.x };
    const center = intersect(midAB, p, midBC, q);
    const r = (dist(center, A) + dist(center, B) + dist(center, C)) / 3;
    return { x: center.x, y: center.y, r };
  }

  /**
   * GeoSDoub.NearestPoint(P,X,Y): the foot on the infinite line XY. The
   * applet returns P itself when SqDist(X,P) < 0.1; that quirk is kept.
   */
  function nearestPoint(P, X, Y) {
    if (sqDist(X, P) < 0.1) return copy(P);
    const dx = Y.x - X.x, dy = Y.y - X.y;
    const denom = dx * dx + dy * dy;
    if (denom <= EPS) return copy(X);
    const t = (dx * (P.x - X.x) + dy * (P.y - X.y)) / denom;
    return { x: X.x + dx * t, y: X.y + dy * t };
  }

  /** DrawIntersects: 2·NearestPoint(O,V,P) − V, the second circle crossing. */
  function secondCrossing(O, V, P) {
    const f = nearestPoint(O, V, P);
    return { x: 2 * f.x - V.x, y: 2 * f.y - V.y };
  }

  /** Unsigned angle at v between vp and vq, in radians (0 when degenerate). */
  function angleAt(v, p, q) {
    const a = { x: p.x - v.x, y: p.y - v.y };
    const b = { x: q.x - v.x, y: q.y - v.y };
    const n = Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y);
    if (n < EPS) return 0;
    return Math.acos(clamp(dot(a, b) / n, -1, 1));
  }

  /** The orthocenter from the circumcircle: A+B+C−2O. */
  function orthocenter(state) {
    const O = state.circle;
    return {
      x: state.A.x + state.B.x + state.C.x - 2 * O.x,
      y: state.A.y + state.B.y + state.C.y - 2 * O.y,
    };
  }

  /** The position a new illustration starts from (the applet's init). */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? VIEW.width : o.width;
    const height = o.height === undefined ? VIEW.height : o.height;
    // Java: new Point(width/2, height/2) and Math.min(width/3, height/3).
    const center = { x: Math.floor(width / 2), y: Math.floor(height / 2) };
    const radius = Math.min(Math.floor(width / 3), Math.floor(height / 3));
    const onCircle = (a) => ({
      x: center.x + radius * Math.cos(a),
      y: center.y + radius * Math.sin(a),
    });
    const A = onCircle(INIT_ANGLES[0]);
    const B = onCircle(INIT_ANGLES[1]);
    const C = onCircle(INIT_ANGLES[2]);
    // init sets P to GeoSDoub.Barycenter(V): the centre of the equilateral
    // triangle — which is also its orthocenter.
    const P = {
      x: (A.x + B.x + C.x) / 3,
      y: (A.y + B.y + C.y) / 3,
    };
    const flag = (name, fallback) => (o[name] === undefined ? fallback : Boolean(o[name]));
    return {
      A: copy(A), B: copy(B), C: copy(C), P: copy(P),
      circle: circumcircle(A, B, C),
      showNames: flag("showNames", true),
      showPedal: flag("showPedal", false),
      showCircum: flag("showCircum", false),
      hint1: flag("hint1", false),
      hint2: flag("hint2", false),
    };
  }

  /**
   * Everything the page draws, straight from OrthoCircumCanvas.update,
   * DrawCircumcircle, DrawIntersects and DrawPedal.
   *
   * feet[0..2] are the pedal points on BC, CA, AB (the applet's "[P]" labels
   * A[P], B[P], C[P]); cross[0..2] are X_A, X_B, X_C on the circumcircle.
   */
  function compute(state) {
    const O = state.circle;
    const V = [state.A, state.B, state.C];
    const feet = [
      nearestPoint(state.P, state.B, state.C), // [0] on BC
      nearestPoint(state.P, state.C, state.A), // [1] on CA
      nearestPoint(state.P, state.A, state.B), // [2] on AB
    ];
    const cross = V.map((v) => secondCrossing(O, v, state.P));

    // Hint #1: the three pink circles through V_i and the two other feet,
    // and the four equal angles the applet marks on each of them.
    const hint1Circles = [0, 1, 2].map((i) => {
      const j = (i + 1) % 3, k = (i + 2) % 3;
      return circumcircle(V[i], feet[k], feet[j]); // bytecode's argument order
    });
    const hint1Arcs = [];
    const hint2Arcs = [];
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3, k = (i + 2) % 3;
      hint1Arcs.push(
        { vertex: V[i], p: state.P, q: V[j], r: 15, kind: "one" },
        { vertex: V[i], p: state.P, q: V[k], r: 25, kind: "two" },
        { vertex: feet[k], p: state.P, q: feet[j], r: 15, kind: "one" },
        { vertex: feet[j], p: state.P, q: feet[k], r: 25, kind: "two" },
      );
      hint2Arcs.push(
        { vertex: V[i], p: V[k], q: cross[i], r: 15, kind: "one" },
        { vertex: V[i], p: V[j], q: cross[i], r: 25, kind: "two" },
        { vertex: cross[k], p: V[k], q: cross[i], r: 15, kind: "one" },
        { vertex: cross[j], p: V[j], q: cross[i], r: 25, kind: "two" },
      );
    }
    return { O, V, feet, cross, hint1Circles, hint1Arcs, hint2Arcs };
  }

  /** The page's claim: pedal and circumcevian triangles are similar. */
  function similarityError(state) {
    const d = compute(state);
    let worst = 0;
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3, k = (i + 2) % 3;
      const a = angleAt(d.feet[i], d.feet[j], d.feet[k]);
      const b = angleAt(d.cross[i], d.cross[j], d.cross[k]);
      if (!Number.isFinite(a) || !Number.isFinite(b)) return NaN;
      worst = Math.max(worst, Math.abs(a - b));
    }
    return worst;
  }

  /** The same claim as a spread of the three corresponding side ratios. */
  function sideRatioSpread(state) {
    const d = compute(state);
    const ratios = [];
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3;
      const p = dist(d.feet[i], d.feet[j]);
      const c = dist(d.cross[i], d.cross[j]);
      if (p < EPS || c < EPS) return NaN;
      ratios.push(c / p);
    }
    return Math.max(...ratios) - Math.min(...ratios);
  }

  /**
   * The page's second claim: for P = H, each cevian X_iP bisects an angle of
   * the circumcevian triangle at X_i. For an obtuse triangle H lies outside
   * the triangle and the cevian bisects the *exterior* angle, so the smaller
   * of the internal and external discrepancies is used. Returns radians.
   */
  function bisectorError(state) {
    const d = compute(state);
    let worst = 0;
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3, k = (i + 2) % 3;
      const left = angleAt(d.cross[i], d.cross[j], state.P);
      const right = angleAt(d.cross[i], state.P, d.cross[k]);
      if (!Number.isFinite(left) || !Number.isFinite(right)) return NaN;
      worst = Math.max(worst, Math.min(Math.abs(left - right), Math.abs(left + right - Math.PI)));
    }
    return worst;
  }

  /** A new position with one named point moved in the plane. */
  function withPoint(state, name, p) {
    if (!["A", "B", "C", "P"].includes(name) || !p) return state;
    const next = { ...state };
    next[name] = { x: p.x, y: p.y };
    next.circle = circumcircle(next.A, next.B, next.C);
    return next;
  }

  /** A new position with one of the applet's five checkboxes changed. */
  function withOption(state, name, value) {
    if (!OPTIONS.includes(name)) return state;
    return { ...state, [name]: Boolean(value) };
  }

  /** An illustration has no win and no loss. */
  function result(/* state */) {
    return null;
  }

  return {
    EPS, VIEW, ANGLE_STEP, INIT_ANGLES, OPTIONS,
    start, compute, result,
    intersect, circumcircle, nearestPoint, secondCrossing, angleAt, orthocenter,
    similarityError, sideRatioSpread, bisectorError,
    withPoint, withOption, dist, sqDist, copy,
  };
})();
