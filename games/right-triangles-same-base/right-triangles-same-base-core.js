"use strict";

/*
 * Right Triangles on the Same Base: Alexander Bogomolny's RightTrianglesSameBase
 * applet, from the cut-the-knot page "Two Triangles With Common Base and
 * Altitude".
 *
 * Four handles glide on the whole circle with diameter AB. Each stands for the
 * point of the upper semicircle that is the handle itself, or its mirror image
 * in AB when the handle is below: C, D, U, V. Lines AD and BC meet at E, lines
 * AV and BU at E'; F and F' are the feet of the perpendiculars from them to AB.
 * With t = tan(angle / 2), the angle measured from B, the foot of E sits at
 * (1 - tC tD) / (1 + tC tD) radii from the centre. So F = F' exactly when
 * tC tD = tU tV, and then Pascal's theorem on the hexagon ADUBCV puts the
 * crossing X of DU and CV on the same perpendicular.
 *
 * The board is the applet's own 500 x 368 canvas, because two of its rules are
 * measured in its pixels: lines count as not crossing when the cross product of
 * their directions is below 1, and the feet count as one ("Fit") when they are
 * less than half a pixel apart.
 *
 * No document, no window, no storage. A position is plain data.
 */
const RightTrianglesSameBaseCore = (() => {
  const WIDTH = 500, HEIGHT = 368;      // the applet's canvas
  const CX = 250, CY = 276, RADIUS = 122; // w/2, 3h/4, min(w, h)/3
  const A = Object.freeze({ x: CX - RADIUS, y: CY });
  const B = Object.freeze({ x: CX + RADIUS, y: CY });
  const CIRCLE = Object.freeze({ x: CX, y: CY, r: RADIUS });
  const FIT_TOL = 0.5;  // Fit: Dist(F, F') < 0.5
  const MIN_DET = 1;    // GeoSDoub.Intersect: |determinant| < 1 gives NaN
  const NAMES = Object.freeze(["C", "D", "U", "V"]);

  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const copy = (p) => ({ x: p.x, y: p.y });

  /** The point of the circle at `angle` radians, counterclockwise from B. */
  function pointAt(angle) {
    return { x: CX + RADIUS * Math.cos(angle), y: CY - RADIUS * Math.sin(angle) };
  }

  /** The angle, 0 to PI, of the upper semicircle point a handle stands for. */
  function upperAngle(p) {
    return Math.atan2(Math.abs(p.y - CY), p.x - CX);
  }

  /** A dragged handle goes back to the circle along the radius through it. */
  function glide(p) {
    if (!finite(p)) return null;
    const d = dist(p, CIRCLE);
    if (!(d > 1e-9)) return null;
    return { x: CX + (p.x - CX) * RADIUS / d, y: CY + (p.y - CY) * RADIUS / d };
  }

  /** Mirror a point in the line AB. */
  function reflect(p) {
    return { x: p.x, y: 2 * CY - p.y };
  }

  /** The crossing of the lines ab and cd, or null (the applet's NaN). */
  function intersect(a, b, c, d) {
    const dy1 = a.y - b.y, dx1 = b.x - a.x, k1 = a.x * b.y - a.y * b.x;
    const dy2 = c.y - d.y, dx2 = d.x - c.x, k2 = c.x * d.y - c.y * d.x;
    const det = dy1 * dx2 - dy2 * dx1;
    if (!(Math.abs(det) >= MIN_DET)) return null;
    return { x: (dx1 * k2 - dx2 * k1) / det, y: (k1 * dy2 - k2 * dy1) / det };
  }

  /** The foot of the perpendicular from p to the line ab (GeoSDoub.NearestPoint). */
  function foot(p, a, b) {
    if ((p.x - a.x) ** 2 + (p.y - a.y) ** 2 < 0.1) return copy(p);
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /** The point of the upper semicircle straight above p (a point of AB). */
  function upOnCircle(p) {
    const d = dist(p, CIRCLE);
    return { x: p.x, y: p.y - Math.sqrt(Math.max(0, RADIUS * RADIUS - d * d)) };
  }

  const between = (p, a, b) => (p.x - a.x) * (p.x - b.x) + (p.y - a.y) * (p.y - b.y) <= 0;

  /** The applet's DrawLine: the longest stretch of three points on one line. */
  function span(a, b, c) {
    if (between(b, a, c)) return [a, c];
    if (between(c, a, b)) return [a, b];
    return [b, c];
  }

  /* init(): four random points, drawn in the order D, C, V, U. */
  function start(options) {
    const o = options || {};
    const random = o.rng || Math.random;
    const d = Math.PI / 4 * (1 + random() / 2);
    const c = 3 * Math.PI / 4 + random() * Math.PI / 8;
    const v = Math.PI / 4 * (1 - random() / 2);
    const u = 3 * Math.PI / 4 - random() * Math.PI / 8;
    const points = { Cm: pointAt(c), Dm: pointAt(d), Um: pointAt(u), Vm: pointAt(v) };
    return Object.assign(points, {
      opening: { Cm: copy(points.Cm), Dm: copy(points.Dm), Um: copy(points.Um), Vm: copy(points.Vm) },
      showNames: o.showNames !== false,
      moves: 0,
      explored: false,
    });
  }

  /** One pair: first joins B, second joins A. E, its foot F, and G above F. */
  function pair(first, second) {
    const E = intersect(A, second, B, first);
    if (!E) return { E: null, F: null, G: null };
    const F = foot(E, A, B);
    return { E, F, G: upOnCircle(F) };
  }

  /** The applet's Compute(). Anything the lines do not define is null. */
  function compute(state) {
    if (!state || !NAMES.every((n) => finite(state[n + "m"]))) return null;
    const out = { A, B, CIRCLE };
    for (const n of NAMES) {
      const handle = state[n + "m"], mirror = reflect(handle);
      const below = !(mirror.y > handle.y);
      out[n] = below ? mirror : copy(handle);
      out["swap" + n] = below;
    }
    const first = pair(out.C, out.D), second = pair(out.U, out.V);
    const fit = !!(first.F && second.F && dist(first.F, second.F) < FIT_TOL);
    return Object.assign(out, {
      Ecd: first.E, Fcd: first.F, Gcd: first.G,
      Euv: second.E, Fuv: second.F, Guv: second.G,
      fit,
      X: fit ? intersect(out.C, out.V, out.D, out.U) : null,
    });
  }

  function changed(state, patch) {
    return Object.assign({}, state, patch, { moves: state.moves + 1, explored: true });
  }

  /**
   * Added by this port (the applet has only dragging): move V so that the second
   * pair gets the same foot, using tU tV = tC tD. V's handle stays on the side
   * of AB it was on. Null when one of the pairs would have no crossing.
   */
  function matchFeet(state) {
    const g = compute(state);
    if (!g || !g.Fcd) return null;
    const product = Math.tan(upperAngle(state.Cm) / 2) * Math.tan(upperAngle(state.Dm) / 2);
    const tU = Math.tan(upperAngle(state.Um) / 2);
    const angle = 2 * Math.atan(product / tU);
    if (!Number.isFinite(angle)) return null;
    const upper = pointAt(angle);
    const next = changed(state, { Vm: state.Vm.y > CY ? reflect(upper) : upper });
    return compute(next).fit ? next : null;
  }

  /** The position after a move, or null when the move is not possible. */
  function move(state, m) {
    if (!state || !m) return null;
    if (m.type === "point") {
      const p = NAMES.indexOf(m.name) < 0 ? null : glide(m.point);
      return p ? changed(state, { [m.name + "m"]: p }) : null;
    }
    if (m.type === "names") {
      return typeof m.value === "boolean" ? changed(state, { showNames: m.value }) : null;
    }
    if (m.type === "match") return matchFeet(state);
    if (m.type === "reset") {
      const patch = {};
      for (const n of NAMES) patch[n + "m"] = copy(state.opening[n + "m"]);
      return changed(state, patch);
    }
    return null;
  }

  /** A demo: "done" once the player has brought the picture to a crossing X. */
  function result(state) {
    const g = state && state.explored ? compute(state) : null;
    return g && g.X ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, CX, CY, RADIUS, A, B, CIRCLE, FIT_TOL, MIN_DET, NAMES,
    finite, dist, pointAt, upperAngle, glide, reflect, intersect, foot, upOnCircle,
    span, start, compute, matchFeet, move, result,
  };
})();
