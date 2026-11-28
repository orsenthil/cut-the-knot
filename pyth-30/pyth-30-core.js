"use strict";

/*
 * Pyth30 — Poo-sung Park's proof without words of the Pythagorean theorem,
 * from Alexander Bogomolny's Java applet Pyth30. The live cut-the-knot page
 * (https://www.cut-the-knot.org/pythagoras/Pyth30.shtml) still embeds the
 * applet; the fuller explanation is Proof #30 of
 * https://www.cut-the-knot.org/pythagoras/index.shtml#30 .
 *
 * A and B are the ends of one leg of a right triangle, C the end of the
 * other; the right angle is always at B (A.y = B.y and C.x = B.x). Dragging
 * A moves A and B vertically together, dragging B translates the whole
 * triangle, and dragging C moves C and B horizontally together. On that
 * triangle the applet erects four congruent right isosceles triangles, each
 * with its hypotenuse one side long and its apex pointing away. Their apices
 * form a square on the original hypotenuse; each hypotenuse crosses a side
 * of that square at its midpoint. The area bookkeeping gives a² + b² = c².
 *
 * Every construction step below follows Pyth30Canvas.RightTrianglePyth30's
 * Draw/TheProof/UpdateRef bytecode, together with GeoSDoub.FindOrientation,
 * GeoSDoub.Rotate and GeoSDoub.Dist from CTKGeometry.zip. The applet has no
 * options, no messages and no win or loss; it is an illustration.
 *
 * This file is the logic only: no document, no window, no storage. It defines
 * one global, Pyth30Core, and positions are plain data so the page and the
 * tutor can share them.
 */

const Pyth30Core = (() => {
  // The page embeds the applet at 400 x 350. This board keeps its shape with
  // room for the construction points at the far ends (P19 and P20).
  const WIDTH = 480;
  const HEIGHT = 400;
  const EDGE = 14;                       // presentation clamp for handles

  // RightTrianglePyth30(W,H,a=50,b=100):
  //   P0 = ((W-a)/2, (H+b)/2), P1 = ((W+a)/2, (H+b)/2),
  //   P2 = ((W+a)/2, (H-2b)/2).
  const START = {
    A: { x: Math.floor((WIDTH - 50) / 2), y: Math.floor((HEIGHT + 100) / 2) },
    B: { x: Math.floor((WIDTH + 50) / 2), y: Math.floor((HEIGHT + 100) / 2) },
    C: { x: Math.floor((WIDTH + 50) / 2), y: Math.floor((HEIGHT - 200) / 2) },
  };

  const POINT_NAMES = ["A", "B", "C", "P10", "P11", "P12", "P13", "P14"];
  const copy = (p) => ({ x: p.x, y: p.y });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const cross = (p, q) => p.x * q.y - p.y * q.x;

  /** GeoSDoub.FindOrientation: sign of (b-a) x (c-a); zero counts as -1. */
  function findOrientation(a, b, c) {
    return cross(sub(b, a), sub(c, a)) > 0 ? 1 : -1;
  }

  /**
   * GeoSDoub.Rotate(p,q,angle,flag): the second point turns about the first.
   * x' = p.x + cos*dx - flag*sin*dy, y' = p.y + flag*sin*dx + cos*dy.
   */
  function rotate(p, q, angle, flag) {
    const co = Math.cos(angle);
    const si = Math.sin(angle) * flag;
    return {
      x: p.x + co * (q.x - p.x) - si * (q.y - p.y),
      y: p.y + si * (q.x - p.x) + co * (q.y - p.y),
    };
  }

  /** Signed area; orientation matters for the equal-triangle pairs. */
  function signedArea(points) {
    let sum = 0;
    for (let i = 0; i < points.length; i++) sum += cross(points[i], points[(i + 1) % points.length]);
    return sum / 2;
  }

  /** Presentation only: keep a dragged handle inside the board. */
  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: Math.min(WIDTH - EDGE, Math.max(EDGE, p.x)),
      y: Math.min(HEIGHT - EDGE, Math.max(EDGE, p.y)),
    };
  }

  /**
   * A fresh picture. The right angle at B always wins: A keeps B's y and C
   * keeps B's x, just as in the applet's three constrained mouse drags.
   */
  function start(options) {
    const o = options || {};
    const B = finite(o.B) ? copy(o.B) : copy(START.B);
    const rawA = finite(o.A) ? o.A : START.A;
    const rawC = finite(o.C) ? o.C : START.C;
    const s = {
      A: { x: rawA.x, y: B.y },
      B: B,
      C: { x: B.x, y: rawC.y },
      moves: 0,
      explored: false,
    };
    return s;
  }

  /** The three draggable vertices and the added Reset button. */
  function legalMoves(state) {
    if (!state) return [];
    return [
      ...["A", "B", "C"].map((name) => ({ type: "point", name, point: state[name] })),
      { type: "reset" },
    ];
  }

  /**
   * Apply one move; a bad move is refused without touching the position.
   * RightTrianglePyth30.UpdateRef: index 0 adds dx to A.x and dy to A.y and
   * B.y; index 1 adds (dx,dy) to all three; index 2 adds dx to C.x and B.x
   * and dy to C.y. m_Ref and the drag offsets cancel, so dx/dy are simply the
   * new pointer position minus the old handle position.
   */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!["A", "B", "C"].includes(m.name) || !finite(m.point)) return null;
      const delta = sub(m.point, state[m.name]);
      next = { ...state };
      if (m.name === "A") {
        next.A = add(state.A, delta);
        next.B = { x: state.B.x, y: state.B.y + delta.y };
      } else if (m.name === "B") {
        next.A = add(state.A, delta);
        next.B = copy(m.point);
        next.C = add(state.C, delta);
      } else {
        next.B = { x: state.B.x + delta.x, y: state.B.y };
        next.C = copy(m.point);
      }
    } else if (m.type === "reset") {
      next = start();
    } else {
      return null;
    }
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** An illustration has no win or loss; it is finished once explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /**
   * The proof drawing for one position, in board units, transcribed from
   * RightTrianglePyth30.TheProof. Points P15/P16/P19/P20 are the half-turn
   * images used for the light guide lines; P23 is the midpoint of P12P13.
   */
  function compute(state) {
    if (!state || !finite(state.A) || !finite(state.B) || !finite(state.C)) return null;
    const { A, B, C } = state;

    // TheProof starts with DoubPoint(C), DoubPoint(B), DoubPoint(A).
    const orient = findOrientation(C, B, A);
    const d = dist(C, B);
    const side = C.y > B.y ? -1 : 1;
    const P9 = { x: C.x, y: C.y + (side * d) / Math.sqrt(2) };
    const P10 = rotate(C, P9, Math.PI / 4, -orient);
    const P11 = { x: P10.x + A.x - C.x, y: P10.y + A.y - C.y };
    const P12 = rotate(P11, P10, Math.PI / 2, -orient);
    const P13 = rotate(P12, P11, Math.PI / 2, -orient);
    const P14 = rotate(P11, A, Math.PI / 2, orient);
    const P15 = rotate(P10, B, Math.PI, 1);
    const P16 = rotate(P10, C, Math.PI, 1);
    const P17 = { x: P15.x + P12.x - P10.x, y: P15.y + P12.y - P10.y };
    const P18 = { x: P16.x + P12.x - P10.x, y: P16.y + P12.y - P10.y };
    const P19 = rotate(P11, A, Math.PI, 1);
    const P20 = rotate(P11, P14, Math.PI, 1);
    const P21 = { x: P19.x + P13.x - P11.x, y: P19.y + P13.y - P11.y };
    const P22 = { x: P20.x + P13.x - P11.x, y: P20.y + P13.y - P11.y };
    const P23 = midpoint(P12, P13);

    const points = { A, B, C, P9, P10, P11, P12, P13, P14, P15, P16,
      P17, P18, P19, P20, P21, P22, P23 };
    const finiteGeometry = Object.values(points).every(finite);
    const a = dist(A, B);
    const b = dist(B, C);
    const c = dist(A, C);

    // The four congruent right isosceles triangles, in apex order.
    const triangles = [
      [B, C, P10],      // red, its hypotenuse is the side BC
      [A, P14, P11],
      [P17, P18, P12],
      [P21, P22, P13],
    ];
    const hypotenuses = triangles.map((t) => [t[0], t[1]]);
    const square = [P10, P11, P12, P13];
    const green = [[P23, P17, P12], [P23, P13, P22]];
    const guides = [[P18, A], [P17, P22], [P21, C]];
    const redEdges = [
      [C, P10], [P10, B], [P11, P14], [A, P14], [A, P11],
      [P12, P17], [P12, P18], [P17, P18],
      [P13, P21], [P13, P22], [P21, P22],
    ];
    const squareEdges = [[P11, P12], [P12, P13], [P13, P10], [P10, P11]];

    return {
      A, B, C, ...points, orient, side, d, a, b, c, finiteGeometry,
      original: [A, B, C], square, triangles, hypotenuses, green,
      guides, redEdges, squareEdges,
      areas: {
        original: signedArea([A, B, C]),
        square: signedArea(square),
        isosceles: triangles.map(signedArea),
        green: green.map(signedArea),
      },
    };
  }

  /**
   * Where a hypotenuse crosses a side of the apex square, as a fraction of
   * that square side (the page's "cut at their midpoints" claim).
   */
  function crossing(segment, square, index) {
    const [p, q] = segment;
    const [u, v] = [square[index], square[(index + 1) % square.length]];
    const r = sub(q, p);
    const s = sub(v, u);
    const den = cross(r, s);
    if (!Number.isFinite(den) || Math.abs(den) < 1e-12) return null;
    const t = cross(sub(u, p), s) / den;    // along the hypotenuse
    const w = cross(sub(u, p), r) / den;    // along the square side
    if (t < -1e-9 || t > 1 + 1e-9 || w < -1e-9 || w > 1 + 1e-9) return null;
    return w;
  }

  /** Measurements used by the status line and the logic test. */
  function facts(state) {
    const g = compute(state);
    if (!g || !g.finiteGeometry) return null;
    const cuts = [];
    const cutFractions = [];
    for (let i = 0; i < g.hypotenuses.length; i++) {
      let found = -1;
      let fraction = NaN;
      for (let j = 0; j < 4; j++) {
        const w = crossing(g.hypotenuses[i], g.square, j);
        if (w !== null) { found = j; fraction = w; break; }
      }
      cuts.push(found);
      cutFractions.push(fraction);
    }
    return {
      a: g.a, b: g.b, c: g.c,
      squareSides: g.square.map((p, i) => dist(p, g.square[(i + 1) % 4])),
      hypotenuseLengths: g.hypotenuses.map(([p, q]) => dist(p, q)),
      triangleAreas: g.areas.isosceles.map(Math.abs),
      greenAreas: g.areas.green.map(Math.abs),
      cuts, cutFractions,
      identity: g.a * g.a + 4 * (g.b * g.b / 4) - g.c * g.c,
      perpendicular: g.square.every((p, i) => {
        const turn = cross(sub(g.square[(i + 1) % 4], p),
          sub(g.square[(i + 2) % 4], g.square[(i + 1) % 4]));
        return Math.abs(Math.abs(turn) - g.c * g.c) < 1e-7 * g.c * g.c;
      }),
    };
  }

  return {
    WIDTH, HEIGHT, EDGE, START, POINT_NAMES,
    copy, finite, add, sub, dist, midpoint, cross, findOrientation, rotate,
    signedArea, clampPoint, start, legalMoves, move, result, compute,
    crossing, facts,
  };
})();
