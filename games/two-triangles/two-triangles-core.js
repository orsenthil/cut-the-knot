"use strict";

/*
 * Two Triangles, from Alexander Bogomolny's applet TwoTriangles (shown on his
 * page "The Star of David", cut-the-knot.org/ctk/GeometryPraise.shtml).
 *
 * A triangle ABC and a point X, which starts at the centroid and can be
 * dragged anywhere once the Cevians box is ticked. Two dots sit on the side
 * AB. From a dot the applet walks round the triangle: through the dot draw a
 * line parallel to one cevian (a line from a vertex to X) to the next side,
 * then a line parallel to the next cevian, then the third. After three steps
 * the walk is back on AB. The walk is an affine map of the starting fraction s
 * of AB (0 at A, 1 at B). When X is the centroid the red order is
 * s -> (6 - s)/8 and the blue order is s -> (3 - s)/8, so the red path closes
 * into a triangle exactly at s = 2/3 and the blue one at s = 1/3. The two
 * closed triangles are congruent, and a half turn about the applet's centre
 * swaps them: they are the two triangles of the Star of David.
 *
 * The centre is ComputeCenter(X): invert the barycentric coordinates of X,
 * then add them in pairs. That is the isotomic conjugate followed by the
 * half-size turn about the centroid; for X = centroid it is the centroid
 * again, and for X = orthocenter it is the Lemoine point.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, TwoTrianglesCore, so the page loads it with
 * a plain <script> and porting/check-two-triangles.mjs loads it in Node.
 *
 * The position is plain data (four points, two fractions and six booleans), so
 * it can be saved and handed to the tutor as it is. Functions take a position
 * and return a new one; they never change what they are given.
 */
const TwoTrianglesCore = (() => {
  // The applet's canvas was 400 by 300 on its page; the port keeps the applet's
  // own layout formula at a width of 360. HEIGHT is the canvas height the
  // formula lays the triangle out in. The SVG board is 20 units taller so the
  // mirrored triangle has room below the sides.
  const WIDTH = 360;
  const HEIGHT = 250;
  const VIEW_HEIGHT = 270;
  const MARGIN = 14;

  // GeoSDoub.Intersect treats a determinant smaller than this as "parallel":
  // it returns a point with no position, and the applet draws nothing.
  const PARALLEL = 1;

  // The applet opens its eyes when a moving dot is this close to its target;
  // the port calls a path "closed" at the same distance.
  const CLOSE = 2;

  // DoubLine.CreateMidPoint(t) is A*t + B*(1-t), so the applet's 0.3 and 0.8
  // are 0.7 and 0.2 measured from A towards B.
  const RED_START = 0.7;
  const BLUE_START = 0.2;

  // The order in which the walk meets the sides: [vertex, vertex, vertex].
  // Red is A, B, C; blue swaps A and B, which mirrors the walk.
  const RED_ORDER = [0, 1, 2];
  const BLUE_ORDER = [1, 0, 2];

  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const scale = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const lerp = (p, q, t) => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const centroid = (A, B, C) => ({ x: (A.x + B.x + C.x) / 3, y: (A.y + B.y + C.y) / 3 });

  /**
   * Intersection of line(a,b) with line(c,d), or null where the applet's
   * determinant is below PARALLEL. The determinant and the two numerators are
   * written in GeoSDoub.Intersect's own order, so the threshold bites in
   * exactly the same cases.
   */
  function intersect(a, b, c, d) {
    const A1 = a.y - b.y, B1 = b.x - a.x, C1 = a.x * b.y - a.y * b.x;
    const A2 = c.y - d.y, B2 = d.x - c.x, C2 = c.x * d.y - c.y * d.x;
    const den = A1 * B2 - A2 * B1;
    if (!(Math.abs(den) >= PARALLEL)) return null;
    const p = { x: (B1 * C2 - B2 * C1) / den, y: (C1 * A2 - C2 * A1) / den };
    return Number.isFinite(p.x) && Number.isFinite(p.y) ? p : null;
  }

  /** GeoSDoub.GetParallelTo(p,q,r): a far point from p in the q-to-r direction. */
  function parallelTo(p, q, r) {
    return { x: p.x + 100 * (q.x - r.x), y: p.y + 100 * (q.y - r.y) };
  }

  /**
   * The applet's DrawOneReflection walk: from P, three steps, each a line
   * parallel to a cevian (from d1 towards X) cut by the next side (d2 d3).
   * Returns [on d2d3, on d3d1, on d1d2]; a step that runs parallel stays null
   * (the applet keeps a point with no position there and draws nothing).
   */
  function construct(P, tri, X, order) {
    const [L3, L4, L5] = order.map((i) => tri[i]);
    let Z = P;
    const out = [];
    for (const [d1, d2, d3] of [[L4, L3, L5], [L3, L4, L5], [L5, L3, L4]]) {
      Z = Z ? intersect(Z, parallelTo(Z, d1, X), d2, d3) : null;
      out.push(Z);
    }
    return out;
  }

  /** Twice the signed area of pqr; positive for one turn, negative for the other. */
  function area2(p, q, r) {
    return (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  }

  /**
   * Barycentric coordinates of P with respect to the triangle, as the
   * applet's Barycentrics.FromPoint computes them (signed areas), or null when
   * the triangle is flat.
   */
  function barycentric(P, tri) {
    const [A, B, C] = tri;
    const total = area2(A, B, C);
    if (!Number.isFinite(total) || Math.abs(total) < 1e-9) return null;
    return [area2(P, B, C) / total, area2(A, P, C) / total, area2(A, B, P) / total];
  }

  /** The point with these barycentric coordinates (Barycentrics.FromCoordinates). */
  function fromBarycentric(coords, tri) {
    const sum = coords[0] + coords[1] + coords[2];
    return {
      x: (coords[0] * tri[0].x + coords[1] * tri[1].x + coords[2] * tri[2].x) / sum,
      y: (coords[0] * tri[0].y + coords[1] * tri[1].y + coords[2] * tri[2].y) / sum,
    };
  }

  /**
   * TwoTrianglesCanvas.ComputeCenter for a point P: invert its barycentric
   * coordinates, then take the point whose coordinates are the pairwise sums.
   * That is the complement of the isotomic conjugate (the isotomic conjugate
   * followed by the half-size turn about the centroid), and it is the centre
   * of the half turn that swaps the two inscribed triangles. For the centroid
   * it is the centroid; for the orthocenter, the Lemoine point. Null when P
   * lies on a side (a coordinate is 0) or the triangle is flat.
   */
  function computeCenter(P, tri) {
    const b = barycentric(P, tri);
    if (!b || b.some((v) => !Number.isFinite(v) || v === 0)) return null;
    const inv = b.map((v) => 1 / v);
    return fromBarycentric([inv[1] + inv[2], inv[2] + inv[0], inv[0] + inv[1]], tri);
  }

  /** The applet's initial triangle: three points 120 degrees apart on a circle. */
  function initialTriangle(width = WIDTH, height = HEIGHT) {
    const angle = 2 * Math.PI / 3;
    const rx = width / 2;
    const ry = height * 2 / 3;
    const size = Math.min(rx, ry) / 2;
    const points = new Array(3);
    for (let i = 0; i < 3; i++) {
      const t = i - 1;
      const x = rx + size * Math.sin(angle * t);
      const y = ry - size * Math.cos(angle * t);
      points[(i + 1) % 3] = { x, y };
    }
    return points;
  }

  /** The position a new figure starts from, with the applet's six boxes. */
  function start() {
    const [A, B, C] = initialTriangle();
    return {
      A, B, C,
      X: centroid(A, B, C),
      red: RED_START,
      blue: BLUE_START,
      show: { red: true, blue: false, cevians: false, connections: false, center: false, reflection: false },
    };
  }

  /** Everything the page draws, computed from the position in one go. */
  function compute(state) {
    const { A, B, C, X } = state;
    const tri = [A, B, C];
    const P = lerp(A, B, state.red);
    const Q = lerp(A, B, state.blue);
    const redPath = construct(P, tri, X, RED_ORDER);
    const bluePath = construct(Q, tri, X, BLUE_ORDER);
    const gapRed = redPath[2] ? dist(redPath[2], P) : null;
    const gapBlue = bluePath[2] ? dist(bluePath[2], Q) : null;
    const center = computeCenter(X, tri);
    // ShowReflection mirrors the triangle in the computed centre; when there
    // is none (X on a side) the applet falls back to the canvas rectangle.
    const reflection = center
      ? [sub(scale(center, 2), A), sub(scale(center, 2), B), sub(scale(center, 2), C)]
      : [{ x: WIDTH - A.x, y: HEIGHT - A.y }, { x: WIDTH - B.x, y: HEIGHT - B.y }, { x: WIDTH - C.x, y: HEIGHT - C.y }];
    return {
      A, B, C, X, tri,
      centroid: centroid(A, B, C),
      feet: {
        a: intersect(A, X, B, C),
        b: intersect(B, X, C, A),
        c: intersect(C, X, A, B),
      },
      red: { start: P, path: redPath, gap: gapRed, closed: gapRed !== null && gapRed < CLOSE },
      blue: { start: Q, path: bluePath, gap: gapBlue, closed: gapBlue !== null && gapBlue < CLOSE },
      center,
      reflection,
      connections: redPath[1] && bluePath[1]
        ? [[P, bluePath[1]], [Q, redPath[1]], [redPath[0], bluePath[0]]]
        : null,
      show: state.show,
    };
  }

  /** Keep a point on the board, with room for its handle. */
  function clampToBoard(q) {
    return {
      x: clamp(q.x, MARGIN, WIDTH - MARGIN),
      y: clamp(q.y, MARGIN, VIEW_HEIGHT - MARGIN),
    };
  }

  /** Where q falls on the side AB, as a fraction from A (clamped to the side). */
  function parameterOnSide(A, B, q) {
    const d = sub(B, A);
    const len2 = dot(d, d);
    if (len2 < 1e-12) return 0;
    return clamp(dot(sub(q, A), d) / len2, 0, 1);
  }

  /**
   * Move one draggable thing: a corner or the meeting point is kept on the
   * board, a dot is kept on the side AB. Returns a new position.
   */
  function move(state, name, q) {
    const next = { ...state };
    if (name === "A" || name === "B" || name === "C" || name === "X") next[name] = clampToBoard(q);
    else if (name === "red" || name === "blue") next[name] = parameterOnSide(state.A, state.B, q);
    return next;
  }

  /** Turn one of the applet's checkboxes on or off. Returns a new position. */
  function option(state, key, on) {
    return { ...state, show: { ...state.show, [key]: Boolean(on) } };
  }

  /**
   * Where the walk from fraction s lands on AB again, as a fraction. When X is
   * the centroid this is s -> (6 - s)/8 for the red order and s -> (3 - s)/8
   * for the blue one; null when a step runs parallel.
   */
  function returnFraction(s, tri, X, order) {
    const path = construct(lerp(tri[0], tri[1], s), tri, X, order);
    if (!path[2]) return null;
    const b = barycentric(path[2], tri);
    return b ? b[1] : null;
  }

  /**
   * The starting fraction whose walk closes into a triangle: the fixed point
   * of returnFraction. For X at the centroid that is 2/3 (red) and 1/3
   * (blue), whatever the shape of the triangle.
   */
  function fixedPoint(tri, X, order) {
    const f0 = returnFraction(0, tri, X, order);
    const f1 = returnFraction(1, tri, X, order);
    if (f0 === null || f1 === null) return null;
    const a = f1 - f0;
    if (Math.abs(1 - a) < 1e-12) return null;
    return f0 / (1 - a);
  }

  /** A short line for the status bar, and the shared status class it deserves. */
  function describe(f) {
    if (f.red.closed && f.blue.closed) {
      return {
        text: "Both paths are closed: two equal triangles, a half turn apart about the centre. That is the Star of David.",
        kind: "done",
      };
    }
    if (!f.show.blue) {
      return {
        text: "Drag the red dot along the side until its path closes into a triangle. Tick Blue for the second dot.",
        kind: null,
      };
    }
    if (f.red.closed || f.blue.closed) {
      const closed = f.red.closed ? "red" : "blue";
      const other = f.red.closed ? "blue" : "red";
      return { text: `The ${closed} path is closed into a triangle. Now close the ${other} one.`, kind: null };
    }
    return {
      text: "Each path runs round the triangle and comes back to the side. Drag a dot until its path closes.",
      kind: null,
    };
  }

  return {
    WIDTH, HEIGHT, VIEW_HEIGHT, MARGIN, CLOSE, RED_START, BLUE_START, RED_ORDER, BLUE_ORDER,
    start, compute, move, option, describe, initialTriangle,
    centroid, intersect, parallelTo, construct, barycentric, fromBarycentric, computeCenter,
    returnFraction, fixedPoint, parameterOnSide, clampToBoard, dist, lerp,
  };
})();
