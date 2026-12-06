"use strict";

/*
 * Square In Chair, from Alexander Bogomolny's applet SquareInChair
 * ("A Square in the Chair", an observation of Douglas Rogers).
 *
 * A right triangle ABC (right angle at C) carries a square on each side: the
 * Bride's Chair. The picture shows it twice. The first drawing has the square
 * CRMS whose corner M is the foot of the bisector of the right angle, with R
 * on AC and S on BC. The second drawing is a copy with the two "rafters" AK
 * and BF. The copy is mirrored in position: its centroid sits as far from the
 * right edge as the original's does from the left, so sliding the triangle to
 * the middle lays one drawing on the other, and the rafters turn out to cross
 * the legs exactly at R and S. The reason: with a = BC and b = AC,
 * CR = CS = ab / (a + b), and that is also how far M is from each leg.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, SquareInChairCore, so the page loads it with
 * a plain <script> and porting/check-square-in-chair.mjs loads it in Node.
 *
 * The position is plain data: the three corners as {x, y} in board units
 * (y grows downwards) and the angle at A. Functions take a position and return
 * a new one; they do not change what they are given.
 */
const SquareInChairCore = (() => {
  const WIDTH = 600;      // the applet's width on its page
  const HEIGHT = 360;     // its 400, less the strip of controls below
  const SNAP = 4;         // |shift| below this counts as 0 (applet's FindShift)
  const SHORT = 1;        // a side shorter than this has no length
  const MARGIN = 6;

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const copy = (p) => ({ x: p.x, y: p.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const lerp = (p, q, t) => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });

  /** The applet's Rotate: `p` turned about `centre`, in the sense `dir` (1 or -1). */
  function rotate(centre, p, angle, dir) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const dx = p.x - centre.x, dy = p.y - centre.y;
    return { x: centre.x + c * dx - dir * s * dy, y: centre.y + dir * s * dx + c * dy };
  }

  /** A quarter turn, exact (no cosine of 90 degrees). */
  function quarter(centre, p, dir) {
    return { x: centre.x - dir * (p.y - centre.y), y: centre.y + dir * (p.x - centre.x) };
  }

  /**
   * The right-angle corner for hypotenuse AB with the given angle at A: the
   * applet's ComputeC. Written as a projection, it needs no line crossing and
   * so stays defined when A and B coincide.
   */
  function computeC(A, B, angle) {
    const along = rotate(A, B, angle, -1);
    return lerp(A, along, Math.cos(angle));
  }

  /** The applet's FindOrientation. */
  function orientation(A, B, C) {
    const v = C.x * (A.y - B.y) + C.y * (B.x - A.x) + (A.x * B.y - B.x * A.y);
    return v > 0 ? 1 : -1;
  }

  /** The applet's starting triangle: 30 degrees at A. */
  function start() {
    const y = (HEIGHT * 9) / 15;
    const A = { x: WIDTH / 8, y };
    const B = { x: WIDTH / 2 - WIDTH / 8 - 20, y };
    const angle = Math.PI / 6;
    return { A, B, C: computeC(A, B, angle), angle };
  }

  /**
   * The position after corner `name` ("A", "B" or "C") is dragged to `p`.
   * A or B moves freely and C follows, keeping the angle at A. C slides on the
   * circle with diameter AB, so the angle at C stays right; if it crosses AB
   * the names A and B change places, as in the applet.
   */
  function dragVertex(state, name, p) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
    if (name === "A" || name === "B") {
      const q = { x: clamp(p.x, MARGIN, WIDTH - MARGIN), y: clamp(p.y, MARGIN, HEIGHT - MARGIN) };
      const A = name === "A" ? q : copy(state.A);
      const B = name === "B" ? q : copy(state.B);
      return { A, B, C: computeC(A, B, state.angle), angle: state.angle };
    }
    if (name !== "C") return null;
    let A = copy(state.A), B = copy(state.B);
    const mid = lerp(A, B, 0.5), r = dist(A, B) / 2, d = dist(mid, p);
    let C;
    if (r === 0) C = mid;
    else if (d === 0) C = copy(state.C);
    else C = lerp(mid, p, r / d);
    // A corner dropped within a unit of A or B lands on it.
    if (r > 0 && dist(A, C) < SHORT) C = copy(A);
    else if (r > 0 && dist(B, C) < SHORT) C = copy(B);
    const flatAtA = C.x === A.x && C.y === A.y;
    const flatAtB = C.x === B.x && C.y === B.y;
    if (!flatAtA && !flatAtB && orientation(A, B, C) === 1) { const t = A; A = B; B = t; }
    const angle = dist(A, B) === 0 ? state.angle : Math.atan2(dist(B, C), dist(A, C));
    return { A, B, C, angle };
  }

  const centroid = (s) => ({ x: (s.A.x + s.B.x + s.C.x) / 3, y: (s.A.y + s.B.y + s.C.y) / 3 });

  /** The whole triangle slid by (dx, dy). Its centre is kept on the board. */
  function translate(state, dx, dy) {
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return null;
    const g = centroid(state);
    const mx = clamp(g.x + dx, Math.min(0, g.x), Math.max(WIDTH, g.x)) - g.x;
    const my = clamp(g.y + dy, Math.min(0, g.y), Math.max(HEIGHT, g.y)) - g.y;
    const d = { x: mx, y: my };
    return { A: add(state.A, d), B: add(state.B, d), C: add(state.C, d), angle: state.angle };
  }

  /** How far to the right of the triangle its copy is drawn (FindShift). */
  function shift(state) {
    const s = WIDTH - 2 * centroid(state).x;
    return Math.abs(s) < SNAP ? 0 : s;
  }

  /** The triangle slid sideways to the middle, where the two drawings meet. */
  function bringTogether(state) {
    return translate(state, WIDTH / 2 - centroid(state).x, 0);
  }

  /** The three squares, all outside the triangle, with the applet's corner names. */
  function squares(A, B, C) {
    return {
      F: quarter(A, C, -1),   // square on AC, next to A
      X: quarter(C, A, 1),    // square on AC, next to C
      E: quarter(C, B, -1),   // square on BC, next to C
      K: quarter(B, C, 1),    // square on BC, next to B
      P: quarter(B, A, -1),   // square on AB, next to B
      Q: quarter(A, B, 1),    // square on AB, next to A
    };
  }

  /** Where line pq crosses line uv, or null when they do not cross at one point. */
  function cross(p, q, u, v) {
    const rx = q.x - p.x, ry = q.y - p.y, sx = v.x - u.x, sy = v.y - u.y;
    const det = rx * sy - ry * sx;
    const size = Math.hypot(rx, ry) * Math.hypot(sx, sy);
    if (!size || Math.abs(det) <= 1e-9 * size) return null;
    const t = ((u.x - p.x) * sy - (u.y - p.y) * sx) / det;
    return { x: p.x + rx * t, y: p.y + ry * t };
  }

  /** Everything that is drawn, and the numbers behind it. */
  function figure(state) {
    const { A, B, C } = state;
    const a = dist(B, C), b = dist(A, C), c = dist(A, B);
    const sum = a + b;
    // M divides AB as b : a (the bisector theorem); R and S are its feet.
    const M = sum ? lerp(A, B, b / sum) : copy(C);
    const R = sum ? lerp(C, A, a / sum) : copy(C);
    const S = sum ? lerp(C, B, b / sum) : copy(C);
    const sq = squares(A, B, C);
    const flat = a < SHORT || b < SHORT;
    return Object.assign({
      A: copy(A), B: copy(B), C: copy(C), M, R, S,
      a, b, c,
      side: sum ? (a * b) / sum : 0,
      // The rafters' own crossings with the legs, found without using R or S.
      crossS: flat ? null : cross(A, sq.K, B, C),
      crossR: flat ? null : cross(B, sq.F, A, C),
      flat,
      shift: shift(state),
      centroid: centroid(state),
    }, sq);
  }

  /** "done" when the two drawings lie on each other over a real triangle. */
  function result(state) {
    const f = figure(state);
    return f.shift === 0 && !f.flat ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, SNAP, SHORT, MARGIN,
    start, computeC, orientation, rotate, dragVertex, translate, bringTogether,
    centroid, shift, figure, cross, result, dist,
  };
})();
