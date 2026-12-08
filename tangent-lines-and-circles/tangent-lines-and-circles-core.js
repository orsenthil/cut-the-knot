"use strict";

/*
 * Tangent Lines and Circles, from Alexander Bogomolny's applet TangentLinesAndCircles.
 *
 * Four corners A0..A3 of a convex quadrilateral give four lines Lk = Ak A(k+1).
 * For each k the applet takes the triangle made by L(k-1), Lk and L(k+1) and
 * draws the circle tangent to all three lines on the side of Lk away from the
 * quadrilateral: the incircle or the excircle opposite the far intersection,
 * chosen by comparing the orientation of Ak A(k+1) with the midpoint M of A1A3.
 * Mk joins the two tangency points on L(k-1) and L(k+1), and Ek = Mk ∩ M(k+1).
 * The theorem on the page: E1E3 passes through M; E0E1E2E3 is a parallelogram;
 * the four circle centres lie on a circle; and the four long tangent chords all
 * equal the quadrilateral's semiperimeter.
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, TangentLinesAndCirclesCore, so the page loads it with a
 * plain <script> and porting/check-tangent-lines-and-circles.mjs loads it in Node.
 * Positions are plain data: four points, three option flags and a circle cache
 * for the applet's "keep the old circle when the lines are parallel" rule.
 */
const TangentLinesAndCirclesCore = (() => {
  // The applet's page embeds it on a 560 x 500 panel; the canvas is the part
  // above the option row. Reset() uses centre (W/2, H/2) and radius min(W,H)/5.
  const WIDTH = 560;
  const HEIGHT = 450;
  const MARGIN = 10;
  const EPS = 1e-10;
  const ANGLES = [-Math.PI / 8, -3 * Math.PI / 4, -4.123340357836604, -5.105088062083414];

  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const len = (p) => Math.hypot(p.x, p.y);
  const dist = (p, q) => len(sub(p, q));
  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });

  /** GeoSDoub.FindOrientation: +1 when c is left of a->b in screen coordinates, -1 otherwise (0 -> -1). */
  function orient(a, b, c) {
    return cross(sub(b, a), sub(c, a)) > 0 ? 1 : -1;
  }

  /** GeoSDoub.ComputeAngle: the angle at a, from the three side lengths. */
  function angleAt(a, b, c) {
    const ab = dist(a, b), ac = dist(a, c), bc = dist(b, c);
    if (!ab || !ac) return 0;
    return Math.acos(Math.max(-1, Math.min(1, (ab * ab + ac * ac - bc * bc) / (2 * ab * ac))));
  }

  /** GeoSDoub.Rotate: turn a->b through t, with the orientation-sensitive sign s. */
  function rotate(a, b, t, s) {
    const co = Math.cos(t), si = Math.sin(t);
    return {
      x: a.x + co * (b.x - a.x) - s * si * (b.y - a.y),
      y: a.y + s * si * (b.x - a.x) + co * (b.y - a.y),
    };
  }

  /** Line intersection, null for parallel lines (the applet gets NaN instead). */
  function intersect(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c), den = cross(r, s);
    if (Math.abs(den) < EPS * (1 + len(r) * len(s))) return null;
    const t = cross(sub(c, a), s) / den;
    return { x: a.x + r.x * t, y: a.y + r.y * t };
  }

  /** Foot of the perpendicular from p to line ab: GeoSDoub.NearestPoint. */
  function foot(p, a, b) {
    const d = sub(b, a), n = d.x * d.x + d.y * d.y;
    if (n < EPS) return a;
    const t = ((p.x - a.x) * d.x + (p.y - a.y) * d.y) / n;
    return { x: a.x + d.x * t, y: a.y + d.y * t };
  }
  const lineDist = (p, a, b) => dist(p, foot(p, a, b));

  /** GeoSDoub.FindIncenter(P,U,V): intersect the two internal angle bisectors. */
  function incenter(P, U, V) {
    const s = orient(P, U, V);
    return intersect(P, rotate(P, U, angleAt(P, U, V) / 2, s),
      U, rotate(U, V, angleAt(U, V, P) / 2, s));
  }

  /** GeoSDoub.FindExcenter(P,U,V): intersect the two external bisectors at U and V. */
  function excenter(P, U, V) {
    const s = orient(U, P, V);
    return intersect(U, rotate(U, V, (Math.PI - angleAt(U, P, V)) / 2, s),
      V, rotate(V, U, (Math.PI - angleAt(V, P, U)) / 2, -s));
  }

  function circumcenter(a, b, c) {
    return intersect(mid(a, b), rotate(mid(a, b), a, Math.PI / 2, 1),
      mid(b, c), rotate(mid(b, c), b, Math.PI / 2, 1));
  }

  /** The opening figure: Reset() puts the corners on a circle, in the applet's order. */
  function start(options) {
    const o = options || {};
    const r = Math.min(WIDTH, HEIGHT) / 5;
    const c = { x: WIDTH / 2, y: HEIGHT / 2 };
    return {
      A: ANGLES.map((t) => ({ x: c.x + r * Math.cos(t), y: c.y + r * Math.sin(t) })),
      showNames: !!o.showNames,
      showStatement: !!o.showStatement,
      showExtra: !!o.showExtra,
    };
  }

  /** Where a corner may be dragged: keep it on the board. */
  function clampPoint(state, name, q) {
    return {
      x: Math.max(MARGIN, Math.min(WIDTH - MARGIN, q.x)),
      y: Math.max(MARGIN, Math.min(HEIGHT - MARGIN, q.y)),
    };
  }

  function legalMoves() {
    return ["A0", "A1", "A2", "A3"];
  }

  function move(state, name, q) {
    if (!legalMoves().includes(name) || !q) return null;
    return Object.assign({}, state, { A: state.A.map((p, i) => i === Number(name[1]) ? clampPoint(state, name, q) : p) });
  }

  function option(state, name, value) {
    if (!["showNames", "showStatement", "showExtra"].includes(name)) return state;
    return Object.assign({}, state, { [name]: !!value });
  }

  /** A demo: dragging never wins or loses, so the record never sees an ending. */
  function result() {
    return null;
  }

  function convex(A) {
    const signs = [0, 1, 2, 3].map((k) => orient(A[k], A[(k + 1) % 4], A[(k + 2) % 4]));
    return signs.every((v) => v === signs[0]);
  }

  /**
   * The whole figure, in the applet's order of construction. `cache` is the
   * previous set of four circles: GetCircle(k) keeps the old one when the two
   * remote lines are parallel, exactly as the applet does.
   */
  function compute(state, cache) {
    const A = state.A;
    const M = mid(A[1], A[3]);
    const L = [0, 1, 2, 3].map((k) => [A[k], A[(k + 1) % 4]]);
    const old = cache || [null, null, null, null];
    const circles = old.slice(0, 4);

    for (let k = 0; k < 4; k++) {
      const next = (k + 1) % 4, prev = (k + 3) % 4;
      const P = intersect(L[next][0], L[next][1], L[prev][0], L[prev][1]);
      if (!P) continue; // keep circles[k]
      const U = A[k], V = A[next];
      let c = orient(U, V, M) === orient(U, V, P) ? excenter(P, U, V) : incenter(P, U, V);
      if (!c) continue;
      const r = (lineDist(c, L[prev][0], L[prev][1]) + lineDist(c, L[k][0], L[k][1]) +
        lineDist(c, L[next][0], L[next][1])) / 3;
      circles[k] = { x: c.x, y: c.y, r };
    }

    // T[l][k] is where circle C_l touches line L_k; only three exist per circle.
    const T = [0, 1, 2, 3].map(() => [null, null, null, null]);
    for (let k = 0; k < 4; k++) {
      if (!circles[k]) continue;
      for (const j of [(k + 3) % 4, k, (k + 1) % 4]) T[k][j] = foot(circles[k], L[j][0], L[j][1]);
    }

    // Mk joins the two outer tangency points; Ek is Mk ∩ M(k+1).
    const E = [null, null, null, null];
    for (let k = 0; k < 4; k++) {
      const n = (k + 1) % 4, p = (k + 3) % 4;
      if (!T[k][p] || !T[k][n] || !T[n][k] || !T[n][(n + 1) % 4]) continue;
      E[k] = intersect(T[k][p], T[k][n], T[n][(n + 1) % 4], T[n][k]);
    }

    const O = circles[0] && circles[1] && circles[2] ? circumcenter(circles[0], circles[1], circles[2]) : null;
    const oneCircle = O ? { x: O.x, y: O.y,
      r: (dist(O, circles[0]) + dist(O, circles[1]) + dist(O, circles[2])) / 3 } : null;
    const S02 = intersect(L[0][0], L[0][1], L[2][0], L[2][1]);
    const S13 = intersect(L[1][0], L[1][1], L[3][0], L[3][1]);
    return { A, M, L, circles, T, E, O, oneCircle, S02, S13, convex: convex(A) };
  }

  /** The half-angles alpha (between L1,L3) and beta (between L0,L2) of the page. */
  function halfAngles(A) {
    const angle = (a, b, c, d) => {
      let t = Math.abs(Math.atan2(b.y - a.y, b.x - a.x) - Math.atan2(d.y - c.y, d.x - c.x)) % Math.PI;
      if (t > Math.PI / 2) t = Math.PI - t;
      return t / 2;
    };
    return { alpha: angle(A[1], A[2], A[3], A[0]), beta: angle(A[0], A[1], A[2], A[3]) };
  }

  /** Checks of every claim on the page; null where a point is missing. */
  function measure(f) {
    const { A, M, circles, T, E } = f;
    const s = A.reduce((sum, p, k) => sum + dist(p, A[(k + 1) % 4]), 0) / 2;
    const out = { semiperimeter: s, convex: f.convex };
    out.tangentResidual = Math.max(...circles.map((c, k) => c ? Math.max(...[(k + 3) % 4, k, (k + 1) % 4].map(
      (j) => Math.abs(lineDist(c, f.L[j][0], f.L[j][1]) - c.r))) : Infinity));
    out.outside = circles.every((c, k) => !c || orient(A[k], A[(k + 1) % 4], c) !== orient(A[k], A[(k + 1) % 4], M));
    out.collinear = E[1] && E[3] ? lineDist(M, E[1], E[3]) : null;
    out.parallelogram = E.every((p) => p) ? len({
      x: E[0].x + E[2].x - E[1].x - E[3].x,
      y: E[0].y + E[2].y - E[1].y - E[3].y,
    }) : null;
    const rs = circles.filter(Boolean).map((c) => dist(f.O || M, c));
    out.concyclic = f.O && rs.length === 4 ? Math.max(...rs) - Math.min(...rs) : null;
    const chord = (a, b) => a && b ? dist(a, b) : null;
    out.chords = [chord(T[0][1], T[2][1]), chord(T[0][3], T[2][3]),
      chord(T[1][0], T[3][0]), chord(T[1][2], T[3][2])];
    out.chordError = out.chords.some((v) => v === null || !Number.isFinite(v)) ? null :
      Math.max(...out.chords.map((v) => Math.abs(v - s)));
    const { alpha, beta } = halfAngles(A);
    out.alpha = alpha;
    out.beta = beta;
    const dTo = (p, a, b) => a && b ? lineDist(p, a, b) : null;
    const d30 = dTo(M, E[3], E[0]), d23 = dTo(M, E[2], E[3]);
    const d0 = dTo(E[1], E[3], E[0]), d1 = dTo(E[1], E[2], E[3]);
    out.ratioError = d30 && d23 && Math.cos(beta) ? Math.abs(d30 / d23 - Math.cos(alpha) / Math.cos(beta)) : null;
    out.d0Error = d0 ? Math.abs(d0 - dist(T[0][1], T[2][1]) * Math.cos(alpha)) : null;
    out.d1Error = d1 ? Math.abs(d1 - s * Math.cos(beta)) : null;
    // The page writes d(A2,E2E3) in this step; M is the midpoint of A1A3, so
    // the true identity uses A1 (as the next line on the page already does).
    out.middleError = d23 && E[2] && E[3] ? Math.abs(d23 -
      (lineDist(A[3], E[2], E[3]) + lineDist(A[1], E[2], E[3])) / 2) : null;
    out.sumError = d30 && d23 ? Math.abs(2 * d30 / Math.cos(alpha) - (dist(A[1], A[0]) + dist(A[3], A[0]))) +
      Math.abs(2 * d23 / Math.cos(beta) - (dist(A[1], A[0]) + dist(A[3], A[0]))) : null;
    return out;
  }

  /** The status line: a short reading of the figure, with measured numbers. */
  function describe(f, state) {
    const m = measure(f);
    if (!f.convex) return "The corners no longer make a convex quadrilateral, so the circles may cross the sides.";
    if (!f.E.every(Boolean) || !f.circles.every(Boolean)) {
      return "Two lines are parallel here, so an intersection has gone off the board: move a corner to bring it back.";
    }
    let text = "E1 E3 runs through M, the midpoint of A1 A3. The four circle centres lie on one circle, " +
      "and each long tangent chord is " + m.semiperimeter.toFixed(1) + " units, the semiperimeter.";
    if (state && state.showExtra && f.oneCircle) {
      text += " Alpha = " + (m.alpha * 180 / Math.PI).toFixed(1) + " degrees, beta = " +
        (m.beta * 180 / Math.PI).toFixed(1) + " degrees; their cosines set the spacing of the E parallelogram.";
    }
    return text;
  }

  return {
    WIDTH, HEIGHT, MARGIN, start, compute, measure, describe,
    legalMoves, move, option, result, clampPoint, convex, halfAngles,
    sub, cross, len, dist, mid, orient, angleAt, rotate, intersect, foot, lineDist,
    incenter, excenter, circumcenter,
  };
})();
