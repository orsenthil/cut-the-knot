"use strict";

/*
 * Perigal — the dissection proof of the Pythagorean theorem in
 * Alexander Bogomolny's Java applet Perigal. The live cut-the-knot page
 * (https://www.cut-the-knot.org/pythagoras/Perigal.shtml) still embeds the
 * applet twice; both copies show the same puzzle and explanation.
 *
 * ABC is always right-angled at C: A slides horizontally, B vertically and
 * C is free, with A.y = C.y and B.x = C.x at all times (that is the applet's
 * Fix(2)/Fix(1) and its mouseDragged handler). Squares are erected outwards
 * on the two legs and on the hypotenuse. The square on the longer leg is cut
 * by two lines through its centre M (one parallel, one perpendicular to the
 * hypotenuse); the four pieces, translated as in Compute(), fill the
 * hypotenuse square around a central copy of the square on the shorter leg.
 * Hence c² = a² + b² without algebra.
 *
 * Every construction step below is transcribed from PerigalCanvas.Compute,
 * Midpoint, SetupQuadri, ShowHint and init, together with the GeoSDoub
 * helpers they call: Rotate(p,q,angle,flag) rotates q about p by flag*angle,
 * GetParallelTo(p,q,r) = p + 100(q-r), Intersect uses its |det| < 1 parallel
 * test, and NearestPoint has the 0.1² "already there" cutoff. The applet has
 * no computer player, no messages and no win or loss: it is an illustration.
 *
 * This file is the logic only: no document, no window, no storage, one
 * global. Positions are plain data, so the page and the tutor share them.
 */

const PerigalCore = (() => {
  // getParameterInfo() calls 400 by 300 optimal; the page embeds 500 by 450.
  // The board here keeps the applet's 3/8 and 1/10 layout proportions.
  const WIDTH = 480;
  const HEIGHT = 340;
  const S2 = Math.floor((3 * WIDTH) / 8);   // 180
  const S3 = Math.floor(HEIGHT / 10);       // 34
  const EDGE = 12;                          // presentation clamp for handles

  // KEEP = applet's initial stops. A = (W-S2, H/2+S3), B = (S2, H/2-S3),
  // C = (B.x, A.y); A is fixed in y (2) and B is fixed in x (1).
  const START = {
    A: { x: WIDTH - S2, y: Math.floor(HEIGHT / 2) + S3 },
    B: { x: S2, y: Math.floor(HEIGHT / 2) - S3 },
    C: { x: S2, y: Math.floor(HEIGHT / 2) + S3 },
  };

  const POINT_NAMES = ["A", "B", "C", "Ab", "Ac", "Ba", "Bc", "Ca", "Cb", "M"];
  const OPTION_NAMES = ["names", "colors", "hint"];
  // PerigalCanvas.FillColors: red, pink, blue, orange. The page supplies
  // theme-aware equivalents through these class names.
  const PIECE_CLASSES = ["piece-red", "piece-pink", "piece-blue", "piece-orange"];

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const copy = (p) => ({ x: p.x, y: p.y });

  /** Signed area; the applet's squares are enumerated in different orders. */
  function signedArea(points) {
    let sum = 0;
    for (let i = 0; i < points.length; i++) sum += cross(points[i], points[(i + 1) % points.length]);
    return sum / 2;
  }

  /** GeoSDoub.FindOrientation: sign of (B-A) x (C-A); zero counts as -1. */
  function findOrientation(a, b, c) {
    return cross(sub(b, a), sub(c, a)) > 0 ? 1 : -1;
  }

  /**
   * GeoSDoub.Rotate(p,q,angle,flag): the *second* point turns around the
   * first. x' = p.x + cos*(q.x-p.x) - flag*sin*(q.y-p.y), and likewise for y.
   */
  function rotate(p, q, angle, flag) {
    const cs = Math.cos(angle);
    const sn = Math.sin(angle) * flag;
    return {
      x: p.x + cs * (q.x - p.x) - sn * (q.y - p.y),
      y: p.y + sn * (q.x - p.x) + cs * (q.y - p.y),
    };
  }

  /** GeoSDoub.GetParallelTo(p,q,r) = p + 100(q-r), a far point on a parallel. */
  function getParallelTo(p, q, r) {
    return { x: p.x + 100 * (q.x - r.x), y: p.y + 100 * (q.y - r.y) };
  }

  /** GeoSDoub.Intersect(DoubPoint,DoubPoint,DoubPoint,DoubPoint). */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const den = a1 * b2 - a2 * b1;
    if (Math.abs(den) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / den, y: (c1 * a2 - c2 * a1) / den };
  }

  /** GeoSDoub.NearestPoint(p,a,b), including its 0.1-squared short circuit. */
  function nearestPoint(p, a, b) {
    if (sqDist(a, p) < 0.1) return copy(a);
    const d = sub(b, a);
    const len2 = dot(d, d);
    if (!len2) return copy(a);
    const t = dot(sub(p, a), d) / len2;
    return add(a, mul(d, t));
  }

  /** Presentation only: keep a dragged handle inside the board. */
  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: Math.min(WIDTH - EDGE, Math.max(EDGE, p.x)),
      y: Math.min(HEIGHT - EDGE, Math.max(EDGE, p.y)),
    };
  }

  /** A fresh picture. Explicit A/B/C are accepted, but the right angle wins. */
  function start(options) {
    const o = options || {};
    const base = { A: copy(START.A), B: copy(START.B), C: copy(START.C) };
    const C = finite(o.C) ? copy(o.C) : copy(base.C);
    const rawA = finite(o.A) ? o.A : base.A;
    const rawB = finite(o.B) ? o.B : base.B;
    const s = {
      A: { x: rawA.x, y: C.y },
      B: { x: C.x, y: rawB.y },
      C: C,
      moves: 0,
      explored: false,
    };
    for (const name of OPTION_NAMES) s[name] = o[name] === true;
    return s;
  }

  /** The handles, the three checkboxes and the added reset button. */
  function legalMoves(state) {
    if (!state) return [];
    return [
      ...["A", "B", "C"].map((name) => ({ type: "point", name, point: state[name] })),
      ...OPTION_NAMES.map((option) => ({ type: "toggle", option })),
      { type: "reset" },
    ];
  }

  /** Apply one move; a bad move is refused without touching the position. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!["A", "B", "C"].includes(m.name) || !finite(m.point)) return null;
      const p = copy(m.point);
      next = { ...state };
      if (m.name === "A") {
        // CTKMoveableDoub.Fix(2): A can only change its x coordinate.
        next.A = { x: p.x, y: state.A.y };
      } else if (m.name === "B") {
        // Fix(1): B can only change its y coordinate.
        next.B = { x: state.B.x, y: p.y };
      } else {
        // mouseDragged: C is free and drags A.y and B.x along with it.
        next.C = p;
        next.A = { x: state.A.x, y: p.y };
        next.B = { x: p.x, y: state.B.y };
      }
    } else if (m.type === "toggle") {
      if (!OPTION_NAMES.includes(m.option)) return null;
      next = { ...state, [m.option]: !state[m.option] };
    } else if (m.type === "reset") {
      next = start({
        names: state.names, colors: state.colors, hint: state.hint,
      });
    } else {
      return null;
    }
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** An illustration has no win or loss; it is finished once explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /** PerigalCanvas.SetupQuadri: the moved piece is the original, translated. */
  function setupQuadri(index, p, q, r, s, target, original, moved) {
    const d = sub(target, p);
    original[index] = [p, q, r, s].map(copy);
    moved[index] = [p, q, r, s].map((v) => add(v, d));
  }

  /** The whole construction for one position, in board units. */
  function compute(state) {
    if (!state || !finite(state.A) || !finite(state.B) || !finite(state.C)) return null;
    const { A, B, C } = state;

    // Compute(): s1 = -FindOrientation(A,B,C); the Rotate flag is ±s1 while
    // the angle is s1*PI/2, so each effective turn is a fixed quarter turn.
    const s1 = -findOrientation(A, B, C);
    const angle = s1 * Math.PI / 2;
    const Bc = rotate(C, A, angle, s1);
    const Ba = rotate(A, C, angle, -s1);
    const Ab = rotate(B, C, angle, s1);
    const Ac = rotate(C, B, angle, -s1);
    const Ca = rotate(A, B, angle, s1);
    const Cb = rotate(B, A, angle, -s1);

    const a = dist(B, C);
    const b = dist(A, C);
    const c = dist(A, B);
    const dissectAC = b > a; // GeoSDoub.Dist(A,C) > Dist(B,C)
    const original = [];
    const moved = [];
    let M, W, X, Y, Z, H, quad1, quad2, cutSide, similarPoint;

    if (dissectAC) {
      // The longer leg is AC; cut the square A-C-Bc-Ba.
      M = midpoint(C, Ba);
      const parallelHyp = getParallelTo(M, A, B);
      X = intersect(M, parallelHyp, C, Bc);
      Z = intersect(M, parallelHyp, A, Ba);
      const perpHyp = getParallelTo(M, A, Ca);
      W = intersect(M, perpHyp, A, C);
      Y = intersect(M, perpHyp, Ba, Bc);
      setupQuadri(0, M, W, A, Z, B, original, moved);
      setupQuadri(1, M, X, C, W, A, original, moved);
      setupQuadri(2, M, Z, Ba, Y, Cb, original, moved);
      setupQuadri(3, M, Y, Bc, X, Ca, original, moved);
      quad1 = [B, C, Ac, Ab].map(copy);
      const dx = A.x - M.x + B.x - Ab.x;
      const dy = A.y - M.y;
      quad2 = [B, C, Ac, Ab].map((p) => add(p, { x: dx, y: dy }));
      H = nearestPoint(M, C, Bc);
      cutSide = [C, Bc];
      similarPoint = X;
    } else {
      // The longer leg is BC; cut the square B-C-Ac-Ab.
      M = midpoint(C, Ab);
      const parallelHyp = getParallelTo(M, A, B);
      X = intersect(M, parallelHyp, B, Ab);
      Z = intersect(M, parallelHyp, C, Ac);
      const perpHyp = getParallelTo(M, B, Cb);
      W = intersect(M, perpHyp, C, B);
      Y = intersect(M, perpHyp, Ac, Ab);
      setupQuadri(0, M, W, C, Z, B, original, moved);
      setupQuadri(1, M, X, B, W, A, original, moved);
      setupQuadri(2, M, Z, Ac, Y, Cb, original, moved);
      setupQuadri(3, M, Y, Ab, X, Ca, original, moved);
      quad1 = [A, C, Bc, Ba].map(copy);
      const dx = B.x - M.x;
      const dy = B.y - M.y + C.y - Bc.y;
      quad2 = [A, C, Bc, Ba].map((p) => add(p, { x: dx, y: dy }));
      H = nearestPoint(M, C, Ac);
      cutSide = [C, Ac];
      similarPoint = Z;
    }

    const nan = [M, W, X, Y, Z, H, Bc, Ba, Ab, Ac, Ca, Cb].some((p) => !finite(p));
    return {
      A: copy(A), B: copy(B), C: copy(C),
      Bc, Ba, Ab, Ac, Ca, Cb, M, W, X, Y, Z, H,
      a, b, c, dissectAC, nan,
      original, moved, quad1, quad2, cutSide, similarPoint,
      squares: {
        legA: [B, C, Ac, Ab],
        legB: [C, A, Ba, Bc],
        hyp: [A, B, Cb, Ca],
      },
      // ShowHint(): the segment M-H and equal-length marks on the four
      // sides of the hypotenuse square.
      hint: {
        segment: [M, H],
        marked: [[A, B], [B, Cb], [Cb, Ca], [Ca, A]],
      },
      // ShowNames() labels, in the applet's order: A, B, C, then the square
      // corners A_b, A_c, B_a, B_c, C_a, C_b, then M.
      names: [
        [A, "A"], [B, "B"], [C, "C"], [Ab, "A_b"], [Ac, "A_c"],
        [Ba, "B_a"], [Bc, "B_c"], [Ca, "C_a"], [Cb, "C_b"], [M, "M"],
      ],
    };
  }

  /** Measurements independent of the drawing, used by the status line. */
  function facts(state) {
    const g = compute(state);
    if (!g || g.nan) return null;
    const areaPieces = g.original.reduce((sum, q) => sum + Math.abs(signedArea(q)), 0);
    const areaCentral = Math.abs(signedArea(g.quad2));
    return {
      a: g.a, b: g.b, c: g.c,
      chordParallel: dist(g.X, g.Z),
      chordPerpendicular: dist(g.W, g.Y),
      halfTriangle: [dist(g.M, g.H), dist(g.H, g.similarPoint), dist(g.M, g.similarPoint)],
      areaPieces, areaCentral,
      hypArea: Math.abs(signedArea(g.squares.hyp)),
      legAreas: [Math.abs(signedArea(g.squares.legA)), Math.abs(signedArea(g.squares.legB))],
    };
  }

  return {
    WIDTH, HEIGHT, S2, S3, EDGE, START, POINT_NAMES, OPTION_NAMES, PIECE_CLASSES,
    add, sub, mul, dot, cross, dist, sqDist, midpoint, finite, copy, signedArea,
    findOrientation, rotate, getParallelTo, intersect, nearestPoint, clampPoint,
    start, legalMoves, move, result, compute, facts,
  };
})();
