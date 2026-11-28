"use strict";

/*
 * Pythagoras With Vecten In Japan — the geometry of Bogomolny's Java applet
 * PythagorasWithVectenInJapan (an archived 2006 cut-the-knot page embeds
 * CODE="PythagorasWithVectenInJapan"; the live page now uses GeoGebra).
 *
 * Three draggable points are sorted by their x coordinates: A is leftmost, B
 * is in the middle and C is on the right. Moving any one of them levels the
 * other two with it, so A, B, C stay on a horizontal line. Squares XAED and
 * CYIH are erected on the gaps AX and CY, whose lengths are BC and AB; the
 * square BEKH is built on the perpendicular vectors B->E and B->H; and the
 * squares DKMR and KISN complete the figure. The sangaku says that the
 * triangle KMN and the square BEKH have the same area, namely AB^2 + BC^2.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * Positions are plain data, so the page and the tutor share them. The
 * construction follows the applet's own Compute/AssignABC/FindK/FormSquare
 * bytecode, including its |determinant| < 1 parallel cut-off and its habit of
 * keeping the previous A/B/C references when two x coordinates tie.
 */
const PythagorasWithVectenInJapanCore = (() => {
  // Applet getParameterInfo: 400 x 250. Its init uses width/2, height/2,
  // width/15 and height/6 to place the three MoveablePoints.
  const WIDTH = 400;
  const HEIGHT = 250;
  const HANDLES = ["P", "Q", "R"];
  const OPTIONS = ["showNames", "showHint1", "showHint2"];
  const PARALLEL_EPS = 1;   // GeoSDoub.Intersect
  const PARALLEL_RAY = 100; // GeoSDoub.GetParallelTo
  const HALF_PI = Math.PI / 2;

  const START_Y = HEIGHT - HEIGHT / 6;
  const START = {
    P: { x: WIDTH / 2 - 2 * (WIDTH / 15), y: START_Y },
    Q: { x: WIDTH / 2, y: START_Y },
    R: { x: WIDTH / 2 + 3 * (WIDTH / 15) * Math.cos(Math.PI / 3), y: START_Y },
  };

  const pt = (p) => ({ x: p.x, y: p.y });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });

  /** GeoSDoub.Rotate(a, b, pi/2, side), with the applet's cos(pi/2) drift. */
  function rotate(a, b, side) {
    const cs = Math.cos(HALF_PI), sn = Math.sin(HALF_PI);
    return {
      x: a.x + cs * (b.x - a.x) - side * sn * (b.y - a.y),
      y: a.y + side * sn * (b.x - a.x) + cs * (b.y - a.y),
    };
  }

  /** GeoSDoub.GetParallelTo(a, b, c): a + 100 * (b - c). */
  function parallelTo(a, b, c) {
    return { x: a.x + PARALLEL_RAY * (b.x - c.x), y: a.y + PARALLEL_RAY * (b.y - c.y) };
  }

  /** GeoSDoub.Intersect(a,b,c,d), line for line from the bytecode. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** The same line crossing without the applet's pixel-scale cut-off. */
  function intersectExact(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c), den = cross(r, s);
    if (Math.abs(den) < 1e-12) return null;
    const t = cross(sub(c, a), s) / den;
    return { x: a.x + r.x * t, y: a.y + r.y * t };
  }

  /** CornerPoint(result, p, q): the x of p and the y of q. */
  function corner(p, q) {
    return { x: p.x, y: q.y };
  }

  /** FormSquare(a, b, result1, result2): the square on a->b, rotated clockwise. */
  function formSquare(a, b) {
    return { first: rotate(a, b, -1), second: rotate(b, a, 1) };
  }

  /**
   * AssignABC, in the applet's own if-else order. dcmpg makes a comparison
   * with NaN fail, as JavaScript's < does. When no strict ordering exists the
   * method leaves its A/B/C fields alone, so we keep the previous order.
   */
  function assignABC(handles, previous) {
    const p = handles.P.x, q = handles.Q.x, r = handles.R.x;
    if (p < q && q < r) return ["P", "Q", "R"];
    if (q < r && r < p) return ["Q", "R", "P"];
    if (r < p && p < q) return ["R", "P", "Q"];
    if (p < r && r < q) return ["P", "R", "Q"];
    if (r < q && q < p) return ["R", "Q", "P"];
    if (q < p && p < r) return ["Q", "P", "R"];
    return previous.slice();
  }

  /** Signed area of a polygon by the shoelace sum. */
  function signedArea(points) {
    let sum = 0;
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      sum += a.x * b.y - a.y * b.x;
    }
    return sum / 2;
  }
  const area = (points) => Math.abs(signedArea(points));
  const triangle = (a, b, c) => area([a, b, c]);

  /* ------------------------------------------------------------- positions */

  /** A fresh picture. Options may override the three handles or the switches. */
  function start(options) {
    const o = options || {};
    const handles = {};
    for (const name of HANDLES) {
      const given = o[name] || (Array.isArray(o.points) ? o.points[HANDLES.indexOf(name)] : null);
      handles[name] = finite(given) ? pt(given) : pt(START[name]);
    }
    const showHint = o.showHint === "1";
    return {
      handles,
      order: assignABC(handles, Array.isArray(o.order) ? o.order : HANDLES.slice()),
      showNames: !!o.showNames,
      showHint1: o.showHint1 === undefined ? showHint : !!o.showHint1,
      showHint2: o.showHint2 === undefined ? showHint : !!o.showHint2,
      hintParam: showHint,
      explored: false,
      moves: 0,
    };
  }

  /** Drag one handle, toggle one checkbox, or restore the opening picture. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name) || !finite(m.point)) return null;
      const y = m.point.y;
      next = { ...state, handles: {} };
      for (const name of HANDLES) next.handles[name] = pt(state.handles[name]);
      next.handles[m.name] = pt(m.point);
      // mouseDragged/mouseReleased: all three points take the dragged y.
      for (const name of HANDLES) next.handles[name].y = y;
      next.order = assignABC(next.handles, state.order);
    } else if (m.type === "toggle") {
      if (!OPTIONS.includes(m.option)) return null;
      next = { ...state, [m.option]: !state[m.option] };
    } else if (m.type === "reset") {
      // The applet has no reset; this one restores its three starting handles
      // and their order without changing the checkbox choices, as in Pappus.
      next = {
        ...start({ showHint: state.hintParam ? "1" : "0" }),
        showNames: state.showNames,
        showHint1: state.showHint1,
        showHint2: state.showHint2,
        order: state.order.slice(),
      };
    }
    if (!next) return null;
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: state.handles[name] })),
      ...OPTIONS.map((option) => ({ type: "toggle", option })),
      { type: "reset" },
    ];
  }

  /** There is nothing to win: the picture counts as explored after a change. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /* ------------------------------------------------------------ construction */

  /** The whole figure, in board units, for one position. */
  function compute(state) {
    const order = assignABC(state.handles, state.order);
    const A = state.handles[order[0]], B = state.handles[order[1]], C = state.handles[order[2]];
    const p = B.x - A.x, q = C.x - B.x;

    const X = { x: A.x - q, y: A.y };
    const Y = { x: C.x + p, y: C.y };
    const E = { x: A.x, y: A.y - q };
    const D = { x: X.x, y: X.y - q };
    const H = { x: C.x, y: C.y - p };
    const I = { x: Y.x, y: Y.y - p };

    // FindK: the intersection of the parallels through E and H.
    const K = intersect(E, parallelTo(E, B, H), H, parallelTo(H, B, E));
    const dk = formSquare(D, K);
    const R = dk.first, M = dk.second;
    const ki = formSquare(K, I);
    const N = ki.first, S = ki.second;

    const G = corner(K, H), F = corner(K, E);
    const U = corner(B, E), V = corner(B, G);
    const Bs = V.y < U.y ? V : U;
    const Ks = G.y < F.y ? F : G;
    const Es = F.x < U.x ? U : F;
    const Hs = V.x < G.x ? G : V;

    const offset = Math.min(HEIGHT - X.y, 40);
    const Xd = { x: X.x, y: X.y + offset };
    const Bd = { x: B.x, y: B.y + offset };
    const Yd = { x: Y.x, y: Y.y + offset };
    const O = midpoint(U, V);

    return {
      order, A, B, C, p, q,
      X, Y, D, E, H, I, K, R, M, N, S, F, G, U, V,
      Bs, Ks, Es, Hs, Xd, Bd, Yd, O, offset,
      squares: [
        [X, A, E, D], [C, Y, I, H], [D, K, M, R], [K, I, S, N], [K, E, B, H],
      ],
      wellFormed: [X, Y, D, E, H, I, K, R, M, N, S, F, G, U, V, O].every(finite),
    };
  }

  /** Every area named on the cut-the-knot page, in board units squared. */
  function areas(g) {
    return {
      KMN: triangle(g.K, g.M, g.N),
      BEKH: area([g.K, g.E, g.B, g.H]),
      DIK: triangle(g.D, g.I, g.K),
      DUVIK: area([g.D, g.U, g.V, g.I, g.K]),
      AEFGHC: area([g.A, g.E, g.F, g.G, g.H, g.C]),
      ABE: triangle(g.A, g.B, g.E),
      DEK: triangle(g.D, g.E, g.K),
      BCH: triangle(g.B, g.C, g.H),
      KHI: triangle(g.K, g.H, g.I),
      BEU: triangle(g.B, g.E, g.U),
      BHV: triangle(g.B, g.H, g.V),
      IKH: triangle(g.I, g.K, g.H),
      IKV: triangle(g.I, g.K, g.V),
      DOU: triangle(g.D, g.O, g.U),
      IOV: triangle(g.I, g.O, g.V),
    };
  }

  return {
    WIDTH, HEIGHT, HANDLES, OPTIONS, START, PARALLEL_EPS, PARALLEL_RAY, HALF_PI,
    start, move, legalMoves, result, compute, areas,
    assignABC, rotate, parallelTo, intersect, intersectExact, corner, formSquare,
    midpoint, signedArea, area, triangle, finite, sub, dot, cross, pt,
  };
})();
