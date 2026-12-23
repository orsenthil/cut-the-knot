"use strict";

/*
 * Monge via Desargues — the geometry of Alexander Bogomolny's Java applet
 * MongeDesargues (cut-the-knot.org/Curriculum/Geometry/MongeDesargues.shtml).
 *
 * Three circles have two external common tangents each. For every pair the
 * two tangents meet at the (external) centre of homothety; the page claims
 * that the three such centres X, Y, Z are collinear. Its proof takes two
 * corresponding points on each circle; the lines A1A2, B1B2, A2A3, B2B3 and
 * A3A1, B3B1 meet at those same homothety centres, so Desargues' theorem
 * turns "the two triangles are perspective from infinity" into the claim.
 *
 * The code follows the bytecode literally where it matters: Reset's nine
 * points, the fixed radii, Tangents.GetExternalTangents (which uses inversion
 * and GeoSDoub's two circle intersections), SelectTangent's orientation test,
 * GeoSDoub.Intersect's |det| < 1 parallel cut-off, and the way a drag snaps a
 * point back to its circle and rotates the two other points of its family to
 * the same angle. No document, no window, no storage: one global, plain data.
 */

const MongeDesarguesCore = (() => {
  // MongeDesarguesCanvas.init() makes Rect(0, 0, WIDTH, HEIGHT); Reset() uses 10 units.
  const WIDTH = 400;
  const HEIGHT = 300;
  const STEP = 10;
  const MARGIN = 8;
  const MIN_RADIUS = 1e-6;
  const PARALLEL_EPS = 1; // GeoSDoub.Intersect returns NaN when |det| < 1.
  const NAMES = ["c0", "c1", "c2", "a0", "a1", "a2", "b0", "b1", "b2"];
  const PAIRS = [[0, 1], [1, 2], [2, 0]];
  const CENTRE_NAMES = ["X", "Y", "Z"];
  const OPTIONS = ["names", "line", "hint"];

  /*
   * Reset(): c0 = (W/2 - 4*10, H/2), c1 = (W/2 + 20, H/2 + 20),
   * c2 = (W/2, H/2 - 20); a_i and b_i sit r_i above and below c_i with
   * r = (1.8, 1.2, 2.6) * 10. MoveableCircle takes its radius from |c_i b_i|.
   */
  const START = {
    c: [
      { x: 160, y: 150 }, { x: 220, y: 170 }, { x: 200, y: 130 },
    ],
    a: [
      { x: 160, y: 132 }, { x: 220, y: 158 }, { x: 200, y: 104 },
    ],
    b: [
      { x: 160, y: 168 }, { x: 220, y: 182 }, { x: 200, y: 156 },
    ],
  };
  const RADII = [18, 12, 26];

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const dist = (p, q) => Math.sqrt(sqDist(p, q));
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const nan = () => ({ x: NaN, y: NaN });
  const round = (v) => Math.round(v * 1000) / 1000;
  const copyPoint = (p) => ({ x: p.x, y: p.y });

  function clampPoint(p) {
    return {
      x: Math.max(MARGIN, Math.min(WIDTH - MARGIN, round(p.x))),
      y: Math.max(MARGIN, Math.min(HEIGHT - MARGIN, round(p.y))),
    };
  }

  /** GeoSDoub.FindOrientation, with NaN treated as the applet's -1 branch. */
  function findOrientation(a, b, c) {
    return cross(sub(b, a), sub(c, a)) > 0 ? 1 : -1;
  }

  /** GeoSDoub.Intersect(DoubPoint,DoubPoint,DoubPoint,DoubPoint), line by line. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const den = a1 * b2 - a2 * b1;
    if (Math.abs(den) < PARALLEL_EPS) return nan();
    return { x: (b1 * c2 - b2 * c1) / den, y: (c1 * a2 - c2 * a1) / den };
  }

  /** The same crossing without the applet's pixel-scale parallel cut-off. */
  function intersectExact(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c), den = cross(r, s);
    if (!Number.isFinite(den) || Math.abs(den) < 1e-12) return null;
    const t = cross(sub(c, a), s) / den;
    const p = add(a, mul(r, t));
    return finite(p) ? p : null;
  }

  function distanceToLine(p, a, b) {
    const d = sub(b, a), len = Math.hypot(d.x, d.y);
    if (!len) return Infinity;
    return Math.abs(cross(d, sub(p, a))) / len;
  }

  /* ------------------------ Tangents.GetExternalTangents, inverse construction */

  /** GeoSDoub.Intersect(DoubCircle,DoubCircle) plus IntersectCirclesX/Y. */
  function circleIntersections(circleA, circleB) {
    const c1 = circleA.c, r1 = circleA.r;
    const c2 = circleB.c, r2 = circleB.r;
    if (Math.abs(c1.x - c2.x) > 1) {
      const m = -(c1.y - c2.y) / (c1.x - c2.x);
      const b = (c1.x ** 2 + c1.y ** 2 - c2.x ** 2 - c2.y ** 2 - r1 ** 2 + r2 ** 2) /
        (2 * (c1.x - c2.x));
      const dx = b - c1.x;
      const A = m * m + 1;
      const B = m * dx - c1.y;
      const C = dx * dx + c1.y * c1.y - r1 * r1;
      const disc = B * B - A * C;
      if (!(disc >= 0)) return null;
      const s = Math.sqrt(disc);
      const t0 = (-B + s) / A, t1 = (-B - s) / A;
      return [{ x: m * t0 + b, y: t0 }, { x: m * t1 + b, y: t1 }];
    }
    if (Math.abs(c1.y - c2.y) > 1) {
      const m = -(c1.x - c2.x) / (c1.y - c2.y);
      const b = (c1.x ** 2 + c1.y ** 2 - c2.x ** 2 - c2.y ** 2 - r1 ** 2 + r2 ** 2) /
        (2 * (c1.y - c2.y));
      const dy = b - c1.y;
      const A = m * m + 1;
      const B = m * dy - c1.x;
      const C = dy * dy + c1.x * c1.x - r1 * r1;
      const disc = B * B - A * C;
      if (!(disc >= 0)) return null;
      const s = Math.sqrt(disc);
      const t0 = (-B + s) / A, t1 = (-B - s) / A;
      return [{ x: t0, y: m * t0 + b }, { x: t1, y: m * t1 + b }];
    }
    // The applet's own fallback for two nearly coincident circles.
    return [copyPoint(c1), copyPoint(c1)];
  }

  /** Inversion.Tangent(DoubCircle,DoubPoint): the two lines from p to the circle. */
  function inversionTangent(circle, p) {
    const power = sqDist(circle.c, p) - circle.r * circle.r;
    if (!(power >= 0)) return null;
    const pts = circleIntersections(circle, { c: copyPoint(p), r: Math.sqrt(power) });
    if (!pts) return null;
    return [{ a: copyPoint(p), b: pts[0] }, { a: copyPoint(p), b: pts[1] }];
  }

  /**
   * Tangents.GetExternalTangents(ci,cj). The larger circle is dilated down by
   * the difference of radii, and the tangents from the smaller centre to that
   * auxiliary circle are scaled back out to both original circles.
   */
  function externalTangents(state, i, j) {
    const ci = state.c[i], cj = state.c[j];
    const ri = dist(ci, state.b[i]), rj = dist(cj, state.b[j]);
    const big = ri >= rj ? i : j;
    const small = ri >= rj ? j : i;
    const R = ri >= rj ? ri : rj;
    const r = ri >= rj ? rj : ri;
    const aux = { c: copyPoint(state.c[big]), r: R - r };
    const from = inversionTangent(aux, state.c[small]);
    if (!from || Math.abs(R - r) < MIN_RADIUS) {
      return { lines: [{ a: nan(), b: nan() }, { a: nan(), b: nan() }], ri, rj, ok: false };
    }
    const lines = from.map((line) => {
      const d = sub(line.b, aux.c);
      return {
        a: add(aux.c, mul(d, R / (R - r))),
        b: add(copyPoint(state.c[small]), mul(d, r / (R - r))),
      };
    });
    return { lines, ri, rj, ok: lines.every((l) => finite(l.a) && finite(l.b)) };
  }

  /** Tangents.SelectTangent(ci,cj,lines,1): the orientation of line 0 decides. */
  function selectTangent(state, i, j, tangents) {
    const mid = mul(add(tangents.lines[0].a, tangents.lines[0].b), 0.5);
    return findOrientation(state.c[i], state.c[j], mid) > 0 ? tangents.lines[0] : tangents.lines[1];
  }

  /** GeoSDoub.Intersect(DoubLine,DoubLine): the two lines' four endpoints. */
  function crossLines(one, two) {
    return intersect(one.a, one.b, two.a, two.b);
  }

  /** MongeDesarguesCanvas.Between: is the middle point strictly between? */
  function between(p, q, r) {
    if (!finite(p)) return false;
    return dist(q, p) + dist(r, p) - dist(q, r) < 0;
  }

  /** The orange line ShowLine draws when the check box is on. */
  function axisEndpoints(X, Y, Z) {
    if (between(X, Y, Z)) return [Y, Z];
    if (between(Y, X, Z)) return [X, Z];
    return [X, Y];
  }

  /* ----------------------------- drags: AdjustToRadius and AdjustAngles */

  /** GeoSDoub.ComputeSignedAngle(centre, centre + (200,0), point). */
  function signedAngle(centre, p) {
    const ref = { x: centre.x + 200, y: centre.y };
    let c = (sqDist(centre, ref) + sqDist(centre, p) - sqDist(ref, p)) / 2;
    c /= dist(centre, ref) * dist(centre, p);
    const angle = Math.acos(Math.max(-1, Math.min(1, c)));
    return findOrientation(centre, ref, p) === 1 ? angle : -angle;
  }

  /**
   * MongeDesarguesCanvas.AdjustToRadius(centre, dragged, other): the bytecode
   * moves the *third* argument (`other`) onto the circle radius set by the
   * dragged point, multiplying its offset by |centre-dragged|/|centre-other|.
   */
  function snapRadius(centre, other, dragged) {
    const target = dist(centre, dragged);
    const current = dist(centre, other);
    if (current === 0) return;
    const factor = target / current;
    other.x = centre.x + factor * (other.x - centre.x);
    other.y = centre.y + factor * (other.y - centre.y);
  }

  /** MongeDesarguesCanvas.ApplyAngle: rotate p about centre at its own radius. */
  function applyAngle(centre, p, angle) {
    const d = dist(centre, p);
    p.x = centre.x + d * Math.cos(angle);
    p.y = centre.y + d * Math.sin(angle);
  }

  /** GetOtherTwo(i): the order AdjustAngles uses in mouseDragged. */
  function otherTwo(i) {
    return i === 0 ? [1, 2] : i === 1 ? [0, 2] : [0, 1];
  }

  function rotateFamily(state, family, i, point) {
    const angle = signedAngle(state.c[i], point);
    for (const k of otherTwo(i)) applyAngle(state.c[k], state[family][k], angle);
  }

  function clone(state) {
    return {
      c: state.c.map(copyPoint),
      a: state.a.map(copyPoint),
      b: state.b.map(copyPoint),
      options: { ...state.options },
      moves: state.moves,
      explored: state.explored,
    };
  }

  /** The applet's mouseDragged fix-ups, for one selected movable object. */
  function drag(state, selection, target) {
    if (!finite(target)) return null;
    const next = clone(state);
    const i = selection.index;
    if (selection.kind === "point") {
      const family = selection.family;
      const opposite = family === "a" ? "b" : "a";
      next[family][i] = copyPoint(target);
      snapRadius(next.c[i], next[opposite][i], next[family][i]);
      rotateFamily(next, family, i, next[family][i]);
    } else if (selection.kind === "center") {
      next.c[i] = copyPoint(target);
      snapRadius(next.c[i], next.a[i], next.b[i]);
      rotateFamily(next, "a", i, next.a[i]);
      rotateFamily(next, "b", i, next.b[i]);
    } else if (selection.kind === "circle") {
      const d = sub(target, state.c[i]);
      next.c[i] = add(copyPoint(state.c[i]), d);
      next.a[i] = add(copyPoint(state.a[i]), d);
      next.b[i] = add(copyPoint(state.b[i]), d);
      snapRadius(next.c[i], next.a[i], next.b[i]);
      rotateFamily(next, "a", i, next.a[i]);
      rotateFamily(next, "b", i, next.b[i]);
    } else {
      return null;
    }
    const ok = NAMES.every((name) => finite(next[name[0]][Number(name[1])]));
    return ok ? next : null;
  }

  /* ---------------------------------------------------------- public moves */

  function start(options) {
    const o = options || {};
    const state = {
      c: START.c.map(copyPoint),
      a: START.a.map(copyPoint),
      b: START.b.map(copyPoint),
      options: { names: false, line: false, hint: false },
      moves: 0,
      explored: false,
    };
    for (const name of OPTIONS) {
      if (typeof o[name] === "boolean") state.options[name] = o[name];
      if (o.options && typeof o.options[name] === "boolean") state.options[name] = o.options[name];
    }
    for (const family of ["c", "a", "b"]) {
      if (!Array.isArray(o[family])) continue;
      for (let i = 0; i < 3; i++) {
        if (finite(o[family][i])) state[family][i] = clampPoint(o[family][i]);
      }
    }
    return state;
  }

  function legalMoves(state) {
    const moves = [];
    for (const family of ["a", "b"]) {
      for (let i = 0; i < 3; i++) moves.push({ type: "point", family, index: i, point: state[family][i] });
    }
    for (let i = 0; i < 3; i++) {
      moves.push({ type: "center", index: i, point: state.c[i] });
      moves.push({ type: "circle", index: i, point: state.c[i] });
    }
    for (const name of OPTIONS) moves.push({ type: "option", name, value: !state.options[name] });
    moves.push({ type: "reset" });
    return moves;
  }

  /** The position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point" || m.type === "center" || m.type === "circle") {
      const family = m.type === "point" ? m.family : m.type;
      if (m.type === "point" && family !== "a" && family !== "b") return null;
      if (!Number.isInteger(m.index) || m.index < 0 || m.index > 2) return null;
      next = drag(state, { kind: m.type, family, index: m.index }, m.point);
      if (next && m.type === "point") {
        // A boundary point dropped on its own centre has no angle in the Java
        // applet (it yields NaN); this port refuses that one degenerate drop.
        if (dist(next.c[m.index], next[m.family][m.index]) < MIN_RADIUS) next = null;
      }
    } else if (m.type === "option") {
      if (!OPTIONS.includes(m.name) || typeof m.value !== "boolean") return null;
      next = clone(state);
      next.options[m.name] = m.value;
    } else if (m.type === "reset") {
      next = start({ options: state.options });
    }
    if (!next) return null;
    return { ...next, moves: state.moves + 1, explored: true };
  }

  /** A picture has nothing to win: it counts as explored after one change. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /* --------------------------------------------------------- the construction */

  /** Everything MongeDesarguesCanvas.Draw computes at one position. */
  function compute(state) {
    const radii = state.c.map((c, i) => dist(c, state.b[i]));
    const tangents = PAIRS.map(([i, j]) => externalTangents(state, i, j));
    const selected = PAIRS.map(([i, j], k) => selectTangent(state, i, j, tangents[k]));
    const centres = tangents.map((pair) => crossLines(pair.lines[0], pair.lines[1]));
    // Draw also computes these three crossings of *selected* tangents and
    // then never uses them; kept here so the logic test can mirror the code.
    const tangentCrossings = [
      crossLines(selected[0], selected[1]),
      crossLines(selected[0], selected[2]),
      crossLines(selected[1], selected[2]),
    ];
    return {
      radii,
      tangents,
      selected,
      centres,
      axis: axisEndpoints(centres[0], centres[1], centres[2]),
      tangentCrossings,
      triangles: { A: state.a.map(copyPoint), B: state.b.map(copyPoint) },
      diameters: state.a.map((a, i) => [copyPoint(a), copyPoint(state.b[i])]),
    };
  }

  /** Independent measurements of the page's claim, in exact rational geometry. */
  function residuals(state) {
    const radii = state.c.map((c, i) => dist(c, state.b[i]));
    const centres = PAIRS.map(([i, j]) => {
      const d = radii[i] - radii[j];
      if (Math.abs(d) < 1e-12) return nan();
      return {
        x: (radii[i] * state.c[j].x - radii[j] * state.c[i].x) / d,
        y: (radii[i] * state.c[j].y - radii[j] * state.c[i].y) / d,
      };
    });
    const ok = centres.every(finite);
    return {
      centres,
      collinearity: ok ? distanceToLine(centres[2], centres[0], centres[1]) : NaN,
      radii,
    };
  }

  return {
    WIDTH, HEIGHT, STEP, MARGIN, MIN_RADIUS, PARALLEL_EPS,
    NAMES, PAIRS, CENTRE_NAMES, OPTIONS, START, RADII,
    start, legalMoves, move, result, compute, residuals,
    externalTangents, selectTangent, circleIntersections, inversionTangent,
    intersect, intersectExact, signedAngle, snapRadius, applyAngle, rotateFamily,
    between, axisEndpoints, findOrientation, distanceToLine,
    add, sub, mul, sqDist, dist, cross, finite, nan, round, copyPoint, clampPoint,
  };
})();
