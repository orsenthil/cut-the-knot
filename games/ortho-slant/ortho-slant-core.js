"use strict";

/*
 * Ortho Slant, from Alexander Bogomolny's applet OrthoSlant.
 *
 * A triangle ABC sits on its circumcircle and a point P slides around the
 * same circle. From P draw a line to each side so that it meets the side at
 * one fixed angle (the applet's slider, 90 degrees to begin with), hitting
 * BC at A', CA at B' and AB at C'. The applet's surprise is that these three
 * points are always on one line: at 90 degrees that is the classic Simson
 * line, and at any other angle a slanted copy of it. Doing the same from Q,
 * the point diametrically opposite P, gives a second line, and the two lines
 * always meet at a right angle. The applet draws the trail of that meeting
 * point as P moves: it is a circle, which is the nine-point circle at 90
 * degrees and a scaled, turned copy of it for every other angle.
 *
 * This file is the logic and nothing else: no document, no window. It
 * defines one global, OrthoSlantCore. The position is plain data
 *   { A, B, C, P, circle: { x, y, r }, angle, trail: [{ x, y }, ...] }
 * where the points are { x, y } in board units, and every function returns a
 * new position instead of changing its input. The geometry is a line-for-line
 * transcription of the applet's GeoSDoub (Rotate, GetParallelTo, Intersect,
 * FindCircumcenter) and OrthoSlantCanvas (FindFoot, DrawSlants, Draw, init);
 * the screen's y axis points down, as in Java, and so do the signs.
 */
const OrthoSlantCore = (() => {
  /** The applet's canvas: WIDTH 400, HEIGHT 250 (its getParameterInfo). */
  const W = 400, H = 250;
  /** The panel's Scrollbar(0, 90, 5, 5, 175): value, visible, min, max. */
  const ANGLE_MIN = 5, ANGLE_MAX = 175, ANGLE_START = 90;
  /** The applet keeps at most 400 trail points and throws the oldest away. */
  const TRAIL_MAX = 400;
  /** DrawSlants: when A' and B' are closer than this, the line is A'C'. */
  const LINE_TINY = 2.0;
  /** GeoSDoub.Intersect gives up when the lines' determinant is under 1. */
  const PARALLEL_EPS = 1;
  const NAMES = ["A", "B", "C", "P"];

  const rad = (deg) => (deg * Math.PI) / 180;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  /* ---------------------------------------------- GeoSDoub, as written */

  /** FindCircumcenter: the centre of the circle through a, b, c. */
  function circumcentre(a, b, c) {
    const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
    const aa = a.x * a.x + a.y * a.y;
    const bb = b.x * b.x + b.y * b.y;
    const cc = c.x * c.x + c.y * c.y;
    return {
      x: (aa * (b.y - c.y) + bb * (c.y - a.y) + cc * (a.y - b.y)) / d,
      y: (aa * (c.x - b.x) + bb * (a.x - c.x) + cc * (b.x - a.x)) / d,
    };
  }

  /** GetCircle(A, B, C): the circumcentre and the mean of its three radii. */
  function circumcircle(a, b, c) {
    const o = circumcentre(a, b, c);
    const r = (dist(o, a) + dist(o, b) + dist(o, c)) / 3;
    return { x: o.x, y: o.y, r };
  }

  /** Rotate(a, b, angle, 1): b turned about a. */
  function rotate(a, b, angle) {
    const c = Math.cos(angle), s = Math.sin(angle);
    return {
      x: a.x + c * (b.x - a.x) - s * (b.y - a.y),
      y: a.y + s * (b.x - a.x) + c * (b.y - a.y),
    };
  }

  /** GetParallelTo(p, q, r) = p + 100 * (q - r): a point on the parallel. */
  function parallelTo(p, q, r) {
    return { x: p.x + 100 * (q.x - r.x), y: p.y + 100 * (q.y - r.y) };
  }

  /** Intersect(p, q, r, s): where line pq crosses line rs; NaN if parallel. */
  function intersect(p, q, r, s) {
    const a = p.y - q.y, b = q.x - p.x, c = p.x * q.y - p.y * q.x;
    const a2 = r.y - s.y, b2 = s.x - r.x, c2 = r.x * s.y - r.y * s.x;
    const den = a * b2 - a2 * b;
    if (Math.abs(den) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b * c2 - b2 * c) / den, y: (c * a2 - c2 * a) / den };
  }

  /**
   * FindFoot(p, p2, p3, angle): the point of line p2p3 where the line from p
   * meets it at `angle` degrees. Turn p3 about p2, then cross p2p3 with the
   * parallel to that turn through p.
   */
  function findFoot(p, p2, p3, angleDeg) {
    const turned = rotate(p2, p3, rad(angleDeg));
    const par = parallelTo(p, p2, turned);
    return intersect(p2, p3, p, par);
  }

  /* --------------------------------------- OrthoSlantCanvas, as written */

  /** DrawSlants: the three feet from `point`, and the line the applet keeps. */
  function slantLine(point, state) {
    const feet = [
      findFoot(point, state.B, state.C, state.angle),
      findFoot(point, state.C, state.A, state.angle),
      findFoot(point, state.A, state.B, state.angle),
    ];
    // DrawSlants returns A'B', or A'C' when A' and B' are closer than 2.
    const line = dist(feet[0], feet[1]) < LINE_TINY
      ? [feet[0], feet[2]]
      : [feet[0], feet[1]];
    return { feet, line };
  }

  /** Draw: Q = new DoubPoint(2 * Circle.x - P.x, 2 * Circle.y - P.y). */
  function antipode(state) {
    return { x: 2 * state.circle.x - state.P.x, y: 2 * state.circle.y - state.P.y };
  }

  /** Draw: the crossing of the P line and the Q line, the point of the trail. */
  function meet(state) {
    const fromP = slantLine(state.P, state);
    const fromQ = slantLine(antipode(state), state);
    return intersect(fromP.line[0], fromP.line[1], fromQ.line[0], fromQ.line[1]);
  }

  /** RestrictToCircle: the nearest point of the circle, along its radius. */
  function onCircle(p, circle) {
    const dx = p.x - circle.x, dy = p.y - circle.y;
    const d = Math.hypot(dx, dy);
    if (d === 0) return { x: circle.x + circle.r, y: circle.y };
    return { x: circle.x + (dx * circle.r) / d, y: circle.y + (dy * circle.r) / d };
  }

  const finite = (p) => Number.isFinite(p.x) && Number.isFinite(p.y);

  const clone = (state) => ({
    A: { ...state.A }, B: { ...state.B }, C: { ...state.C }, P: { ...state.P },
    circle: { ...state.circle },
    angle: state.angle,
    trail: state.trail.map((p) => ({ ...p })),
  });

  /* ------------------------------------------------------------ the port */

  /** The position a new picture starts from: the applet's init(). */
  function start(options) {
    const opts = options || {};
    const cx = W / 2, cy = H / 2, side = Math.min(W, H) / 5;
    const at = (t) => ({ x: cx + side * Math.cos(t), y: cy + side * Math.sin(t) });
    const A = at(-1.6), B = at(-4.0), C = at(-0.2);
    const circle = circumcircle(A, B, C);
    // P starts at 0.8 * PI, with the y term subtracted, as the applet writes it.
    const t = 2.5132741228718345;
    const P = onCircle({ x: circle.x + circle.r * Math.cos(t), y: circle.y - circle.r * Math.sin(t) }, circle);
    return {
      A: onCircle(A, circle), B: onCircle(B, circle), C: onCircle(C, circle),
      P,
      circle,
      angle: opts.angle === undefined ? ANGLE_START : clampAngle(opts.angle),
      trail: [],
    };
  }

  function clampAngle(deg) {
    return Math.min(ANGLE_MAX, Math.max(ANGLE_MIN, Math.round(deg)));
  }

  /** mousePressed on a movable point: the applet drops the old trail. */
  function beginDrag(state) {
    const next = clone(state);
    next.trail = [];
    return next;
  }

  /**
   * Drag point `name` to (x, y). Like the applet, the point is pulled back
   * onto the circle and one meeting point joins the trail (400 at most).
   */
  function move(state, name, x, y) {
    if (!NAMES.includes(name)) return state;
    const next = clone(state);
    next[name] = onCircle({ x, y }, next.circle);
    const m = meet(next);
    if (finite(m)) {
      next.trail.push(m);
      if (next.trail.length > TRAIL_MAX) next.trail.shift();
    }
    return next;
  }

  /** The angle slider: the trail stays, as the applet's NPC does. */
  function setAngle(state, deg) {
    const next = clone(state);
    next.angle = clampAngle(deg);
    return next;
  }

  function clearTrail(state) {
    const next = clone(state);
    next.trail = [];
    return next;
  }

  /** A picture cannot be won or lost. */
  function result() {
    return null;
  }

  /** The radius of the circle the meeting point traces: R / (2 sin angle). */
  function locusRadius(state) {
    return state.circle.r / (2 * Math.sin(rad(state.angle)));
  }

  /** One line of plain words for #status. */
  function describe(state) {
    const m = meet(state);
    const where = finite(m) ? `(${Math.round(m.x)}, ${Math.round(m.y)})` : "off the board";
    if (state.angle === 90) {
      return `At 90° the two lines are perpendicular and their meeting point ${where} traces the nine-point circle.`;
    }
    return `At ${state.angle}° the meeting point ${where} traces a circle of radius ${locusRadius(state).toFixed(1)} (the nine-point circle is ${(state.circle.r / 2).toFixed(1)}).`;
  }

  return {
    W, H, ANGLE_MIN, ANGLE_MAX, ANGLE_START, TRAIL_MAX, NAMES,
    circumcircle, findFoot, slantLine, antipode, meet,
    start, beginDrag, move, setAngle, clearTrail, result, locusRadius, describe,
  };
})();
