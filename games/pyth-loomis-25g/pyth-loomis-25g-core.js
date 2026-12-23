"use strict";

/*
 * PythLoomis25G — E. S. Loomis' proof #25 (Versluys, 1914) of the
 * Pythagorean theorem, from Alexander Bogomolny's Java applet PythLoomis25G.
 * The live cut-the-knot page
 * (https://www.cut-the-knot.org/pythagoras/PythLoomis25G.shtml) still embeds
 * the applet at 550 x 500 with fcolor=000000 and bcolor=ffffff, and its few
 * paragraphs of text are unchanged.
 *
 * A and B are the ends of the hypotenuse of a right triangle whose right
 * angle is at C. Five coloured pieces cut from the two leg squares are
 * translated into the square on AB, so their total area is both a² + b²
 * and c². Dragging C keeps it on the circle with diameter AB (the applet
 * restricts C to that circle); dragging A or B rebuilds C with the angle at
 * A held fixed. After any point drag the applet swaps A and B when
 * FindOrientation(A,B,C) == 1 — a faithful quirk. When the two legs differ
 * by less than 0.5 board units its CollectEqual() is empty, so no pieces
 * are drawn at all; the page's "all right triangles" is slightly too broad.
 *
 * Every construction step follows PythLoomis25GCanvas.Compute,
 * CollectAIsGreater, CollectBIsGreater, ComputeC and UpgradePoints, with
 * GeoSDoub.Rotate / Intersect / GetParallelTo / ComputeAngle /
 * FindOrientation from CTKGeometry.zip. The only checkbox the panel adds
 * is "hint"; the ShowNames field exists but is never added. There is no win
 * or loss: the picture counts as explored after the first change.
 *
 * This file is the logic only: no document, no window, no storage. It
 * defines one global, PythLoomis25GCore, and positions are plain data so the
 * page and the tutor can share them.
 */

const PythLoomis25GCore = (() => {
  // The page embeds the applet at WIDTH x HEIGHT. init() puts
  // A = (W/3, 9H/16), B = (W - W/3 - 20, 9H/16) and AngleA = PI/6.
  const WIDTH = 550;
  const HEIGHT = 500;
  const EDGE = 10;                       // presentation clamp for handles
  const ANGLE_A = 0.5235987755982988;    // Java's 0.5235987755982988d
  const HANDLES = ["A", "B", "C"];
  const OPTION_NAMES = ["hint"];
  const COLORS = 8;                      // java.awt.Color[] in the constructor

  const copy = (p) => ({ x: p.x, y: p.y });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  /** GeoSDoub.FindOrientation: sign of (b-a) x (c-a); zero counts as -1. */
  function findOrientation(a, b, c) {
    return cross(sub(b, a), sub(c, a)) > 0 ? 1 : -1;
  }

  /** GeoSDoub.ComputeAngle(A,B,C): the angle at A. */
  function computeAngle(a, b, c) {
    const num = dist(a, b) ** 2 + dist(a, c) ** 2 - dist(b, c) ** 2;
    return Math.acos(num / (2 * dist(a, b) * dist(a, c)));
  }

  /**
   * GeoSDoub.Rotate(p,q,angle,flag): q turns about p. The Java method folds
   * the orientation flag into the sine term, which is why flag=-1 sends a
   * horizontal ray upwards in screen coordinates.
   */
  function rotate(p, q, angle, flag) {
    const co = Math.cos(angle);
    const si = Math.sin(angle) * flag;
    return {
      x: p.x + co * (q.x - p.x) - si * (q.y - p.y),
      y: p.y + si * (q.x - p.x) + co * (q.y - p.y),
    };
  }

  /**
   * GeoSDoub.Intersect(p,q,r,s): lines through the two pairs, not segments.
   * The bytecode returns (NaN,NaN) when |cross of directions| < 1; that
   * threshold is kept, so very thin triangles lose their construction.
   */
  function intersect(p, q, r, s) {
    const a1 = p.y - q.y, b1 = q.x - p.x, c1 = p.x * q.y - p.y * q.x;
    const a2 = r.y - s.y, b2 = s.x - r.x, c2 = r.x * s.y - r.y * s.x;
    const den = a1 * b2 - a2 * b1;
    if (Math.abs(den) < 1) return { x: NaN, y: NaN };
    return {
      x: (b1 * c2 - b2 * c1) / den,
      y: (c1 * a2 - c2 * a1) / den,
    };
  }

  /** GeoSDoub.GetParallelTo(anchor,p,q): anchor + 100*(q-p). */
  function parallel(anchor, p, q) {
    return { x: anchor.x + 100 * (q.x - p.x), y: anchor.y + 100 * (q.y - p.y) };
  }

  /** PythLoomis25GCanvas.ComputeC, with the angle at A held fixed. */
  function computeC(a, b, angle) {
    const rayA = rotate(a, b, angle, -1);
    const rayB = rotate(b, a, Math.PI / 2 - angle, 1);
    const c = intersect(a, rayA, b, rayB);
    return { x: c.x, y: c.y };
  }

  /** GetCircle(A,B,C): PythLoomis25GCanvas's circumcircle for C's drag. */
  function circumcircle(a, b, c) {
    const center = midpoint(a, b);
    return {
      center,
      radius: (dist(center, a) + dist(center, b) + dist(center, c)) / 3,
    };
  }

  /** The applet's approximate RestrictToCircle during a C drag. */
  function onCircle(point, a, b, c) {
    if (!finite(point) || !finite(a) || !finite(b)) return null;
    const circle = circumcircle(a, b, c);
    const dx = point.x - circle.center.x, dy = point.y - circle.center.y;
    const d = Math.hypot(dx, dy);
    if (!Number.isFinite(d) || !circle.radius) return null;
    if (d < 1e-12) return copy(c);
    return {
      x: circle.center.x + (dx / d) * circle.radius,
      y: circle.center.y + (dy / d) * circle.radius,
    };
  }

  /** Presentation only: keep a dragged point inside the board. */
  function clampPoint(p) {
    if (!finite(p)) return null;
    return { x: clamp(p.x, EDGE, WIDTH - EDGE), y: clamp(p.y, EDGE, HEIGHT - EDGE) };
  }

  /** GatherPoly(p,q,r[,s[,t]]): a MoveablePoly from those vertices. */
  function gather(...points) {
    return points.map(copy);
  }

  /** Translate(poly,dx,dy): add the same offset to every vertex. */
  function translate(poly, dx, dy) {
    return poly.map((p) => ({ x: p.x + dx, y: p.y + dy }));
  }

  /** GeoSDoub.Intersect's convention for parallel lines in the hint. */
  function hintSegments(lines) {
    return lines.filter(([p, q]) => finite(p) && finite(q));
  }

  /**
   * The five pieces and their copies, exactly as in CollectAIsGreater /
   * CollectBIsGreater. CollectEqual() is an empty method in the bytecode.
   */
  function collect(a, b, c, rotated, showHint) {
    const half = Math.PI / 2;
    const Cq = rotate(b, c, half, 1);
    const Aq = rotate(c, b, half, -1);
    const Bq = rotate(c, a, half, 1);
    const Cp = rotate(a, c, half, -1);
    const Ap = rotate(b, a, half, -1);
    const Bp = rotate(a, b, half, 1);

    const bc = dist(b, c), ac = dist(a, c);
    const aIsGreater = bc > ac;                      // bytecode: dcmpl
    const legsAreEqual = Math.abs(bc - ac) < 0.5;    // bytecode: dcmpg
    const poly = [], transPoly = [], hintLines = [];
    if (aIsGreater) {
      const p1 = parallel(Cq, a, b);
      const p2 = intersect(Aq, c, Cq, p1);
      const p3 = parallel(p2, b, Ap);
      const p4 = intersect(p2, p3, b, c);
      poly.push(gather(b, Cq, p2, p4));
      transPoly.push(translate(poly[0], b.x - Cq.x, b.y - Cq.y));
      poly.push(gather(Cq, p2, Aq));
      transPoly.push(translate(poly[1], Ap.x - Cq.x, Ap.y - Cq.y));
      poly.push(gather(p2, p4, c));
      transPoly.push(translate(poly[2], b.x - p2.x, b.y - p2.y));
      const p5 = intersect(c, Bq, a, Bp);
      poly.push(gather(c, p5, a));
      transPoly.push(translate(poly[3], Bp.x - a.x, Bp.y - a.y));
      poly.push(gather(p5, a, Cp, Bq));
      transPoly.push(translate(poly[4], Ap.x - a.x, Ap.y - a.y));
      if (showHint) {
        const h6 = intersect(a, p5, Bq, Cp);
        const h7 = intersect(p2, p4, Cq, Aq);
        const h8 = intersect(Bq, Cp, Cq, Aq);
        hintLines.push([h7, p2], [h8, Aq], [h6, p5], [h8, Bq], [h8, c]);
      }
    } else if (!legsAreEqual) {
      const p1 = parallel(Cp, a, b);
      const p2 = intersect(Bq, c, Cp, p1);
      const p3 = parallel(p2, a, Bp);
      const p4 = intersect(p2, p3, a, c);
      poly.push(gather(a, Cp, p2, p4));
      transPoly.push(translate(poly[0], a.x - Cp.x, a.y - Cp.y));
      poly.push(gather(Cp, p2, Bq));
      transPoly.push(translate(poly[1], Bp.x - Cp.x, Bp.y - Cp.y));
      poly.push(gather(p2, p4, c));
      transPoly.push(translate(poly[2], a.x - p2.x, a.y - p2.y));
      const p5 = intersect(c, Aq, b, Ap);
      poly.push(gather(c, p5, b));
      transPoly.push(translate(poly[3], Ap.x - b.x, Ap.y - b.y));
      poly.push(gather(p5, b, Cq, Aq));
      transPoly.push(translate(poly[4], Bp.x - b.x, Bp.y - b.y));
      if (showHint) {
        const h6 = intersect(b, p5, Aq, Cq);
        const h7 = intersect(p2, p4, Cp, Bq);
        const h8 = intersect(Aq, Cq, Cp, Bq);
        hintLines.push([h7, p2], [h8, Bq], [h6, p5], [h8, Aq], [h8, c]);
      }
    }
    // Compute() cycles through the eight constructor colours for each vector.
    const colors = {
      poly: poly.map((_, i) => i % COLORS),
      transPoly: transPoly.map((_, i) => i % COLORS),
    };
    return {
      A: a, B: b, C: c,
      Ap, Aq, Bp, Bq, Cp, Cq, rotated,
      aIsGreater, legsAreEqual, bc, ac,
      poly, transPoly, hintLines, colors,
      squares: {
        legA: gather(a, c, Bq, Cp),
        legB: gather(b, c, Aq, Cq),
        hyp: gather(a, b, Ap, Bp),
      },
      finiteGeometry: poly.length === 5 &&
        [...poly, ...transPoly].every((piece) => piece.every(finite)),
    };
  }

  /** The opening picture, straight from PythLoomis25GCanvas.init(). */
  function start(options) {
    const o = options || {};
    const A = clampPoint({ x: WIDTH / 3, y: HEIGHT * 9 / 16 });
    const B = clampPoint({ x: WIDTH - WIDTH / 3 - 20, y: HEIGHT * 9 / 16 });
    const angle = ANGLE_A;
    return {
      A, B, C: computeC(A, B, angle), angle,
      hint: !!o.hint, moves: 0, explored: false,
    };
  }

  /** The three handles, the hint switch and the added Reset button. */
  function legalMoves(state) {
    if (!state) return [];
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: state[name] })),
      { type: "shape", dx: 0, dy: 0 },
      ...OPTION_NAMES.map((option) => ({ type: "toggle", option })),
      { type: "reset" },
    ];
  }

  /**
   * Apply one move; a bad move is refused without touching the position.
   * UpgradePoints: C's drag sets AngleA, A/B's drag recomputes C, and any
   * point drag swaps A and B when FindOrientation is +1. A whole-triangle
   * drag (MoShapes) does none of that.
   */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name) || !finite(m.point)) return null;
      const raw = clampPoint(m.point);
      if (!raw) return null;
      next = { ...state };
      if (m.name === "A") {
        next.A = raw;
        next.C = computeC(raw, state.B, state.angle);
      } else if (m.name === "B") {
        next.B = raw;
        next.C = computeC(state.A, raw, state.angle);
      } else {
        const onCirclePoint = onCircle(raw, state.A, state.B, state.C);
        if (!onCirclePoint) return null;
        next.C = onCirclePoint;
        next.angle = computeAngle(state.A, state.B, next.C);
      }
      if (findOrientation(next.A, next.B, next.C) === 1) {
        const oldA = next.A;
        next.A = next.B;
        next.B = oldA;
      }
    } else if (m.type === "shape") {
      const dx = Number(m.dx), dy = Number(m.dy);
      if (!Number.isFinite(dx) || !Number.isFinite(dy)) return null;
      next = { ...state };
      for (const name of HANDLES) {
        const p = clampPoint({ x: state[name].x + dx, y: state[name].y + dy });
        if (!p) return null;
        next[name] = p;
      }
    } else if (m.type === "toggle") {
      if (!OPTION_NAMES.includes(m.option)) return null;
      next = { ...state, [m.option]: m.value === undefined ? !state[m.option] : !!m.value };
    } else if (m.type === "reset") {
      next = start({ hint: state.hint });
    } else {
      return null;
    }
    return { ...next, moves: state.moves + 1, explored: true };
  }

  /** An illustration has no win or loss; it is done once explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /** Compute() for one position, in board units. */
  function compute(state) {
    if (!state || !HANDLES.every((n) => finite(state[n]))) return null;
    return collect(state.A, state.B, state.C,
      findOrientation(state.A, state.B, state.C) === 1, !!state.hint);
  }

  /** Signed area of a polygon; its sign records which way it winds. */
  function signedArea(points) {
    let sum = 0;
    for (let i = 0; i < points.length; i++) sum += cross(points[i], points[(i + 1) % points.length]);
    return sum / 2;
  }

  /** Measurements used by the status line and the logic test. */
  function facts(state) {
    const g = compute(state);
    if (!g) return null;
    const a = g.bc, b = g.ac, c = dist(g.A, g.B);
    const polySum = g.poly.reduce((s, p) => s + Math.abs(signedArea(p)), 0);
    const transSum = g.transPoly.reduce((s, p) => s + Math.abs(signedArea(p)), 0);
    return {
      a, b, c,
      rightAngle: dot(sub(g.A, g.C), sub(g.B, g.C)),
      theta: state.angle,
      aIsGreater: g.aIsGreater,
      legsAreEqual: g.legsAreEqual,
      polySum, transSum,
      legSquares: a * a + b * b,
      hypSquare: c * c,
      pythResidual: a * a + b * b - c * c,
      finiteGeometry: g.finiteGeometry,
      hintCount: g.hintLines.length,
      pieces: g.poly.length,
    };
  }

  return {
    WIDTH, HEIGHT, EDGE, ANGLE_A, HANDLES, OPTION_NAMES, COLORS,
    copy, finite, sub, add, cross, dot, dist, midpoint, clamp, clampPoint,
    findOrientation, computeAngle, rotate, intersect, parallel, computeC,
    circumcircle, onCircle, gather, translate, collect, hintSegments,
    signedArea, start, legalMoves, move, result, compute, facts,
  };
})();
