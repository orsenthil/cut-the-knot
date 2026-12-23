"use strict";

/*
 * Thebault 4, from Alexander Bogomolny's applet Thebault4.
 *
 * Drop the perpendiculars from the corners A, B, C of a triangle to the
 * opposite sides; their feet are A', B', C'. The three corner triangles
 * AB'C', A'BC', A'B'C are scaled copies of ABC. Each has an Euler line
 * through its circumcenter and orthocenter. The applet draws those three
 * lines and marks where they meet, P. It also draws the nine-point circle
 * through A', B', C' and the circles of the three corner triangles.
 *
 * The construction is a transcription of Thebault4Canvas.Compute():
 * FindAltitude for the feet, Orthocenter() as the average of the three
 * pairwise intersections of the altitudes, FindCircumcenter with the
 * determinant formula, and Average() of the three pairwise intersections
 * of the Euler lines. GetCircle() takes the average of the three distances
 * from the circumcenter, a harmless quirk of the original code.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, Thebault4Core, so the page loads it with a
 * plain <script> and the logic test loads it in Node. The position is plain
 * data, so it can be saved and handed to the tutor as it is.
 */
const Thebault4Core = (() => {
  // The applet's <APPLET WIDTH=400 HEIGHT=300>, and the 5-point hit radius
  // passed to MoveablePoint.SetDrawingParams in init().
  const APPLET = { width: 400, height: 300, hitRadius: 5, margin: 4 };
  const EPS = 1e-9;

  const pt = (x, y) => ({ x, y });
  const add = (p, q) => pt(p.x + q.x, p.y + q.y);
  const sub = (p, q) => pt(p.x - q.x, p.y - q.y);
  const mul = (p, k) => pt(p.x * k, p.y * k);
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** The applet's Average(): the ordinary centroid of three points. */
  const average = (a, b, c) => pt((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3);

  /**
   * GeoSDoub.FindAltitude (and NearestPoint): the foot of the perpendicular
   * from p to the line through q and r. Null when q and r coincide.
   */
  function foot(p, q, r) {
    const dx = r.x - q.x, dy = r.y - q.y;
    const len2 = dx * dx + dy * dy;
    if (len2 < EPS) return null;
    const t = ((p.x - q.x) * dx + (p.y - q.y) * dy) / len2;
    return pt(q.x + dx * t, q.y + dy * t);
  }

  /** GeoSDoub.Intersect for two lines given by pairs of points. */
  function intersect(p, q, r, s) {
    const a = p.y - q.y, b = q.x - p.x, c = p.x * q.y - p.y * q.x;
    const d = r.y - s.y, e = s.x - r.x, f = r.x * s.y - r.y * s.x;
    const det = a * e - b * d;
    if (!(Math.abs(det) >= EPS)) return null;
    return pt((b * f - c * e) / det, (c * d - a * f) / det);
  }

  /** GeoSDoub.FindCircumcenter, in the applet's determinant form. */
  function circumcenter(a, b, c) {
    const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
    if (!(Math.abs(d) >= EPS)) return null;
    const a2 = a.x * a.x + a.y * a.y;
    const b2 = b.x * b.x + b.y * b.y;
    const c2 = c.x * c.x + c.y * c.y;
    return pt(
      (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
      (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d
    );
  }

  /**
   * Thebault4Canvas.Orthocenter(a, b, c): three altitude feet, three
   * pairwise intersections of the altitudes, then their average. The
   * averaging is what the applet does when one altitude is nearly parallel
   * to another; we return null instead of a point with NaN coordinates.
   */
  function orthocenter(a, b, c) {
    const feet = [foot(a, b, c), foot(b, c, a), foot(c, a, b)];
    if (feet.some((f) => !f)) return null;
    const i01 = intersect(a, feet[0], b, feet[1]);
    const i12 = intersect(b, feet[1], c, feet[2]);
    const i20 = intersect(c, feet[2], a, feet[0]);
    if (!i01 || !i12 || !i20) return null;
    return average(i01, i12, i20);
  }

  /** Thebault4Canvas.GetCircle: circumcenter and the average radius. */
  function circle(a, b, c) {
    const center = circumcenter(a, b, c);
    if (!center) return null;
    const radius = (distance(center, a) + distance(center, b) + distance(center, c)) / 3;
    return { center, radius };
  }

  /** The triangle the applet builds in init() for WIDTH=400, HEIGHT=300. */
  function start() {
    const { width: w, height: h } = APPLET;
    const insetX = Math.floor(w / 10), insetY = Math.floor(h / 10);
    return {
      V: [pt(insetX, h - insetY), pt(w - insetX, h - insetY), pt((2 * w) / 5, insetY)],
      showNames: false,
      showAltitudes: false,
      showCircle: false,
      showOrthocenters: false,
      showCircumcenters: false,
    };
  }

  /** Drag a corner inside the canvas. The applet itself has no drag clamp. */
  function withPoint(state, name, p) {
    if (!/^[ABC]$/.test(name)) return state;
    const q = pt(clamp(p.x, APPLET.margin, APPLET.width - APPLET.margin),
      clamp(p.y, APPLET.margin, APPLET.height - APPLET.margin));
    const V = state.V.slice();
    V[["A", "B", "C"].indexOf(name)] = q;
    return { ...state, V };
  }

  /** The five checkboxes of Thebault4Panel. */
  function withFlag(state, flag, on) {
    if (!(flag in state) || !/^show/.test(flag)) return state;
    return { ...state, [flag]: Boolean(on) };
  }

  /**
   * Compute(), transcribed. A null line or point means the applet caught an
   * exception there and simply left that object undrawn.
   */
  function compute(state) {
    const [A, B, C] = state.V;
    const feet = [foot(A, B, C), foot(B, C, A), foot(C, A, B)];
    const [Ap, Bp, Cp] = feet;

    const tris = [[A, Bp, Cp], [Ap, B, Cp], [Ap, Bp, C]];
    const H = tris.map((t) => orthocenter(...t));
    const O = tris.map((t) => circumcenter(...t));
    const lines = H.map((h, i) =>
      h && O[i] && distance(h, O[i]) > EPS ? { p: h, q: O[i] } : null);

    const i01 = lines[0] && lines[1] ? intersect(lines[0].p, lines[0].q, lines[1].p, lines[1].q) : null;
    const i12 = lines[1] && lines[2] ? intersect(lines[1].p, lines[1].q, lines[2].p, lines[2].q) : null;
    const i20 = lines[2] && lines[0] ? intersect(lines[2].p, lines[2].q, lines[0].p, lines[0].q) : null;
    const P = i01 && i12 && i20 ? average(i01, i12, i20) : null;

    const nine = feet.every((f) => f) ? circle(...feet) : null;
    const circles = tris.map((t) => circle(...t));
    const distances = P && feet.every((f) => f) ? feet.map((f) => distance(P, f)) : null;
    const longest = distances ? distances.indexOf(Math.max(...distances)) : null;
    const scale = Math.max(1, Math.abs(A.x), Math.abs(A.y), Math.abs(B.x), Math.abs(B.y), Math.abs(C.x), Math.abs(C.y));
    const sumsToLongest = distances
      ? Math.abs(distances[longest] - (distances.reduce((s, d) => s + d, 0) - distances[longest])) < 1e-7 * scale
      : null;
    return { A, B, C, feet, tris, H, O, lines, i01, i12, i20, P, nine, circles, distances, longest, sumsToLongest, scale };
  }

  return {
    APPLET, start, withPoint, withFlag, compute,
    foot, intersect, circumcenter, orthocenter, circle, average, distance,
  };
})();
