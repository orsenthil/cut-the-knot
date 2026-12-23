"use strict";

/*
 * Tangent and Secant, from Alexander Bogomolny's applet TangentAndSecant.
 *
 * Take the circle through A, B and C. The tangent at A meets the line BC at T.
 * The bisector of the angle at T between TA and the secant meets AB at X and
 * AC at Y. The theorem on the page is that AX = AY: the two cuts from A are
 * equal however the three corners are dragged.
 *
 * This file follows the applet's Draw() in construction order: the circle is
 * the average of the three distances from GeoSDoub.FindCircumcenter; the
 * tangent is Perp(A, circle); T is the intersection of that tangent with the
 * line BC; K is the farther of B and C from T (ties pick B) and M the other
 * one; X is GeoSDoub.FindAngleBisector(T, A, K) cut by line AK; Y is the cut
 * of TX with line AM; and X and Y are swapped when K is C. As in the applet,
 * the figure is abandoned when there is no circle, no T, or T is more than
 * 10000 from the circle's centre.
 *
 * The position is plain data: three points and four show flags. No DOM, no
 * window, no storage. It defines one global, TangentAndSecantCore, so the page
 * loads it with a plain <script> and porting/check-tangent-and-secant.mjs
 * loads it in Node. Every function returns a new position or a new figure.
 */
const TangentAndSecantCore = (() => {
  // The Java canvas was 400 by 300; the SVG board is a little taller so the
  // opening circle and the tangent are not clipped. Only the drag clamp uses
  // the board height: Reset() itself keeps the applet's original numbers.
  const WIDTH = 400;
  const HEIGHT = 300;
  const BOARD_HEIGHT = 340;
  const MARGIN = 12;
  const EPS = 1e-10;

  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const len = (p) => Math.hypot(p.x, p.y);
  const dist = (p, q) => len(sub(p, q));
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  /** GeoSDoub.Intersect(a,b,c,d): null when the two lines are parallel. */
  function intersect(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c);
    const den = cross(r, s);
    if (!Number.isFinite(den) || Math.abs(den) < EPS * (len(r) * len(s) + 1)) return null;
    const t = cross(sub(c, a), s) / den;
    const p = { x: a.x + r.x * t, y: a.y + r.y * t };
    return finite(p) ? p : null;
  }

  /** GeoSDoub.FindCircumcenter: two perpendicular bisectors, as in the applet. */
  function circumcenter(a, b, c) {
    const ab = midpoint(a, b), bc = midpoint(b, c);
    const ab2 = { x: ab.x + b.y - a.y, y: ab.y - (b.x - a.x) };
    const bc2 = { x: bc.x + c.y - b.y, y: bc.y - (c.x - b.x) };
    const o = intersect(ab, ab2, bc, bc2);
    return o && finite(o) && dist(o, a) > EPS ? o : null;
  }

  /** GeoSDoub.Perp(P, O): the second point of the line through P away from O. */
  function perpEnd(p, o) {
    return { x: p.x + (o.y - p.y) * 10, y: p.y - (o.x - p.x) * 10 };
  }

  /**
   * GeoSDoub.FindAngleBisector(p, a, b): rotate ray p->a by half the angle
   * towards p->b, then cut the resulting ray with the line ab.
   */
  function angleBisector(p, a, b) {
    const u = sub(a, p), v = sub(b, p);
    const lu = len(u), lv = len(v);
    if (lu < EPS || lv < EPS) return null;
    const theta = Math.acos(Math.max(-1, Math.min(1, dot(u, v) / (lu * lv)))) / 2;
    const ori = cross(u, v) > 0 ? 1 : -1;
    const ct = Math.cos(theta), st = Math.sin(theta);
    const turned = { x: p.x + ct * u.x - ori * st * u.y, y: p.y + ori * st * u.x + ct * u.y };
    return intersect(p, turned, a, b);
  }

  /** Applet Reset() on its 400 by 300 canvas, with its ShowNames default. */
  function start() {
    const w = 400, h = 300, r = 80;
    const cx = w / 2, cy = Math.floor((h * 2) / 3) + 25;
    const a30 = 0.5235987755982988;
    return {
      A: { x: cx - r, y: cy - 40 },
      B: { x: cx + r * Math.cos(a30) + 10 - 20, y: cy - 80 },
      C: { x: cx + r * Math.cos(a30) + 10, y: cy + r * Math.sin(a30) + 30 },
      showNames: true,
      showPremise: false,
      showConclusion: false,
      showProof: false,
    };
  }

  function move(s, name, q) {
    if (!["A", "B", "C"].includes(name) || !finite(q)) return s;
    return Object.assign({}, s, { [name]: {
      x: Math.max(MARGIN, Math.min(WIDTH - MARGIN, q.x)),
      y: Math.max(MARGIN, Math.min(BOARD_HEIGHT - MARGIN, q.y)),
    } });
  }

  function option(s, name, value) {
    if (!["showNames", "showPremise", "showConclusion", "showProof"].includes(name)) return s;
    return Object.assign({}, s, { [name]: !!value });
  }

  /** Everything Draw() works out, or null-valued points in its three bail-outs. */
  function compute(s) {
    const { A, B, C } = s;
    const blank = { A, B, C, O: null, R: 0, T: null, K: null, M: null, X: null, Y: null, far: false };
    const O = circumcenter(A, B, C);
    if (!O) return blank;
    // GetCircle(): the mean of the three distances, which is the radius for
    // a genuine circumcircle.
    const R = (dist(O, A) + dist(O, B) + dist(O, C)) / 3;
    const tangentA = perpEnd(A, O);
    const T = intersect(A, tangentA, B, C);
    if (!T || dist(T, O) > 10000) return Object.assign({}, blank, { O, R, T, far: !!T });

    // Draw() picks the farther intersection as K, the nearer as M (a tie
    // chooses B), and labels them the other way round for the second case.
    const K = dist(T, B) >= dist(T, C) ? B : C;
    const M = K === B ? C : B;
    let X = angleBisector(T, A, K);
    let Y = X ? intersect(T, X, A, M) : null;
    if (!X || !Y) return Object.assign({}, blank, { O, R, T });
    if (K === C) { const tmp = X; X = Y; Y = tmp; }
    return { A, B, C, O, R, T, K, M, X, Y, far: false };
  }

  /** Angle at v between the rays v->p and v->q, in radians, in [0, PI]. */
  function angle(v, p, q) {
    const a = sub(p, v), b = sub(q, v);
    if (len(a) < EPS || len(b) < EPS) return NaN;
    return Math.acos(Math.max(-1, Math.min(1, dot(a, b) / (len(a) * len(b)))));
  }

  /** A status line that describes the figure; there is no win or loss. */
  function describe(f) {
    if (!f.O) return "The three corners lie on one line, so there is no circle.";
    if (!f.T) return "The tangent at A is parallel to the line BC, so T is at infinity and the figure is not drawn.";
    if (f.far) return "T is more than 10000 units from the circle: the applet stops drawing here.";
    const ax = dist(f.A, f.X), ay = dist(f.A, f.Y);
    return "AX = " + ax.toFixed(1) + " and AY = " + ay.toFixed(1) +
      ": triangle AXY is isosceles, so the two parts cut off from A are equal.";
  }

  /** A demo: a play never ends in a win, a loss or a done state. */
  function result() { return null; }

  return {
    WIDTH, HEIGHT, BOARD_HEIGHT, MARGIN,
    start, compute, move, option, describe, result,
    circumcenter, intersect, perpEnd, angleBisector, dist, angle, cross, dot, sub,
  };
})();
