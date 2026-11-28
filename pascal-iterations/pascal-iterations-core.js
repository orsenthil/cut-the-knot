"use strict";

/*
 * Pascal Iterations, from Alexander Bogomolny's Java applet PascalIterations
 * (cut-the-knot.org/Curriculum/Geometry/PascalIterations.shtml; the live page
 * still embeds the applet, twice, with Show=0 and Show=1).
 *
 * Start with a point A on a circle. Repeatedly take the other intersection of
 * the circle with the line through the current point and, in turn, P, Q, R, P,
 * Q, R. The six new points are B', C, A', B, C' and X. The page asks when X
 * comes back to A: exactly when P, Q and R lie on one straight line (Pascal's
 * theorem gives one direction; the page proves the converse).
 *
 * The bytecode's Compute() calls Reset(), six OneIterate() calls, and declares
 * Finished when the distance from PP[0] to PP[6] is under 2 pixels. OneIterate()
 * chooses index (PP.size()+2)%3 of [P,Q,R], intersects that line with Circle,
 * and Other() returns intersections[1] when intersections[0] is within 1 pixel
 * of the current point. Those two thresholds and the order of the six steps
 * are kept here. Only X is restricted to the circle; P, Q and R may be dragged
 * anywhere, and start on a smaller circle centred at (W/2.1, H/2.3).
 *
 * No DOM, no storage: positions are plain data and this file defines exactly
 * one global, PascalIterationsCore.
 */

const PascalIterationsCore = (() => {
  const WIDTH = 600;
  const HEIGHT = 550;
  // init(): Circle = DoubCircle(W/2, H/2, min(W,H)/3), with integer division
  // for the centre and a double for the radius.
  const CENTER = { x: Math.floor(WIDTH / 2), y: Math.floor(HEIGHT / 2) };
  const RADIUS = Math.min(WIDTH, HEIGHT) / 3;
  const P_CENTER = { x: WIDTH / 2.1, y: HEIGHT / 2.3 };
  const P_RADIUS = RADIUS / 2;
  const OPEN_ANGLES = [1.0471975511965976, 2.443460952792061, 5.235987755982988];
  // The applet uses Math.random() for the starting A. A fixed angle makes the
  // page (and the logic test) repeatable; every A can still be reached by drag.
  const OPEN_A_ANGLE = 1.05;
  const HANDLES = ["P", "Q", "R", "X"];
  const NAMES = ["A", "B'", "C", "A'", "B", "C'", "X"];
  const OTHER_EPS = 1;      // Other(): I[0] closer than 1 px means take I[1]
  const COINCIDE_EPS = 2;   // Compute(): finished when dist(A, X) < 2 px
  const MARGIN = 6;

  const copy = (p) => ({ x: p.x, y: p.y });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const pointOnCircle = (c, r, angle) => ({ x: c.x + r * Math.cos(angle), y: c.y + r * Math.sin(angle) });

  /** Handle moves stay on the board; X stays on the circle, as in the applet. */
  function clampPoint(p, name) {
    if (!finite(p)) return null;
    if (name === "X") {
      const dx = p.x - CENTER.x, dy = p.y - CENTER.y;
      const d = Math.hypot(dx, dy);
      if (d < 1e-12) return pointOnCircle(CENTER, RADIUS, 0);
      return {
        x: CENTER.x + (dx / d) * RADIUS,
        y: CENTER.y + (dy / d) * RADIUS,
      };
    }
    return {
      x: clamp(p.x, MARGIN, WIDTH - MARGIN),
      y: clamp(p.y, MARGIN, HEIGHT - MARGIN),
    };
  }

  /** A position from explicit points, without snapping them: used by the test. */
  function fromPoints(o) {
    const opt = o || {};
    return {
      center: copy(opt.center || CENTER),
      radius: Number.isFinite(opt.radius) ? opt.radius : RADIUS,
      P: copy(opt.P || { x: 0, y: 0 }),
      Q: copy(opt.Q || { x: 1, y: 0 }),
      R: copy(opt.R || { x: 0, y: 1 }),
      X: copy(opt.X || pointOnCircle(opt.center || CENTER, opt.radius || RADIUS, 0)),
      angle: Number.isFinite(opt.angle) ? opt.angle : OPEN_A_ANGLE,
      showNames: opt.showNames === undefined ? true : !!opt.showNames,
      explored: !!opt.explored,
    };
  }

  /** The picture the applet opens with. */
  function start(options) {
    const o = options || {};
    const P = pointOnCircle(P_CENTER, P_RADIUS, OPEN_ANGLES[0]);
    const Q = pointOnCircle(P_CENTER, P_RADIUS, OPEN_ANGLES[1]);
    const R = pointOnCircle(P_CENTER, P_RADIUS, OPEN_ANGLES[2]);
    const angle = Number.isFinite(o.angle) ? o.angle : OPEN_A_ANGLE;
    return fromPoints({ P, Q, R, X: pointOnCircle(CENTER, RADIUS, angle),
      angle, showNames: o.showNames });
  }

  /**
   * Intersections of the line through Y and S with the circle, in the order
   * GeoSDoub.Intersect() uses: the root with minus sqrt first. A nearly tangent
   * or degenerate line returns the current point twice.
   */
  function intersections(s, Y, S) {
    const dx = S.x - Y.x, dy = S.y - Y.y;
    const fx = Y.x - s.center.x, fy = Y.y - s.center.y;
    const a = dx * dx + dy * dy;
    if (!Number.isFinite(a) || a < 1e-20) return [copy(Y), copy(Y)];
    const b = fx * dx + fy * dy;
    const c = fx * fx + fy * fy - s.radius * s.radius;
    const disc = Math.max(0, b * b - a * c);
    const root = Math.sqrt(disc);
    const t1 = (-b - root) / a, t2 = (-b + root) / a;
    return [
      { x: Y.x + t1 * dx, y: Y.y + t1 * dy },
      { x: Y.x + t2 * dx, y: Y.y + t2 * dy },
    ];
  }

  /** Other(I, Y) from the bytecode, including its one-pixel mistake. */
  function other(I, Y) {
    return dist(I[0], Y) < OTHER_EPS ? I[1] : I[0];
  }

  /** Six OneIterate() calls from Reset(): A, B', C, A', B, C', X. */
  function chain(s) {
    const steps = [s.P, s.Q, s.R];
    const points = [copy(s.X)];
    let Y = points[0];
    for (let k = 0; k < 6; k++) {
      const S = steps[(points.length + 2) % 3];
      Y = other(intersections(s, Y, S), Y);
      points.push(Y);
    }
    return points;
  }

  /** Signed double area of PQR: zero exactly on one line. */
  function cross(P, Q, R) {
    return (Q.x - P.x) * (R.y - P.y) - (Q.y - P.y) * (R.x - P.x);
  }

  function collinear(s) {
    const scale = Math.max(1, dist(s.P, s.Q) * dist(s.P, s.R));
    return Math.abs(cross(s.P, s.Q, s.R)) < 1e-9 * scale;
  }

  function coincide(a, b) {
    return dist(a, b) < COINCIDE_EPS;
  }

  /** Everything one redraw needs: the seven points and the applet's Finished. */
  function compute(s) {
    const points = chain(s);
    return {
      points,
      finished: coincide(points[0], points[6]),
      collinear: collinear(s),
      cross: cross(s.P, s.Q, s.R),
    };
  }

  function legalMoves() {
    return { handles: HANDLES.slice(), toggles: ["showNames"] };
  }

  /** A move returns a new position, or null when it is not allowed. */
  function move(s, m) {
    if (!s || !m) return null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name)) return null;
      const p = clampPoint(m.point, m.name);
      if (!p) return null;
      return fromPoints(Object.assign({}, s, { [m.name]: p, explored: true }));
    }
    if (m.type === "showNames") {
      const on = !!m.value;
      if (on === s.showNames) return s;
      return fromPoints(Object.assign({}, s, { showNames: on, explored: true }));
    }
    if (m.type === "reset") {
      // Reset is an addition: the applet has no button, only draggable points.
      return start({ angle: s.angle, showNames: s.showNames });
    }
    return null;
  }

  /** An illustration is finished once explored; there is no winner or loser. */
  function result(s) {
    return s && s.explored ? "done" : null;
  }

  function describe(s) {
    const out = compute(s);
    if (out.finished) {
      return "X has come back to A. P, Q and R lie on one straight line; try moving just one of them.";
    }
    if (!s.explored) {
      return "Drag A, P, Q or R. The six chords follow A, B', C, A', B, C', and end at X.";
    }
    return `X is ${dist(out.points[0], out.points[6]).toFixed(1)} units from A. Bring P, Q and R onto one straight line to bring X back to A.`;
  }

  return {
    WIDTH, HEIGHT, CENTER, RADIUS, P_CENTER, P_RADIUS, OPEN_ANGLES, OPEN_A_ANGLE,
    HANDLES, NAMES, OTHER_EPS, COINCIDE_EPS, MARGIN,
    copy, dist, clamp, finite, pointOnCircle, clampPoint, fromPoints, start,
    intersections, other, chain, cross, collinear, coincide, compute,
    legalMoves, move, result, describe,
  };
})();
