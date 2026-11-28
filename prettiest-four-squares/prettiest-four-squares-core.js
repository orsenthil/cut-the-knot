"use strict";

/*
 * Prettiest Four Squares — the four hinged squares in Alexander Bogomolny's
 * Java applet PrettiestFourSquares (cut-the-knot.org/Curriculum/Geometry/
 * PrettiestFourSquares.shtml). The live page now shows a GeoGebra model in
 * place of the Java applet; the 2008 archive still embeds CODE=PrettiestFourSquares.
 *
 * Three points A, B, C are hinged: dragging the first or the last one levels
 * the other with it, while B is free. Squares are erected on the two legs AB
 * and BC and on the two outer edges EA and HC. Their far corners join into
 * the fourth square KINS. When A, B and C lie on one line with B between the
 * others, the side of KINS is exactly twice the side of BEKH (Bottema's
 * theorem); the applet switches on its hint checkbox in that position.
 *
 * Every step below follows PrettiestFourSquaresCanvas.Compute, AssignABC,
 * UpperCenter, FormSquare, FormSquareOnDiagonal, DefineWs and init, together
 * with the GeoSDoub helpers they call: Rotate(p,q,a,flag) turns q about p,
 * GetParallelTo(p,q,r) = p + 100(q-r), Intersect rejects |det| < 1, and
 * NearestPoint projects onto the infinite line with a 0.1² short circuit.
 * There is no opponent, no message and no win or loss — it is an illustration.
 *
 * This file is the logic only: no document, no window, no storage, one
 * global. Positions are plain data, so the page and the tutor can share them.
 */

const PrettiestFourSquaresCore = (() => {
  // getParameterInfo(): 400 by 250 "(seems optimal)". The archived page used
  // a 500 by 500 embed; the applet's own recommendation gives a wider board.
  const WIDTH = 400;
  const HEIGHT = 250;
  const HALF_W = WIDTH / 2;
  const STEP_X = WIDTH / 10;         // init: width / 10
  const STEP_Y = HEIGHT / 6;         // init: height / 6
  const EDGE = 12;                   // presentation clamp for the handles
  const QUARTER = Math.PI / 2;
  const ON_EPS = 1;                  // Compute: |A.y - B.y| < 1 sets IsOn

  // init(): Ap, B, Cp in that order. All three draggable points start with
  // Ap.y = Cp.y; B sits half a height-step above them.
  const START = {
    A: { x: HALF_W - 2.5 * STEP_X, y: HEIGHT - STEP_Y },
    B: { x: HALF_W, y: HEIGHT - STEP_Y - STEP_Y / 2 },
    C: { x: HALF_W + 3 * STEP_X, y: HEIGHT - STEP_Y },
  };

  const HANDLES = ["A", "B", "C"];
  const OPTION_NAMES = ["names", "hint"];
  // ShowNames(): W2 = P, W7 = Q, W8 = R, W9 = T, W1 = U, W4 = V,
  // W10 = L, W11 = M. The page's solution uses these same letters.
  const HINT_NAMES = ["P", "Q", "R", "T", "U", "V", "L", "M"];
  const HINT_INDEX = { P: 2, Q: 7, R: 8, T: 9, U: 1, V: 4, L: 10, M: 11 };
  const POINT_NAMES = ["A", "B", "C", "E", "H", "I", "K", "N", "X", "Y", "S"];

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const copy = (p) => ({ x: p.x, y: p.y });

  /** GeoSDoub.Rotate(p,q,angle,flag): q turns around p by flag * angle. */
  function rotate(p, q, angle, flag) {
    const cs = Math.cos(angle);
    const sn = Math.sin(angle) * flag;
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    return { x: p.x + cs * dx - sn * dy, y: p.y + sn * dx + cs * dy };
  }

  /** GeoSDoub.GetParallelTo(p,q,r): a far point on the parallel through p. */
  function getParallelTo(p, q, r) {
    return { x: p.x + 100 * (q.x - r.x), y: p.y + 100 * (q.y - r.y) };
  }

  /** GeoSDoub.Intersect, with the applet's |determinant| < 1 parallel test. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const den = a1 * b2 - a2 * b1;
    if (Math.abs(den) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / den, y: (c1 * a2 - c2 * a1) / den };
  }

  /** GeoSDoub.NearestPoint: the perpendicular foot, with its 0.1² shortcut. */
  function nearestPoint(p, a, b) {
    if (sqDist(a, p) < 0.1) return copy(a);
    const d = sub(b, a);
    const len2 = dot(d, d);
    if (!len2) return copy(a);
    const t = dot(sub(p, a), d) / len2;
    return { x: a.x + t * d.x, y: a.y + t * d.y };
  }

  /** FormSquareOnDiagonal(p,q,first,second): E/H of the square on diagonal pq. */
  function squareOnDiagonal(p, q) {
    const m = midpoint(p, q);
    const s4 = q.y - m.y;
    const s8 = -q.x + m.x;
    if (s4 < 0) {
      return { first: { x: m.x + s4, y: m.y + s8 }, second: { x: m.x - s4, y: m.y - s8 } };
    }
    return { first: { x: m.x - s4, y: m.y - s8 }, second: { x: m.x + s4, y: m.y + s8 } };
  }

  /** FormSquare(p,q,first,second): the two far corners of the square on pq. */
  function squareOn(p, q) {
    return {
      first: rotate(p, q, QUARTER, -1),
      second: rotate(q, p, QUARTER, 1),
    };
  }

  /** UpperCenter(p,q): the apex of the square on pq above the segment. */
  function upperCenter(p, q) {
    const m = midpoint(p, q);
    const s4 = q.y - m.y;
    const s6 = -q.x + m.x;
    return s6 < 0
      ? { x: m.x + s4, y: m.y + s6 }
      : { x: m.x - s4, y: m.y - s6 };
  }

  /** AssignABC: name the left handle A and the right one C for the figure. */
  function assignABC(state) {
    if (state.A.x < state.C.x) return { left: state.A, right: state.C };
    if (state.C.x < state.A.x) return { left: state.C, right: state.A };
    // Equal x is measure-zero; the applet would keep its previous references.
    return { left: state.A, right: state.C };
  }

  /** The whole construction, as plain data. Safe on degenerate positions. */
  function compute(state) {
    if (!state || !finite(state.A) || !finite(state.B) || !finite(state.C)) return null;
    const { left, right } = assignABC(state);
    const centerAB = upperCenter(left, state.B);
    const centerBC = upperCenter(state.B, right);
    const K = midpoint(centerAB, centerBC);
    const diag = squareOnDiagonal(state.B, K);
    const E = diag.first, H = diag.second;
    const sqA = squareOn(left, E);
    const X = sqA.first, S = sqA.second;
    const sqC = squareOn(H, right);
    const I = sqC.first, Y = sqC.second;
    // Compute mutates N = I + S - K; KINS is the parallelogram KI NS.
    const N = { x: I.x + S.x - K.x, y: I.y + S.y - K.y };

    // IsOn uses the *handle* A, not the left point after AssignABC: a faithful
    // quirk of the applet when the two handles cross over.
    const isOn = Math.abs(state.A.y - state.B.y) < ON_EPS;

    // DefineWs, in the applet's index order; page letters come from ShowNames.
    const W = new Array(12);
    W[0] = nearestPoint(X, left, right);
    W[1] = nearestPoint(E, left, right);
    const throughS = getParallelTo(S, left, right);
    W[2] = intersect(S, throughS, E, W[1]);
    W[3] = intersect(S, throughS, X, W[0]);
    W[4] = nearestPoint(H, left, right);
    W[5] = nearestPoint(Y, left, right);
    const throughI = getParallelTo(I, left, right);
    W[6] = intersect(I, throughI, Y, W[5]);
    W[7] = intersect(I, throughI, H, W[4]);
    const throughK = getParallelTo(K, left, right);
    W[8] = intersect(K, throughK, E, W[1]);
    W[9] = intersect(K, throughK, H, W[4]);
    W[10] = midpoint(K, S);
    W[11] = midpoint(K, I);

    const hint = {};
    for (const name of HINT_NAMES) hint[name] = W[HINT_INDEX[name]];

    return {
      left, right, centerAB, centerBC, K, E, H, I, S, N, X, Y, W, hint,
      isOn,
      sideBEKH: dist(K, H),
      sideKINS: dist(K, I),
      sideKS: dist(K, S),
      diagBEKH: dist(state.B, K),
      diagKINS: dist(I, S),
      // B strictly between the two outer handles: the picture the page draws.
      hinged: state.B.x > Math.min(left.x, right.x) && state.B.x < Math.max(left.x, right.x),
    };
  }

  /** A fresh figure. Explicit handles are accepted, as in the other ports. */
  function start(options) {
    const o = options || {};
    const take = (name) => finite(o[name]) ? copy(o[name]) : copy(START[name]);
    const s = {
      A: take("A"), B: take("B"), C: take("C"),
      names: o.names === true,
      hint: o.hint === true,
      moves: 0,
      explored: false,
    };
    return s;
  }

  /** The draggable handles, the two applet checkboxes and our added reset. */
  function legalMoves(state) {
    if (!state) return [];
    const g = compute(state);
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: state[name] })),
      { type: "toggle", option: "names" },
      ...(g && g.isOn ? [{ type: "toggle", option: "hint" }] : []),
      { type: "reset" },
    ];
  }

  /** Apply one move; a refused move leaves the position untouched. */
  function move(state, m) {
    if (!state || !m) return null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name) || !finite(m.point)) return null;
      const p = copy(m.point);
      // UpgradePoints: dragging either outer handle levels the other with it.
      const next = m.name === "A"
        ? { ...state, A: p, C: { x: state.C.x, y: p.y } }
        : m.name === "C"
          ? { ...state, C: p, A: { x: state.A.x, y: p.y } }
          : { ...state, B: p };
      return { ...next, moves: state.moves + 1, explored: true };
    }
    if (m.type === "toggle") {
      if (!OPTION_NAMES.includes(m.option)) return null;
      const g = compute(state);
      // The applet disables the hint checkbox until Compute sets IsOn.
      if (m.option === "hint" && !(g && g.isOn)) return null;
      return { ...state, [m.option]: !state[m.option], moves: state.moves + 1, explored: true };
    }
    if (m.type === "reset") {
      return {
        ...start({ names: state.names, hint: state.hint }),
        moves: state.moves + 1,
        explored: true,
      };
    }
    return null;
  }

  /** No win or loss: the illustration counts as explored after one change. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /** Presentation only: keep a dragged handle on the board. */
  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: Math.min(WIDTH - EDGE, Math.max(EDGE, p.x)),
      y: Math.min(HEIGHT - EDGE, Math.max(EDGE, p.y)),
    };
  }

  return {
    WIDTH, HEIGHT, EDGE, START, HANDLES, OPTION_NAMES, HINT_NAMES, POINT_NAMES,
    start, legalMoves, move, result, compute, clampPoint,
    rotate, intersect, nearestPoint, getParallelTo, midpoint, dist, sub, cross, finite, copy,
  };
})();
