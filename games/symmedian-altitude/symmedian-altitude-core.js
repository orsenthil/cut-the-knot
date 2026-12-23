"use strict";

/*
 * Symmedian in a Right Triangle, from Alexander Bogomolny's applet SymmedianAltitude.
 *
 * The applet holds a right triangle ABC with the right angle at C. C can be
 * dragged freely; A is kept on the horizontal through C and B on the vertical
 * through C, so the right angle survives every drag. It draws the median CM to
 * the midpoint M of the hypotenuse AB and the altitude CH to its foot H, then
 * optionally shows equal angles at C, right-angle marks, a hint, and A, M and B
 * shifted 30 pixels along CH. The point is that CH is also the symmedian from
 * C: the median and the symmedian are mirror images in the angle at C.
 *
 * Everything below follows the applet's own methods: Midpoint(), Compute(),
 * GeoSDoub.NearestPoint(), GetOrthogonal(), Translate() and Reset(). The
 * position is plain data (three points and four checkboxes); every function
 * returns a new position and never changes the one it was given. There is no
 * win or loss, so the page only describes the figure.
 */
const SymmedianAltitudeCore = (() => {
  const WIDTH = 400;
  const HEIGHT = 300;
  const MARGIN = 10;
  const EPS = 1e-9;
  const OPTIONS = ["showNames", "showPremise", "showStatement", "showHint"];

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** Midpoint(p, q) in the applet. */
  function midpoint(p, q) {
    return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  }

  /**
   * GeoSDoub.NearestPoint(C, A, B): the foot of the perpendicular, except that
   * the applet returns A itself when C is within 0.1 pixels of A.
   */
  function nearestPoint(p, a, b) {
    if (sqDist(p, a) < 0.1) return { x: a.x, y: a.y };
    const ux = b.x - a.x, uy = b.y - a.y;
    const u2 = ux * ux + uy * uy;
    if (u2 < EPS) return { x: a.x, y: a.y };
    const t = ((p.x - a.x) * ux + (p.y - a.y) * uy) / u2;
    return { x: a.x + ux * t, y: a.y + uy * t };
  }

  /** Translate(p, v) in the applet. */
  const translate = (p, v) => ({ x: p.x + v.x, y: p.y + v.y });

  /** The opening figure from Reset() on the applet's 400 by 300 canvas. */
  function start() {
    const w = WIDTH, h = HEIGHT;
    const C = { x: Math.floor(w / 4), y: Math.floor((h * 4) / 5) };
    return {
      C,
      A: { x: Math.floor((w * 3) / 4), y: C.y },
      B: { x: C.x, y: Math.floor(h / 3) },
      showNames: true,
      showPremise: false,
      showStatement: false,
      showHint: false,
    };
  }

  /**
   * Compute() and GetOrthogonal() from the applet: the midpoint M, the altitude
   * foot H, and the 30-pixel shift along CH used for the pink comparison lines.
   * `valid` is false when a side has collapsed; no division by zero is done.
   */
  function compute(s) {
    const { A, B, C } = s;
    const M = midpoint(A, B);
    const H = nearestPoint(C, A, B);
    const ch = dist(C, H);
    const legA = dist(C, A), legB = dist(C, B);
    const valid = ch > EPS && legA > EPS && legB > EPS && sqDist(A, B) > EPS;
    const factor = valid ? 30 / ch : 0;
    const v = { x: (H.x - C.x) * factor, y: (H.y - C.y) * factor };
    return {
      A, B, C, M, H, v, valid,
      Ap: translate(A, v), Mp: translate(M, v), Bp: translate(B, v),
    };
  }

  /** Where a dragged point may go: A stays level with C, B stays above C. */
  function clampPoint(s, name, q) {
    const x = clamp(q.x, MARGIN, WIDTH - MARGIN);
    const y = clamp(q.y, MARGIN, HEIGHT - MARGIN);
    if (name === "A") return { x, y: clamp(s.A.y, MARGIN, HEIGHT - MARGIN) };
    if (name === "B") return { x: clamp(s.B.x, MARGIN, WIDTH - MARGIN), y };
    return { x, y };
  }

  /**
   * mouseDragged()/mouseReleased() in the applet: dragging C keeps A on C's
   * horizontal and B on C's vertical. Changing A or B leaves the other point
   * where it is, so the right angle at C remains a right angle.
   */
  function move(s, name, q) {
    if (name !== "A" && name !== "B" && name !== "C") return s;
    const p = clampPoint(s, name, q);
    if (name === "A") return Object.assign({}, s, { A: p });
    if (name === "B") return Object.assign({}, s, { B: p });
    return Object.assign({}, s, {
      C: p,
      A: { x: s.A.x, y: p.y },
      B: { x: p.x, y: s.B.y },
    });
  }

  /** The four checkboxes under the canvas; unknown options are ignored. */
  function option(s, name, value) {
    if (!OPTIONS.includes(name)) return s;
    return Object.assign({}, s, { [name]: !!value });
  }

  /** The angle in degrees at vertex v between the rays to p and q. */
  function angle(v, p, q) {
    const ux = p.x - v.x, uy = p.y - v.y;
    const wx = q.x - v.x, wy = q.y - v.y;
    const nu = Math.hypot(ux, uy), nw = Math.hypot(wx, wy);
    if (nu < EPS || nw < EPS) return 0;
    const c = clamp((ux * wx + uy * wy) / (nu * nw), -1, 1);
    return (Math.acos(c) * 180) / Math.PI;
  }

  /** Words for the status line: an illustration has no winner. */
  function describe(s, f) {
    if (!f.valid) return "The triangle has collapsed. Drag a corner away from the others.";
    const acm = angle(f.C, f.A, f.M);
    const bch = angle(f.C, f.B, f.H);
    const cab = angle(f.A, f.C, f.B);
    return "Angle ACM = " + acm.toFixed(1) + " degrees and angle BCH = " + bch.toFixed(1) +
      " degrees: the median and the altitude are mirror images in the angle at C. " +
      "CH meets the long side at a right angle, and angle CAB = " + cab.toFixed(1) + " degrees.";
  }

  return {
    WIDTH, HEIGHT, MARGIN, OPTIONS, start, compute, clampPoint, move, option,
    midpoint, nearestPoint, translate, dist, sqDist, angle, describe,
  };
})();
