"use strict";

/*
 * Parallelogram Law In 4 — the geometry of Bogomolny's applet
 * ParallelogramLawIn4 (cut-the-knot.org/Curriculum/Geometry/ParallelogramLawIn4.shtml,
 * which still embeds the Java applet). The live page says the applet realises
 * Douglas Rogers' idea: an octagon with four-fold rotational symmetry is
 * decomposed in four ways, suggesting a proof without words of the identity
 * |AB|² + |CJ|² = |AJ|² + |JB|² + |BC|² + |CA|².
 *
 * The applet keeps three draggable blue points A, B, C and derives
 * J = A + B - C, the fourth corner of the parallelogram A-J-B-C. Its Compute()
 * rotates the sides by 90° to build squares, then draws four copies of the
 * picture: the original and translations to the right, down and diagonally.
 * Which coloured pieces are drawn depends on the angle at A (SwitchParas).
 * All of that is geometry on plain points, so it lives here with no DOM, no
 * window and no storage. The page only renders and takes input.
 *
 * One deliberate departure: the applet's mouseDragged() sets A, B and C all to
 * the mouse position when J is dragged, collapsing the parallelogram. Here a
 * drag of J translates all four corners instead, as the page's "draggable
 * vertices" description intends. Everything else follows the bytecode.
 */

const ParallelogramLawIn4Core = (() => {
  // The applet's getParameterInfo calls these "(400 seems optimal)" and
  // "(250 seems optimal)"; the page embeds it at 500x450, but the drawing is
  // the same construction scaled to the canvas.
  const WIDTH = 400;
  const HEIGHT = 250;
  const MARGIN = 3;
  const HANDLES = ["A", "B", "C", "J"];
  const TONES = ["red", "yellow", "blue", "orange", "cyan"];
  const VIEWS = ["all", "one"];

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const sqDist = (p, q) => {
    const dx = p.x - q.x, dy = p.y - q.y;
    return dx * dx + dy * dy;
  };
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function clampPoint(p) {
    if (!finite(p)) return null;
    return { x: clamp(p.x, MARGIN, WIDTH - MARGIN), y: clamp(p.y, MARGIN, HEIGHT - MARGIN) };
  }

  /** The opening points of ParallelogramLawIn4Canvas.init() at 400 by 250. */
  function opening() {
    const C = { x: WIDTH / 3.5, y: (HEIGHT * 4) / 13 };
    const A = { x: C.x - 60, y: C.y + 40 };
    const B = { x: C.x + 50, y: C.y + 30 };
    return { A, B, C, J: add(sub(A, C), B) };
  }

  /** A new picture. Options may replace the three independent corners. */
  function start(options) {
    const o = options || {};
    const s = opening();
    for (const name of ["A", "B", "C"]) {
      if (finite(o[name])) s[name] = clampPoint(o[name]);
    }
    s.J = add(sub(s.A, s.C), s.B);
    s.view = VIEWS.includes(o.view) ? o.view : VIEWS[0];
    s.labels = o.labels === undefined ? true : !!o.labels;
    s.explored = false;
    s.moves = 0;
    return s;
  }

  function legalMoves(state) {
    if (!state) return [];
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: state[name] })),
      ...VIEWS.map((view) => ({ type: "view", view })),
      { type: "labels", on: !state.labels },
      { type: "reset" },
    ];
  }

  /** Apply one move; a bad move is refused and leaves the caller untouched. */
  function move(state, m) {
    if (!state || !m) return null;
    if (m.type === "reset") {
      const s = start({ view: state.view, labels: state.labels });
      s.explored = true;
      s.moves = state.moves + 1;
      return s;
    }
    if (m.type === "view") {
      if (!VIEWS.includes(m.view)) return null;
      return { ...state, view: m.view, explored: true, moves: state.moves + 1 };
    }
    if (m.type === "labels") {
      return { ...state, labels: !!m.on, explored: true, moves: state.moves + 1 };
    }
    if (m.type !== "point" || !HANDLES.includes(m.name) || !finite(m.point)) return null;
    const p = clampPoint(m.point);
    if (!p) return null;
    const next = { ...state, moves: state.moves + 1, explored: true };
    if (m.name === "J") {
      // Translate the whole parallelogram so J lands under the pointer.
      const corners = [state.A, state.B, state.C, state.J];
      const loX = Math.min(...corners.map((q) => q.x));
      const hiX = Math.max(...corners.map((q) => q.x));
      const loY = Math.min(...corners.map((q) => q.y));
      const hiY = Math.max(...corners.map((q) => q.y));
      const dx = clamp(p.x - state.J.x, MARGIN - loX, WIDTH - MARGIN - hiX);
      const dy = clamp(p.y - state.J.y, MARGIN - loY, HEIGHT - MARGIN - hiY);
      for (const name of HANDLES) next[name] = add(state[name], { x: dx, y: dy });
    } else {
      next[m.name] = p;
      next.J = add(sub(next.A, next.C), next.B);
    }
    return next;
  }

  /** A demonstration is finished once the player has changed the picture. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /* -------------------------------------------------------- the construction */

  /** GeoSDoub.Rotate(p, q, PI/2, s) from the applet's Compute(). */
  function rotate90(p, q, s) {
    const c = Math.cos(Math.PI / 2), t = Math.sin(Math.PI / 2);
    return {
      x: p.x + c * (q.x - p.x) - s * t * (q.y - p.y),
      y: p.y + s * t * (q.x - p.x) + c * (q.y - p.y),
    };
  }

  /** GeoSDoub.FindOrientation(C, B, A): +1 for one turning, -1 otherwise. */
  function orientation(state) {
    const { A, B, C } = state;
    return cross(sub(C, A), sub(B, A)) > 0 ? 1 : -1;
  }

  /** GeoSDoub.ComputeAngle(C, A, B); the applet compares it with PI/2. */
  function angleAtA(state) {
    const { A, B, C } = state;
    const cosine =
      (sqDist(A, C) + sqDist(A, B) - sqDist(C, B)) /
      (2 * Math.sqrt(sqDist(A, C)) * Math.sqrt(sqDist(A, B)));
    return Math.acos(cosine);
  }

  /** The translated copies lie with their centres on the four tile corners. */
  function translations(state, p) {
    const centre = p.center;
    const right = { x: 2 * Math.floor(WIDTH / 2) - centre.x, y: 0 };
    const down = { x: 0, y: 2 * Math.floor(HEIGHT / 2) - centre.y };
    return { right, down, diagonal: add(right, down) };
  }

  /** The coloured pieces and the ink outlines, named as in the bytecode. */
  function decorations(switched) {
    const fill = (tone, names) => ({ tone, names });
    const base = [
      fill(0, ["P", "C", "R"]), fill(0, ["P", "C", "T"]),
      fill(2, ["A", "C", "B", "J"]),
      ...(switched
        ? [fill(4, ["F", "J", "A", "S"]), fill(4, ["H", "J", "B", "Q"])]
        : [fill(4, ["M", "S", "T", "P"]), fill(4, ["Q", "N", "P", "R"])]),
      fill(1, ["A", "C", "T", "S"]), fill(1, ["B", "Q", "R", "C"]),
    ];
    const right = [
      fill(0, ["J", "H", "G", "F"]), fill(2, ["M", "G", "N", "P"]),
      fill(1, ["M", "S", "F", "G"]), fill(1, ["N", "G", "H", "Q"]),
      ...(switched
        ? [fill(4, ["T", "P", "M", "S"]), fill(4, ["R", "Q", "N", "P"])]
        : [fill(4, ["J", "B", "Q", "H"]), fill(4, ["J", "F", "S", "A"])]),
    ];
    const down = [
      fill(3, ["A", "B", "N", "M"]),
      fill(2, ["A", "B", "J"]), fill(0, ["B", "Q", "N"]),
      fill(2, ["N", "P", "M"]), fill(0, ["M", "S", "A"]),
      ...(switched
        ? [
          fill(4, ["S", "T", "P", "M"]), fill(4, ["P", "R", "Q", "N"]),
          fill(4, ["Q", "H", "J", "B"]), fill(4, ["J", "F", "S", "A"]),
        ]
        : []),
    ];
    const diagonal = [
      fill(3, ["F", "H", "R", "T"]),
      ...(switched
        ? []
        : [
          fill(4, ["J", "B", "Q", "H"]), fill(4, ["R", "Q", "N", "P"]),
          fill(4, ["P", "M", "S", "T"]), fill(4, ["S", "A", "J", "F"]),
        ]),
      fill(0, ["J", "F", "H"]), fill(2, ["H", "Q", "R"]),
      fill(0, ["T", "R", "P"]), fill(2, ["T", "S", "F"]),
    ];

    const square = (a, b, c, d) => [[a, b], [b, c], [c, d], [d, a]];
    const baseEdges = [
      ...square("C", "A", "S", "T"), ...square("C", "B", "Q", "R"),
      ["T", "P"], ["P", "R"], ["C", "P"], ["A", "B"], ["A", "J"], ["B", "J"],
      ...(switched
        ? [["F", "S"], ["F", "J"], ["H", "J"], ["H", "Q"]]
        : [["M", "P"], ["N", "P"], ["S", "M"], ["N", "Q"]]),
    ];
    const rightEdges = [
      ...square("M", "S", "F", "G"), ...square("N", "Q", "H", "G"),
      ["J", "H"], ["J", "F"], ["P", "M"], ["P", "N"], ["P", "G"], ["F", "H"],
      ...(switched
        ? [["T", "P"], ["T", "S"], ["R", "P"], ["R", "Q"]]
        : [["J", "A"], ["A", "S"], ["J", "B"], ["B", "Q"]]),
    ];
    const downEdges = [
      ...square("A", "B", "N", "M"),
      ["S", "A"], ["A", "J"], ["J", "B"], ["B", "Q"], ["Q", "N"],
      ["N", "P"], ["P", "M"], ["M", "S"],
      ...(switched
        ? [
          ["T", "S"], ["T", "P"], ["R", "P"], ["R", "Q"],
          ["H", "Q"], ["H", "J"], ["F", "J"], ["F", "S"],
        ]
        : []),
    ];
    const diagonalEdges = [
      ...square("F", "H", "R", "T"),
      ...(switched
        ? []
        : [
          ["P", "M"], ["M", "S"], ["Q", "N"], ["N", "P"],
          ["J", "B"], ["B", "Q"], ["S", "A"], ["A", "J"],
        ]),
      ["T", "S"], ["F", "S"], ["F", "J"], ["H", "J"],
      ["H", "Q"], ["R", "Q"], ["R", "P"], ["T", "P"],
    ];
    return {
      base: { fills: base, edges: baseEdges },
      right: { fills: right, edges: rightEdges },
      down: { fills: down, edges: downEdges },
      diagonal: { fills: diagonal, edges: diagonalEdges },
    };
  }

  const shift = (points, d) => {
    const out = {};
    for (const name in points) out[name] = add(points[name], d);
    return out;
  };

  /** Everything the page draws, in board units, for one position. */
  function compute(state) {
    const s = state || start();
    const { A, B, C, J } = s;
    const o = orientation(s);
    const angle = angleAtA(s);
    const switched = angle < Math.PI / 2; // ComputeAngle(C,A,B) < PI/2

    const S = rotate90(A, C, -o);
    const T = rotate90(C, A, o);
    const R = rotate90(C, B, -o);
    const Q = rotate90(B, C, o);
    const P = add(sub(T, C), R);
    const M = add(sub(A, C), P);
    const N = add(sub(B, C), P);
    const F = add(sub(J, A), S);
    const H = add(sub(J, B), Q);
    const G = add(sub(F, J), H);

    const basePoints = { A, B, C, J, S, T, R, Q, P, M, N, F, H, G };
    const octagon = [A, J, B, Q, N, P, M, S];
    const centre = mul(
      octagon.reduce((sum, p) => add(sum, p), { x: 0, y: 0 }),
      1 / 8,
    );
    const d = translations(s, { center: centre });
    const d0 = { x: 0, y: 0 };
    const all = decorations(switched);
    const copies = [
      { key: "base", points: basePoints, ...all.base },
      { key: "right", points: shift(basePoints, d.right), ...all.right },
      { key: "down", points: shift(basePoints, d.down), ...all.down },
      { key: "diagonal", points: shift(basePoints, d.diagonal), ...all.diagonal },
    ];
    return {
      p: basePoints, octagon, center: centre, switched, angle, copies,
      shifts: d, starts: [d0, d.right, d.down, d.diagonal],
    };
  }

  /* --------------------------------------------------------- measured claims */

  /** Squared lengths: the diagonals together equal the four sides together. */
  function law(state) {
    const { A, B, C, J } = state;
    const sides = [sqDist(A, J), sqDist(J, B), sqDist(B, C), sqDist(C, A)];
    const diagonals = [sqDist(A, B), sqDist(J, C)];
    const sideSum = sides.reduce((a, b) => a + b, 0);
    const diagonalSum = diagonals.reduce((a, b) => a + b, 0);
    return { sides, diagonals, sideSum, diagonalSum, residual: diagonalSum - sideSum };
  }

  /** Worst error when each octagon corner is spun a quarter turn about the centre. */
  function symmetryError(geometry) {
    const pts = geometry.octagon, c = geometry.center;
    let worst = 0;
    for (const p of pts) {
      const v = sub(p, c);
      for (const s of [1, -1]) {
        const spun = add(c, { x: -s * v.y, y: s * v.x });
        const best = Math.min(...pts.map((q) => Math.sqrt(sqDist(spun, q))));
        worst = Math.max(worst, best);
      }
    }
    return worst;
  }

  const signedArea = (pts) =>
    pts.reduce((sum, p, i) => sum + cross(p, pts[(i + 1) % pts.length]), 0) / 2;

  /** Sum of the coloured pieces in each of the four pictures. */
  function decompositionAreas(geometry) {
    const out = { octagon: Math.abs(signedArea(geometry.octagon)) };
    for (const copy of geometry.copies) {
      out[copy.key] = copy.fills.reduce((sum, piece) =>
        sum + Math.abs(signedArea(piece.names.map((n) => copy.points[n]))), 0);
    }
    return out;
  }

  return {
    WIDTH, HEIGHT, MARGIN, HANDLES, TONES, VIEWS,
    add, sub, dot, cross, sqDist, finite, clamp, clampPoint,
    opening, start, legalMoves, move, result,
    rotate90, orientation, angleAtA, compute,
    law, symmetryError, decompositionAreas, signedArea,
  };
})();
