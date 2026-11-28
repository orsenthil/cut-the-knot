"use strict";

/*
 * Pyth 301 — the dissection variant of proof 30 from Alexander Bogomolny's
 * cut-the-knot applet Pyth301.
 *
 * Three draggable corners A, B, C carry a right triangle. Each side gets a
 * square; the applet draws two cuts through M, the centre of the square on
 * BC, then slides eight coloured triangles and one small square from the two
 * shorter-side squares into the square on the hypotenuse. The one idea is
 * that every moved piece is a *translation* of a piece cut out earlier, so
 * the dissection proves a² + b² = c² without any similar triangles.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. The position is plain data; geometry() derives the drawing from
 * it, in board units, exactly as Pyth301Canvas.DrawPythagoras does.
 *
 * The bytecode details that matter:
 *   init(): m_a = 70, m_b = 150 and a 500x380 canvas. A = ((w-a)/2,(h+b)/2),
 *           B = ((w+a)/2,(h+b)/2), C = ((w+a)/2,(h-b)/2).
 *   HMoveable.Fix(2) keeps A's y, VMoveable.Fix(1) keeps C's x, and the
 *           MoveableDude at B is free.
 *   GeoSDoub.Intersect returns (NaN,NaN) when |det| < 1, which happens for
 *           very thin triangles; that quirk is kept here.
 *   getAppletInfo() says "Proof #36", a leftover from Pyth36; the page this
 *           applet is embedded in calls it the variant of proof 30.
 */

const Pyth301Core = (() => {
  const WIDTH = 500;
  const HEIGHT = 380;
  const INITIAL_A = 70;
  const INITIAL_B = 150;
  const PARALLEL_EPS = 1; // GeoSDoub.Intersect's fixed |determinant| < 1 test
  const BOARD_MARGIN = 12;

  const P = (x, y) => ({ x, y });
  const add = (p, q) => P(p.x + q.x, p.y + q.y);
  const sub = (p, q) => P(p.x - q.x, p.y - q.y);
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const distance2 = (p, q) => {
    const d = sub(p, q);
    return dot(d, d);
  };
  const distance = (p, q) => Math.sqrt(distance2(p, q));
  const midpoint = (p, q) => P((p.x + q.x) / 2, (p.y + q.y) / 2);

  /** GeoSDoub.FindOrientation: +1 or -1 (it returns -1 even when flat). */
  function orientation(a, b, c) {
    return cross(sub(b, a), sub(c, a)) > 0 ? 1 : -1;
  }

  /** GeoSDoub.Rotate(centre, point, PI/2, orientation). */
  function rotate(centre, point, angle, orient) {
    const co = Math.cos(angle);
    const si = orient * Math.sin(angle);
    const d = sub(point, centre);
    return P(centre.x + co * d.x - si * d.y, centre.y + si * d.x + co * d.y);
  }

  /** GeoSDoub.NearestPoint(p, a, b): orthogonal projection on line a-b. */
  function nearestPoint(p, a, b) {
    const d = sub(b, a);
    if (distance2(a, p) < 0.1) return p;
    const t = dot(sub(p, a), d) / dot(d, d);
    return P(a.x + t * d.x, a.y + t * d.y);
  }

  /** GeoSDoub.Intersect: NaN when the two lines are nearly parallel. */
  function intersect(a, b, c, d) {
    const f = a.y - b.y;
    const g = b.x - a.x;
    const h = a.x * b.y - a.y * b.x;
    const i = c.y - d.y;
    const j = d.x - c.x;
    const k = c.x * d.y - c.y * d.x;
    const x = g * k - j * h;
    const y = h * i - k * f;
    const det = f * j - i * g;
    return Math.abs(det) < PARALLEL_EPS ? P(NaN, NaN) : P(x / det, y / det);
  }

  /** Pyth301Canvas.Perp(a,b): a + (b-a) turned a quarter turn. */
  function perp(a, b) {
    return P(a.x + b.y - a.y, a.y + a.x - b.x);
  }

  /** Pyth301Canvas.Translate(p,from,to). */
  function translate(p, from, to) {
    return add(p, sub(to, from));
  }

  /** Signed area of a polygon; sign changes with the winding. */
  function area(points) {
    let s = 0;
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const q = points[(i + 1) % points.length];
      s += p.x * q.y - q.x * p.y;
    }
    return s / 2;
  }

  function finite(p) {
    return !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  }

  function allFinite(points) {
    return points.every((p) => Array.isArray(p) ? allFinite(p) : finite(p));
  }

  function clampBoard(p) {
    return P(
      Math.min(WIDTH - BOARD_MARGIN, Math.max(BOARD_MARGIN, p.x)),
      Math.min(HEIGHT - BOARD_MARGIN, Math.max(BOARD_MARGIN, p.y))
    );
  }

  /** The opening triangle from the applet's constructor and init(). */
  function start(options) {
    const o = options || {};
    const a = o.a === undefined ? INITIAL_A : o.a;
    const b = o.b === undefined ? INITIAL_B : o.b;
    const w = o.width === undefined ? WIDTH : o.width;
    const h = o.height === undefined ? HEIGHT : o.height;
    return {
      A: P((w - a) / 2, (h + b) / 2),
      B: P((w + a) / 2, (h + b) / 2),
      C: P((w + a) / 2, (h - b) / 2),
      names: false,
      arrows: false,
      moves: 0,
      explored: false,
    };
  }

  const OPTION_NAMES = ["names", "arrows"];

  /** A refused move returns null; nothing is ever changed in place. */
  function move(state, m) {
    if (!m || typeof m !== "object") return null;
    if (m.type === "point") {
      if (!["A", "B", "C"].includes(m.name) || !finite(m.point)) return null;
      const p = clampBoard(m.point);
      // A slides sideways (Fix(2)), C up and down (Fix(1)), B is free.
      const q = m.name === "A" ? P(p.x, state.A.y)
        : m.name === "C" ? P(state.C.x, p.y) : p;
      if (distance2(q, state[m.name]) < 1e-12) return state;
      return Object.assign({}, state, { [m.name]: q, moves: state.moves + 1, explored: true });
    }
    if (m.type === "toggle") {
      if (!OPTION_NAMES.includes(m.option)) return null;
      return Object.assign({}, state, { [m.option]: !state[m.option] });
    }
    if (m.type === "reset") {
      // The Reset button is ours, not the applet's; it keeps the switches.
      return Object.assign(start(), {
        names: state.names, arrows: state.arrows,
        moves: state.moves, explored: state.explored,
      });
    }
    return null;
  }

  /** An illustration has no win or loss; one change counts as exploration. */
  function result(state) {
    return state.explored ? "done" : null;
  }

  /** InsideTest.IsInside(p,a,b): dot(p-a,p-b) <= 0. */
  function insideTest(p, a, b) {
    return dot(sub(p, a), sub(p, b)) <= 0;
  }

  /** Pyth301Canvas.DrawLine: choose which of the three pieces to stroke. */
  function clippedLine(p, a, b) {
    if (insideTest(p, a, b)) return [p, b];
    if (insideTest(b, p, a)) return [b, a];
    return [p, a];
  }

  /**
   * The whole construction, field by field, following DrawPythagoras.
   * q3-q4 is the square on BC, q5-q6 the square on AC, q7-q8 the square on
   * AB; q9 is the centre of the BC square, q10 its foot on AC.
   */
  function geometry(state) {
    const A = state.A, B = state.B, C = state.C;
    const o = orientation(A, B, C);
    const right = Math.PI / 2;

    const q3 = rotate(B, C, right, -o);
    const q4 = rotate(C, B, right, o);
    const q5 = rotate(C, A, right, -o);
    const q6 = rotate(A, C, right, o);
    const q7 = rotate(A, B, right, -o);
    const q8 = rotate(B, A, right, o);

    const q9 = midpoint(q3, C);
    const q10 = nearestPoint(q9, A, C);
    const q11 = intersect(q9, q10, C, B);
    const q12 = intersect(q9, q10, q3, q4);
    const q13 = perp(q9, q10);
    const q14 = intersect(q13, q9, B, q3);
    const q15 = intersect(q13, q9, C, q4);

    const q16 = translate(q11, q9, A);
    const q17 = translate(C, q9, A);
    const q18 = translate(q14, q9, C);
    const q19 = translate(B, q9, C);
    const q20 = translate(q12, q9, q5);
    const q21 = translate(q3, q9, q5);
    const q22 = translate(q15, q9, q6);
    const q23 = translate(q4, q9, q6);

    const squares = {
      AB: [A, B, q8, q7],
      BC: [B, C, q4, q3],
      AC: [A, C, q5, q6],
    };

    // FillTri / FillSquare, in the order the applet paints them: red first,
    // then yellow, then the two cyan squares.
    const sourceRed = [
      [C, q9, q15], [B, q9, q11], [q14, q9, q3], [q12, q9, q4],
    ];
    const sourceYellow = [
      [B, q14, q9], [q3, q12, q9], [q4, q15, q9], [C, q11, q9],
    ];
    const movedRed = [
      [q6, q16, q23], [A, q18, q17], [C, q20, q19], [q5, q22, q21],
    ];
    const movedYellow = [
      [A, q16, q17], [C, q19, q18], [q5, q20, q21], [q6, q22, q23],
    ];
    const cyanSquare = [A, B, q8, q7];
    const movedCyanSquare = [q17, q19, q21, q23];

    // Each translated shape is copied from this source by this vector.
    const translations = [
      { from: sourceRed[3], to: movedRed[0], delta: sub(A, q9), colour: "red" },
      { from: sourceRed[0], to: movedRed[1], delta: sub(C, q9), colour: "red" },
      { from: sourceRed[1], to: movedRed[2], delta: sub(q5, q9), colour: "red" },
      { from: sourceRed[2], to: movedRed[3], delta: sub(q6, q9), colour: "red" },
      { from: sourceYellow[3], to: movedYellow[0], delta: sub(A, q9), colour: "yellow" },
      { from: sourceYellow[0], to: movedYellow[1], delta: sub(C, q9), colour: "yellow" },
      { from: sourceYellow[1], to: movedYellow[2], delta: sub(q5, q9), colour: "yellow" },
      { from: sourceYellow[2], to: movedYellow[3], delta: sub(q6, q9), colour: "yellow" },
      // The small square is translated by the difference of its centre and
      // the original square's centre (not by C-M: its winding is reversed).
      { from: cyanSquare, to: movedCyanSquare,
        delta: sub(midpoint(q17, q21), midpoint(A, q8)), colour: "cyan" },
    ];

    // The applet's DrawLine calls, keeping its InsideTest choices, followed
    // by its plain GeoSDoub.DrawLine strokes.
    const cuts = [
      clippedLine(q11, B, C), clippedLine(q14, B, q3),
      clippedLine(q12, q3, q4), clippedLine(q15, q4, C),
      clippedLine(q16, q23, q17), clippedLine(q18, q17, q19),
      clippedLine(q20, q19, q21), clippedLine(q22, q21, q23),
    ];
    const outlines = [
      [A, q6], [q6, q5], [q5, C], [B, q8], [q8, q7], [q7, A],
      [C, q3], [B, q4], [q11, q12], [q14, q15],
      [A, q17], [C, q19], [q5, q21], [q6, q23],
    ];

    const points = {
      A, B, C, M: q9, foot: q10,
      q3, q4, q5, q6, q7, q8,
      q11, q12, q13, q14, q15,
      q16, q17, q18, q19, q20, q21, q22, q23,
    };

    return {
      orientation: o,
      points,
      squares,
      pieces: {
        sourceRed, sourceYellow, movedRed, movedYellow,
        cyanSquare, movedCyanSquare,
      },
      translations,
      cuts,
      outlines,
      finite: allFinite([
        q3, q4, q5, q6, q7, q8, q9, q10, q11, q12, q13, q14, q15,
        q16, q17, q18, q19, q20, q21, q22, q23,
      ]),
    };
  }

  /** Side lengths and areas of the three squares, for the status line. */
  function facts(state) {
    const g = geometry(state);
    const a = distance(state.A, state.B);
    const b = distance(state.B, state.C);
    const c = distance(state.A, state.C);
    const areaAB = Math.abs(area(g.squares.AB));
    const areaBC = Math.abs(area(g.squares.BC));
    const areaAC = Math.abs(area(g.squares.AC));
    const rightDot = dot(sub(state.A, state.B), sub(state.C, state.B));
    return {
      a, b, c, areaAB, areaBC, areaAC,
      rightAngle: a * b > 0 && Math.abs(rightDot) <= 1e-9 * a * b,
      orientation: g.orientation,
      finite: g.finite,
      pythagoras: areaAB + areaBC - areaAC,
    };
  }

  /** p inside a convex polygon (all the pieces here are convex). */
  function inside(p, poly, tol) {
    const t = tol === undefined ? 1e-7 : tol;
    const signs = poly.map((q, i) => {
      const r = poly[(i + 1) % poly.length];
      return (r.x - q.x) * (p.y - q.y) - (r.y - q.y) * (p.x - q.x);
    });
    return signs.every((s) => s >= -t) || signs.every((s) => s <= t);
  }

  /**
   * Deterministic lattice test that every part of each square is covered
   * exactly once, either by the source pieces or by the moved pieces.
   * Returns the number of sampled points with zero or multiple covers.
   */
  function coverage(state, side) {
    const g = geometry(state);
    if (!g.finite) return null;
    const p = g.pieces;
    const targets = {
      AB: { square: g.squares.AB, parts: [p.cyanSquare] },
      BC: { square: g.squares.BC, parts: [...p.sourceRed, ...p.sourceYellow] },
      AC: { square: g.squares.AC, parts: [...p.movedRed, ...p.movedYellow, p.movedCyanSquare] },
    };
    const target = targets[side];
    if (!target) return null;
    const xs = target.square.map((v) => v.x);
    const ys = target.square.map((v) => v.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs);
    const y0 = Math.min(...ys), y1 = Math.max(...ys);
    let sampled = 0, bad = 0;
    const n = 37;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const pt = P(x0 + ((i + 0.314159) / n) * (x1 - x0),
                     y0 + ((j + 0.618034) / n) * (y1 - y0));
        if (!inside(pt, target.square, -1e-6)) continue;
        sampled++;
        let count = 0;
        for (const part of target.parts) if (inside(pt, part, -1e-6)) count++;
        if (count !== 1) bad++;
      }
    }
    return { sampled, bad };
  }

  return {
    WIDTH, HEIGHT, INITIAL_A, INITIAL_B, PARALLEL_EPS, OPTION_NAMES,
    P, add, sub, dot, cross, distance, distance2, midpoint, area, finite,
    orientation, rotate, nearestPoint, intersect, perp, translate,
    start, move, result, geometry, facts, coverage, inside, clippedLine,
  };
})();
