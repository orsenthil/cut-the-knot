"use strict";

/*
 * Three Similar Triangles, from Alexander Bogomolny's applet SimilarTriangles.
 *
 * The page claims: take two directly similar triangles ABC and A'B'C' with
 * their corners listed the same way round; divide the three joining segments
 * AA', BB', CC' in one fixed proportion; the three new points are the corners
 * of a third triangle directly similar to both. The key calculation is a
 * complex ratio: if r = (C-A)/(B-A), then C' = A' + r(B'-A'), and the same
 * ratio works for any point that splits corresponding sides in equal shares.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, SimilarTrianglesCore, so the page loads it
 * with a plain <script> and porting/check-similar-triangles.mjs loads it in
 * Node. The position is plain data (points, a fraction and a flag); every
 * function returns a new position and leaves the one it was given untouched.
 *
 * The three primitives dist, signedAngle and rotate, and the method in
 * follow(), are literal transcriptions of GeoSDoub and UpdatePoint from the
 * applet's bytecode, including the order of the floating-point operations.
 */
const SimilarTrianglesCore = (() => {
  /** The archived page embedded the canvas at 600 by 450; our board is 4:3. */
  const WIDTH = 480;
  const HEIGHT = 360;

  /* Java's int division truncates toward zero; all these sizes are positive. */
  const div = (a, b) => Math.trunc(a / b);

  const sqDist = (a, b) =>
    (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y);
  const dist = (a, b) => Math.sqrt(sqDist(a, b));

  /** GeoSDoub.FindOrientation: sign of (b-a) cross (c-a). */
  function orientation(a, b, c) {
    const v = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
    return v > 0 ? 1 : -1;
  }

  /** GeoSDoub.ComputeSignedAngle: signed turn at a from ray ab to ray ac. */
  function signedAngle(a, b, c) {
    const top = sqDist(a, b) + sqDist(a, c) - sqDist(b, c);
    const co = top / 2 / dist(a, b) / dist(a, c);
    const ang = Math.acos(co);
    return orientation(a, b, c) === 1 ? ang : -ang;
  }

  /** GeoSDoub.Rotate: turn b about a by `angle`, with a sign (±1). */
  function rotate(a, b, angle, sign) {
    const co = Math.cos(angle), si = Math.sin(angle);
    return {
      x: a.x + co * (b.x - a.x) - sign * si * (b.y - a.y),
      y: a.y + sign * si * (b.x - a.x) + co * (b.y - a.y),
    };
  }

  /**
   * SimilarTrianglesCanvas.UpdatePoint(source[k], source[n], source[m],
   * target[k], target[n], target[m], -1): with n = k+1 and m = k+2 modulo 3,
   * it rebuilds target[k] from the other two target corners and the shape of
   * the source triangle. This is the complete motion rule of the applet.
   */
  function follow(source, target, k, n, m) {
    const lengthRatio = dist(source[n], source[k]) / dist(source[n], source[m]);
    const turn = signedAngle(source[n], source[k], source[m]);
    const swung = rotate(target[n], target[m], turn, -1);
    return {
      x: target[n].x + (swung.x - target[n].x) * lengthRatio,
      y: target[n].y + (swung.y - target[n].y) * lengthRatio,
    };
  }

  /** The opening figure: SimilarTrianglesCanvas.init(), in the same order. */
  function start(options) {
    const w = Math.trunc(options && options.width !== undefined ? options.width : WIDTH);
    const h = Math.trunc(options && options.height !== undefined ? options.height : HEIGHT);
    const center = { x: div(w, 2), y: div(h, 2) };
    /* DoubPoint.limits: each point is first chosen, then reflected through the
       centre with DoubleDistanceTo, except A1 which is already in place. */
    const points = [
      [
        { x: div(w, 2), y: div(6 * h, 11) },
        { x: div(3 * w, 4), y: div(2 * h, 5) },
        { x: div(5 * w, 6), y: div(19 * h, 35) },
      ],
      [
        { x: div(w, 6), y: div(5 * h, 11) },
        { x: div(w, 3), y: div(6 * h, 11) },
        { x: 0, y: 0 },
      ],
    ];
    const doubleDistanceTo = (p) => {
      p.x = 2 * p.x - center.x;
      p.y = 2 * p.y - center.y;
    };
    doubleDistanceTo(points[0][1]);
    doubleDistanceTo(points[0][2]);
    doubleDistanceTo(points[1][0]);
    doubleDistanceTo(points[1][1]);

    /* init() calls UpdateBasicKind(0,1,2) before shrinking the whole figure
       halfway towards the centre. */
    points[1][2] = follow(points[0], points[1], 2, 0, 1);
    for (let t = 0; t < 2; t++) for (let j = 0; j < 3; j++) {
      const p = points[t][j];
      points[t][j] = { x: (center.x + p.x) / 2, y: (center.y + p.y) / 2 };
    }
    return { width: w, height: h, points, lambda: 0.5, hint: false };
  }

  /**
   * Move corner k of triangle `tri`. Its partner in the other triangle is
   * rebuilt by the applet's UpdatePoint so the two stay directly similar.
   * The Java drag handler for a corner of the second triangle uses the wrong
   * index order and destroys that similarity; the page's stated rule wins, so
   * the same source/target swap is used for both triangles here.
   */
  function setVertex(position, tri, k, p) {
    if ((tri !== 0 && tri !== 1) || ![0, 1, 2].includes(k)) return position;
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return position;
    const points = position.points.map((row) => row.map((q) => ({ x: q.x, y: q.y })));
    points[tri][k] = { x: p.x, y: p.y };
    const n = (k + 1) % 3, m = (k + 2) % 3;
    const other = 1 - tri;
    points[other][k] = follow(points[tri], points[other], k, n, m);
    return { ...position, points };
  }

  /** The Java scrollbar runs 0..210 with a 10-unit thumb, so value/200 = λ. */
  function option(position, key, value) {
    if (key === "lambda") {
      const lambda = Math.max(0, Math.min(1, Number(value) / 200));
      return Number.isFinite(lambda) ? { ...position, lambda } : position;
    }
    if (key === "hint") return { ...position, hint: Boolean(value) };
    return position;
  }

  /**
   * SimilarTrianglesCanvas.Midpoint: lambda*A + (1-lambda)*B, for each pair
   * of corresponding vertices. At 1/2 these are the three midpoints.
   */
  function mix(a, b, lambda) {
    return {
      x: a.x * lambda + b.x * (1 - lambda),
      y: a.y * lambda + b.y * (1 - lambda),
    };
  }

  function midpoints(position) {
    return position.points[0].map((a, i) => mix(a, position.points[1][i], position.lambda));
  }

  /* Complex division (a+ib)/(c+id), used to test the page's claims. */
  function complexDiv(a, b) {
    const den = b.x * b.x + b.y * b.y;
    return { x: (a.x * b.x + a.y * b.y) / den, y: (a.y * b.x - a.x * b.y) / den };
  }

  /** (B-A)/(C-A): equal for two directly similar triangles with this order. */
  function shape(triangle) {
    return complexDiv(
      { x: triangle[1].x - triangle[0].x, y: triangle[1].y - triangle[0].y },
      { x: triangle[2].x - triangle[0].x, y: triangle[2].y - triangle[0].y },
    );
  }

  /** Largest difference between the shapes of the given triangle and the rest. */
  function similarityError(position) {
    const [first, second] = position.points;
    const third = midpoints(position);
    const a = shape(first), b = shape(second), c = shape(third);
    return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y),
      Math.abs(a.x - c.x), Math.abs(a.y - c.y));
  }

  /** Spoken account of what the picture shows, for the status line. */
  function describe(position) {
    const percent = Math.round(position.lambda * 100);
    const hint = position.hint ? " Angle marks are on." : "";
    return "The two triangles keep the same shape as each other. " +
      `The red one joins the points ${percent}% of the way from the second triangle to the first, ` +
      "and keeps that shape too." + hint;
  }

  /** An illustration has no win, loss or finish condition of its own. */
  function result() {
    return null;
  }

  return {
    WIDTH, HEIGHT, start, setVertex, option, mix, midpoints,
    dist, signedAngle, rotate, follow, shape, similarityError, describe, result,
  };
})();
