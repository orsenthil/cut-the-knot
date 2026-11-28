"use strict";

/*
 * Parabola Mirror — the geometry of Alexander Bogomolny's applet
 * ParabolaMirror (cut-the-knot.org/Curriculum/Geometry/ParabolicMirror.shtml,
 * "Parabolic Mirror, Illustration"). The manifest's other address,
 * .../ParabolaMirror.shtml ("Theory"), now shows a GeoGebra model instead of
 * the Java applet; the illustration page still embeds CODE="ParabolicMirror".
 *
 * The applet has no game and no computer player. Its canvas holds a parabola
 * with A = 50, vertex at (WIDTH/2, HEIGHT - A - Dh), focus A above the vertex
 * and directrix A below it. A scrollbar sets an integer t in [-250, 260]; the
 * point P = (WIDTH/2 + t, HEIGHT - A - Parabola(t) - Dh) rides the curve, a
 * tangent is drawn through P with slope t/(2A), and red rays join the focus to
 * P and P to the top of the canvas. Coloured arcs show that the tangent splits
 * the angle between the ray from the focus and the perpendicular to the
 * directrix. The two checkboxes show the axes and the tangent. P and PT are
 * MoveablePoint objects, but the canvas registers no mouse listener: only the
 * slider and the two checkboxes actually change the picture.
 *
 * This file is logic only: no document, no window, no storage. Its position
 * is plain data, so the page and the tutor can share it. The arithmetic below
 * keeps the applet's Java integer division and its GeoSDoub angle routines,
 * including the degenerate t = 0 case where the tangent meets the axis at P.
 */

const ParabolaMirrorCore = (() => {
  // ParabolaMirrorCanvas constructor and ParabolaMirrorPanel's Scrollbar.
  const WIDTH = 450;          // the applet's HTML WIDTH
  const HEIGHT = 360;         // the applet's HTML HEIGHT
  const N = 5;                // canvas field, unused by the drawing
  const A = 50;               // focal length in board units
  const Dt = 2;               // drawing step along the curve
  const Dh = 10;              // directrix offset from the canvas bottom
  const T_MIN = -250;         // Scrollbar(0, 120, 10, -250, 260)
  const T_MAX = 260;
  const T_PAGE = 10;
  const T_START = 120;
  const TANGENT_RUN = 50;     // DrawTangent's horizontal run in pixels
  const PI = Math.PI;
  const CENTER_X = WIDTH / 2;                 // 225
  const DIRECTRIX_Y = HEIGHT - Dh;            // 350
  const VERTEX_Y = HEIGHT - A - Dh;           // 300
  const FOCUS = { x: CENTER_X, y: HEIGHT - 2 * A - Dh }; // (225, 250)
  // DrawParabola: min(WIDTH/2, round(sqrt(4*A*(HEIGHT-A))) + 1).
  const CURVE_LIMIT = Math.min(WIDTH / 2,
    Math.round(Math.sqrt(4 * A * (HEIGHT - A))) + 1);
  const ARC_RADII = [20, 25, 30, 35];         // DrawArc's four radii

  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const javaDiv = (a, b) => Math.trunc(a / b); // Java int division truncates to zero

  /** ParabolaMirrorCanvas.Parabola(t): t*t / 4 / A, integer at every step. */
  function parabola(t) {
    return javaDiv(javaDiv(t * t, 4), A);
  }

  /** ParabolaMirrorCanvas.Compute(h, t): h - A - Parabola(t) - Dh. */
  function computeY(h, t) {
    return h - A - parabola(t) - Dh;
  }

  /** ComputeP(t): the point P on the rasterised parabola. */
  function point(t) {
    return { x: CENTER_X + t, y: computeY(HEIGHT, t) };
  }

  /** The same point on the exact parabola, used to check the page's claim. */
  function pointReal(t) {
    return { x: CENTER_X + t, y: VERTEX_Y - (t * t) / (4 * A) };
  }

  /** DrawTangent's second end: PT = P + (50, -50 * (t/A)/2). */
  function tangentEnd(t) {
    const p = point(t);
    const slope = (t / A) / 2; // the bytecode divides by A, then by 2, in doubles
    return { x: p.x + TANGENT_RUN, y: p.y - TANGENT_RUN * slope };
  }

  /** DrawAngles' point on the directrix: the reflection of the focus. */
  function foot(t) {
    return { x: CENTER_X + t, y: DIRECTRIX_Y };
  }

  /** DrawAngles' point where the tangent cuts the axis: (WIDTH/2 + t/2, vertex). */
  function axisCross(t) {
    return { x: CENTER_X + t / 2, y: VERTEX_Y };
  }

  const sqDist = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  const dist = (a, b) => Math.sqrt(sqDist(a, b));

  /** GeoSDoub.FindOrientation(a,b,c): sign of the triangle's area. */
  function findOrientation(a, b, c) {
    const v = c.x * (a.y - b.y) + c.y * (b.x - a.x) + (a.x * b.y - b.x * a.y);
    return v > 0 ? 1 : -1;
  }

  /** GeoSDoub.ComputeAngle(a,b,c): the cosine-rule angle at a, in radians. */
  function computeAngle(a, b, c) {
    const numerator = (sqDist(a, b) + sqDist(a, c) - sqDist(b, c)) / 2;
    return Math.acos(numerator / (dist(a, b) * dist(a, c)));
  }

  /** GeoSDoub.ComputeSignedAngle(a,b,c), including its near-straight guard. */
  function computeSignedAngle(a, b, c) {
    const numerator = (sqDist(a, b) + sqDist(a, c) - sqDist(b, c)) / 2;
    const cosine = numerator / (dist(a, b) * dist(a, c));
    const orientation = findOrientation(a, b, c);
    const angle = Math.acos(cosine);
    const d = { x: b.x - a.x, y: b.y - a.y };
    if (angle > 0.99 && d.x * d.x + d.y * d.y < 0) return PI; // bytecode's guard
    return orientation === 1 ? angle : -angle;
  }

  /** GeoSDoub.Rotate(p, c, angle, direction): direction is +/-1. */
  function rotate(p, c, angle, direction) {
    const co = Math.cos(angle), si = Math.sin(angle), dir = direction || 1;
    return {
      x: p.x * co - dir * (p.y - c.y) * si + c.x * (1 - co),
      y: dir * (p.x - c.x) * si + p.y * co + c.y * (1 - co),
    };
  }

  /**
   * The three arc directions of DrawAngles: towards the directrix foot, the
   * tangent/axis crossing, and the foot turned half a turn about P (the
   * outgoing ray). Each carries the Java drawArc start and sweep in degrees,
   * in the same y-down convention that SVG uses.
   */
  function arcs(t) {
    const p = point(t);
    const f = foot(t), cross = axisCross(t);
    if (t === 0 || !finite(p) || !finite(f) || !finite(cross)) return [];
    const angle = Math.round(computeAngle(p, f, cross) * 180 / PI);
    const rotation = angle * findOrientation(p, f, cross);
    const east = { x: p.x + 200, y: p.y };
    const targets = [
      { name: "down", target: f },
      { name: "tangent", target: cross },
      { name: "up", target: rotate(f, p, PI, 1) },
    ];
    return targets.map(({ name, target }) => {
      const signed = computeSignedAngle(p, east, target);
      return {
        name,
        center: p,
        radii: ARC_RADII.slice(),
        start: -Math.round(signed * 180 / PI),
        sweep: -rotation,
        target,
      };
    });
  }

  /** The polyline DrawParabola draws, left to right in steps of Dt. */
  function curvePoints() {
    const pts = [];
    for (let t = -CURVE_LIMIT; t <= CURVE_LIMIT; t += Dt) pts.push(point(t));
    return pts;
  }

  /* ------------------------------------------------------------- positions */

  function clampT(value) {
    if (!Number.isFinite(value)) return null;
    return Math.min(T_MAX, Math.max(T_MIN, Math.round(value)));
  }

  /** A fresh applet: slider at 120, both checkboxes clear. */
  function start(options) {
    const o = options || {};
    const t = clampT(o.t === undefined ? T_START : o.t);
    return {
      t: t === null ? T_START : t,
      showAxes: o.showAxes === true,
      showTangent: o.showTangent === true,
      moves: 0,
      explored: false,
    };
  }

  function legalMoves(state) {
    return [
      { type: "slider", t: T_MIN },
      { type: "slider", t: T_MAX },
      { type: "slider", t: T_START },
      { type: "point", name: "P", point: point(state.t) },
      { type: "toggle", name: "axes" },
      { type: "toggle", name: "tangent" },
      { type: "reset" },
    ];
  }

  /**
   * Apply one move, or return null if it is not allowed. Dragging P converts
   * its board x back into the slider's integer t; the y of the drag is
   * ignored because the applet only offers the scrollbar.
   */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "slider") {
      const t = clampT(m.t);
      if (t === null) return null;
      next = { ...state, t };
    } else if (m.type === "point") {
      if (m.name !== "P" || !finite(m.point)) return null;
      const t = clampT(m.point.x - CENTER_X);
      if (t === null) return null;
      next = { ...state, t };
    } else if (m.type === "toggle") {
      if (m.name === "axes") {
        next = { ...state, showAxes: m.on === undefined ? !state.showAxes : !!m.on };
      } else if (m.name === "tangent") {
        next = { ...state, showTangent: m.on === undefined ? !state.showTangent : !!m.on };
      }
    } else if (m.type === "reset") {
      next = start();
    }
    if (!next) return null;
    return { ...next, moves: state.moves + 1, explored: true };
  }

  /** An illustration has no winner: it counts as explored after one change. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /** Everything the page needs to draw the current state. */
  function geometry(state) {
    const t = state.t;
    const p = point(t), pt = tangentEnd(t);
    const f = foot(t), cross = axisCross(t);
    const angleRaw = computeAngle(p, f, cross);
    const angleDeg = Number.isFinite(angleRaw)
      ? Math.round(angleRaw * 180 / PI) : null;
    return {
      t,
      focus: FOCUS,
      vertex: { x: CENTER_X, y: VERTEX_Y },
      directrixY: DIRECTRIX_Y,
      axisX: CENTER_X,
      P: p,
      PT: pt,
      foot: f,
      axisCross: cross,
      outgoing: rotate(f, p, PI, 1),
      angleDeg,
      orientation: findOrientation(p, f, cross),
      arcs: arcs(t),
      curve: curvePoints(),
    };
  }

  /** Independent measurements of the page's claims at one t (exact parabola). */
  function focalCheck(t) {
    const p = pointReal(t);
    const toFocus = dist(p, FOCUS);
    const toDirectrix = Math.abs(p.y - DIRECTRIX_Y);
    const tangent = { x: 1, y: -t / (2 * A) };
    const v = { x: FOCUS.x - p.x, y: FOCUS.y - p.y };
    const len2 = tangent.x ** 2 + tangent.y ** 2;
    const dot = v.x * tangent.x + v.y * tangent.y;
    const reflected = {
      x: 2 * (dot / len2) * tangent.x - v.x,
      y: 2 * (dot / len2) * tangent.y - v.y,
    };
    return {
      point: p,
      toFocus,
      toDirectrix,
      focalError: Math.abs(toFocus - toDirectrix),
      reflection: { x: p.x + reflected.x, y: p.y + reflected.y },
    };
  }

  return {
    WIDTH, HEIGHT, N, A, Dt, Dh, T_MIN, T_MAX, T_PAGE, T_START,
    CENTER_X, DIRECTRIX_Y, VERTEX_Y, FOCUS, CURVE_LIMIT, TANGENT_RUN, ARC_RADII,
    finite, javaDiv, parabola, computeY, point, pointReal, tangentEnd, foot, axisCross,
    sqDist, dist, findOrientation, computeAngle, computeSignedAngle, rotate,
    arcs, curvePoints, clampT, start, legalMoves, move, result, geometry, focalCheck,
  };
})();
