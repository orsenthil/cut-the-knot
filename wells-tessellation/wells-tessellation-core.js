"use strict";

/*
 * Wells Tessellation, from Alexander Bogomolny's applet WellsTessellation.
 *
 * Three draggable points A, B and C carry a rhombus A-B-C-D, with
 * D = A + C - B. A regular hexagon is built on side A-D and an equilateral
 * triangle on each of the opposite sides B-A and D-C, all of side equal to
 * the rhombus side. Copies of that one group are translated by a vector V
 * (one triangle apex minus one hexagon vertex) and by V turned through
 * 60 degrees, which repeats the pattern over the plane.
 *
 * The hinges are the constraints the applet puts on a drag: A stays on the
 * circle about B through C, C stays on the circle about B through A, and B
 * stays on the perpendicular bisector of A-C. Together they keep
 * |A-B| = |B-C|, and D then makes all four rhombus sides equal.
 *
 * This file has no DOM and defines one global, WellsTessellationCore. The
 * position is plain data, so the page and the logic test can both use it.
 */

const WellsTessellationCore = (() => {
  // The applet's panel: one spinner (0..15, starting at the page's
  // startLayer=4) and three colour radios. The board is the applet's
  // 640 x 460 canvas.
  const LIMITS = {
    layers: { min: 0, max: 15, step: 1 },
  };
  const COLOR_MODES = ["one", "two", "bands"];
  const DEFAULTS = {
    layers: 4,
    colorMode: "one",
    width: 640,
    height: 460,
  };
  // The applet's ten colours, in order, by name only: the page maps an
  // index to its own theme colours, the logic here is the index choice.
  const COLOR_NAMES = [
    "cyan", "yellow", "blue", "red", "green",
    "magenta", "gray", "lightGray", "orange", "pink",
  ];

  const ANGLE_60 = 1.0471975511965976;
  const ANGLE_120 = 2.0943951023931953;
  const COS_60 = Math.cos(ANGLE_60);
  const SIN_60 = Math.sin(ANGLE_60);

  const P = (x, y) => ({ x: x, y: y });
  const add = (a, b) => P(a.x + b.x, a.y + b.y);
  const sub = (a, b) => P(a.x - b.x, a.y - b.y);
  const mul = (a, k) => P(a.x * k, a.y * k);
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** GeoSDoub.FindOrientation: the sign of (b-a) x (c-a), -1 when it is 0. */
  function orientation(a, b, c) {
    const v = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
    return v > 0 ? 1 : -1;
  }

  /** GeoSDoub.Rotate(centre, point, angle, sign): turn point about centre. */
  function rotate(centre, point, angle, sign) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const dx = point.x - centre.x;
    const dy = point.y - centre.y;
    return P(centre.x + c * dx - sign * s * dy, centre.y + sign * s * dx + c * dy);
  }

  /** The applet's FourthPoint(A, B, C): the parallelogram's fourth corner. */
  const fourth = (a, b, c) => P(c.x + a.x - b.x, c.y + a.y - b.y);

  function projectOnLine(p, a, b) {
    const d = sub(b, a);
    const n = dot(d, d);
    if (!n) return P(a.x, a.y);
    return add(a, mul(d, dot(sub(p, a), d) / n));
  }

  function projectOnCircle(p, c, r) {
    const d = sub(p, c);
    const len = Math.hypot(d.x, d.y);
    if (len < 1e-12) return P(c.x + r, c.y);
    return add(c, mul(d, r / len));
  }

  /**
   * DrawHex(A, D, B): the regular hexagon on side A-D, outward from B.
   * Vertices in order: D, then four points turned by 120 degrees each time
   * about the previous point, then A. The first turned point is returned
   * by the applet and used for the translation vector V.
   */
  function hexagon(a, d, b) {
    const o = orientation(a, d, b);
    const p8 = rotate(d, a, ANGLE_120, o);
    const p9 = rotate(p8, d, ANGLE_120, o);
    const p10 = rotate(p9, p8, ANGLE_120, o);
    const p11 = rotate(p10, p9, ANGLE_120, o);
    return {
      points: [P(d.x, d.y), p8, p9, p10, p11, P(a.x, a.y)],
      first: p8,
    };
  }

  /**
   * DrawTr(P, Q, R): the equilateral triangle on side P-Q, outward from R.
   * The apex is Q turned by 60 degrees about P (signed by orientation).
   */
  function triangle(p, q, r) {
    const o = orientation(p, q, r);
    const apex = rotate(q, p, ANGLE_60, o);
    return { points: [P(p.x, p.y), P(q.x, q.y), apex], apex: apex };
  }

  /** One group: rhombus A-B-C-D, its hexagon and its two triangles. */
  function group(A, B, C, layer) {
    const D = fourth(A, B, C);
    const hex = hexagon(A, D, B);
    const tri1 = triangle(B, A, C);
    const tri2 = triangle(D, C, A);
    const V = sub(tri1.apex, hex.first);
    return {
      A: P(A.x, A.y), B: P(B.x, B.y), C: P(C.x, C.y), D: D,
      rhombus: [P(A.x, A.y), P(B.x, B.y), P(C.x, C.y), P(D.x, D.y)],
      hex: hex.points,
      hexFirst: hex.first,
      tri1: tri1.points,
      tri2: tri2.points,
      tri1Apex: tri1.apex,
      tri2Apex: tri2.apex,
      V: V,
      layer: layer || 0,
    };
  }

  /** V turned through +60 degrees, as in the applet's static cos and sin. */
  function rotate60(v) {
    return P(COS_60 * v.x - SIN_60 * v.y, SIN_60 * v.x + COS_60 * v.y);
  }

  /** The opening position, on the applet's starting circle. */
  function start(options) {
    const o = Object.assign({}, DEFAULTS, options || {});
    const radius = Math.trunc(Math.min(o.width / 3, o.height / 3)) - 120;
    const centre = P(o.width / 2, o.height / 2);
    const fromCircle = (angle) =>
      P(centre.x + radius * Math.cos(angle), centre.y + radius * Math.sin(angle));
    return {
      A: fromCircle(3.7699111843077517),
      B: fromCircle(0),
      C: fromCircle(-3.7699111843077517),
      layers: clamp(Math.round(o.layers), LIMITS.layers.min, LIMITS.layers.max),
      colorMode: COLOR_MODES.includes(o.colorMode) ? o.colorMode : DEFAULTS.colorMode,
      width: o.width,
      height: o.height,
    };
  }

  function withPoint(state, name, p) {
    const next = Object.assign({}, state);
    next[name] = P(p.x, p.y);
    return next;
  }

  function withOption(state, name, value) {
    const next = Object.assign({}, state);
    if (name === "layers") {
      next.layers = clamp(Math.round(value), LIMITS.layers.min, LIMITS.layers.max);
    } else if (name === "colorMode") {
      if (typeof value === "number") next.colorMode = COLOR_MODES[value] || state.colorMode;
      else if (COLOR_MODES.includes(value)) next.colorMode = value;
    }
    return next;
  }

  /**
   * The drag constraints: A on the circle about B through C, C on the
   * circle about B through A, B on the perpendicular bisector of A-C.
   */
  function constrainPoint(state, name, p) {
    if (name === "A") return projectOnCircle(p, state.B, dist(state.B, state.C));
    if (name === "C") return projectOnCircle(p, state.B, dist(state.B, state.A));
    if (name === "B") {
      const mid = mul(add(state.A, state.C), 0.5);
      const d = sub(state.C, state.A);
      return projectOnLine(p, mid, add(mid, P(-d.y, d.x)));
    }
    return P(p.x, p.y);
  }

  /** Which of the ten colours a hexagon or a triangle gets. */
  function colorIndex(kind, layer, mode) {
    const m = typeof mode === "number" ? COLOR_MODES[mode] : mode;
    if (m === "bands") return ((layer % 10) + 10) % 10;
    if (m === "two") return kind === "tri" ? 1 : 0;
    return 0;
  }

  /** Angle at A of the rhombus, in degrees (0..180), or 0 if degenerate. */
  function angleAtA(state) {
    const D = fourth(state.A, state.B, state.C);
    const u = sub(state.B, state.A);
    const w = sub(D, state.A);
    const nu = Math.hypot(u.x, u.y);
    const nw = Math.hypot(w.x, w.y);
    if (!nu || !nw) return 0;
    return (Math.acos(clamp(dot(u, w) / (nu * nw), -1, 1)) * 180) / Math.PI;
  }

  function rhombusInfo(state) {
    const D = fourth(state.A, state.B, state.C);
    const sides = [
      dist(state.A, state.B), dist(state.B, state.C),
      dist(state.C, D), dist(D, state.A),
    ];
    const angle = angleAtA(state);
    const side = (sides[0] + sides[1] + sides[2] + sides[3]) / 4;
    return {
      D: D,
      sides: sides,
      side: side,
      angleAtA: angle,
      isSquare: Math.abs(angle - 90) < 1e-6 &&
        sides.every((s) => Math.abs(s - side) <= 1e-6 * Math.max(1, side)),
    };
  }

  /**
   * A square rhombus with the same centre and side length: the diagonal
   * A-C keeps its direction and B stays on the same side of it.
   */
  function makeSquare(state) {
    const info = rhombusInfo(state);
    const side = info.side;
    if (!(side > 0)) return Object.assign({}, state);
    const centre = mul(add(state.A, state.C), 0.5);
    let dir = sub(state.C, state.A);
    const len = Math.hypot(dir.x, dir.y);
    if (len < 1e-12) {
      dir = sub(state.B, centre);
      const bl = Math.hypot(dir.x, dir.y);
      dir = bl > 1e-12 ? mul(dir, 1 / bl) : P(1, 0);
    } else {
      dir = mul(dir, 1 / len);
    }
    const perp = P(-dir.y, dir.x);
    const sign = dot(sub(state.B, centre), perp) < 0 ? -1 : 1;
    const half = side / Math.SQRT2;
    const next = Object.assign({}, state);
    next.A = sub(centre, mul(dir, half));
    next.C = add(centre, mul(dir, half));
    next.B = add(centre, mul(perp, sign * half));
    return next;
  }

  /** "done" for the square rhombus, the one special position; else null. */
  function result(state) {
    return rhombusInfo(state).isSquare ? "done" : null;
  }

  function translatePoints(points, off) {
    return points.map((p) => P(p.x + off.x, p.y + off.y));
  }

  function translateGroup(g, off, layer) {
    return {
      A: add(g.A, off), B: add(g.B, off), C: add(g.C, off), D: add(g.D, off),
      rhombus: translatePoints(g.rhombus, off),
      hex: translatePoints(g.hex, off),
      hexFirst: add(g.hexFirst, off),
      tri1: translatePoints(g.tri1, off),
      tri2: translatePoints(g.tri2, off),
      tri1Apex: add(g.tri1Apex, off),
      tri2Apex: add(g.tri2Apex, off),
      V: g.V,
      layer: layer,
    };
  }

  /**
   * Compute() and Draw(): the central group, its row along +/-V, then
   * rows along +/-Vr, each row completed along +/-V. With N layers that
   * is (2N+1)^2 groups; with 0 layers none at all (only the rhombus
   * outline, which the page draws from the lattice info).
   */
  function tessellate(state) {
    const base = group(state.A, state.B, state.C, 0);
    const V = base.V;
    const Vr = rotate60(V);
    const info = rhombusInfo(state);
    const cells = [];
    const n = state.layers;
    if (n > 0) {
      const showRow = (centreOff, layer) => {
        for (const dir of [V, mul(V, -1)]) {
          for (let i = 1; i <= n; i++) {
            cells.push(translateGroup(base, add(centreOff, mul(dir, i)), layer));
          }
        }
      };
      cells.push(translateGroup(base, P(0, 0), 0));
      showRow(P(0, 0), 0);
      for (let i = 0; i < n; i++) {
        const rowOff = mul(Vr, i + 1);
        cells.push(translateGroup(base, rowOff, i + 1));
        showRow(rowOff, i + 1);
      }
      for (let i = 0; i < n; i++) {
        const rowOff = mul(Vr, -(i + 1));
        cells.push(translateGroup(base, rowOff, i + 2));
        showRow(rowOff, i + 2);
      }
    }
    const s = info.side;
    const sinA = Math.sin((info.angleAtA * Math.PI) / 180);
    return {
      D: info.D,
      sides: info.sides,
      side: s,
      angleAtA: info.angleAtA,
      isSquare: info.isSquare,
      base: base,
      V: V,
      Vr: Vr,
      cellArea: Math.abs(cross(V, Vr)),
      rhombusArea: s * s * sinA,
      hexArea: ((3 * Math.sqrt(3)) / 2) * s * s,
      triArea: (Math.sqrt(3) / 4) * s * s,
      cells: cells,
    };
  }

  return {
    LIMITS: LIMITS,
    DEFAULTS: DEFAULTS,
    COLOR_MODES: COLOR_MODES,
    COLOR_NAMES: COLOR_NAMES,
    ANGLE_60: ANGLE_60,
    ANGLE_120: ANGLE_120,
    P: P, add: add, sub: sub, mul: mul, dot: dot, cross: cross,
    dist: dist, clamp: clamp, orientation: orientation, rotate: rotate,
    fourth: fourth, projectOnLine: projectOnLine, projectOnCircle: projectOnCircle,
    hexagon: hexagon, triangle: triangle, group: group, rotate60: rotate60,
    start: start, withPoint: withPoint, withOption: withOption,
    constrainPoint: constrainPoint, colorIndex: colorIndex,
    angleAtA: angleAtA, rhombusInfo: rhombusInfo, makeSquare: makeSquare,
    result: result, tessellate: tessellate,
  };
})();
