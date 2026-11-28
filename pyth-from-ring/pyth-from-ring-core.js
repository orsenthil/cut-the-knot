"use strict";

/*
 * PythFromRing — the geometry behind Alexander Bogomolny's Java applet
 * (cut-the-knot.org/Curriculum/Geometry/PythFromRing.shtml; the live page still
 * embeds the applet).
 *
 * A right triangle with legs a (inner radius) and b (tangent length) turns
 * about its right-angle vertex, which is the common centre of two circles of
 * radii a and c. Its short leg ends on the small circle, its long leg is
 * tangent there, and the far end stays on the big circle, so c^2 = a^2 + b^2.
 * The tangent segment sweeps a red piece of the annulus through the angle S;
 * the applet draws the same sector of a circle of radius b beside it. The
 * swept area is b^2*S/2, exactly the area of a sector of radius b, and the
 * whole ring has area pi*b^2.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * A position is plain data. The three controls are the applet's three integer
 * scrollbars, A (0..205, start 50), B (0..185, start 100) and S in degrees
 * (0..370, start 0). All geometry is transcribed from the bytecode:
 * round(width/3.5) and height/2 for the first centre, the second centre one
 * half-width to the right, round(hypot(A,B)) for the drawn outer circle,
 * CTKGeometryPlus.Perp/Prorate for the tangent, PartOfRing's angle shift
 * atan2(B,A) for the swept ring sector, and fillArc(90,S) for the b-sector.
 * There is no winning or losing: the picture is "done" once explored.
 */

const PythFromRingCore = (() => {
  const WIDTH = 500;
  const HEIGHT = 370;
  const LIMITS = {
    A: { min: 0, max: 205, start: 50, step: 1, shift: 5 },
    B: { min: 0, max: 185, start: 100, step: 1, shift: 5 },
    S: { min: 0, max: 370, start: 0, step: 1, shift: 10 },
  };
  const PARAMS = ["A", "B", "S"];
  // round(width/3.5), height/2, then width/2 further right (the applet's Draw).
  const CENTRE = { x: Math.round(WIDTH / 3.5), y: HEIGHT / 2 };
  const DISK_CENTRE = { x: CENTRE.x + WIDTH / 2, y: CENTRE.y };
  const PI = Math.PI;

  /** Clamp and round to an integer, as a java.awt.Scrollbar reports its value. */
  function clampValue(param, v) {
    const limit = LIMITS[param];
    if (!limit || !Number.isFinite(v)) return null;
    return Math.min(limit.max, Math.max(limit.min, Math.round(v)));
  }

  /** The position a fresh applet shows. */
  function start(options) {
    const o = options || {};
    const s = { moves: 0, explored: false };
    for (const param of PARAMS) {
      const v = clampValue(param, o[param] === undefined ? LIMITS[param].start : o[param]);
      s[param] = v === null ? LIMITS[param].start : v;
    }
    return s;
  }

  /** The moves a player can make: the three scrollbars and the reset. */
  function legalMoves(state) {
    return [
      ...PARAMS.map((param) => ({ type: "set", param, value: state[param] })),
      { type: "reset" },
    ];
  }

  /** The position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    if (m.type === "set") {
      const v = clampValue(m.param, m.value);
      if (v === null) return null;
      return { ...state, [m.param]: v, moves: state.moves + 1, explored: true };
    }
    if (m.type === "reset") {
      // Reset rebuilds the scrollbar values; it does not pretend a play ended.
      return { ...start(), moves: state.moves + 1 };
    }
    return null;
  }

  /** A picture has nothing to win; it counts as explored after one change. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /** Point on a circle about `c` at a screen angle (radians, y grows down). */
  function onCircle(c, r, angle) {
    return { x: c.x + r * Math.cos(angle), y: c.y + r * Math.sin(angle) };
  }

  /**
   * Everything the applet's Draw() puts on screen, in board units.
   * `cDrawn` mirrors its Math.round(Math.sqrt(A*A+B*B)); `cExact` is the true
   * hypotenuse, used by the page's area claims.
   */
  function compute(state) {
    const s = state || start();
    const a = s.A, b = s.B, degrees = s.S;
    const theta = (degrees * PI) / 180;
    const cExact = Math.hypot(a, b);
    const cDrawn = Math.round(cExact);
    const phi = Math.atan2(b, a);          // PartOfRing's AngleShift
    const O = { ...CENTRE };
    const O2 = { ...DISK_CENTRE };

    // p9: the short-leg end on the small circle.
    const T = { x: O.x + a * Math.cos(theta), y: O.y - a * Math.sin(theta) };

    // The bytecode has a separate A == 0 branch; Prorate/Perp give the same
    // point there, and both are kept so the second transcription can compare.
    let U;
    if (a === 0) {
      U = { x: O.x + b * Math.cos(theta + PI / 2), y: O.y - b * Math.sin(theta + PI / 2) };
    } else {
      const perp = { x: T.x + 10 * (T.y - O.y), y: T.y - 10 * (T.x - O.x) };
      const d = Math.hypot(perp.x - T.x, perp.y - T.y);
      U = d < 0.1 ? { ...T } : {
        x: T.x + (b / d) * (perp.x - T.x),
        y: T.y + (b / d) * (perp.y - T.y),
      };
    }

    // The fixed triangle at angle 0 and the moving tangent segment.
    const corner = { x: O.x + a, y: O.y };
    const top = { x: O.x + a, y: O.y - b };
    // Disk sector: fillArc(90, S) ends at theta + PI/2 in screen angle.
    const D = { x: O2.x + b * Math.cos(theta + PI / 2), y: O2.y - b * Math.sin(theta + PI / 2) };

    return {
      a, b, degrees, theta, phi, cExact, cDrawn,
      O, O2, T, U, corner, top, D,
      ringPolygon: ringPolygon(O, a, cDrawn, theta, phi),
      diskPolygon: diskPolygon(O2, b, theta),
    };
  }

  /** PartOfRing's path: outer arc [-phi, -phi-theta], inner arc [-theta, 0]. */
  function ringPolygon(O, ri, ro, theta, phi) {
    const n = Math.max(1, Math.ceil((theta * ro) / 3));
    const outer = [], inner = [];
    for (let i = 0; i <= n; i++) {
      outer.push(onCircle(O, ro, -phi - (i / n) * theta));
      inner.push(onCircle(O, ri, -(i / n) * theta));
    }
    return outer.concat(inner.reverse());
  }

  /** The disk sector the applet fills beside its drawn radius: top to D. */
  function diskPolygon(O, r, theta) {
    const n = Math.max(1, Math.ceil((theta * r) / 3));
    const pts = [{ ...O }];
    for (let i = 0; i <= n; i++) pts.push(onCircle(O, r, -PI / 2 - (i / n) * theta));
    return pts;
  }

  /** The exact area identities the page talks about. */
  function facts(state) {
    const g = compute(state);
    const b2 = g.b * g.b;
    const theta = g.theta;
    return {
      a: g.a, b: g.b, cExact: g.cExact, cDrawn: g.cDrawn,
      ringArea: PI * b2,                     // pi(c^2 - a^2) with exact c
      drawnRingArea: PI * (g.cDrawn * g.cDrawn - g.a * g.a),
      sectorArea: b2 * theta / 2,            // swept area and b-sector area
      fullTurnArea: PI * b2,
      theta, phi: g.phi,
    };
  }

  return {
    WIDTH, HEIGHT, LIMITS, PARAMS, CENTRE, DISK_CENTRE, PI,
    start, legalMoves, move, result, compute, facts,
    ringPolygon, diskPolygon, onCircle, clampValue,
  };
})();
