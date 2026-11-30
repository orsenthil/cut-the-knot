"use strict";

/*
 * Right Angle — the equal-step walk between two lines, from Bogomolny's Java
 * applet RightAngle (cut-the-knot.org/Curriculum/Geometry/RightAngle.shtml).
 *
 * Two lines through O make an angle f (the applet's scroll bar runs 0..189,
 * starting at 60). A is fixed on the first line, B is the rotation of A by f
 * about O; C and D glide on the two lines at fractions tC = 0.4 and tD = 0.3.
 * Each step draws a circle of radius |CD| about the latest point and takes the
 * other intersection with the next line. The "phantom" walk is the same walk
 * after folding across the latest ray; its points are reflections in that ray.
 * The walk stops with one of the applet's three messages: it has come back to
 * its start, it would retrace a step, or a phantom intersection is lost to
 * rounding. The angle BAC' between a step and a folded step is 180° - 2f.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * Every value is plain data, so the page and the tutor can share a position.
 * The circle/line intersections and reflections are written with vectors;
 * porting/check-right-angle.mjs transcribes the bytecode's slope/intercept
 * version a second time and compares the two over the whole angle range.
 */
const RightAngleCore = (() => {
  // RightAnglePanel(): Scrollbar(HORIZONTAL, 60, 10, 0, 189).
  const ANGLE_MIN = 0;
  const ANGLE_MAX = 189;
  const ANGLE_START = 60;
  // RightAngleCanvas.init(): O at the centre, A at x = 20, B at y = 20,
  // then tC = 0.4, tD = 0.3 and SetAngle(60).
  const WIDTH = 400;
  const HEIGHT = 300;
  const EDGE = 20;
  const T_C = 0.4;
  const T_D = 0.3;
  // Reset(): epsilon is 1 only when f is a multiple of 2, 4, 3, 9 and 5,
  // i.e. of 180; otherwise it is 1e-4.
  const FINE_EPSILON = 1e-4;
  const COARSE_EPSILON = 1;
  const PHANTOM_EXTENSION = 1000; // MakePhantomMove()'s Extend(..., 1000)
  const FOLD_RADIUS = 100;        // ComputeFolds()'s ray length
  const PI = Math.PI;
  const HANDLES = ["O", "A", "B", "C", "D"];
  const TOGGLES = ["folds", "phantomLines", "steps", "phantomSteps",
    "distances", "phantomDistances"];
  const STOPS = { one: 1, three: 3, ten: 10 };
  const MESSAGES = {
    closed: "Happily back where started!",
    retrace: "Attempt to retrace!",
    precision: "Precision error",
  };

  const copy = (p) => ({ x: p.x, y: p.y });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** GeoSDoub.FindOrientation(a,b,c): sign of (b-a) x (c-a), 0 counts as -1. */
  function orientation(a, b, c) {
    return cross({ x: b.x - a.x, y: b.y - a.y }, { x: c.x - a.x, y: c.y - a.y }) > 0 ? 1 : -1;
  }

  /** GeoSDoub.Rotate(centre, p, angle, sign). */
  function rotate(centre, p, angle, sign) {
    const co = Math.cos(angle), si = Math.sin(angle);
    const dx = p.x - centre.x, dy = p.y - centre.y;
    return {
      x: centre.x + co * dx - sign * si * dy,
      y: centre.y + sign * si * dx + co * dy,
    };
  }

  /** O + t (end - start), the applet's Extend(). */
  const extend = (start, end, t) => ({
    x: start.x + t * (end.x - start.x),
    y: start.y + t * (end.y - start.y),
  });

  /** Reflect p in the infinite line through anchor and through (anchor, through). */
  function reflect(p, anchor, through) {
    const axis = { x: through.x - anchor.x, y: through.y - anchor.y };
    const len2 = dot(axis, axis);
    if (!(len2 > 0)) return copy(p); // the applet's NaN guard falls back to p
    const w = { x: p.x - anchor.x, y: p.y - anchor.y };
    const k = (2 * dot(w, axis)) / len2;
    return { x: anchor.x + k * axis.x - w.x, y: anchor.y + k * axis.y - w.y };
  }

  /**
   * GeoSDoub.Intersect(DoubCircle, DoubLine), in the applet's own
   * slope/intercept form (IntersectX or IntersectY). Keeping that arithmetic
   * matters: a few integer angles reach "Precision error" because of it.
   */
  function circleLine(centre, radius, line) {
    const m1 = line.a, m2 = line.b;
    if (Math.abs(m1.y - m2.y) > 1) {
      const k = (m1.x - m2.x) / (m1.y - m2.y);
      const b = m2.x - k * m2.y;
      const B = k * (b - centre.x) - centre.y;
      const C = centre.y * centre.y + (b - centre.x) * (b - centre.x) - radius * radius;
      const D = B * B - (1 + k * k) * C;
      if (D < 0) return null;
      const root = Math.sqrt(D);
      const y1 = (-B + root) / (1 + k * k);
      const y2 = (-B - root) / (1 + k * k);
      return [{ x: k * y1 + b, y: y1 }, { x: k * y2 + b, y: y2 }];
    }
    if (Math.abs(m1.x - m2.x) > 1) {
      const k = (m1.y - m2.y) / (m1.x - m2.x);
      const b = m2.y - k * m2.x;
      const B = k * (b - centre.y) - centre.x;
      const C = centre.x * centre.x + (b - centre.y) * (b - centre.y) - radius * radius;
      const D = B * B - (1 + k * k) * C;
      if (D < 0) return null;
      const root = Math.sqrt(D);
      const x1 = (-B + root) / (1 + k * k);
      const x2 = (-B - root) / (1 + k * k);
      return [{ x: x1, y: k * x1 + b }, { x: x2, y: k * x2 + b }];
    }
    return null;
  }

  /** GeoSDoub.Other(): the intersection that is not the point we came from. */
  function other(intersections, previous, epsilon) {
    if (!intersections || intersections.length < 2) return null;
    if (dist(intersections[0], previous) < epsilon) {
      return dist(intersections[1], previous) > epsilon ? intersections[1] : null;
    }
    return dist(intersections[0], previous) > epsilon ? intersections[0] : null;
  }

  /** CheckPointsToAdjust(): C and D keep their fractions of their own line. */
  function proportion(origin, point, end) {
    const d = dot({ x: end.x - origin.x, y: end.y - origin.y },
      { x: end.x - origin.x, y: end.y - origin.y });
    if (d < 0.1) return 0;
    return dot({ x: point.x - origin.x, y: point.y - origin.y },
      { x: end.x - origin.x, y: end.y - origin.y }) / d;
  }
  const settle = (origin, end, t) => extend(origin, end, t);

  /** Copy a state, clone every point, rebuild the two applet lines. */
  function withState(s, patch) {
    const next = { ...s, ...patch };
    for (const name of HANDLES) next[name] = copy(next[name]);
    next.V = (next.V || []).map(copy);
    next.phantom = (next.phantom || []).map(copy);
    next.lines = [{ a: next.A, b: next.O }, { a: next.B, b: next.O }];
    return next;
  }

  /** Reset(): clear the walk but keep the angle, the handles and the options. */
  function reset(s) {
    return withState(s, {
      V: [], phantom: [], steps: 0, stepLength: 0, message: null,
      epsilon: (s.angle % 2 === 0 && s.angle % 4 === 0 && s.angle % 3 === 0 &&
        s.angle % 9 === 0 && s.angle % 5 === 0) ? COARSE_EPSILON : FINE_EPSILON,
    });
  }

  /** ComputeFolds(): gcd(180,f) rays, unless f is coprime to 180. */
  function gcd(a, b) {
    while (b) { const r = a % b; a = b; b = r; }
    return a;
  }
  function folds(s) {
    const divisor = gcd(180, s.angle);
    if (divisor <= 1) return [];
    const count = 180 / divisor;
    const result = [];
    for (let i = 0; i < count; i++) {
      const t = ((PI / count) * i);
      result.push({
        a: copy(s.O),
        b: { x: s.O.x + FOLD_RADIUS * Math.cos(t), y: s.O.y + FOLD_RADIUS * Math.sin(t) },
      });
    }
    return result;
  }

  /**
   * SetAngle(deg). The applet rotates the fixed point A about O, using the
   * orientation of the *current* pair (O,A,B); repeated changes past 180°
   * therefore keep B on the new side, just as the scroll bar does.
   */
  function setAngle(s, deg) {
    const angle = clamp(Math.round(Number(deg) || 0), ANGLE_MIN, ANGLE_MAX);
    const sign = orientation(s.O, s.A, s.B);
    const B = rotate(s.O, s.A, (angle * PI) / 180, sign);
    return reset(withState(s, {
      angle, B, D: settle(s.O, B, s.tD),
    }));
  }

  /** MakePhantomMove(): one step of the folded walk. */
  function phantomMove(s, phantom) {
    const n = phantom.length;
    if (n < 3) return { phantom, message: s.message };
    const p2 = phantom[n - 2];
    const p3 = phantom[n - 1];
    const lineEnd = dist(s.O, p2) < 1 ? extend(s.O, p2, PHANTOM_EXTENSION) : p2;
    const hits = circleLine(p3, s.stepLength, { a: s.O, b: lineEnd });
    if (!hits) return { phantom, message: MESSAGES.precision };
    const q = other(hits, p2, s.epsilon);
    if (!q) return { phantom, message: s.message };
    const mirrored = reflect(q, s.O, p3);
    const chosen = finite(mirrored) ? mirrored : q;
    return { phantom: [...phantom, copy(chosen)], message: s.message };
  }

  /** MakeOneStep(): the walk's single step, with the applet's three endings. */
  function step(s) {
    if (s.message !== null) return s;
    if (s.V.length === 0) {
      const V = [copy(s.C), copy(s.D)];
      return withState(s, {
        V, phantom: [copy(s.C), copy(s.D)],
        steps: s.steps + 1, stepLength: dist(s.C, s.D), explored: true,
      });
    }
    const n = s.V.length;
    const parity = n % 2;
    const centre = s.V[n - 1];
    const previous = s.V[n - 2];
    const line = s.lines[parity];
    const hits = circleLine(centre, s.stepLength, line);
    const q = other(hits, previous, s.epsilon);
    if (!q) return withState(s, { message: MESSAGES.retrace });
    const closed = dist(q, s.C) <= s.epsilon;
    const V = [...s.V, copy(q)];
    let phantom = s.phantom;
    if (V.length === 3) {
      // Reflect the new point in the ray through the circle's centre.
      phantom = [...phantom, copy(reflect(q, s.O, centre))];
    } else {
      const moved = phantomMove(s, phantom);
      phantom = moved.phantom;
      if (moved.message !== s.message) {
        return withState(s, { V, phantom, steps: s.steps + 1, message: moved.message, explored: true });
      }
    }
    return withState(s, {
      V, phantom, steps: s.steps + 1, explored: true,
      message: closed ? MESSAGES.closed : s.message,
    });
  }

  /** One, three or ten steps; the multi-step buttons stop at any message. */
  function advance(s, count) {
    let next = s;
    for (let i = 0; i < count && next.message === null; i++) next = step(next);
    return next;
  }

  /**
   * A pointer drag. mousePressed() calls Reset() first, and
   * CheckPointsToAdjust() then keeps C and D on their lines at their old
   * fractions when O, A or B moves.
   */
  function drag(s, name, point) {
    if (!HANDLES.includes(name) || !finite(point)) return null;
    const fresh = reset(s);
    if (name === "C") {
      const t = proportion(fresh.O, point, fresh.A);
      return withState(fresh, { tC: t, C: settle(fresh.O, fresh.A, t), explored: true });
    }
    if (name === "D") {
      const t = proportion(fresh.O, point, fresh.B);
      return withState(fresh, { tD: t, D: settle(fresh.O, fresh.B, t), explored: true });
    }
    if (name === "O") {
      return withState(fresh, {
        O: copy(point), explored: true,
        C: settle(point, fresh.A, fresh.tC),
        D: settle(point, fresh.B, fresh.tD),
      });
    }
    if (name === "A") {
      return withState(fresh, { A: copy(point), C: settle(fresh.O, point, fresh.tC), explored: true });
    }
    return withState(fresh, { B: copy(point), D: settle(fresh.O, point, fresh.tD), explored: true });
  }

  /** Project a dragged C or D back onto its line (the applet's glider). */
  function onLine(s, name, point) {
    const end = name === "C" ? s.A : s.B;
    return settle(s.O, end, proportion(s.O, point, end));
  }

  /** The start of a new walk, from the applet's init() and SetAngle(60). */
  function start(options) {
    const o = options || {};
    const width = Number.isFinite(o.width) ? o.width : WIDTH;
    const height = Number.isFinite(o.height) ? o.height : HEIGHT;
    const O = { x: width / 2, y: height / 2 };
    const A = { x: EDGE, y: height / 2 };
    const B = { x: width / 2, y: EDGE };
    const tC = Number.isFinite(o.tC) ? o.tC : T_C;
    const tD = Number.isFinite(o.tD) ? o.tD : T_D;
    const s = {
      width, height, angle: ANGLE_START, O, A, B,
      tC, tD,
      C: settle(O, A, tC), D: settle(O, B, tD),
      V: [], phantom: [], steps: 0, stepLength: 0,
      epsilon: FINE_EPSILON, message: null, explored: false,
      lines: [{ a: A, b: O }, { a: B, b: O }],
      showFolds: false, showPhantomLines: false,
      showSteps: false, showPhantomSteps: false,
      showDistances: false, showPhantomDistances: false,
    };
    return setAngle(s, o.angle === undefined ? ANGLE_START : o.angle);
  }

  function move(s, m) {
    if (!m) return null;
    if (m.type === "step") return STOPS[m.count] ? advance(s, STOPS[m.count]) : null;
    if (m.type === "angle") return Number.isFinite(m.value) ? setAngle(s, m.value) : null;
    if (m.type === "drag") return drag(s, m.name, m.point);
    if (m.type === "toggle") {
      const key = TOGGLES.find((t) => t === m.key);
      return key ? withState(s, { ["show" + key[0].toUpperCase() + key.slice(1)]: !s["show" + key[0].toUpperCase() + key.slice(1)] }) : null;
    }
    if (m.type === "reset") return reset(s);
    return null;
  }

  function legalMoves() {
    return ["one", "three", "ten", "angle", "reset", ...HANDLES.map((h) => "drag:" + h)];
  }

  /** "done" is the shared record's ending marker for an illustration. */
  function result(s) {
    return s.message !== null || s.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, EDGE, ANGLE_MIN, ANGLE_MAX, ANGLE_START,
    T_C, T_D, FINE_EPSILON, COARSE_EPSILON, HANDLES, TOGGLES,
    MESSAGES, STOPS,
    start, reset, setAngle, step, advance, drag, onLine, move,
    legalMoves, result, folds,
    dist, dot, cross, orientation, rotate, extend, reflect,
    circleLine, other, proportion, settle, gcd,
  };
})();
