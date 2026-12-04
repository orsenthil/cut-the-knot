"use strict";

/*
 * Secant, Tangents and Orthogonality, from Alexander Bogomolny's applet
 * SecantAndTangents2.
 *
 * Three draggable points A, B, C fix a circle with centre O. The tangent at A
 * meets the secant BC at P, and the tangents at B and C meet at X. The line AX
 * is then perpendicular to the line OP. The idea behind it: A is the pole of
 * the tangent at A and X is the pole of BC, so by La Hire's theorem both lie on
 * the polar of P, and a polar is perpendicular to the line from O.
 *
 * The arithmetic follows the applet (CTKGeometry's GeoSDoub), including its
 * rule that two lines whose direction cross product is under 1 do not meet.
 * Where the applet would then compute with "not a number" and draw nothing
 * sensible, this core returns null.
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, SecantAndTangents2Core. The position is plain data;
 * functions take a position and return a new one.
 */
const SecantAndTangents2Core = (() => {
  const VIEW = Object.freeze({ width: 500, height: 450 }); // the page's applet size
  const NAMES = Object.freeze(["A", "B", "C"]);
  const ANGLES = Object.freeze({ A: 0.4, B: 1.2, C: 2.9 }); // radians, as in init()
  const MARK = 10; // new RightAngle(10)

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y);

  /** The applet's opening picture on a canvas of the given size. */
  function start(options) {
    const o = options || {};
    const width = o.width || VIEW.width;
    const height = o.height || VIEW.height;
    const cx = width / 3;
    const cy = height / 2 + 20;
    const r = Math.floor(Math.min(width, height) / 5); // integer division
    const at = (a) => ({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
    return { A: at(ANGLES.A), B: at(ANGLES.B), C: at(ANGLES.C), showNames: false, showHint: false };
  }

  /** The position with A, B or C moved, kept on the board; the same one if refused. */
  function move(state, name, p) {
    if (NAMES.indexOf(name) < 0 || !finite(p)) return state;
    const keep = (v, hi) => Math.max(0, Math.min(hi, v));
    return Object.assign({}, state, { [name]: { x: keep(p.x, VIEW.width), y: keep(p.y, VIEW.height) } });
  }

  /** The two checkboxes: "showNames" and "showHint". */
  function setOption(state, key, on) {
    if (key !== "showNames" && key !== "showHint") return state;
    return Object.assign({}, state, { [key]: Boolean(on) });
  }

  /** Line ab meets line cd, or null when the cross product is under 1. */
  function intersect(a, b, c, d) {
    const ux = b.x - a.x, uy = b.y - a.y, vx = d.x - c.x, vy = d.y - c.y;
    const cross = ux * vy - uy * vx;
    if (!(Math.abs(cross) >= 1)) return null;
    const t = ((c.x - a.x) * vy - (c.y - a.y) * vx) / cross;
    return { x: a.x + ux * t, y: a.y + uy * t };
  }

  /** The circle through three points, or null when they are (nearly) in line. */
  function circleThrough(a, b, c) {
    const bisector = (p, q) => {
      const m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
      return [m, { x: m.x + (q.y - p.y), y: m.y - (q.x - p.x) }];
    };
    const [m, n] = bisector(a, b);
    const [s, t] = bisector(b, c);
    const o = intersect(m, n, s, t);
    if (!o) return null;
    return { x: o.x, y: o.y, r: (dist(o, a) + dist(o, b) + dist(o, c)) / 3 };
  }

  /** Two points of the tangent at the point p of a circle centred at o. */
  function tangentAt(o, p) {
    return [p, { x: p.x - (p.y - o.y), y: p.y + (p.x - o.x) }];
  }

  /** The angle between two lines, in degrees, from 0 to 90. */
  function lineAngle(a, b, c, d) {
    const ux = b.x - a.x, uy = b.y - a.y, vx = d.x - c.x, vy = d.y - c.y;
    return Math.atan2(Math.abs(ux * vy - uy * vx), Math.abs(ux * vx + uy * vy)) * 180 / Math.PI;
  }

  /**
   * Everything the picture shows. `shape` is "ok", "line" (no circle),
   * "no-p" (tangent at A parallel to BC), "no-x" (BC is a diameter) or
   * "neither" (both at once). Missing points and lines are null.
   */
  function geometry(state) {
    const { A, B, C } = state;
    const out = {
      shape: "line", circle: null, tangentA: null, tangentB: null, tangentC: null,
      BC: null, X: null, P: null, OP: null, AX: null, D: null, angle: null,
    };
    const circle = circleThrough(A, B, C);
    if (!circle) return out;
    const O = { x: circle.x, y: circle.y };
    out.circle = circle;
    out.tangentA = tangentAt(O, A);
    out.tangentB = tangentAt(O, B);
    out.tangentC = tangentAt(O, C);
    out.BC = [B, C];
    out.X = intersect(out.tangentB[0], out.tangentB[1], out.tangentC[0], out.tangentC[1]);
    out.P = intersect(out.tangentA[0], out.tangentA[1], B, C);
    out.OP = out.P ? [O, out.P] : null;
    out.AX = out.X ? [A, out.X] : null;
    if (out.P && out.X) {
      out.D = intersect(O, out.P, A, out.X);
      out.angle = lineAngle(O, out.P, A, out.X);
    }
    out.shape = out.P ? (out.X ? "ok" : "no-x") : (out.X ? "no-p" : "neither");
    return out;
  }

  /** One right-angle mark at v between the directions to p and q, or null. */
  function mark(v, p, q) {
    const dq = dist(v, q), dp = dist(v, p);
    if (dq < 2 || dp < 2) return null;
    const u = { x: (p.x - v.x) * MARK / dp, y: (p.y - v.y) * MARK / dp };
    const w = { x: (q.x - v.x) * MARK / dq, y: (q.y - v.y) * MARK / dq };
    const corner = { x: v.x + u.x + w.x, y: v.y + u.y + w.y };
    return [{ x: v.x + w.x, y: v.y + w.y }, corner, { x: v.x + u.x, y: v.y + u.y }];
  }

  /** The applet's hint: the four right-angle marks around D. */
  function hintMarks(g) {
    if (!g.D) return [];
    const O = { x: g.circle.x, y: g.circle.y };
    const A = g.AX[0];
    return [[O, g.X], [g.X, g.P], [g.P, A], [A, O]]
      .map(([p, q]) => mark(g.D, p, q))
      .filter(Boolean);
  }

  /** A demonstration has no result. */
  function result() {
    return null;
  }

  /**
   * The line under the picture (the applet itself says nothing). Something is
   * also left out when it is only nearly impossible (the cross product under
   * 1), so none of these sentences claims more than that.
   */
  function status(g) {
    if (g.shape === "line") {
      return "The three blue points are in a straight line, or very nearly (or two of them nearly coincide), so no circle is drawn.";
    }
    const close = g.BC && dist(g.BC[0], g.BC[1]) < g.circle.r;
    if (g.shape === "no-p") return "The tangent at A is parallel to line BC, or too nearly so to cross it here, so there is no point P.";
    if (g.shape === "no-x") {
      return (close ? "B and C are so close together that their tangents run almost as one"
        : "BC is a diameter, or very nearly, so the tangents at B and C do not meet") + ": there is no point X.";
    }
    if (g.shape === "neither") {
      return (close ? "B and C are so close together that their tangents run almost as one"
        : "BC is a diameter, or very nearly, and the tangent at A runs along the same way") + ": there is no P and no X.";
    }
    const off = ["P", "X"].filter((n) => g[n].x < 0 || g[n].x > VIEW.width || g[n].y < 0 || g[n].y > VIEW.height);
    const where = off.length ? " " + off.join(" and ") + (off.length > 1 ? " are" : " is") + " outside the picture." : "";
    return "Line AX crosses line OP at " + g.angle.toFixed(1) + "°." + where;
  }

  return { VIEW, NAMES, start, move, setOption, intersect, circleThrough, tangentAt, lineAngle, geometry, mark, hintMarks, result, status };
})();
