"use strict";

/*
 * Reflection In Ellipse — the geometry behind Alexander Bogomolny's Java
 * applet ReflectionInEllipse. The live cut-the-knot page has replaced the
 * applet with a GeoGebra picture; the Java version is preserved in the
 * Wayback Machine at
 * https://web.archive.org/web/2017id_/https://www.cut-the-knot.org/Curriculum/Geometry/ReflectionInEllipse.shtml
 * and is the source of every number and rule below.
 *
 * Four corner handles are the corners of a rectangle whose centre is fixed.
 * CTKEllipse reads its semiaxes off that rectangle: A = (V1.x - V0.x)/2 and
 * B = (V1.y - V2.y)/2. A fifth handle T is kept on the ellipse by radial
 * projection in normalised coordinates. Compute() places the foci on the
 * long axis, draws the tangent at T with the applet's 1000-unit circle
 * trick, reflects both foci in that tangent, and takes the midpoints of the
 * focus/reflection segments. Those reflections lie on a circle about one
 * focus and the midpoints on the major circle about the ellipse's centre.
 *
 * This file is logic only: no document, no window, no storage, one global.
 * Positions are plain data so the page and the tutor can share them.
 */

const ReflectionInEllipseCore = (() => {
  // The archived applet is 500 by 450; the panel below it is 200 by 22, so
  // its canvas is 500 by 428. init() uses width/4 and height/8 for the
  // opening rectangle (integer division: 125 and 53).
  const WIDTH = 500;
  const PANEL_HEIGHT = 22;
  const APPLET_HEIGHT = 450;
  const HEIGHT = APPLET_HEIGHT - PANEL_HEIGHT;
  const CENTER = { x: WIDTH / 2, y: HEIGHT / 2 };
  const INITIAL_A = Math.trunc(WIDTH / 4);
  const INITIAL_B = Math.trunc(HEIGHT / 8);
  // ReflectionInEllipseCanvas.init(): EllipseAt(-2.356194490192345).
  const T_ANGLE = -2.356194490192345;

  const HANDLES = ["V0", "V1", "V2", "V3", "T"];
  const FLAGS = ["names", "angles", "levels", "reflections", "circle"];
  // The archived page embeds two copies: one without a Show parameter and
  // one with Show=1. This port follows the explained Show=1 copy, whose
  // checkboxes "names", "reflections" and "major circle" start checked.
  const SHOW_ONE = { names: true, angles: false, levels: false, reflections: true, circle: true };
  const SHOW_NONE = { names: false, angles: false, levels: false, reflections: false, circle: false };

  // Compute(): level curves have semimajor major + 6k for k = -2,-1,1..10.
  const LEVEL_KS = [-2, -1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const LEVEL_STEP = 6;
  // TangentAt() works on a circle of radius 1000 with a 1-unit tolerance.
  const TANGENT_RADIUS = 1000;
  const TANGENT_EPS = 1;

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  // CTKEllipse.a(double): Java Math.round(NaN) is zero.
  const roundInt = (v) => (Number.isFinite(v) ? Math.round(v) : 0);

  /** CTKEllipse.EllipseAt(theta): the point at parameter theta. */
  function ellipseAt(theta, center, A, B) {
    return {
      x: center.x + A * Math.cos(theta),
      y: center.y + B * Math.sin(theta),
    };
  }

  /** The four rectangle corners V0..V3 that the applet calls MoveablePoints. */
  function corners(state) {
    const { x, y } = state.center;
    return {
      V0: { x: x - state.A, y: y + state.B },
      V1: { x: x + state.A, y: y + state.B },
      V2: { x: x + state.A, y: y - state.B },
      V3: { x: x - state.A, y: y - state.B },
    };
  }

  /**
   * CTKEllipse.KeepOnEllipse: divide by the semiaxes, then move radially to
   * the ellipse. Java's ComputeSignedAngle+EllipseAt amount to atan2 here.
   */
  function projectOnEllipse(p, center, A, B) {
    if (!finite(p) || !finite(center) || !A || !B) return null;
    const u = (p.x - center.x) / A;
    const v = (p.y - center.y) / B;
    const r = Math.hypot(u, v);
    if (!r || !Number.isFinite(r)) return null;
    return ellipseAt(Math.atan2(v, u), center, A, B);
  }

  /**
   * CTKEllipse.TangentAt: scale T onto a circle of radius 1000,
   * DoubCircle.Tangent gives a second point on the tangent there, and the
   * pair is scaled back to the ellipse. `dir` is the tangent direction.
   */
  function tangentAt(p, center, A, B) {
    if (!finite(p) || !A || !B) return null;
    const px = ((p.x - center.x) / A) * TANGENT_RADIUS;
    const py = ((p.y - center.y) / B) * TANGENT_RADIUS;
    if (Math.abs(Math.hypot(px, py) - TANGENT_RADIUS) > TANGENT_EPS) return null;
    const tx = px - py;
    const ty = px + py;
    const q = {
      x: center.x + (tx * A) / TANGENT_RADIUS,
      y: center.y + (ty * B) / TANGENT_RADIUS,
    };
    return { a: { x: p.x, y: p.y }, b: q, dir: { x: q.x - p.x, y: q.y - p.y } };
  }

  /** Reflection of p in the line through a and b (GeoSDoub.ReflectPointInLine). */
  function reflectInLine(p, a, b) {
    if (!finite(p) || !finite(a) || !finite(b)) return null;
    const dx = b.x - a.x, dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    if (!len2) return null;
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
    return { x: 2 * (a.x + t * dx) - p.x, y: 2 * (a.y + t * dy) - p.y };
  }

  /** Foot of the perpendicular from p to the line through a and b. */
  function footOnLine(p, a, b) {
    if (!finite(p) || !finite(a) || !finite(b)) return null;
    const dx = b.x - a.x, dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    if (!len2) return null;
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
    return { x: a.x + t * dx, y: a.y + t * dy };
  }

  /** Compute()'s foci: on the x-axis when |A| > |B|, otherwise on the y-axis. */
  function foci(state) {
    const a = Math.abs(state.A), b = Math.abs(state.B);
    const major = Math.max(a, b), minor = Math.min(a, b);
    const c = Math.sqrt(major * major - minor * minor);
    if (Number.isNaN(c)) return null;
    const { x, y } = state.center;
    return a > b
      ? [{ x: x - c, y }, { x: x + c, y }]
      : [{ x, y: y - c }, { x, y: y + c }];
  }

  /** The 12 confocal level rectangles that Compute() builds. */
  function levelCurves(state) {
    const a = Math.abs(state.A), b = Math.abs(state.B);
    const major = Math.max(a, b), minor = Math.min(a, b);
    const c = Math.sqrt(major * major - minor * minor);
    if (Number.isNaN(c)) return [];
    return LEVEL_KS.map((k) => {
      const semimajor = major + LEVEL_STEP * k;
      const semiminor = Math.sqrt(semimajor * semimajor - c * c);
      const dx = a > b ? semimajor : semiminor;
      const dy = a > b ? semiminor : semimajor;
      // Rectangle(cx - dx, cy - dy, 2dx, 2dy) with Java's rounded values.
      return {
        x: roundInt(state.center.x - dx),
        y: roundInt(state.center.y - dy),
        width: roundInt(2 * dx),
        height: roundInt(2 * dy),
      };
    });
  }

  /** Everything the picture draws, recomputed from the plain position. */
  function geometry(state) {
    if (!state) return null;
    const F = foci(state);
    const tangent = tangentAt(state.T, state.center, state.A, state.B);
    const a = Math.abs(state.A), b = Math.abs(state.B);
    const major = Math.max(a, b);
    const minor = Math.min(a, b);
    const c = Math.sqrt(major * major - minor * minor);
    if (!F || Number.isNaN(c)) return null;
    const R = tangent ? F.map((f) => reflectInLine(f, tangent.a, tangent.b)) : [null, null];
    const P = R.map((r, i) => (r ? mid(F[i], r) : null));
    const feet = tangent ? F.map((f) => footOnLine(f, tangent.a, tangent.b)) : [null, null];
    return {
      center: state.center,
      A: state.A, B: state.B, major, minor, c,
      horizontal: a > b,
      ellipse: { center: state.center, A: state.A, B: state.B },
      F, R, P, feet,
      tangent,
      circle: { center: state.center, radius: major },
      levels: levelCurves(state),
      focalSum: F[0] && F[1] ? dist(F[0], state.T) + dist(F[1], state.T) : NaN,
      focalConstant: 2 * major,
    };
  }

  /** The opening picture. */
  function start(options) {
    const o = options || {};
    const flags = {};
    for (const key of FLAGS) {
      flags[key] = o[key] === undefined ? SHOW_ONE[key] : !!o[key];
    }
    const center = finite(o.center) ? { x: o.center.x, y: o.center.y } : { ...CENTER };
    const A = Number.isFinite(o.A) ? o.A : INITIAL_A;
    const B = Number.isFinite(o.B) ? o.B : INITIAL_B;
    const T = finite(o.T) ? { x: o.T.x, y: o.T.y } : ellipseAt(T_ANGLE, center, A, B);
    return { center, A, B, T, flags, moves: 0, explored: false };
  }

  function legalMoves(state) {
    const v = state ? corners(state) : {};
    return [
      ...HANDLES.map((name) => ({ type: "handle", name,
        point: name === "T" ? state && state.T : v[name] })),
      ...FLAGS.map((key) => ({ type: "toggle", key })),
      { type: "reset" },
    ];
  }

  /**
   * Apply one move, returning a fresh position or null if it is not allowed.
   * Dragging a rectangle corner changes A and B exactly as MaintainRect and
   * EllipseUpdated do, then re-projects T as KeepAllOnEllipse does.
   */
  function move(state, m) {
    if (!state || !m) return null;
    let next = { ...state, flags: { ...state.flags } };
    if (m.type === "handle") {
      if (!HANDLES.includes(m.name) || !finite(m.point)) return null;
      if (m.name === "T") {
        const p = projectOnEllipse(m.point, state.center, state.A, state.B);
        if (!p) return null;
        next.T = p;
      } else {
        const dx = state.center.x - m.point.x;
        const dy = state.center.y - m.point.y;
        // The four branches of CTKEllipse.MaintainRect, reduced to A and B.
        if (m.name === "V0") { next.A = dx; next.B = -dy; }
        else if (m.name === "V1") { next.A = -dx; next.B = -dy; }
        else if (m.name === "V2") { next.A = -dx; next.B = dy; }
        else { next.A = dx; next.B = dy; }
        if (!next.A || !next.B) return null;
        // The applet pushes every point on the ellipse onto the new one.
        const p = projectOnEllipse(state.T, state.center, next.A, next.B);
        if (!p) return null;
        next.T = p;
      }
    } else if (m.type === "toggle") {
      if (!FLAGS.includes(m.key)) return null;
      next.flags[m.key] = m.value === undefined ? !state.flags[m.key] : !!m.value;
    } else if (m.type === "reset") {
      // The applet has no reset button; this keeps the checkbox choices and
      // restores its opening rectangle and T, like the other illustrated ports.
      next = { ...start({ ...state.flags }), moves: state.moves };
    } else return null;
    next.moves = (state.moves || 0) + 1;
    next.explored = true;
    return next;
  }

  /** A picture has no winner: it counts as explored after the first change. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, APPLET_HEIGHT, PANEL_HEIGHT, CENTER, INITIAL_A, INITIAL_B,
    T_ANGLE, HANDLES, FLAGS, SHOW_ONE, SHOW_NONE, LEVEL_KS, LEVEL_STEP,
    TANGENT_RADIUS, TANGENT_EPS,
    dist, finite, mid, roundInt, ellipseAt, corners, projectOnEllipse,
    tangentAt, reflectInLine, footOnLine, foci, levelCurves, geometry,
    start, legalMoves, move, result,
  };
})();
