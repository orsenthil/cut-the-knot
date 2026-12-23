"use strict";

/*
 * Parallelogram Iterations, from Alexander Bogomolny's Java applet
 * ParallelogramIterations (cut-the-knot.org/Curriculum/Geometry/
 * ParallelogramIterations.shtml; the live page still embeds the applet).
 *
 * Fabian Rothelius' rule takes a parallelogram A B C D and makes
 *
 *   A' = (A + B)/2,  D' = (A + D)/2,
 *   B' = A' + C - A, C' = D' + C - A,
 *
 * then repeats the rule on the newest parallelogram. The bytecode's Compute()
 * keeps a vector of parallelograms, Iterate() reads its last element, and
 * GetC(A,B,D) returns B + D - A. The spinner N runs from 0 to 200 step 1.
 *
 * On side vectors u = B-A and v = D-A the rule sends (u,v) to (u+v, (v-u)/2),
 * a linear map Q with complex eigenvalues (3 +/- i sqrt(7))/4, both of modulus
 * 1. Hence every corner of every copy lies on one of three ellipses with a
 * common centre and common axes; for the shape with AD = AB/sqrt(2) and
 * angle DAB = pi - arctan(sqrt(7)) those ellipses are concentric circles.
 *
 * No DOM, no storage: positions are plain data and this file defines exactly
 * one global, ParallelogramIterationsCore.
 */

const ParallelogramIterationsCore = (() => {
  // The applet is 500x500; A starts at (W/5, H/2), B at A+(80,50), D at
  // A+(50,-40).  Only A, B and D are draggable; C is always B+D-A.
  const WIDTH = 500;
  const HEIGHT = 500;
  const MARGIN = 8;
  const MIN_N = 0;
  const MAX_N = 200;
  const HANDLES = ["A", "B", "D"];
  const CORNERS = ["A", "B", "C", "D"];

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const copy = (p) => ({ x: p.x, y: p.y });
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  function clampPoint(p) {
    if (!finite(p)) return null;
    return { x: clamp(p.x, MARGIN, WIDTH - MARGIN), y: clamp(p.y, MARGIN, HEIGHT - MARGIN) };
  }

  /** GetC(A,B,D) in the applet: B + D - A. */
  function getC(A, B, D) {
    return { x: B.x + D.x - A.x, y: B.y + D.y - A.y };
  }

  /** A position from arbitrary corners, without the board clamp: used by tests. */
  function fromCorners(options) {
    const o = options || {};
    const A = copy(o.A || { x: 0, y: 0 });
    const B = copy(o.B || { x: 1, y: 0 });
    const D = copy(o.D || { x: 0, y: 1 });
    return {
      A, B, D, C: getC(A, B, D),
      n: clamp(Math.round(Number.isFinite(o.n) ? o.n : MIN_N), MIN_N, MAX_N),
      showOrbits: o.showOrbits === undefined ? false : !!o.showOrbits,
      explored: false,
    };
  }

  /** The picture the applet opens with, in board units. */
  function start(options) {
    const o = options || {};
    const A = { x: WIDTH / 5, y: HEIGHT / 2 };
    const B = { x: A.x + 80, y: A.y + 50 };
    const D = { x: A.x + 50, y: A.y - 40 };
    const s = fromCorners({
      A, B, D,
      n: o.n,
      showOrbits: o.showOrbits,
    });
    // Explicit corners (used when restoring a saved position) are clamped,
    // just as a pointer drag is; C still follows B + D - A.
    if (finite(o.A)) s.A = clampPoint(o.A);
    if (finite(o.B)) s.B = clampPoint(o.B);
    if (finite(o.D)) s.D = clampPoint(o.D);
    s.C = getC(s.A, s.B, s.D);
    return s;
  }

  /**
   * One Iterate() call: the four vertices of the next parallelogram, in the
   * applet's order [A', B', C', D'].
   */
  function step(para) {
    const A = para[0], B = para[1], C = para[2], D = para[3];
    const Ap = mid(A, B);
    const Dp = mid(A, D);
    const Bp = { x: Ap.x + C.x - A.x, y: Ap.y + C.y - A.y };
    const Cp = { x: Dp.x + C.x - A.x, y: Dp.y + C.y - A.y };
    return [Ap, Bp, Cp, Dp];
  }

  /** Compute(): the opening parallelogram plus exactly n iterations. */
  function chain(s, nOverride) {
    const n = clamp(Math.round(Number.isFinite(nOverride) ? nOverride : s.n), MIN_N, MAX_N);
    const out = [[copy(s.A), copy(s.B), copy(s.C), copy(s.D)]];
    for (let k = 0; k < n; k++) out.push(step(out[out.length - 1]));
    return out;
  }

  /** The moves the page offers: three handles, a spinner and a view toggle. */
  function legalMoves() {
    return { handles: HANDLES.slice(), iterations: [MIN_N, MAX_N], toggles: ["showOrbits"] };
  }

  /** A move returns a new position, or null when the move is not allowed. */
  function move(s, m) {
    if (!s || !m) return null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name)) return null;
      const p = clampPoint(m.point);
      if (!p) return null;
      const next = Object.assign({}, s, { [m.name]: p, explored: true });
      next.C = getC(next.A, next.B, next.D);
      return next;
    }
    if (m.type === "iterations") {
      if (!Number.isFinite(m.n)) return null;
      const n = clamp(Math.round(m.n), MIN_N, MAX_N);
      if (n === s.n) return s;
      return Object.assign({}, s, { n, explored: true });
    }
    if (m.type === "showOrbits") {
      const on = !!m.value;
      if (on === s.showOrbits) return s;
      return Object.assign({}, s, { showOrbits: on, explored: true });
    }
    if (m.type === "reset") {
      // Restore the opening corners and iteration count; the view stays as it was.
      return start({ n: s.n, showOrbits: s.showOrbits });
    }
    return null;
  }

  /** No win and no loss: an illustration is finished once it has been explored. */
  function result(s) {
    return s && s.explored ? "done" : null;
  }

  /* --------------------------------------------------- the ellipse machinery */

  const mat = (a, b, c, d) => [[a, b], [c, d]];
  const mmul = (X, Y) => [
    [X[0][0] * Y[0][0] + X[0][1] * Y[1][0], X[0][0] * Y[0][1] + X[0][1] * Y[1][1]],
    [X[1][0] * Y[0][0] + X[1][1] * Y[1][0], X[1][0] * Y[0][1] + X[1][1] * Y[1][1]],
  ];
  const mvec = (X, p) => ({ x: X[0][0] * p.x + X[0][1] * p.y, y: X[1][0] * p.x + X[1][1] * p.y });
  const inv2 = (X) => {
    const d = X[0][0] * X[1][1] - X[0][1] * X[1][0];
    if (!d) return null;
    return mat(X[1][1] / d, -X[0][1] / d, -X[1][0] / d, X[0][0] / d);
  };
  const cross3 = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const norm3 = (v) => Math.hypot(v[0], v[1], v[2]);

  /** Solve Q^T H Q = H for a symmetric positive H: the ellipse of an orbit. */
  function invariantForm(Q) {
    const a = Q[0][0], b = Q[0][1], c = Q[1][0], d = Q[1][1];
    const rows = [
      [a * a - 1, 2 * a * c, c * c],
      [a * b, a * d + b * c - 1, c * d],
      [b * b, 2 * b * d, d * d - 1],
    ];
    const pairs = [[0, 1], [0, 2], [1, 2]];
    let h = null;
    for (const [i, j] of pairs) {
      const candidate = cross3(rows[i], rows[j]);
      if (!h || norm3(candidate) > norm3(h)) h = candidate;
    }
    if (!h || norm3(h) < 1e-10) return null;
    if (h[0] < 0 || (Math.abs(h[0]) < 1e-12 && h[2] < 0)) h = h.map((x) => -x);
    const scale = Math.abs(h[0]) + Math.abs(h[2]) || 1;
    return mat(h[0] / scale, h[1] / scale, h[1] / scale, h[2] / scale);
  }

  const quad = (p, H) => p.x * (H[0][0] * p.x + H[0][1] * p.y) + p.y * (H[1][0] * p.x + H[1][1] * p.y);

  /**
   * The affine map behind one iteration, its fixed centre and the common
   * ellipse shape. Q is written in board coordinates: Q = U M U^-1 with
   * U = [u v] and M = [[1,-1/2],[1,1/2]]. Then x' = Q x + t.
   */
  function geometry(s) {
    const u = sub(s.B, s.A), v = sub(s.D, s.A);
    const det = u.x * v.y - u.y * v.x;
    if (!Number.isFinite(det) || Math.abs(det) < 1e-9) return null;
    const U = mat(u.x, v.x, u.y, v.y);
    const Ui = inv2(U);
    if (!Ui) return null;
    const Q = mmul(mmul(U, mat(1, -0.5, 1, 0.5)), Ui);
    const t = add(sub(s.A, mvec(Q, s.A)), mul(u, 0.5));
    const IminusQ = mat(1 - Q[0][0], -Q[0][1], -Q[1][0], 1 - Q[1][1]);
    const inverse = inv2(IminusQ);
    if (!inverse) return null;
    const center = mvec(inverse, t); // the fixed point of x -> Qx + t
    const H = invariantForm(Q);
    if (!H) return null;

    const radii = {
      A: quad(sub(s.A, center), H),
      B: quad(sub(s.B, center), H),
      CD: quad(sub(s.C, center), H),
    };
    // x^T H x = 1 has these semi-axes and tilt (in SVG's y-down coordinates).
    const p = H[0][0], q = H[0][1], r = H[1][1];
    const delta = Math.sqrt((p - r) ** 2 + 4 * q * q);
    const lamMax = (p + r + delta) / 2, lamMin = (p + r - delta) / 2;
    const axes = {
      a: lamMax > 0 ? 1 / Math.sqrt(lamMax) : Infinity,
      b: lamMin > 0 ? 1 / Math.sqrt(lamMin) : Infinity,
      angle: 0.5 * Math.atan2(2 * q, p - r) * 180 / Math.PI,
    };
    const biggest = Math.max(Math.abs(p), Math.abs(q), Math.abs(r));
    const circle = Math.abs(p - r) < 1e-8 * biggest && Math.abs(q) < 1e-8 * biggest;
    return { Q, t, center, H, radii, axes, circle };
  }

  /** Everything the page needs for one redraw. */
  function compute(s) {
    return {
      corners: [copy(s.A), copy(s.B), copy(s.C), copy(s.D)],
      chain: chain(s),
      geometry: geometry(s),
      n: s.n,
    };
  }

  /** The special parallelogram from the page: AD = AB/sqrt(2), angle pi-atan(sqrt(7)). */
  function specialStart(options) {
    const o = options || {};
    const scale = Number.isFinite(o.scale) && o.scale > 0 ? o.scale : Math.SQRT2;
    const A = o.A || { x: 0, y: 0 };
    const u = { x: scale, y: 0 };
    // v/u = (-1 + i sqrt(7))/4: |v| = scale/sqrt(2) and the angle from
    // u to v is pi - arctan(sqrt(7)), exactly the page's special shape.
    const v = { x: -scale / 4, y: scale * Math.sqrt(7) / 4 };
    return fromCorners({
      A, B: add(A, u), D: add(A, v), n: o.n, showOrbits: o.showOrbits,
    });
  }

  /** A plain sentence for the status line; the illustration has no winner. */
  function describe(s) {
    const g = geometry(s);
    if (!g) {
      return "A, B and D are in one straight line, so there is no parallelogram to iterate. Move one of the blue points.";
    }
    if (s.n === 0) {
      return s.explored
        ? "A, B and D moved and C followed. Only the first parallelogram is shown; increase Iterations to build the copies."
        : "The first parallelogram is shown. Increase Iterations to build the copies, one after another.";
    }
    const curve = g.circle ? "three circles with one centre" : "three ellipses with one centre and common axes";
    return `${s.n} iteration${s.n === 1 ? "" : "s"}: every corner of every copy stays on ${curve}. The newest copy is highlighted.`;
  }

  return {
    WIDTH, HEIGHT, MARGIN, MIN_N, MAX_N, HANDLES, CORNERS,
    add, sub, mul, mid, copy, clamp, clampPoint, finite, getC,
    fromCorners, start, step, chain, legalMoves, move, result,
    mmul, mvec, inv2, invariantForm, quad, geometry, compute, specialStart, describe,
  };
})();
