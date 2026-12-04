"use strict";

/*
 * Roussel's theorem: the geometry behind Alexander Bogomolny's Roussel applet
 * (cut-the-knot.org/Curriculum/Geometry/Roussel.shtml, "Angle Trisectors on
 * Circumcircle").
 *
 * Trisect the three angles of triangle ABC. Neighbouring trisectors meet in
 * Morley's triangle A'B'C'. Carry each of the six trisectors on to the
 * circumcircle: the line C'A reaches it at A1, B'A at A2, A'B at B1, C'B at
 * B2, B'C at C1 and A'C at C2. The chords A1B2, B1C2 and C1A2 are parallel
 * to the sides of Morley's triangle, so they form an equilateral triangle
 * A0B0C0.
 *
 * The functions below follow the applet (RousselCanvas.FormIntersects and
 * DrawMorleys with CTKGeometry's GeoSDoub) step for step, including its
 * thresholds: two lines whose determinant is under 1 do not meet, and the
 * projection onto a line returns the point itself when it is almost on the
 * line's first end.
 *
 * Positions are plain data in board units (the applet's pixels):
 * { A: {x, y}, B, C, names: boolean }. No document, no window.
 */
const RousselCore = (() => {
  /* The page embeds the applet at 600 by 500; the checkbox row and the
     imprint under the picture leave a canvas of about 600 by 440. */
  const WIDTH = 600;
  const HEIGHT = 440;
  const MARGIN = 4;                        // corners are kept on the board
  const THIRD_TURN = 2.0943951023931953;   // ResetAngles: 120 degrees
  const THIRD = 0.3333333333333333;
  const CORNERS = ["A", "B", "C"];

  const sqDist = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
  const distance = (p, q) => Math.sqrt(sqDist(p, q));
  const finite = (p) => Number.isFinite(p.x) && Number.isFinite(p.y);
  const copy = (p) => ({ x: p.x, y: p.y });

  /* ------------------------------------------------------------- GeoSDoub */

  /** ComputeAngle: the angle at o between p and q, in radians. */
  function angle(o, p, q) {
    return Math.acos((sqDist(o, p) + sqDist(o, q) - sqDist(p, q)) / 2 /
      distance(o, p) / distance(o, q));
  }

  /** FindOrientation: 1 or -1, the turn from o->p to o->q. */
  function orientation(o, p, q) {
    return q.x * (o.y - p.y) + q.y * (p.x - o.x) + (o.x * p.y - p.x * o.y) > 0 ? 1 : -1;
  }

  /** Rotate: q turned about o through t, in the direction of sign. */
  function rotate(o, q, t, sign) {
    const c = Math.cos(t), s = Math.sin(t);
    return {
      x: o.x + c * (q.x - o.x) - sign * s * (q.y - o.y),
      y: o.y + sign * s * (q.x - o.x) + c * (q.y - o.y),
    };
  }

  /** Intersect: the lines ab and cd; NaN when the determinant is under 1. */
  function intersect(a, b, c, d) {
    const p = a.y - b.y, q = b.x - a.x, r = a.x * b.y - a.y * b.x;
    const s = c.y - d.y, t = d.x - c.x, u = c.x * d.y - c.y * d.x;
    const det = p * t - s * q;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (q * u - t * r) / det, y: (r * s - u * p) / det };
  }

  /** NearestPoint: p projected onto the line ab. */
  function nearestPoint(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    if (sqDist(a, p) < 0.1) return copy(p);
    const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /** FindCircumcenter: where two perpendicular bisectors meet. */
  function circumcenter(a, b, c) {
    const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const n = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
    return intersect(
      m, { x: m.x + b.y - a.y, y: m.y - (b.x - a.x) },
      n, { x: n.x + c.y - b.y, y: n.y - (c.x - b.x) });
  }

  /* ------------------------------------------------------------- position */

  /** The applet's opening triangle (ResetAngles), names hidden. */
  function start() {
    const cx = Math.trunc(WIDTH / 2), cy = Math.trunc(HEIGHT / 2);
    const r = Math.min(Math.trunc(WIDTH / 3), Math.trunc(HEIGHT / 3));
    const s = { names: false };
    CORNERS.forEach((n, k) => {
      const t = THIRD_TURN * (k - 1);
      s[n] = { x: cx + r * Math.cos(t), y: cy + r * Math.sin(t) };
    });
    return s;
  }

  const clampPoint = (p) => ({
    x: Math.max(MARGIN, Math.min(WIDTH - MARGIN, p.x)),
    y: Math.max(MARGIN, Math.min(HEIGHT - MARGIN, p.y)),
  });

  /** Corner `name` dragged to p, held on the board. */
  function withPoint(state, name, p) {
    if (!CORNERS.includes(name) || !p || !finite(p)) return state;
    return { ...state, [name]: clampPoint(p) };
  }

  /** The whole triangle slid by (dx, dy), as far as the board allows. */
  function shift(state, dx, dy) {
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return state;
    const held = (d, key, size) => {
      const values = CORNERS.map((n) => state[n][key]);
      const lo = Math.min(0, MARGIN - Math.min(...values));
      const hi = Math.max(0, size - MARGIN - Math.max(...values));
      return Math.max(lo, Math.min(hi, d));
    };
    const x = held(dx, "x", WIDTH), y = held(dy, "y", HEIGHT);
    const next = { ...state };
    for (const n of CORNERS) next[n] = { x: state[n].x + x, y: state[n].y + y };
    return next;
  }

  const withNames = (state, on) => ({ ...state, names: !!on });

  /* --------------------------------------------------------- construction */

  /**
   * Everything the picture shows, or null when the corners are so nearly in
   * one line that the applet's intersections do not exist.
   *
   * morleys: [A', B', C']. edges[i]: the circle ends of the two trisectors
   * through morleys[i]; each pair is one chord. outer[i]: where chord i meets
   * chord i + 1. points: the same, under the page's names.
   */
  function derive(state) {
    const v = CORNERS.map((n) => state[n]);
    const angles = [angle(v[0], v[1], v[2]), angle(v[1], v[2], v[0]), angle(v[2], v[0], v[1])];
    const third = angles.map((a) => a * THIRD);
    const o = orientation(v[0], v[1], v[2]);
    const rays = [
      rotate(v[0], v[1], third[0], o), rotate(v[0], v[2], third[0], -o),
      rotate(v[1], v[2], third[1], o), rotate(v[1], v[0], third[1], -o),
      rotate(v[2], v[0], third[2], o), rotate(v[2], v[1], third[2], -o),
    ];
    const morleys = [
      intersect(v[1], rays[2], v[2], rays[5]),
      intersect(v[2], rays[4], v[0], rays[1]),
      intersect(v[0], rays[0], v[1], rays[3]),
    ];
    const center = circumcenter(v[0], v[1], v[2]);
    const radius = (distance(center, v[0]) + distance(center, v[1]) + distance(center, v[2])) / 3;
    // The foot from the centre halves a chord of the circle, so doubling it
    // and taking away the corner gives the chord's other end.
    const edges = [0, 1, 2].map((i) => [(i + 2) % 3, (i + 1) % 3].map((k) => {
      const foot = nearestPoint(center, morleys[i], v[k]);
      return { x: 2 * foot.x - v[k].x, y: 2 * foot.y - v[k].y };
    }));
    const outer = [0, 1, 2].map((i) => {
      const j = (i + 1) % 3;
      return intersect(edges[i][0], edges[i][1], edges[j][0], edges[j][1]);
    });
    if (!Number.isFinite(radius) ||
        ![center, ...morleys, ...edges[0], ...edges[1], ...edges[2], ...outer].every(finite)) {
      return null;
    }
    const points = {
      "A'": morleys[0], "B'": morleys[1], "C'": morleys[2],
      A1: edges[2][1], A2: edges[1][0],
      B1: edges[0][1], B2: edges[2][0],
      C1: edges[1][1], C2: edges[0][0],
      A0: outer[1], B0: outer[2], C0: outer[0],
    };
    return { v: v.map(copy), angles, center, radius, morleys, edges, outer, points };
  }

  /** The three side lengths of a triangle given as three points. */
  const sides = (t) => [distance(t[1], t[2]), distance(t[2], t[0]), distance(t[0], t[1])];

  return {
    WIDTH, HEIGHT, MARGIN, CORNERS,
    distance, angle, orientation, rotate, intersect, nearestPoint, circumcenter,
    start, withPoint, shift, withNames, derive, sides,
  };
})();
