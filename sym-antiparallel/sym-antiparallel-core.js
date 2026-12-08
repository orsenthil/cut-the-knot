"use strict";

/*
 * Symmedian and Antiparallel, from Alexander Bogomolny's applet SymAntiparallel.
 *
 * A triangle ABC, the line from C that is the mirror image of the median in
 * the bisector of angle C (the symmedian), and a point T on it. Through T draw
 * the line UV parallel to the tangent of the circle ABC at C; U is on CA and
 * V is on CB. Such a line is "antiparallel" to AB: triangle CUV is similar to
 * triangle CBA, turned over. The fact the applet shows is that T is always
 * the midpoint of UV: a symmedian halves every antiparallel to the opposite side.
 *
 * The applet finds the symmedian foot S on AB from AS : SB = CA^2 : CB^2,
 * so S = (CB^2 A + CA^2 B) / (CA^2 + CB^2). T lives on line CS, and the applet
 * keeps T at the same fraction of the way from C to S when a corner moves;
 * this core stores that fraction as `t`, so T = C + t (S - C).
 *
 * This file is the geometry and nothing else: no document, no window.
 * It defines one global, SymAntiparallelCore. The position is plain data
 * (corner points and the fraction t); functions return new positions.
 */
const SymAntiparallelCore = (() => {
  const WIDTH = 400, HEIGHT = 300, EDGE = 10; // the applet's canvas (400 x 300 "will do")
  const CORNERS = ["A", "B", "C"];

  const sq = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
  const cross = (o, p, q) => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** The applet's Reset: C above the middle, A and B low on either side; T 0.4 of the way along CS. */
  function start() {
    const r = Math.floor(Math.min(WIDTH, HEIGHT) / 3);
    const cx = Math.floor(WIDTH / 2), cy = Math.floor(HEIGHT / 2);
    return {
      C: { x: cx + r * Math.cos(1.0471975511965976), y: cy - r * Math.sin(1.0471975511965976) },
      A: { x: cx - r, y: cy + 70 },
      B: { x: cx + r, y: cy + 80 },
      t: 0.4,
      names: true,
      moves: 0,
      explored: false,
    };
  }

  /** Foot S of the symmedian from C on AB (the applet's GetSymmedian). */
  function symmedianFoot(C, A, B) {
    const ca = sq(C, A), cb = sq(C, B), sum = ca + cb;
    const wa = cb / sum, wb = ca / sum;
    return { x: wa * A.x + wb * B.x, y: wa * A.y + wb * B.y };
  }

  /** Circumcenter of ABC, or null when the three points are (nearly) in a line. */
  function circumcenter(A, B, C) {
    const d = 2 * (A.x * (B.y - C.y) + B.x * (C.y - A.y) + C.x * (A.y - B.y));
    if (Math.abs(d) < 1e-9) return null;
    const a2 = A.x * A.x + A.y * A.y, b2 = B.x * B.x + B.y * B.y, c2 = C.x * C.x + C.y * C.y;
    return {
      x: (a2 * (B.y - C.y) + b2 * (C.y - A.y) + c2 * (A.y - B.y)) / d,
      y: (a2 * (C.x - B.x) + b2 * (A.x - C.x) + c2 * (B.x - A.x)) / d,
    };
  }

  /** Where the line through P with direction d meets the line through Q and R. */
  function meet(P, d, Q, R) {
    const e = { x: R.x - Q.x, y: R.y - Q.y };
    const den = d.x * e.y - d.y * e.x;
    if (Math.abs(den) < 1e-12) return null;
    const s = ((Q.x - P.x) * e.y - (Q.y - P.y) * e.x) / den;
    return { x: P.x + s * d.x, y: P.y + s * d.y };
  }

  /** The point T for a position. */
  function pointT(s, S) {
    return { x: s.C.x + s.t * (S.x - s.C.x), y: s.C.y + s.t * (S.y - s.C.y) };
  }

  /**
   * Everything the picture shows. `degenerate` is true when A, B, C are in a
   * line (no circle, no symmedian worth drawing). U and V come from the
   * antiparallel through T, as in the applet's GetAntiparallel.
   */
  function compute(s) {
    const { A, B, C } = s;
    const O = circumcenter(A, B, C);
    const S = symmedianFoot(C, A, B);
    const M = midpoint(A, B);
    const T = pointT(s, S);
    const out = { O, S, M, T, U: null, V: null, degenerate: !O || Math.abs(cross(A, B, C)) < 1e-6 };
    if (out.degenerate) return out;
    const tangent = { x: C.y - O.y, y: O.x - C.x }; // perpendicular to OC: the tangent at C
    out.U = meet(T, tangent, C, A);
    out.V = meet(T, tangent, C, B);
    if (!out.U || !out.V) out.degenerate = true;
    else out.sOnA = (S.x - M.x) * (A.x - M.x) + (S.y - M.y) * (A.y - M.y) >= 0; // S between A and M
    return out;
  }

  const settle = (s) => ({ ...s, explored: s.explored || s.moves >= 3 });

  /** Move a corner (A, B or C) to p, kept inside the canvas. T keeps its fraction t. */
  function withPoint(s, name, p) {
    const q = { x: clamp(p.x, EDGE, WIDTH - EDGE), y: clamp(p.y, EDGE, HEIGHT - EDGE) };
    return settle({ ...s, [name]: q, moves: s.moves + 1 });
  }

  /** The nearest point to p on line CS, kept inside the canvas; also its fraction t. */
  function projectOnSymmedian(s, p) {
    const S = symmedianFoot(s.C, s.A, s.B);
    const dx = S.x - s.C.x, dy = S.y - s.C.y, len2 = dx * dx + dy * dy;
    if (!len2) return { t: s.t, point: pointT(s, S) };
    let t = ((p.x - s.C.x) * dx + (p.y - s.C.y) * dy) / len2;
    // keep T on the canvas
    let lo = -Infinity, hi = Infinity;
    for (const [c0, dd, max] of [[s.C.x, dx, WIDTH - EDGE], [s.C.y, dy, HEIGHT - EDGE]]) {
      if (Math.abs(dd) < 1e-12) continue;
      const a = (EDGE - c0) / dd, b = (max - c0) / dd;
      lo = Math.max(lo, Math.min(a, b));
      hi = Math.min(hi, Math.max(a, b));
    }
    if (lo <= hi) t = clamp(t, lo, hi);
    return { t, point: { x: s.C.x + t * dx, y: s.C.y + t * dy } };
  }

  /** Drag T to (near) p: it slides along the symmedian. */
  function withT(s, p) {
    const pr = projectOnSymmedian(s, p);
    return settle({ ...s, t: pr.t, moves: s.moves + 1 });
  }

  const withNames = (s, on) => ({ ...s, names: Boolean(on) });

  /** The angles (degrees) ACS and MCB; the symmedian is the mirror of the median, so they are equal. */
  function angleAt(V, P, Q) {
    const a = { x: P.x - V.x, y: P.y - V.y }, b = { x: Q.x - V.x, y: Q.y - V.y };
    const c = (a.x * b.x + a.y * b.y) / (Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y));
    return Math.acos(clamp(c, -1, 1)) * 180 / Math.PI;
  }

  return {
    WIDTH, HEIGHT, EDGE, CORNERS,
    start, compute, symmedianFoot, circumcenter, pointT, projectOnSymmedian,
    withPoint, withT, withNames, angleAt, sq, cross, midpoint,
  };
})();
