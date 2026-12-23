"use strict";

/*
 * Squares in Arbelos, from Alexander Bogomolny's applet SquaresInArbelos.
 *
 * An arbelos is the region between a semicircle on AB and the two semicircles
 * on AC and CB. The circle that touches all three arcs hides two squares
 * (observed by Greg Markowsky): NPHG, hanging from the circle's level
 * diameter GH down to the base, and CKDI, spanned by C and the point D where
 * the circle touches the big arc.
 *
 * The one idea the code relies on: with a = AC/2 and b = CB/2 the touching
 * circle has radius r = ab(a+b)/(a^2+ab+b^2) and its centre stands exactly
 * 2r above the base (Pappus), at a distance 2a + r(a-b)/(a+b) from A. All
 * the other points are intersections and feet of perpendiculars.
 *
 * The applet gets the circle from its general Apollonius solver after pushing
 * the big circle's centre one pixel off the base (three collinear centres
 * would stop the solver), so its squares are off by up to a third of a pixel.
 * This port uses the exact circle.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, SquaresInArbelosCore. The state is plain
 * data and functions return new states.
 */
const SquaresInArbelosCore = (() => {
  /* The board, in its own units. y grows downwards; AB is the base line. */
  const WIDTH = 400;
  const HEIGHT = 250;
  const A = { x: 30, y: 205 };
  const B = { x: 370, y: 205 };

  /* The applet accepts C only strictly more than 10 pixels inside A and B. */
  const MIN_X = A.x + 11;
  const MAX_X = B.x - 11;

  /* The applet starts C at a random AC/AB between 5/12 and 7/12; the port
     starts at one fixed place in that range. */
  const START_X = 217;

  const OPTIONS = ["names", "lines", "circles"];

  /** The position a new look starts from: all three boxes unticked. */
  function start() {
    return { c: START_X, names: false, lines: false, circles: false };
  }

  /** C moved along the base to x, kept inside the applet's limits. */
  function moveC(state, x) {
    if (!Number.isFinite(x)) return state;
    return Object.assign({}, state, { c: Math.max(MIN_X, Math.min(MAX_X, x)) });
  }

  /** One of the three "Show" boxes set. */
  function option(state, name, on) {
    if (!OPTIONS.includes(name)) return state;
    return Object.assign({}, state, { [name]: !!on });
  }

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  /** Where line pq meets line st (the callers never pass parallel lines). */
  function meet(p, q, s, t) {
    const rx = q.x - p.x, ry = q.y - p.y, sx = t.x - s.x, sy = t.y - s.y;
    const k = ((s.x - p.x) * sy - (s.y - p.y) * sx) / (rx * sy - ry * sx);
    return { x: p.x + rx * k, y: p.y + ry * k };
  }

  /** Foot of the perpendicular from p to line uv. */
  function foot(p, u, v) {
    const dx = v.x - u.x, dy = v.y - u.y;
    const k = ((p.x - u.x) * dx + (p.y - u.y) * dy) / (dx * dx + dy * dy);
    return { x: u.x + dx * k, y: u.y + dy * k };
  }

  /** The circle through three points. */
  function circumcircle(p, q, s) {
    const bx = q.x - p.x, by = q.y - p.y, cx = s.x - p.x, cy = s.y - p.y;
    const d = 2 * (bx * cy - by * cx);
    const bb = bx * bx + by * by, cc = cx * cx + cy * cy;
    const o = { x: p.x + (cy * bb - by * cc) / d, y: p.y + (bx * cc - cx * bb) / d };
    return { x: o.x, y: o.y, r: dist(o, p) };
  }

  /** Every point and circle of the applet's drawing for C at state.c. */
  function figure(state) {
    const C = { x: state.c, y: A.y };
    const a = (C.x - A.x) / 2;
    const b = (B.x - C.x) / 2;
    const r = (a * b * (a + b)) / (a * a + a * b + b * b);
    const centre = { x: A.x + 2 * a + (r * (a - b)) / (a + b), y: A.y - 2 * r };
    const G = { x: centre.x - r, y: centre.y };
    const H = { x: centre.x + r, y: centre.y };
    const N = { x: G.x, y: A.y };
    const P = { x: H.x, y: A.y };
    const D = meet(A, G, B, H); // where the circle touches the big arc
    const E = meet(A, H, C, G); // ... the arc on AC
    const F = meet(G, B, C, H); // ... the arc on CB
    const L = meet(G, N, A, H);
    const M = meet(G, B, P, H);
    const I = foot(C, A, D); // second crossing of AD with the arc on AC
    const K = foot(C, B, D); // second crossing of BD with the arc on CB
    const points = { A, B, C, D, E, F, G, H, I, K, L, M, N, P };
    return {
      points,
      a, b,
      big: { x: (A.x + B.x) / 2, y: A.y, r: (B.x - A.x) / 2 },
      left: { x: A.x + a, y: A.y, r: a },
      right: { x: B.x - b, y: A.y, r: b },
      main: { x: centre.x, y: centre.y, r },
      /* The applet's "auxiliary circles". EFHG, the fifth in the page's
         list, is the touching circle itself. */
      circles: {
        BKMP: circumcircle(B, K, M),
        KHFM: circumcircle(H, K, M),
        EGIL: circumcircle(E, I, L),
        ANLI: circumcircle(A, I, L),
      },
    };
  }

  /* The straight lines of the applet's ShowLines and ShowSquares. */
  const LINES = ["AD", "BD", "HG", "GN", "HP", "AH", "BG", "CH", "CG", "CI", "CK"];
  const SQUARE_SIDES = ["GN", "GH", "HP", "CI", "ID", "DK", "KC"];

  /** What the three boxes put on the picture, by the applet's own rules. */
  function visible(state) {
    const aux = state.lines || state.circles;
    const extra = ["E", "F", "G", "H", "I", "K", "L", "M", "N", "P"];
    const dots = aux ? ["A", "B", ...extra] : [];
    if (state.lines) dots.push("D");
    let names = [];
    if (state.names) {
      names = ["A", "B", "C"];
      if (aux) names.push(...extra);
      if (state.lines) names.push("D");
    }
    return {
      names,
      dots,
      lines: state.lines ? LINES.slice() : [],
      squares: state.lines ? [] : SQUARE_SIDES.slice(),
      circles: state.circles ? ["BKMP", "KHFM", "EGIL", "ANLI"] : [],
    };
  }

  /** Lengths of the sides of both squares, and AC : CB. */
  function measure(state) {
    const p = figure(state).points;
    return {
      ratio: dist(p.A, p.C) / dist(p.C, p.B),
      low: [dist(p.G, p.N), dist(p.G, p.H), dist(p.H, p.P), dist(p.N, p.P)],
      tilted: [dist(p.C, p.I), dist(p.I, p.D), dist(p.D, p.K), dist(p.K, p.C)],
    };
  }

  /** The status line. */
  function describe(state) {
    const m = measure(state);
    const f = (v) => v.toFixed(1);
    return `AC : CB = ${m.ratio.toFixed(2)}. ` +
      `NPHG: GN = ${f(m.low[0])}, GH = ${f(m.low[1])}. ` +
      `CKDI: CI = ${f(m.tilted[0])}, CK = ${f(m.tilted[3])}.`;
  }

  return {
    WIDTH, HEIGHT, A, B, MIN_X, MAX_X, START_X,
    start, moveC, option, figure, visible, measure, describe,
    dist, meet, foot, circumcircle,
  };
})();
