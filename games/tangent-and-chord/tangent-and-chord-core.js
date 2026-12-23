"use strict";

/*
 * Common Chord and a Tangent, from Alexander Bogomolny's applet
 * TangentAndChord. Two circles (O) and (Q) meet at A and B. Draw the tangent
 * to (O) at B; it meets (Q) again at M. The page asks us to notice that when
 * Q lies on (O), the common chord AB and the tangent piece BM are equal.
 *
 * This file rebuilds the applet's construction in the same order: A and B
 * start at (W/2, H/4) and (2W/5, 3H/4); O and Q start at signed distances
 * min(W,H)/5 and -min(W,H)/7 along the perpendicular bisector of AB. The
 * radii are the averages of the centre's distances to A and B (which are the
 * same, because both centres stay on that bisector). The tangent direction is
 * the applet's Perp(B, O), and M is the second intersection with (Q), chosen
 * by the applet's "Other" rule (skip a point within one pixel of B). The
 * figure is "finished" when |OQ - radius(O)| < 1: that is the applet's own
 * test for Q lying on (O), and the only time the "hint" box can be ticked.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, TangentAndChordCore, so the page loads it
 * with a plain <script> and porting/check-tangent-and-chord.mjs loads it in
 * Node. The position is plain data; every function returns a new position.
 */
const TangentAndChordCore = (() => {
  // The Java canvas was 400 by 300; the SVG board uses the same coordinates.
  const WIDTH = 400;
  const HEIGHT = 300;
  const MARGIN = 12;
  const EPS = 1e-9;

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });

  /** The applet's Perp(P, Q): a second point on the perpendicular at P. */
  function perpEnd(p, q) {
    return { x: p.x + (q.y - p.y), y: p.y - (q.x - p.x) };
  }

  /** Point at signed distance t from p1 along the line towards p2. */
  function pointOnLine(p1, p2, t) {
    const dx = p2.x - p1.x, dy = p2.y - p1.y;
    const ratio = t / (Math.hypot(dx, dy) || 1);
    return { x: p1.x + ratio * dx, y: p1.y + ratio * dy };
  }

  /** GeoSDoub.FindOrientation(A, B, P): +1 on one side of AB, -1 on the other. */
  function orientation(a, b, p) {
    const cross = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    return cross > 0 ? 1 : -1;
  }

  /**
   * GeoSDoub.Intersect(line(p,q), circle(c,r)), transcribed from the applet's
   * IntersectX/IntersectY helpers. It writes the line as x = m*y + b when the
   * line is steeper than 45 degrees, otherwise as y = m*x + b, then solves
   * the quadratic. null means no real intersection.
   */
  function lineCircle(p, q, c, r) {
    const dx = p.x - q.x, dy = p.y - q.y;
    const steep = Math.abs(dy) > 1;
    if (!steep && Math.abs(dx) <= 1) return null;
    const m = steep ? dx / dy : dy / dx;
    const b = steep ? q.x - m * q.y : q.y - m * q.x;
    // v is y on a steep line and x otherwise; f is the circle coordinate of
    // the *other* axis and g the coordinate along v.
    const f = steep ? c.x : c.y;
    const g = steep ? c.y : c.x;
    const lin = m * (b - f) - g;
    const con = g * g + (b - f) * (b - f) - r * r;
    const disc = lin * lin - (m * m + 1) * con;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    return [( -lin + root) / (m * m + 1), (-lin - root) / (m * m + 1)].map((v) => (
      steep ? { x: m * v + b, y: v } : { x: v, y: m * v + b }
    ));
  }

  /** The perpendicular bisector of AB and the two centres at signed distances. */
  function construction(s) {
    const mid = midpoint(s.A, s.B);
    const end = perpEnd(mid, s.A);
    return {
      mid, end,
      O: pointOnLine(mid, end, s.distO),
      Q: pointOnLine(mid, end, s.distQ),
    };
  }

  /** The empty figure the applet draws when two points are too close. */
  function blank(s) {
    return {
      A: s.A, B: s.B, mid: midpoint(s.A, s.B), end: midpoint(s.A, s.B),
      O: null, Q: null, M: null, tangentEnd: null, rO: 0, rQ: 0,
      noDraw: true, finished: false, showHint: false, hintEnabled: false,
    };
  }

  /** Everything Compute() works out and Draw() needs. */
  function compute(s) {
    const { mid, end, O, Q } = construction(s);
    if (dist(s.A, s.B) < 2 || dist(O, Q) < 2) return blank(s);
    const rO = (dist(O, s.A) + dist(O, s.B)) / 2;
    const rQ = (dist(Q, s.A) + dist(Q, s.B)) / 2;
    // DoubCircle.Tangent(B) returns the point B + Perp vector, or null if B
    // is not within one pixel of the circle. Our radii always put B on (O).
    if (Math.abs(dist(O, s.B) - rO) > 1) return blank(s);
    const tangentEnd = { x: s.B.x + (O.y - s.B.y), y: s.B.y - (O.x - s.B.x) };
    const hits = lineCircle(s.B, tangentEnd, Q, rQ);
    if (!hits || hits.length !== 2) return blank(s);
    // Other(points, B): the intersection that is not B.
    const M = dist(hits[0], s.B) < 1 ? hits[1] : hits[0];
    const finished = Math.abs(dist(Q, O) - rO) < 1;
    return {
      A: s.A, B: s.B, mid, end, O, Q, M, tangentEnd, rO, rQ,
      noDraw: false, finished,
      showHint: finished && !!s.showHint,
      hintEnabled: finished,
    };
  }

  /** The position a new drawing starts from, on the applet's 400 by 300 canvas. */
  function start() {
    return {
      A: { x: WIDTH / 2, y: HEIGHT / 4 },
      B: { x: (2 * WIDTH) / 5, y: (3 * HEIGHT) / 4 },
      // Java integer division on min(WIDTH, HEIGHT), including the negative one.
      distO: Math.trunc(Math.min(WIDTH, HEIGHT) / 5),
      distQ: Math.trunc(-Math.min(WIDTH, HEIGHT) / 7),
      showNames: true,
      showHint: false,
    };
  }

  function clampPoint(q) {
    return {
      x: clamp(q.x, MARGIN, WIDTH - MARGIN),
      y: clamp(q.y, MARGIN, HEIGHT - MARGIN),
    };
  }

  /**
   * Drag a handle. A and B keep the centres' signed distances; O and Q stay
   * on the perpendicular bisector and their signed distances are updated the
   * way UpgradeDist() does: distance from the midpoint times the orientation
   * of the point against AB.
   */
  function move(s, name, q) {
    if (name !== "A" && name !== "B" && name !== "O" && name !== "Q") return s;
    if (name === "A" || name === "B") {
      return Object.assign({}, s, { [name]: clampPoint(q) });
    }
    const { mid, end } = construction(s);
    const t = clamp(dot(sub(q, mid), sub(end, mid)) / Math.hypot(end.x - mid.x, end.y - mid.y), -220, 220);
    const p = pointOnLine(mid, end, t);
    const sign = orientation(s.A, s.B, p);
    const signed = sign * Math.hypot(p.x - mid.x, p.y - mid.y);
    const key = name === "O" ? "distO" : "distQ";
    return Object.assign({}, s, { [key]: signed });
  }

  function option(s, name, value) {
    if (name !== "showNames" && name !== "showHint") return s;
    return Object.assign({}, s, { [name]: !!value });
  }

  /** An illustration has no win or loss; Compute().finished is the goal state. */
  function result(s) {
    return null;
  }

  /** Angle at v between v->p and v->q, in radians. */
  function angle(v, p, q) {
    const a = sub(p, v), b = sub(q, v);
    const na = Math.hypot(a.x, a.y), nb = Math.hypot(b.x, b.y);
    if (!na || !nb) return 0;
    return Math.acos(clamp(dot(a, b) / (na * nb), -1, 1));
  }

  /** The status line: what the drawing shows, and the hint when asked for. */
  function describe(f, s) {
    if (f.noDraw) return "Move the points further apart to see the two circles.";
    const AB = dist(f.A, f.B), BM = dist(f.B, f.M);
    let text = "AB = " + AB.toFixed(1) + ", BM = " + BM.toFixed(1) + ".";
    if (f.finished) {
      text += " Q is on circle O, so AB and BM match (up to a pixel here).";
      if (f.showHint) {
        const atB = ((angle(f.B, f.A, f.Q) * 180) / Math.PI).toFixed(1);
        const mbQ = ((angle(f.B, f.M, f.Q) * 180) / Math.PI).toFixed(1);
        text += " BQ bisects the angle ABM: both halves are " + atB + " and " + mbQ + " degrees.";
      }
    } else {
      text += " Drag O or Q until Q lies on circle O.";
    }
    return text;
  }

  return {
    WIDTH, HEIGHT, MARGIN, start, construction, compute, move, option, result,
    describe, dist, midpoint, perpEnd, orientation, angle, lineCircle, clampPoint,
  };
})();
