"use strict";

/*
 * Napoleon from a Reflected Triangle, from Alexander Bogomolny's applet
 * NapFromProp1 (the page for it is not in the archive, so what follows is what
 * the applet's bytecode does).
 *
 * Three red points P0, P1, P2 make a triangle. O is a fixed point (the middle
 * of the board). Reflect each P through O: M_i = 2*O - P_i, a copy of the
 * triangle turned half a turn. Turn each M_i about O by 60 degrees: B_i.
 * Join the midpoints of M0-B1, M1-B2 and M2-B0 (the applet's "joints"): that
 * blue triangle is the thing to look at. It is always a copy of the Napoleon
 * triangle of P0 P1 P2 (the centres of the three equilateral triangles built on
 * its sides), shrunk to sqrt(3)/2 of its size and turned about O by 150
 * degrees, so it is always equilateral. With "Fix center" the applet keeps the
 * centroid of P0 P1 P2 at O (dragging one corner moves another to pay for it),
 * and then the blue triangle is centred on O.
 *
 * Algebra, with p_i = P_i - O read as complex numbers and w the 60 degree turn
 * used by the applet (GeoSDoub.Rotate with direction -1, i.e. multiplication
 * by exp(-i*pi/3), so w*w = w - 1):
 *   joint_i  = O - (p_i + w p_{i+1}) / 2
 *   napoleon_i = O + ((2 - w) p_i + (1 + w) p_{i+1}) / 3
 * and joint_i - O = c (napoleon_i - O) with c = -(sqrt(3)/2) exp(-i*pi/6),
 * the same c for all three, with or without a fixed centre.
 *
 * This file is the game's logic and nothing else: no document, no window,
 * no storage. It defines one global, NapFromProp1Core, so the page loads it with a
 * plain <script> and porting/check-nap-from-prop-1.mjs loads it in Node.
 *
 * The position is plain data. Functions take a position and return a new one.
 */
var NapFromProp1Core = (() => {
  /* The applet's canvas: 400 x 250 ("400 seems optimal", "250 seems optimal"). */
  const VIEW = { x: 0, y: 0, width: 400, height: 250 };
  const CENTER = { x: VIEW.width / 2, y: VIEW.height / 2 };
  /* Circle radius: min(width, height) / 3, an integer division in the applet. */
  const RADIUS = Math.floor(Math.min(VIEW.width, VIEW.height) / 3);
  const SIXTY = 1.0471975511965976;
  const PAD = 2;

  /* The applet's checkboxes and their starting values. */
  const OPTION_KEYS = ["fixCenter", "napoleon", "reflected", "rotated", "joints"];
  const DEFAULTS = { fixCenter: true, napoleon: false, reflected: false, rotated: false, joints: false };

  const pt = (x, y) => ({ x, y });

  /** GeoSDoub.Rotate(center, p, angle, dir), read from its bytecode. */
  function rotate(c, p, angle, dir) {
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const dx = p.x - c.x, dy = p.y - c.y;
    return pt(c.x + cos * dx - dir * sin * dy, c.y + dir * sin * dx + cos * dy);
  }

  const midpoint = (p, q) => pt((p.x + q.x) / 2, (p.y + q.y) / 2);

  function clamp(p) {
    return pt(
      Math.max(VIEW.x + PAD, Math.min(VIEW.x + VIEW.width - PAD, p.x)),
      Math.max(VIEW.y + PAD, Math.min(VIEW.y + VIEW.height - PAD, p.y)),
    );
  }

  /** The position a new game starts from: two random points on the circle, and a third that makes O the centroid. */
  function start(options) {
    const o = options || {};
    const angles = o.angles || [Math.random() * 2 * Math.PI, Math.random() * 2 * Math.PI];
    const P = angles.map((a) => pt(CENTER.x + RADIUS * Math.sin(a), CENTER.y - RADIUS * Math.cos(a)));
    P.push(pt(3 * CENTER.x - P[0].x - P[1].x, 3 * CENTER.y - P[0].y - P[1].y));
    return { points: P, options: Object.assign({}, DEFAULTS, o.options || {}), explored: false };
  }

  /** The same triangle with the points back where the first position had them. */
  function reset(state, options) {
    const s = start(options);
    s.options = Object.assign({}, state.options);
    return s;
  }

  function setOption(state, key, value) {
    if (!OPTION_KEYS.includes(key)) return state;
    return Object.assign({}, state, { options: Object.assign({}, state.options, { [key]: !!value }), explored: true });
  }

  /**
   * Drags corner i to p (kept on the board). With "Fix center" the applet's
   * KeepCenterFixed(i) then moves corner (i+2)%3 so that the three corners
   * still add up to 3 O; corner (i+1)%3 stays put.
   */
  function move(state, i, p) {
    const P = state.points.map((q) => pt(q.x, q.y));
    P[i] = clamp(p);
    if (state.options.fixCenter) {
      const j = (i + 1) % 3, k = (i + 2) % 3;
      P[k] = pt(3 * CENTER.x - P[i].x - P[j].x, 3 * CENTER.y - P[i].y - P[j].y);
    }
    return Object.assign({}, state, { points: P, explored: true });
  }

  /** Everything the applet draws, from the corners alone. */
  function geometry(state) {
    const P = state.points;
    const M = P.map((p) => pt(2 * CENTER.x - p.x, 2 * CENTER.y - p.y));
    const B = M.map((m) => rotate(CENTER, m, SIXTY, -1));
    const joints = [midpoint(M[0], B[1]), midpoint(M[1], B[2]), midpoint(M[2], B[0])];
    /* DrawOneNapoleon(a, b, c): the apex turns b about a by 60 degrees; the
       returned point is the centre of a, b and the apex. The calls are (P0,P1,P2),
       (P1,P2,P0), (P2,P0,P1). */
    const apexes = [], centres = [];
    for (let i = 0; i < 3; i++) {
      const a = P[i], b = P[(i + 1) % 3];
      const apex = rotate(a, b, SIXTY, -1);
      apexes.push(apex);
      centres.push(pt((a.x + b.x + apex.x) / 3, (a.y + b.y + apex.y) / 3));
    }
    const centroid = pt((P[0].x + P[1].x + P[2].x) / 3, (P[0].y + P[1].y + P[2].y) / 3);
    return { O: CENTER, P, M, B, joints, apexes, centres, centroid };
  }

  /** Side lengths of a triangle, in the order of its sides 0-1, 1-2, 2-0. */
  function sides(T) {
    return [0, 1, 2].map((i) => Math.hypot(T[i].x - T[(i + 1) % 3].x, T[i].y - T[(i + 1) % 3].y));
  }

  /** What the picture shows, in words, for the status line and the tutor. */
  function describe(state) {
    const g = geometry(state);
    const s = sides(g.joints);
    const mean = (s[0] + s[1] + s[2]) / 3;
    const parts = [`The blue triangle has three sides of about ${Math.round(mean)}`];
    parts[0] += " (equal)";
    if (state.options.fixCenter) parts.push("its centre is the fixed point O");
    else parts.push("its centre moves because the centre is not fixed");
    return parts.join("; ") + ".";
  }

  return { VIEW, CENTER, RADIUS, SIXTY, OPTION_KEYS, DEFAULTS, rotate, clamp, start, reset, setOption, move, geometry, sides, describe };
})();
