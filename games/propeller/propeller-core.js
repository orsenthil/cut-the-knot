"use strict";

/*
 * Propeller (the Asymmetric Propeller) — the geometry behind Alexander
 * Bogomolny's applet Propeller
 * (cut-the-knot.org/Curriculum/Geometry/AsymmetricPropeller0.shtml).
 *
 * Four points can be dragged: P0, P1, P2 and L. A fixed centre O completes the
 * triangle O P0 L. Repeating that shape twice more about O gives P1' and P2':
 * the triangle O P1 P1' is similar to O P0 L with P1 playing the part of O, and
 * O P2 P2' is similar with P2 playing the part of O. So three similar triangles
 * share O, and at O meet their three different angles. The theorem: the
 * midpoints of L-P1, P1'-P2 and P2'-P0 form a fourth triangle similar to the
 * three. Complete each of those segments to a parallelogram on O and you get a
 * triangle twice as large about O, which a slider morphs towards.
 *
 * The idea the code relies on: UpdatePoint builds the similarity centred at O
 * that carries the template triangle's shape onto the next one, and the
 * midpoint construction is an affine combination that the complex-number
 * proof turns into the same shape again.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * A position is plain data so the page and the tutor can share it. Functions
 * return new positions; the geometry is derived, never stored.
 */
var PropellerCore = (function () {
  const WIDTH = 500;                 // the page embeds the applet at 500 x 400
  const HEIGHT = 400;
  const EDGE = 2;                    // PointIsEligible's two-pixel margin
  const HANDLES = ["P0", "P1", "P2", "L"];
  // The applet's Scrollbar(0, 100, 10, 0, 210): AWT lets the thumb run from the
  // minimum to maximum - visible, so its value is 0..200 and Lambda = value/200.
  const SCROLL_MAX = 210;
  const SCROLL_VISIBLE = 10;
  const SCROLL_VALUE = 100;
  const LAMBDA_VALUE_MAX = SCROLL_MAX - SCROLL_VISIBLE; // 200
  const LAMBDA_MAX = LAMBDA_VALUE_MAX / 200;            // 1
  const LAMBDA_DEFAULT = SCROLL_VALUE / 200;            // 0.5
  const MIN_SIDE = 1e-9;             // a side this short has no similarity

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => {
    const dx = p.x - q.x, dy = p.y - q.y;
    return dx * dx + dy * dy;
  };
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  function clampPoint(p, width, height) {
    if (!finite(p)) return null;
    const w = Number.isFinite(width) ? width : WIDTH;
    const h = Number.isFinite(height) ? height : HEIGHT;
    return { x: clamp(p.x, EDGE, w - EDGE), y: clamp(p.y, EDGE, h - EDGE) };
  }

  /** GeoSDoub.FindOrientation: sign of the cross product at the first point. */
  function orientation(a, b, c) {
    const v = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    return v > 0 ? 1 : -1;
  }

  /**
   * GeoSDoub.ComputeSignedAngle at `a`, straight from the bytecode. The
   * cosine is clamped to [-1, 1]: rounding can push it a hair outside when the
   * three points are collinear, and Java's acos would then return NaN and the
   * applet would draw nothing for that triangle.
   */
  function signedAngle(a, b, c) {
    const ab = dist(a, b), ac = dist(a, c);
    if (!ab || !ac) return NaN;
    const cosine = ((sqDist(a, b) + sqDist(a, c) - sqDist(b, c)) / 2) / (ab * ac);
    const angle = Math.acos(clamp(cosine, -1, 1));
    return orientation(a, b, c) === 1 ? angle : -angle;
  }

  /** GeoSDoub.Rotate(centre, point, angle, direction). */
  function rotate(centre, point, angle, direction) {
    const dir = direction === undefined ? 1 : direction;
    const co = Math.cos(angle), si = Math.sin(angle);
    const dx = point.x - centre.x, dy = point.y - centre.y;
    return {
      x: centre.x + co * dx - dir * si * dy,
      y: centre.y + dir * si * dx + co * dy,
    };
  }

  /**
   * PropellerCanvas.UpdatePoint(p1, p2, p3, p4, p5): turn p5 about p4 by the
   * angle at p2 from p1 to p3 (the other way), then scale from p4 by
   * |p2-p1| / |p2-p3|.
   */
  function updatePoint(p1, p2, p3, p4, p5) {
    const angle = signedAngle(p2, p1, p3);
    const scale = dist(p2, p1) / dist(p2, p3);
    const turned = rotate(p4, p5, angle, -1);
    return {
      x: p4.x + (turned.x - p4.x) * scale,
      y: p4.y + (turned.y - p4.y) * scale,
    };
  }

  /** PropellerCanvas.DrawMidPoint: O + lambda ((a+b)/2 - O). */
  function midPoint(centre, a, b, lambda) {
    const l = Number.isFinite(lambda) ? lambda : LAMBDA_DEFAULT;
    return {
      x: l * (a.x + b.x - centre.x) + (1 - l) * centre.x,
      y: l * (a.y + b.y - centre.y) + (1 - l) * centre.y,
    };
  }

  /** PropellerCanvas.CompleteParallelogram: the fourth vertex a + b - O. */
  function completeParallelogram(centre, a, b) {
    return { x: a.x + b.x - centre.x, y: a.y + b.y - centre.y };
  }

  /**
   * PropellerCanvas.init with reproducible randoms: three jitters in
   * [0, 1) stand in for Math.random(). Points sit on the circle of radius
   * min(width, height)/4 about the centre, at 120 degree steps plus a jitter;
   * L shares P0's jitter plus 0.2.
   *
   * The applet computes both coordinates from Center.x (a copy-paste slip that
   * drops the picture 50 pixels low on its 500 x 400 canvas); this port uses
   * Center.y so the picture is centred, which is the only intended change.
   */
  function start(options) {
    const o = options || {};
    const width = Number.isFinite(o.width) ? o.width : WIDTH;
    const height = Number.isFinite(o.height) ? o.height : HEIGHT;
    const given = Array.isArray(o.randoms) ? o.randoms : [];
    const randoms = [0, 1, 2].map((i) =>
      Number.isFinite(given[i]) ? clamp(given[i], 0, 1) : Math.random());
    const centre = { x: width / 2, y: height / 2 };
    const radius = Math.min(width, height) / 4;
    const jitter = randoms.map((r) => Math.PI * r / 24);
    const points = [0, 1, 2].map((i) => {
      const angle = jitter[i] + 2 * Math.PI * i / 3;
      return { x: centre.x + radius * Math.sin(angle), y: centre.y - radius * Math.cos(angle) };
    });
    const lAngle = jitter[0] + 0.2;
    const L = { x: centre.x + radius * Math.sin(lAngle), y: centre.y - radius * Math.cos(lAngle) };
    const lambda = Number.isFinite(o.lambda) ? clamp(o.lambda, 0, LAMBDA_MAX) : LAMBDA_DEFAULT;
    return {
      width, height, randoms,
      points, L, lambda,
      showParallelogram: !!o.showParallelogram,
      changed: 0,
    };
  }

  /**
   * The whole drawing, in board units, following Draw(): the three triangles
   * O Pi Pi' (with P0' = L), the light segments whose midpoints are marked, the
   * midpoint triangle and the three parallelograms. Returns null when a
   * similarity has no side to work with (the applet would draw NaN).
   */
  function compute(state) {
    if (!state || !Array.isArray(state.points) || state.points.length !== 3) return null;
    if (!state.points.every(finite) || !finite(state.L)) return null;
    const width = Number.isFinite(state.width) ? state.width : WIDTH;
    const height = Number.isFinite(state.height) ? state.height : HEIGHT;
    const centre = { x: width / 2, y: height / 2 };
    const [P0, P1, P2] = state.points;
    if (dist(P0, state.L) < MIN_SIDE || dist(state.L, centre) < MIN_SIDE) return null;
    const P1p = updatePoint(centre, P0, state.L, centre, P1);
    const P2p = updatePoint(P0, state.L, centre, centre, P2);
    if (!finite(P1p) || !finite(P2p)) return null;
    const lambda = Number.isFinite(state.lambda) ? state.lambda : LAMBDA_DEFAULT;
    const midEdges = [
      { a: state.L, b: P1 },
      { a: P1p, b: P2 },
      { a: P2p, b: P0 },
    ];
    return {
      centre,
      apexes: [P1p, P2p],
      triangles: [
        { vertex: centre, a: P0, b: state.L },
        { vertex: centre, a: P1, b: P1p },
        { vertex: centre, a: P2, b: P2p },
      ],
      midEdges,
      midpoints: midEdges.map((e) => midPoint(centre, e.a, e.b, lambda)),
      parallelograms: midEdges.map((e) => completeParallelogram(centre, e.a, e.b)),
    };
  }

  /** The point a named handle controls. */
  function pointOf(state, name) {
    if (!state) return null;
    if (name === "L") return state.L;
    const i = HANDLES.indexOf(name);
    return i >= 0 && i < 3 ? state.points[i] : null;
  }

  /** Move one handle; the old state is left alone. */
  function withPoint(state, name, p) {
    const q = clampPoint(p, state.width, state.height);
    if (!q) return state;
    const next = {
      width: state.width, height: state.height, randoms: state.randoms.slice(),
      points: state.points.map((r) => ({ x: r.x, y: r.y })),
      L: { x: state.L.x, y: state.L.y },
      lambda: state.lambda, showParallelogram: state.showParallelogram,
      changed: (state.changed || 0) + 1,
    };
    if (name === "L") next.L = q;
    else {
      const i = HANDLES.indexOf(name);
      if (i < 0 || i > 2) return state;
      next.points[i] = q;
    }
    return next;
  }

  /** The scrollbar value (0..200) as Lambda. */
  function lambdaFromValue(value) {
    return clamp(Number(value) || 0, 0, LAMBDA_VALUE_MAX) / 200;
  }

  function withLambda(state, lambda) {
    return {
      width: state.width, height: state.height, randoms: state.randoms.slice(),
      points: state.points.map((r) => ({ x: r.x, y: r.y })),
      L: { x: state.L.x, y: state.L.y },
      lambda: clamp(Number(lambda) || 0, 0, LAMBDA_MAX),
      showParallelogram: state.showParallelogram,
      changed: (state.changed || 0) + 1,
    };
  }

  function withParallelogram(state, on) {
    return {
      width: state.width, height: state.height, randoms: state.randoms.slice(),
      points: state.points.map((r) => ({ x: r.x, y: r.y })),
      L: { x: state.L.x, y: state.L.y },
      lambda: state.lambda, showParallelogram: !!on,
      changed: (state.changed || 0) + 1,
    };
  }

  /** Plain-data position for the player's record and the tutor. */
  function position(state) {
    return {
      points: state.points.map((p) => ({ x: p.x, y: p.y })),
      L: { x: state.L.x, y: state.L.y },
      lambda: state.lambda,
      showParallelogram: state.showParallelogram,
    };
  }

  return {
    WIDTH, HEIGHT, EDGE, HANDLES,
    SCROLL_MAX, SCROLL_VISIBLE, SCROLL_VALUE, LAMBDA_VALUE_MAX, LAMBDA_MAX, LAMBDA_DEFAULT,
    dist, sqDist, finite, clamp, clampPoint,
    orientation, signedAngle, rotate, updatePoint, midPoint, completeParallelogram,
    start, compute, pointOf, withPoint, lambdaFromValue, withLambda, withParallelogram,
    position,
  };
})();
