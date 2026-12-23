"use strict";

/*
 * NapFromProp: the logic behind Bogomolny's "Napoleon's Propeller".
 *
 * Three points P0, P1, P2 sit on a circle around a centre O. Turn each Pi
 * about O through 60 degrees to get Bi. Then O, Pi, Bi is an equilateral
 * triangle (the three blades of a propeller), and the triangle B0 B1 B2 is an
 * equal copy of P0 P1 P2, turned through 60 degrees. The surprise: join each
 * Bi to the next point P(i+1) and take the midpoint; those three midpoints
 * always form an equilateral triangle, wherever the Pi are dragged. Seen with
 * the centre O at the centroid of a triangle, this is Napoleon's theorem.
 *
 * The idea the code relies on: with j the 120 degree turn and d the 60 degree
 * turn, the midpoints are Mi = (d*Pi + P(i+1))/2, and M0 + j^2 M1 + j M2 = 0
 * because d*j = -1. A triangle is equilateral exactly when such a sum is 0.
 *
 * This file is the logic and nothing else: no document, no window. It
 * defines the one global NapFromPropCore (a `var`, so it is also a property of
 * window in a browser). Functions take plain data and return new objects.
 * Screen coordinates: x to the right, y down, as in the applet.
 */
var NapFromPropCore = (function () {
  const W = 400;
  const H = 250;                       // the applet asks for 400 x 250
  const CENTRE = { x: W / 2, y: H / 2 };
  const RADIUS = Math.min(W, H) / 3;   // DoubCircle radius in init()
  const N = 3;                         // the applet's N never changes
  const ANGLE = N === 3 ? Math.PI / 3 : Math.PI / 2; // ComputeTriangle (the 90 degree branch is dead code)

  /** GeoSDoub.Rotate(centre, p, theta, dir): turn p about the centre. */
  function rotate(o, p, theta, dir) {
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    return {
      x: o.x + c * (p.x - o.x) - dir * s * (p.y - o.y),
      y: o.y + dir * s * (p.x - o.x) + c * (p.y - o.y),
    };
  }

  /** Three points at random places on the circle (init() of the applet). */
  function start(rand) {
    const r = typeof rand === "function" ? rand : Math.random;
    const P = [];
    for (let i = 0; i < N; i++) {
      const t = 2 * Math.PI * r();
      P.push({ x: CENTRE.x + RADIUS * Math.sin(t), y: CENTRE.y - RADIUS * Math.cos(t) });
    }
    return { P, three: true, two: false };
  }

  /** The turned points Bi and the midpoints Mi of Bi and P(i+1). */
  function compute(state) {
    const B = state.P.map((p) => rotate(CENTRE, p, ANGLE, 1));
    const M = B.map((b, i) => {
      const q = state.P[(i + 1) % N];
      return { x: (b.x + q.x) / 2, y: (b.y + q.y) / 2 };
    });
    return { B, M };
  }

  /** What the applet's Draw() puts on screen for the two options. */
  function layers(state) {
    const show = state.three || state.two;
    return {
      fills: state.three && !state.two,   // dark green blades only when "Two" is off
      blades: state.three,                // outlines of O, Pi, Bi
      bTriangle: state.two,               // orange B0 B1 B2
      pTriangle: state.two,               // red P0 P1 P2
      mids: show,                         // blue midpoint triangle
    };
  }

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  /** Side lengths of a triangle, and whether it is equilateral (to 1e-9). */
  function sides(t) {
    const s = [dist(t[0], t[1]), dist(t[1], t[2]), dist(t[2], t[0])];
    const big = Math.max(s[0], s[1], s[2]);
    const small = Math.min(s[0], s[1], s[2]);
    return { s, equilateral: big - small <= 1e-9 * Math.max(1, big), degenerate: big < 1e-9 };
  }

  function measurements(state) {
    const c = compute(state);
    return Object.assign({ B: c.B, M: c.M }, { mid: sides(c.M), p: sides(state.P), b: sides(c.B) });
  }

  function withPoint(state, i, p) {
    const P = state.P.map((q, k) => (k === i ? { x: p.x, y: p.y } : { x: q.x, y: q.y }));
    return { P, three: state.three, two: state.two };
  }

  function withOption(state, name, on) {
    const next = { P: state.P.map((q) => ({ x: q.x, y: q.y })), three: state.three, two: state.two };
    next[name] = Boolean(on);
    return next;
  }

  return { W, H, CENTRE, RADIUS, N, ANGLE, rotate, start, compute, layers, sides, measurements, withPoint, withOption };
})();
