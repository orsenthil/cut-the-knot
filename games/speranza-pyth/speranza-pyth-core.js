"use strict";

/*
 * Speranza's Pythagoras, from Alexander Bogomolny's applet SperanzaPyth
 * (the proof is due to Gaetano Speranza).
 *
 * ABC has a right angle at C. The leg BC is stretched past C to B' until
 * BB' is as long as the hypotenuse AB, so ABB' is isosceles and the height
 * BH hits the middle H of AB'. With a = BC, b = CA, c = AB and
 * m = (c - a)/2, the height from H onto BB' is b/2, and it is also the
 * geometric mean of the two pieces a + m and m. So b² = 4m(a + m), and the
 * square on BB' (area c²) is the square a² plus four a-by-m rectangles R
 * plus four m-by-m squares Q: c² = a² + b².
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, SperanzaPythCore. compute() follows the
 * applet's SperanzaPythCanvas.Compute() point by point (AC, CA, ... are the
 * applet's names; X[0..10] are the corners of the pieces). The position is
 * plain data and every function returns a new one.
 */
const SperanzaPythCore = (() => {
  /* The page embeds the applet at 500 by 500. Its checkbox row (22) and the
     imprint line (10) leave a 500 by 468 canvas. */
  const WIDTH = 500;
  const HEIGHT = 468;
  const MARGIN = 6;
  const OPTIONS = ["names", "hint", "color"];

  const idiv = (a, b) => Math.trunc(a / b);
  const sqDist = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
  const dist = (p, q) => Math.sqrt(sqDist(p, q));
  const pt = (x, y) => ({ x: x, y: y });
  const mid = (p, q) => pt((p.x + q.x) / 2, (p.y + q.y) / 2);

  /** SperanzaPythCanvas.init(): the opening triangle; all boxes unticked. */
  function start() {
    const A = pt(idiv(WIDTH, 2), idiv(HEIGHT, 3));
    const B = pt(A.x - idiv(WIDTH, 8), idiv(HEIGHT * 4, 7));
    const C = pt(A.x, B.y);
    return { A: A, B: B, C: C, names: false, hint: false, color: false };
  }

  /** The legs and the hypotenuse of a position. */
  function sides(s) {
    return { a: dist(s.B, s.C), b: dist(s.A, s.C), c: dist(s.A, s.B) };
  }

  /** The applet draws nothing new when a leg is shorter than one pixel. */
  const flat = (s) => dist(s.A, s.C) < 1 || dist(s.B, s.C) < 1;

  /** GeoSDoub.FindOrientation. */
  function orientation(a, b, c) {
    const v = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
    return v > 0 ? 1 : -1;
  }

  /** p turned a quarter turn about o, in the direction given by s = ±1. */
  const quarter = (o, p, s) => pt(o.x - s * (p.y - o.y), o.y + s * (p.x - o.x));

  /** Every point of the figure, or null while a leg has collapsed. */
  function compute(state) {
    if (flat(state)) return null;
    const A = state.A, B = state.B, C = state.C;
    const s = -orientation(A, B, C);
    const AC = quarter(C, A, s), CA = quarter(A, C, -s);
    const AB = quarter(B, A, -s), BA = quarter(A, B, s);
    const BC = quarter(C, B, -s), CB = quarter(B, C, s);

    const c = dist(A, B);
    const k = c / dist(B, C);
    const Bp = pt(B.x + k * (C.x - B.x), B.y + k * (C.y - B.y));
    const t = ((Bp.x - A.x) * (B.x - A.x) + (Bp.y - A.y) * (B.y - A.y)) / sqDist(A, Bp);
    const H = pt(A.x + (Bp.x - A.x) * t, A.y + (Bp.y - A.y) * t);

    const HL = pt(C.x, H.y), HR = pt(AC.x, H.y);
    const m = (Bp.x - C.x) / 2;                       // signed: toward B'
    const e = C.y > A.y ? Math.abs(m) : -Math.abs(m); // signed: away from A
    const X = [];
    X[0] = pt(B.x, CB.y + 2 * e);
    X[1] = pt(C.x, X[0].y);
    X[2] = pt(C.x + m, X[0].y);
    X[3] = pt(C.x + 2 * m, X[0].y);
    X[4] = pt(X[3].x, X[3].y - e);
    X[5] = pt(X[4].x, X[4].y - e);
    X[6] = pt(X[5].x - m, X[5].y);
    X[7] = pt(X[4].x - m, X[4].y);
    X[8] = pt(C.x + m, C.y);
    X[9] = pt(B.x, CB.y + e);
    X[10] = pt(X[1].x, X[9].y);
    return { A, B, C, AC, CA, AB, BA, BC, CB, Bp, H, HL, HR, X, m, e };
  }

  /** The coloured regions, as the applet fills them. */
  function fills(g) {
    const X = g.X;
    return [
      { kind: "sq-c", points: [g.A, g.B, g.AB, g.BA] },
      { kind: "sq-b", points: [g.A, g.C, g.AC, g.CA] },
      { kind: "sq-a", points: [g.B, g.C, g.BC, g.CB] },
      { kind: "four-r", points: [g.C, g.Bp, X[5], g.BC] },
      { kind: "four-r", points: [g.CB, g.BC, X[1], X[0]] },
      { kind: "four-q", points: [g.BC, X[5], X[3], X[1]] },
    ];
  }

  /** Solid lines, in the applet's order (B-C-AC is one straight stroke pair). */
  function solid(g) {
    return [
      [g.A, g.B], [g.C, g.A], [g.C, g.B], [g.B, g.C], [g.C, g.AC],
      [g.AC, g.CA], [g.CA, g.A], [g.A, g.BA], [g.BA, g.AB], [g.AB, g.B],
      [g.B, g.CB], [g.CB, g.BC], [g.BC, g.C], [g.B, g.H], [g.A, g.Bp],
    ];
  }

  /** Dashed lines: the cuts of the square on BB' and the line through H. */
  function dashed(g) {
    const X = g.X;
    return [
      [g.H, X[2]], [g.HR, g.HL], [X[4], X[9]], [g.Bp, X[3]],
      [X[0], X[3]], [g.BC, X[1]], [g.CB, X[0]], [g.BC, X[5]],
    ];
  }

  /** The small dots the applet puts on every constructed corner. */
  function dots(g) {
    return [g.H, g.AB, g.BA, g.AC, g.CA, g.BC, g.CB, g.Bp].concat(g.X);
  }

  /** The area labels: Q with a subscript, four R and four Q, by diagonal. */
  function regions(g) {
    const X = g.X;
    const list = [
      ["Q", "c", g.A, g.AB], ["Q", "b", g.A, g.AC], ["Q", "a", g.B, g.BC],
      ["R", "", g.C, X[6]], ["R", "", X[8], X[5]],
      ["R", "", g.CB, X[10]], ["R", "", X[9], X[1]],
      ["Q", "", g.BC, X[7]], ["Q", "", X[6], X[4]],
      ["Q", "", X[10], X[2]], ["Q", "", X[7], X[3]],
    ];
    return list.map(([name, sub, p, q]) => ({
      name: name, sub: sub, at: mid(p, q), from: p, to: q,
    }));
  }

  /**
   * How far the figure reaches. With a collapsed leg the figure may open to
   * either side, so room is kept for both.
   */
  function bounds(state) {
    const g = compute(state);
    let pts;
    if (g) {
      pts = [g.A, g.B, g.C].concat(dots(g));
    } else {
      const z = sides(state), C = state.C;
      const reach = Math.max(z.a, z.b) + 2;
      pts = [state.A, state.B, C, pt(C.x - reach, C.y - reach), pt(C.x + reach, C.y + reach)];
    }
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    return {
      left: Math.min(...xs), right: Math.max(...xs),
      top: Math.min(...ys), bottom: Math.max(...ys),
    };
  }

  function fits(state) {
    const r = bounds(state);
    const eps = 1e-6;
    return r.left >= MARGIN - eps && r.right <= WIDTH - MARGIN + eps &&
      r.top >= MARGIN - eps && r.bottom <= HEIGHT - MARGIN + eps;
  }

  /**
   * The applet's dragging: A slides only up and down, B only left and right,
   * and C goes anywhere, taking A's x and B's y with it, so the angle at C
   * stays right. Mouse positions are whole pixels.
   */
  function drag(state, name, p) {
    const x = Math.round(p.x), y = Math.round(p.y);
    let A = state.A, B = state.B, C = state.C;
    if (name === "A") A = pt(A.x, y);
    else if (name === "B") B = pt(x, B.y);
    else if (name === "C") { C = pt(x, y); A = pt(x, A.y); B = pt(B.x, y); }
    else return null;
    return Object.assign({}, state, { A: A, B: B, C: C });
  }

  /**
   * drag(), stopped where the figure would leave the board (the applet let it
   * run off the canvas): the point goes as far toward p as still fits.
   */
  function move(state, name, p) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
    const full = drag(state, name, p);
    if (!full || fits(full)) return full;
    const from = state[name];
    let lo = 0, hi = 1, best = state;
    for (let i = 0; i < 24; i++) {
      const t = (lo + hi) / 2;
      const next = drag(state, name, pt(from.x + (p.x - from.x) * t, from.y + (p.y - from.y) * t));
      if (fits(next)) { lo = t; best = next; } else hi = t;
    }
    return best;
  }

  /** One of the three checkboxes. */
  function option(state, name, on) {
    if (!OPTIONS.includes(name)) return null;
    return Object.assign({}, state, { [name]: !!on });
  }

  /** The numbers of the proof for this position. */
  function values(state) {
    const z = sides(state);
    const m = (z.c - z.a) / 2;
    return {
      a: z.a, b: z.b, c: z.c, m: m, h: z.b / 2,
      qa: z.a * z.a, qb: z.b * z.b, qc: z.c * z.c,
      r: z.a * m, q: m * m,
    };
  }

  /** 2 decimals at most; "=" only when nothing was rounded away. */
  function eq(v) {
    const r = Math.round(v * 100) / 100;
    return (Math.abs(r - v) < 1e-7 ? "= " : "≈ ") + r;
  }

  /** The status line. */
  function describe(state) {
    if (flat(state)) {
      return "The triangle is flat: one short side has no length, so there is nothing to build. Pull the corners apart.";
    }
    const v = values(state);
    return "a " + eq(v.a) + ", b " + eq(v.b) + ", c " + eq(v.c) +
      ", m " + eq(v.m) + ". h² = (a + m)·m " + eq((v.a + v.m) * v.m) +
      ". Qa + Qb " + eq(v.qa + v.qb) + " and Qc " + eq(v.qc) + ".";
  }

  return {
    WIDTH, HEIGHT, MARGIN, OPTIONS, start, sides, flat, orientation, compute,
    fills, solid, dashed, dots, regions, bounds, fits, drag, move, option,
    values, describe,
  };
})();
