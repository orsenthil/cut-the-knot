"use strict";

/*
 * Parallel Chords in Crossing Circles — the geometry behind Alexander
 * Bogomolny's Java applet ParallelLinesInCrossingCircles
 * (cut-the-knot.org/Curriculum/Geometry/ParallelLinesInCrossingCircles.shtml;
 * the page still embeds the applet).
 *
 * Two circles through P and Q cross there. A and C lie on the first circle,
 * B and D on the second. The chords AB (through P) and CD (through Q) are
 * parallel: FixD()/FixA() place one end so that QD is parallel to PA, and
 * ComputeBC() takes the second crossings with the two circles. The page's
 * claim is AB = CD. Its proof drops perpendiculars from the circle centres
 * E and F to the chords; the four feet U, V, W, X form a rectangle and are
 * the midpoints of AP, CQ, BP, DQ.
 *
 * The applet's own quirks are kept: GetCircle() uses the mean of the three
 * centre distances as its radius, GeoSDoub.Intersect and FindCircumcenter
 * refuse a determinant below 1, GeoSDoub.IntersectX/Y have a pixel-scale
 * axis test, Other() switches to its second crossing within 3 units, and
 * Compute() stops drawing when any defining distance is under 2. Dragging P
 * or Q in "chord" mode snaps A (or D) onto its old circle rather than the
 * dragged point. In "circles" mode A and D are free and redefine their
 * circle. Positions are plain data, so the page and the tutor share them.
 * No document, no window, one global.
 */

const ParallelLinesInCrossingCirclesCore = (() => {
  /** The applet is 640 by 460; its panel takes 24 pixels of height. */
  const VIEW = { width: 640, height: 436 };
  const MARGIN = 2;
  /** The bytecode's three cut-offs: Compute, Other and the 1-unit guards. */
  const MIN_DIST = 2;
  const OTHER_DIST = 3;
  const GUARD_DIST = 1;
  const PARALLEL = 100;

  const HANDLES = ["P", "Q", "A", "D"];
  const MODES = ["chord", "circles"];
  const SWITCHES = ["names", "hint", "statement"];

  /* init(): P,Q on the common chord, A left of it and D right of it. */
  const START = {
    P: { x: VIEW.width / 2, y: (2 * VIEW.height) / 5 },
    Q: { x: VIEW.width / 2, y: (3 * VIEW.height) / 5 },
    A: { x: (3 * VIEW.width) / 10, y: VIEW.height / 2 },
    D: { x: (6 * VIEW.width) / 10, y: (3 * VIEW.height) / 5 },
    options: { mode: "chord", names: false, hint: false, statement: false },
    moves: 0, explored: false,
  };

  const copy = (p) => ({ x: p.x, y: p.y });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const finitePoint = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (p) => ({
    x: Math.max(MARGIN, Math.min(VIEW.width - MARGIN, p.x)),
    y: Math.max(MARGIN, Math.min(VIEW.height - MARGIN, p.y)),
  });

  /** GeoSDoub.Intersect of two infinite lines: NaN points below det 1. */
  function lineCross(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (!Number.isFinite(det) || Math.abs(det) < GUARD_DIST) return null;
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.FindCircumcenter in the applet's a,b,c order. */
  function circumcenter(a, b, c) {
    const m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const m2 = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
    const p1 = { x: m1.x + a.y - b.y, y: m1.y + b.x - a.x };
    const p2 = { x: m2.x + c.y - b.y, y: m2.y + b.x - c.x };
    const center = lineCross(m1, p1, m2, p2);
    return center && finitePoint(center) ? center : null;
  }

  /** GetCircle(): centre from FindCircumcenter, radius the mean distance. */
  function getCircle(a, b, c) {
    const center = circumcenter(a, b, c);
    if (!center) return null;
    const radius = (dist(center, a) + dist(center, b) + dist(center, c)) / 3;
    return Number.isFinite(radius) ? { center, radius } : null;
  }

  /**
   * The two crossings of a line with a circle, in GeoSDoub.IntersectX/Y
   * order. When |dy| > 1 the applet writes the line as x = m*y + k and
   * returns the larger y first; otherwise, for |dx| > 1, the larger x first.
   */
  function lineCircle(a, b, circle) {
    if (!circle || !finitePoint(a) || !finitePoint(b)) return null;
    let first = a, second = b;
    const dy = Math.abs(a.y - b.y), dx = Math.abs(a.x - b.x);
    let byY = true;
    if (dy > GUARD_DIST) byY = true;
    else if (dx > GUARD_DIST) byY = false;
    else return null;
    if (byY ? second.y < first.y : second.x < first.x) {
      first = b; second = a;
    }
    const v = { x: second.x - first.x, y: second.y - first.y };
    const len = Math.hypot(v.x, v.y);
    if (!len) return null;
    const u = { x: v.x / len, y: v.y / len };
    const w = { x: circle.center.x - first.x, y: circle.center.y - first.y };
    const t = dot(w, u);
    const h2 = circle.radius * circle.radius - (w.x * w.x + w.y * w.y - t * t);
    if (!Number.isFinite(h2) || h2 < 0) return null;
    const h = Math.sqrt(h2);
    return [
      { x: first.x + u.x * (t + h), y: first.y + u.y * (t + h) },
      { x: first.x + u.x * (t - h), y: first.y + u.y * (t - h) },
    ];
  }

  /** GeoSDoub.Other: the second crossing only when the first is within 3. */
  function other(crossings, reference) {
    if (!crossings || !crossings[0] || !crossings[1]) return null;
    return dist(crossings[0], reference) < OTHER_DIST ? crossings[1] : crossings[0];
  }

  /** GeoSDoub.NearestPoint(circle centre, line through a and b). */
  function foot(p, a, b) {
    if (!finitePoint(p) || !finitePoint(a) || !finitePoint(b)) return null;
    const dx = b.x - a.x, dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    if (dist(a, p) ** 2 < 0.1) return copy(p);
    if (!len2 || !Number.isFinite(len2)) return copy(a);
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /** GeoSDoub.GetParallelTo(point, a, b) = point + 100*(a-b). */
  function parallelPoint(p, a, b) {
    return {
      x: p.x + PARALLEL * (a.x - b.x),
      y: p.y + PARALLEL * (a.y - b.y),
    };
  }

  /** FixOtherPoint(): keep the old point when the line misses the circle. */
  function fixOther(a, b, circle, oldPoint) {
    if (!finitePoint(a) || !finitePoint(b) || dist(a, b) < GUARD_DIST) return copy(oldPoint);
    const found = other(lineCircle(a, b, circle), b);
    return found || copy(oldPoint);
  }

  /** FixD(): place D on circleF so that QD is parallel to PA. */
  function fixD(s, circleF) {
    if (!circleF || dist(s.A, s.P) < GUARD_DIST) return copy(s.D);
    const far = parallelPoint(s.Q, s.A, s.P);
    const found = other(lineCircle(s.Q, far, circleF), s.Q);
    return found || copy(s.D);
  }

  /** FixA(): place A on circleE so that PA is parallel to QD. */
  function fixA(s, circleE) {
    if (!circleE || dist(s.D, s.Q) < GUARD_DIST) return copy(s.A);
    const far = parallelPoint(s.P, s.D, s.Q);
    const found = other(lineCircle(s.P, far, circleE), s.P);
    return found || copy(s.A);
  }

  /** Snap A or D radially onto a circle, as CTKMoveableDoub.RestrictToCircle. */
  function onCircle(center, radius, p) {
    const d = dist(center, p);
    if (!d || !Number.isFinite(d)) return copy(p);
    return {
      x: center.x + (p.x - center.x) * radius / d,
      y: center.y + (p.y - center.y) * radius / d,
    };
  }

  /** The circles the applet holds before and after a stroke. */
  function circlesOf(s) {
    return { E: getCircle(s.A, s.P, s.Q), F: getCircle(s.D, s.P, s.Q) };
  }

  function start(options) {
    const s = {
      P: copy(START.P), Q: copy(START.Q), A: copy(START.A), D: copy(START.D),
      options: { ...START.options }, moves: 0, explored: false,
    };
    const circles = circlesOf(s);
    s.D = fixD(s, circles.F);
    const E = getCircle(s.A, s.P, s.Q);
    const F = getCircle(s.D, s.P, s.Q);
    // ComputeBC() gives the two other crossings once D has been placed.
    s.B = fixOther(s.A, s.P, F, { x: 0, y: 0 });
    s.C = fixOther(s.D, s.Q, E, { x: 0, y: 0 });
    if (options) {
      if ("mode" in options && MODES.includes(options.mode)) s.options.mode = options.mode;
      for (const key of SWITCHES) {
        if (key in options) s.options[key] = Boolean(options[key]);
      }
    }
    return s;
  }

  /**
   * The whole drawing at one position, in board units. The signed lengths
   * along the first chord make the page's UW = UP + PW identity explicit;
   * `rectangle` collects the checks behind the hint lines.
   */
  function geometry(state) {
    const s = state;
    if (![s.P, s.Q, s.A, s.D].every(finitePoint)) {
      return { valid: false, reason: "guard" };
    }
    if (dist(s.A, s.P) < MIN_DIST || dist(s.A, s.Q) < MIN_DIST ||
        dist(s.D, s.P) < MIN_DIST || dist(s.D, s.Q) < MIN_DIST ||
        dist(s.P, s.Q) < MIN_DIST) {
      return { valid: false, reason: "guard" };
    }
    const E = getCircle(s.A, s.P, s.Q);
    const F = getCircle(s.D, s.P, s.Q);
    if (!E || !F) return { valid: false, reason: "guard" };
    const B = fixOther(s.A, s.P, F, s.B || s.A);
    const C = fixOther(s.D, s.Q, E, s.C || s.D);
    if (![B, C].every(finitePoint)) return { valid: false, reason: "no-crossing", E, F };
    const U = foot(E.center, s.A, B);
    const V = foot(E.center, C, s.D);
    const W = foot(F.center, s.A, B);
    const X = foot(F.center, C, s.D);
    if (![U, V, W, X].every(finitePoint)) return { valid: false, reason: "no-crossing", E, F };

    const ab = dist(s.A, B), cd = dist(C, s.D);
    const u = ab ? { x: (B.x - s.A.x) / ab, y: (B.y - s.A.y) / ab } : { x: 0, y: 0 };
    const coord = (p) => dot({ x: p.x - s.A.x, y: p.y - s.A.y }, u);
    const tU = coord(U), tV = coord(V), tW = coord(W), tX = coord(X);
    const tP = coord(s.P), tQ = coord(s.Q);
    const signed = {
      UW: tW - tU, UP: tP - tU, PW: tW - tP,
      VX: tX - tV, VQ: tQ - tV, QX: tX - tQ,
      CD: dot({ x: s.D.x - C.x, y: s.D.y - C.y }, u),
    };
    const abDir = { x: B.x - s.A.x, y: B.y - s.A.y };
    const cdDir = { x: s.D.x - C.x, y: s.D.y - C.y };
    const parallelError = ab && cd
      ? Math.abs(abDir.x * cdDir.y - abDir.y * cdDir.x) / (ab * cd) : Infinity;
    const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
    const midAP = midpoint(s.A, s.P), midBP = midpoint(B, s.P);
    const midCQ = midpoint(C, s.Q), midDQ = midpoint(s.D, s.Q);
    return {
      valid: true, reason: null, E, F,
      A: copy(s.A), B: copy(B), C: copy(C), D: copy(s.D),
      P: copy(s.P), Q: copy(s.Q),
      U, V, W, X, ab, cd,
      signed, parallelError,
      midError: Math.max(dist(U, midAP), dist(W, midBP), dist(V, midCQ), dist(X, midDQ)),
      chordError: ab - cd,
      rectangle: {
        uv: dist(U, V), wx: dist(W, X), uw: dist(U, W), vx: dist(V, X),
        rightAngleError: Math.abs(dot(
          { x: V.x - U.x, y: V.y - U.y }, { x: W.x - U.x, y: W.y - U.y })),
      },
    };
  }

  /** Drag one of the four points, following the applet's mouseDragged. */
  function movePoint(state, name, point) {
    if (!HANDLES.includes(name) || !finitePoint(point)) return state;
    const p = clamp(point);
    const before = circlesOf(state);
    const s = { ...state, options: { ...state.options }, moves: state.moves + 1, explored: true };
    if (state.options.mode === "chord") {
      // RestrictToCircle uses the circles held before the stroke. Dragging
      // P or Q snaps A or D, not the dragged crossing — the applet's quirk.
      if (name === "A" && before.E) s.A = onCircle(before.E.center, before.E.radius, p);
      else if (name === "D" && before.F) s.D = onCircle(before.F.center, before.F.radius, p);
      else if (name === "P" && before.E) {
        s.P = p; s.A = onCircle(before.E.center, before.E.radius, s.A);
      } else if (name === "Q" && before.F) {
        s.Q = p; s.D = onCircle(before.F.center, before.F.radius, s.D);
      } else s[name] = p;
    } else {
      s[name] = p;
    }
    const after = circlesOf(s);
    if (name === "A" || name === "P") s.D = fixD(s, after.F);
    else s.A = fixA(s, after.E);
    // ComputeBC(): both remaining ends are the "other" crossing.
    const E = circlesOf(s).E, F = circlesOf(s).F;
    s.B = fixOther(s.A, s.P, F, s.B || s.A);
    s.C = fixOther(s.D, s.Q, E, s.C || s.D);
    return s;
  }

  function setOption(state, name, value) {
    if (name !== "mode" && !SWITCHES.includes(name)) return state;
    if (name === "mode" && !MODES.includes(value)) return state;
    return {
      ...state,
      options: { ...state.options, [name]: name === "mode" ? value : Boolean(value) },
      moves: state.moves + 1, explored: true,
    };
  }

  function reset(state) {
    return start(state && state.options ? state.options : undefined);
  }

  /** An illustration has no win or loss: exploring it once finishes it. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /** A short spoken description, used when the construction degenerates. */
  function describe(state) {
    const g = geometry(state);
    if (!g.valid) {
      return "The circles cannot be drawn here. Move P, Q, A or D apart, or reset the picture.";
    }
    return "AB = " + g.ab.toFixed(1) + " and CD = " + g.cd.toFixed(1) +
      " drawing units. The two chords are parallel, and their lengths agree.";
  }

  return {
    VIEW, MARGIN, MIN_DIST, OTHER_DIST, GUARD_DIST, PARALLEL,
    HANDLES, MODES, SWITCHES, START,
    start, movePoint, setOption, reset, result, describe, geometry, circlesOf,
    getCircle, circumcenter, lineCross, lineCircle, other, foot,
    parallelPoint, fixOther, fixD, fixA, onCircle, clamp, dist, dot, finitePoint,
  };
})();
