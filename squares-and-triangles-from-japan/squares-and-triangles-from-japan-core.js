"use strict";

/*
 * Squares And Triangles From Japan: the geometry of Alexander Bogomolny's Java
 * applet SquaresAndTrianglesFromJapan, a temple-tablet (sangaku) picture.
 *
 * Three points on a level line are named A, B, C from left to right, with
 * a = AB and b = BC. Squares XAED (side b) and CYIH (side a) stand on the line,
 * the square BEKH fills the notch between them, and the squares DKMR and KISN
 * sit on top. The claim is that triangle KMN and square BEKH have the same
 * area, a*a + b*b. The "hint" adds the four points F, G, J, L of the first
 * proof: verticals and horizontals through K, E, H, M and N.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * The construction follows the applet's AssignABC, Compute, FindK and
 * FormSquare, including GeoSDoub.Intersect's |determinant| < 1 cut-off and
 * the habit of keeping the old A, B, C when two x coordinates tie (see
 * assignABC for the one case where the port re-sorts them).
 *
 * Added by the port: fit(), which keeps a dragged point where the whole figure
 * still shows on the board (the applet let squares leave its canvas).
 */
const SquaresAndTrianglesFromJapanCore = (() => {
  // The page embedded the applet at 500 x 500; the checkbox panel (40) and the
  // imprint line (10) leave a 500 x 450 canvas.
  const WIDTH = 500;
  const HEIGHT = 450;
  const HANDLES = ["P", "Q", "R"];   // the applet's Ap, Bp, Cp
  const OPTIONS = ["names", "hint"]; // its two checkboxes, both off at first
  const MARGIN = 22;                 // room around the figure, for labels
  const BASE_MAX = HEIGHT - 28;      // lowest line, with names below it
  const F_LABEL_GAP = 10;            // ShowNames writes F only if FG > 10
  const HALF_PI = Math.PI / 2;

  // The applet's init(): width/15 and height/6 place the three points.
  const START_Y = HEIGHT - HEIGHT / 6;
  const START = {
    P: { x: WIDTH / 2 - 2 * (WIDTH / 15), y: START_Y },
    Q: { x: WIDTH / 2, y: START_Y },
    R: { x: WIDTH / 2 + 3 * (WIDTH / 15) * Math.cos(Math.PI / 3), y: START_Y },
  };

  const pt = (p) => ({ x: p.x, y: p.y });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  /** GeoSDoub.Rotate(a, b, pi/2, side): b turned a quarter turn about a. */
  function rotate(a, b, side) {
    const cs = Math.cos(HALF_PI), sn = Math.sin(HALF_PI);
    return {
      x: a.x + cs * (b.x - a.x) - side * sn * (b.y - a.y),
      y: a.y + side * sn * (b.x - a.x) + cs * (b.y - a.y),
    };
  }

  /** GeoSDoub.Intersect of line(a,b) with line(c,d), NaN when |det| < 1. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.GetParallelTo(a, b, c): a + 100 (b - c). */
  const parallelTo = (a, b, c) => ({ x: a.x + 100 * (b.x - c.x), y: a.y + 100 * (b.y - c.y) });

  /**
   * AssignABC: the handles sorted by x. When two tie, the applet leaves the old
   * names in place. So does the port, as long as they still read left to right;
   * if a point jumped past another and landed exactly level with a third, the
   * applet kept out-of-order names (a negative a or b), and the port re-sorts.
   */
  function assignABC(handles, previous) {
    const p = handles.P.x, q = handles.Q.x, r = handles.R.x;
    if (p < q && q < r) return ["P", "Q", "R"];
    if (q < r && r < p) return ["Q", "R", "P"];
    if (r < p && p < q) return ["R", "P", "Q"];
    if (p < r && r < q) return ["P", "R", "Q"];
    if (r < q && q < p) return ["R", "Q", "P"];
    if (q < p && p < r) return ["Q", "P", "R"];
    const x = (n) => handles[n].x;
    if (x(previous[0]) <= x(previous[1]) && x(previous[1]) <= x(previous[2])) return previous.slice();
    return previous.slice().sort((m, n) => x(m) - x(n));
  }

  /** The whole figure for one position, hint points included. */
  function compute(state) {
    const order = assignABC(state.handles, state.order);
    const A = pt(state.handles[order[0]]);
    const B = pt(state.handles[order[1]]);
    const C = pt(state.handles[order[2]]);
    const a = B.x - A.x, b = C.x - B.x;

    const X = { x: A.x - b, y: A.y };
    const Y = { x: C.x + a, y: C.y };
    const D = rotate(X, A, -1), E = rotate(A, X, 1);   // FormSquare(X, A, D, E)
    const H = rotate(C, Y, -1), I = rotate(Y, C, 1);   // FormSquare(C, Y, H, I)
    const K = intersect(E, parallelTo(E, B, H), H, parallelTo(H, B, E)); // FindK
    const R = rotate(D, K, -1), M = rotate(K, D, 1);   // FormSquare(D, K, R, M)
    const N = rotate(K, I, -1), S = rotate(I, K, 1);   // FormSquare(K, I, N, S)

    const right = (p) => ({ x: p.x + 200, y: p.y });
    const down = (p) => ({ x: p.x, y: p.y + 200 });
    const G = intersect(K, down(K), H, right(H));
    const F = intersect(K, down(K), E, right(E));
    const J = intersect(K, right(K), M, down(M));
    const L = intersect(K, right(K), N, down(N));

    const g = { order, A, B, C, a, b, X, Y, D, E, H, I, K, R, M, N, S, F, G, J, L };
    g.squares = [[X, A, E, D], [C, Y, I, H], [D, K, M, R], [K, I, S, N], [K, E, B, H]];
    g.wellFormed = [X, Y, D, E, H, I, K, R, M, N, S, F, G, J, L].every(finite);
    return g;
  }

  /** The names ShowNames writes for this figure (when "names" is ticked). */
  function namesShown(g, hint) {
    const names = ["A", "B", "C", "D", "E", "H", "I", "K", "M", "N", "X", "Y", "R", "S"];
    if (hint) {
      names.push("J", "L", "G");
      if (distance(g.F, g.G) > F_LABEL_GAP) names.push("F");
    }
    return names;
  }

  /** Area of a polygon by the shoelace sum. */
  function area(points) {
    let sum = 0;
    for (let i = 0; i < points.length; i++) {
      const p = points[i], q = points[(i + 1) % points.length];
      sum += p.x * q.y - p.y * q.x;
    }
    return Math.abs(sum) / 2;
  }

  /** The areas the status line and the proofs talk about. */
  function areas(g) {
    return {
      KMN: area([g.K, g.M, g.N]),
      BEKH: area([g.B, g.E, g.K, g.H]),
      DIK: area([g.D, g.I, g.K]),
      DXYIK: area([g.D, g.X, g.Y, g.I, g.K]),
      DXYI: area([g.D, g.X, g.Y, g.I]),
      JMNL: area([g.J, g.M, g.N, g.L]),
      JKM: area([g.J, g.K, g.M]),
      KLN: area([g.K, g.L, g.N]),
      ABE: area([g.A, g.B, g.E]),
      DEK: area([g.D, g.E, g.K]),
      BCH: area([g.B, g.C, g.H]),
      KHI: area([g.K, g.H, g.I]),
    };
  }

  /* ------------------------------------------------------------- positions */

  /** A fresh picture. Options may give the three handles or tick the boxes. */
  function start(options) {
    const o = options || {};
    const handles = {};
    for (const name of HANDLES) handles[name] = finite(o[name]) ? pt(o[name]) : pt(START[name]);
    return {
      handles,
      order: assignABC(handles, HANDLES),
      names: !!o.names,
      hint: !!o.hint,
      explored: false,
      moves: 0,
    };
  }

  /** Drag one point (the others take its height), set a checkbox, or reset. */
  function move(state, m) {
    if (!state || !m) return null;
    if (m.type === "reset") return start();
    let next;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name) || !finite(m.point)) return null;
      const handles = {};
      for (const name of HANDLES) handles[name] = { x: state.handles[name].x, y: m.point.y };
      handles[m.name] = pt(m.point);
      next = { ...state, handles, order: assignABC(handles, state.order) };
    } else if (m.type === "option") {
      if (!OPTIONS.includes(m.option)) return null;
      next = { ...state, [m.option]: !!m.value };
    } else {
      return null;
    }
    next.explored = true;
    next.moves = state.moves + 1;
    return next;
  }

  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: pt(state.handles[name]) })),
      ...OPTIONS.map((option) => ({ type: "option", option, value: !state[option] })),
      { type: "reset" },
    ];
  }

  /** There is nothing to win: the picture counts as explored after a change. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /* ------------------------------------------------- keeping it on the board */

  /** Height of the figure above the line, and its left and right ends. */
  function extent(xs) {
    const [lo, mid, hi] = xs.slice().sort((u, v) => u - v);
    const a = mid - lo, b = hi - mid;
    return { left: lo - a - b, right: hi + a + b, height: Math.max(3 * a + b, a + 3 * b) };
  }

  function roomFor(xs) {
    const e = extent(xs);
    return e.left >= MARGIN && e.right <= WIDTH - MARGIN && e.height <= BASE_MAX - MARGIN;
  }

  /**
   * The point nearest to the request, for one handle, at which the whole
   * figure stays on the board. x stops where the figure would no longer fit;
   * then the line is kept low enough for the tallest square.
   */
  function fit(state, name, want) {
    const old = state.handles[name];
    if (!finite(want)) return pt(old);
    const others = HANDLES.filter((n) => n !== name).map((n) => state.handles[n].x);
    const fits = (x) => roomFor([x, others[0], others[1]]);
    let x = want.x;
    if (!fits(x)) {
      let good = old.x, bad = x;
      if (!fits(good)) return pt(old);
      for (let i = 0; i < 50; i++) {
        const mid = (good + bad) / 2;
        if (fits(mid)) good = mid; else bad = mid;
      }
      x = good;
    }
    const top = MARGIN + extent([x, others[0], others[1]]).height;
    return { x, y: Math.max(top, Math.min(BASE_MAX, want.y)) };
  }

  /** One honest line about the picture as it stands. */
  function describe(state) {
    const g = compute(state);
    if (!g.wellFormed) {
      return "All three points are in one spot, so every square has shrunk to nothing. Drag a point sideways.";
    }
    const s = areas(g);
    const same = Math.abs(s.KMN - s.BEKH) <= 1e-6 * Math.max(1, s.BEKH);
    const tie = g.a < 1e-9 || g.b < 1e-9;
    const quad = Math.round(s.BEKH);
    return (tie ? "Two points share a spot, so one of the lower squares has shrunk to nothing. " : "") +
      "Triangle KMN covers " + (same ? quad : Math.round(s.KMN)) +
      " square units and square BEKH covers " + quad + (same ? ": the same." : ".");
  }

  return {
    WIDTH, HEIGHT, MARGIN, BASE_MAX, HANDLES, OPTIONS, START, F_LABEL_GAP,
    start, move, legalMoves, result, compute, areas, area, namesShown,
    assignABC, rotate, intersect, parallelTo, extent, roomFor, fit, describe,
    distance, finite,
  };
})();
