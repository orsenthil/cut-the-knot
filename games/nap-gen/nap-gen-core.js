"use strict";

/*
 * Napoleon Generalized, from Alexander Bogomolny's applet NapGen.
 *
 * A triangle ABC has three more points A2, B2, C2, one near each side: the
 * three "flank" triangles A2BC, B2CA and C2AB stand on its sides, and the
 * three lines AA2, BB2, CC2 may or may not meet in one point. Every one of the
 * six points can be dragged. Whichever point is dragged, the applet keeps the
 * other flank apexes tied to the dragged point's own apex, one of three ways:
 *
 *   Kiepert  (UpdatePoint): the next apexes are built on the next sides so
 *            that their triangles are directly similar to the dragged one
 *            (same angle, same ratio of the two sides at that angle).
 *   Isogonal (UpdateAngle): each other apex is slid along a line until two
 *            angles at a vertex of ABC are equal (Jacobi's condition).
 *   Morley   (UpdateAngle): the same slide, with the equal angles paired
 *            across two different vertices ("3rd kind" in the applet).
 *
 * After each drag the applet tests whether the three lines AA2, BB2, CC2 are
 * (nearly) concurrent: the three points where they cross pairwise must have
 * a perimeter under 6 pixels. If so, its three "eyes" open wide and it draws
 * the arcs for the equal angles of the current mode.
 *
 * This file is the logic and nothing else: no document, no window. It
 * defines one global, NapGenCore. The position is plain data
 *   { mode, long, arcs, V: [[A, B, C], [A2, B2, C2]] }   (points are {x, y})
 * and every function returns a new position instead of changing its input.
 * The geometry is a line-for-line transcription of the applet's GeoSDoub
 * (Rotate, ComputeSignedAngle, Intersect) and NapGenCanvas (UpdatePoint,
 * UpdateAngle, mouseDragged, AllCross, init); the screen's y axis points
 * down, as in Java, and so do the signs.
 */
const NapGenCore = (() => {
  /** The applet's canvas, 400 by 300 (its WIDTH and HEIGHT parameters). */
  const W = 400, H = 300;
  const MODES = ["kiepert", "isogonal", "morley"];
  /** AllCross: the three crossings must have a perimeter under this. */
  const CROSS_LIMIT = 6;

  /* ---------------------------------------------- GeoSDoub, as written */

  const sqDist = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
  const dist = (p, q) => Math.sqrt(sqDist(p, q));

  /** +1 when c lies to the left of a->b in the applet's formula, else -1. */
  function orientation(a, b, c) {
    const s = c.x * (a.y - b.y) + c.y * (b.x - a.x) + (a.x * b.y - b.x * a.y);
    return s > 0 ? 1 : -1;
  }

  /** The angle at a between b and c, signed by the orientation of a, b, c. */
  function signedAngle(a, b, c) {
    const cos = ((sqDist(a, b) + sqDist(a, c) - sqDist(b, c)) / 2 / dist(a, b)) / dist(a, c);
    return orientation(a, b, c) === 1 ? Math.acos(cos) : -Math.acos(cos);
  }

  /** b turned about a through `angle` (sign +1 or -1 picks the direction). */
  function rotate(a, b, angle, sign) {
    const c = Math.cos(angle), s = Math.sin(angle);
    return {
      x: a.x + c * (b.x - a.x) - sign * s * (b.y - a.y),
      y: a.y + sign * s * (b.x - a.x) + c * (b.y - a.y),
    };
  }

  /** Crossing of line p1p2 with line p3p4; NaN when they are nearly parallel. */
  function intersect(p1, p2, p3, p4) {
    const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
    const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
    const x = b1 * c2 - b2 * c1;
    const y = c1 * a2 - c2 * a1;
    const d = a1 * b2 - a2 * b1;
    if (Math.abs(d) < 1) return { x: NaN, y: NaN };
    return { x: x / d, y: y / d };
  }

  /* ------------------------------------------ NapGenCanvas, as written */

  /** Moves p4 so that triangle (p5; p6, p4) copies the angle and side ratio of (p2; p1, p3). */
  function updatePoint(p1, p2, p3, p4, p5, p6) {
    const d1 = dist(p2, p1);
    const d2 = dist(p2, p3);
    const angle = signedAngle(p2, p1, p3);
    const q = rotate(p5, p6, angle, -1);
    const ratio = d1 / d2;
    p4.x = p5.x + (q.x - p5.x) * ratio;
    p4.y = p5.y + (q.y - p5.y) * ratio;
  }

  /** Slides p6 along line p5p6 to where the turned ray p4->r crosses it. */
  function updateAngle(p1, p2, p3, p4, p5, p6) {
    const angle = signedAngle(p1, p2, p3);
    const r = rotate(p4, p5, angle, 1);
    const x = intersect(p4, r, p5, p6);
    p6.x = x.x;
    p6.y = x.y;
  }

  function clone(state) {
    return {
      mode: state.mode,
      long: state.long,
      arcs: state.arcs,
      V: state.V.map((row) => row.map((p) => ({ x: p.x, y: p.y }))),
    };
  }

  /** The point where the lines AA2 and BB2, BB2 and CC2, CC2 and AA2 cross. */
  function crossings(V) {
    return [
      intersect(V[0][0], V[1][0], V[0][1], V[1][1]),
      intersect(V[0][1], V[1][1], V[0][2], V[1][2]),
      intersect(V[0][2], V[1][2], V[0][0], V[1][0]),
    ];
  }

  /** The applet's AllCross: are the three lines (nearly) through one point? */
  function allCross(V) {
    const c = crossings(V);
    return dist(c[0], c[1]) + dist(c[1], c[2]) + dist(c[2], c[0]) < CROSS_LIMIT;
  }

  /** Recomputes the other points after V[row][k] was moved, as mouseDragged does. */
  function follow(V, mode, k) {
    const a = V[0], b = V[1];
    const n1 = (k + 1) % 3, n2 = (k + 2) % 3;
    if (mode === 0) {
      updatePoint(b[k], a[n1], a[n2], b[n2], a[k], a[n1]);
      updatePoint(b[k], a[n1], a[n2], b[n1], a[n2], a[k]);
    } else if (mode === 1) {
      updateAngle(a[n1], b[k], a[n2], a[n1], a[k], b[n2]);
      updateAngle(a[n2], b[k], a[n1], a[n2], a[k], b[n1]);
    } else {
      updateAngle(a[n1], b[k], a[n2], a[k], a[n2], b[n1]);
      updateAngle(a[n2], b[k], a[n1], a[k], a[n1], b[n2]);
    }
  }

  /** The starting position: the applet's init(), with its integer arithmetic. */
  function start() {
    const cx = Math.trunc(W / 2), cy = Math.trunc(H / 2);
    const A = { x: Math.trunc(W / 4), y: Math.trunc((H * 6) / 11) };
    const B = { x: Math.trunc(W / 2), y: Math.trunc(H / 3) };
    const C = { x: Math.trunc((W * 7) / 12), y: Math.trunc((H * 19) / 35) };
    // DoubleDistanceTo(centre, p): p = 2p - centre, for B and C only.
    for (const p of [B, C]) {
      p.x = 2 * p.x - cx;
      p.y = 2 * p.y - cy;
    }
    // BaryPoint(B, C, A, 1.2, 1.6, -1.0)
    const s = 1.2 + 1.6 + -1.0;
    const w1 = 1.2 / s, w2 = 1.6 / s, w3 = -1.0 / s;
    const A2 = { x: w1 * B.x + w2 * C.x + w3 * A.x, y: w1 * B.y + w2 * C.y + w3 * A.y };
    const B2 = { x: 0, y: 0 }, C2 = { x: 0, y: 0 };
    updatePoint(A2, B, C, B2, C, A);
    updatePoint(A2, B, C, C2, A, B);
    const V = [[A, B, C], [A2, B2, C2]];
    // HalfDistanceTo(centre, p): p = (p + centre) / 2, for all six points.
    for (const row of V) for (const p of row) {
      p.x = (p.x + cx) / 2;
      p.y = (p.y + cy) / 2;
    }
    return { mode: 0, long: false, arcs: false, V };
  }

  /**
   * The position after point V[row][k] is dragged to (x, y). Like the applet,
   * only a drag recomputes the other points and the "lines meet" test.
   */
  function move(state, row, k, x, y) {
    const next = clone(state);
    next.V[row][k].x = x;
    next.V[row][k].y = y;
    follow(next.V, next.mode, k);
    next.arcs = allCross(next.V);
    return next;
  }

  /** Choosing a mode changes nothing on the board until the next drag (as in the applet). */
  function setMode(state, mode) {
    const next = clone(state);
    next.mode = mode;
    return next;
  }

  /** "Extend lines": draw AA2, BB2, CC2 right across the board. */
  function setLong(state, on) {
    const next = clone(state);
    next.long = !!on;
    return next;
  }

  /**
   * The angle arcs the applet draws when the lines meet, as
   * [vertex, from, to, count] with indices [row, column].
   */
  function arcList(mode) {
    const P = (r, c) => [r, c];
    if (mode === 0) {
      return [
        [P(0, 0), P(0, 1), P(1, 2), 2], [P(0, 1), P(0, 0), P(1, 2), 2],
        [P(0, 1), P(0, 2), P(1, 0), 2], [P(0, 2), P(0, 1), P(1, 0), 2],
        [P(0, 2), P(0, 0), P(1, 1), 2], [P(0, 0), P(0, 2), P(1, 1), 2],
      ];
    }
    if (mode === 1) {
      return [
        [P(0, 0), P(0, 1), P(1, 2), 1], [P(0, 0), P(0, 2), P(1, 1), 1],
        [P(0, 1), P(0, 0), P(1, 2), 2], [P(0, 1), P(0, 2), P(1, 0), 2],
        [P(0, 2), P(0, 1), P(1, 0), 3], [P(0, 2), P(0, 0), P(1, 1), 3],
      ];
    }
    return [
      [P(0, 0), P(0, 1), P(1, 2), 1], [P(0, 2), P(1, 0), P(0, 1), 1],
      [P(0, 0), P(0, 2), P(1, 1), 2], [P(0, 1), P(1, 0), P(0, 2), 2],
      [P(0, 1), P(0, 0), P(1, 2), 3], [P(0, 2), P(1, 1), P(0, 0), 3],
    ];
  }

  /** The numbers behind the picture, for the page's words and the tutor. */
  function measures(state) {
    const V = state.V;
    const c = crossings(V);
    const spread = dist(c[0], c[1]) + dist(c[1], c[2]) + dist(c[2], c[0]);
    return {
      mode: MODES[state.mode],
      meet: state.arcs,
      spread: Number.isFinite(spread) ? spread : null,
      point: state.arcs ? { x: (c[0].x + c[1].x + c[2].x) / 3, y: (c[0].y + c[1].y + c[2].y) / 3 } : null,
    };
  }

  /** Words for the status line. */
  function describe(state) {
    if (state.V.some((row) => row.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y)))) {
      return "Two of the lines have become parallel, so the applet's rule has no answer. Press Reset.";
    }
    if (state.arcs) {
      return "The three lines meet in one point: the equal angles are marked.";
    }
    return "The three lines do not meet in one point.";
  }

  return {
    W, H, MODES, CROSS_LIMIT,
    start, move, setMode, setLong, arcList, measures, describe,
    allCross, crossings, follow, updatePoint, updateAngle,
    signedAngle, rotate, intersect, orientation,
  };
})();
