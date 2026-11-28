"use strict";

/*
 * Pitot — the geometry of Alexander Bogomolny's Java applet Pitot.
 *
 * The archived cut-the-knot page (Wayback, 28 September 2006) embedded
 * classes/Pitot.zip as <APPLET CODE="Pitot" WIDTH=550 HEIGHT=450>. The live
 * page now embeds a GeoGebra material instead, so the rules and the drawing
 * here follow the original Java applet and the unchanged article text.
 *
 * PitotCanvas.init() puts four blue handle points on a circle: A at angle 0,
 * D at 1.2, C at 2.9 and B at Math.random()*4.5 radians, the circle being the
 * one through A, B, C with centre (width/2, height/2) and radius min/5.
 * RestrictToCircle() makes every drag glide radially back onto that *fixed*
 * circle; Compute() draws the tangent at each handle and the four intersections
 * of consecutive tangents. The article's Pitot equality AB+CD = BC+DA holds
 * when the circle sits inside the four-sided figure, and its exscriptible
 * equality AB+BC = CD+DA holds when the circle sits outside it. Checkboxes
 * label the four corners, the four tangency points and the eight tangent
 * halves (a, b, c, d, each letter twice).
 *
 * No document, no window, no storage: one global, plain-data positions.
 * The intersection routine follows GeoSDoub.Intersect from the bytecode,
 * including its |determinant| < 1 parallel test.
 */

const PitotCore = (() => {
  // The archived page embedded the applet at 550 by 450. getParameterInfo()
  // only *suggests* 400 by 250; the canvas supplies its real size.
  const WIDTH = 550;
  const HEIGHT = 450;
  const CX = WIDTH / 2;
  const CY = HEIGHT / 2;
  const RADIUS = Math.min(WIDTH, HEIGHT) / 5;
  const PARALLEL_EPS = 1;          // GeoSDoub.Intersect
  const HANDLES = ["A", "B", "C", "D"];
  const CORNERS = ["AB", "BC", "CD", "DA"];
  const SIDES = ["AB", "BC", "CD", "DA"];
  const OPTIONS = ["showVertices", "showTangency", "showSegments"];
  // init(): the first three angles are literal; B starts at Math.random()*4.5.
  // We open at 4.0 so the first figure is convex, and "New picture" restores
  // the applet's random angle over the same range.
  const START_ANGLES = { A: 0, D: 1.2, C: 2.9, B: 4.0 };
  const B_RANGE = 4.5;
  const TWO_PI = 2 * Math.PI;

  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const centre = { x: CX, y: CY };
  const normAngle = (t) => (t >= 0 && t < TWO_PI ? t : ((t % TWO_PI) + TWO_PI) % TWO_PI);

  function pointAt(angle) {
    return { x: CX + RADIUS * Math.cos(angle), y: CY + RADIUS * Math.sin(angle) };
  }

  /** CTKMoveableDoub.UpdateLocation for m_Fixed == 3: radial glide to the circle. */
  function glide(point) {
    if (!finite(point)) return null;
    const v = sub(point, centre);
    const d = Math.hypot(v.x, v.y);
    if (!(d > 1e-9) || !Number.isFinite(d)) return null;
    const q = { x: CX + (v.x * RADIUS) / d, y: CY + (v.y * RADIUS) / d };
    return { angle: normAngle(Math.atan2(v.y, v.x)), point: q };
  }

  /** GeoSDoub.Intersect(DoubPoint,DoubPoint,DoubPoint,DoubPoint), as bytecode. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** PitotCanvas.GetTangent: the line through p with direction (-dy, +dx). */
  function tangent(p) {
    return { p, q: { x: p.x - (p.y - CY), y: p.y + (p.x - CX) } };
  }

  /** PitotCanvas.GetCircle: circumcentre of A,B,C; mean of its three distances. */
  function circleOf(a, b, c) {
    const mid1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const mid2 = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
    const per1 = {
      x: mid1.x + (b.y - a.y),
      y: mid1.y - (b.x - a.x),
    };
    const per2 = {
      x: mid2.x + (c.y - b.y),
      y: mid2.y - (c.x - b.x),
    };
    const o = intersect(mid1, per1, mid2, per2);
    const r = (dist(o, a) + dist(o, b) + dist(o, c)) / 3;
    return { center: o, radius: r };
  }

  /* ------------------------------------------------------------- positions */

  function start(options) {
    const o = options || {};
    const s = {
      angles: {},
      showVertices: true,          // the applet's "vertices" box is checked
      showTangency: false,         // "tangency points"
      showSegments: false,         // "segments"
      explored: false,
      moves: 0,
    };
    for (const name of HANDLES) {
      s.angles[name] = normAngle(Number.isFinite(o.angles && o.angles[name])
        ? o.angles[name] : START_ANGLES[name]);
    }
    if (o.randomB === true) s.angles.B = normAngle(Math.random() * B_RANGE);
    for (const key of OPTIONS) {
      if (o[key] !== undefined) s[key] = !!o[key];
    }
    return s;
  }

  function point(s, name) {
    return pointAt(s.angles[name]);
  }

  function points(s) {
    const out = {};
    for (const name of HANDLES) out[name] = point(s, name);
    return out;
  }

  /**
   * The whole construction in board units: four tangency points, their four
   * tangent lines, the four corners and the two equal tangent halves at each
   * corner, named as the applet names them in ShowSegments.
   */
  function compute(s) {
    const p = points(s);
    const lines = {};
    for (const name of HANDLES) lines[name] = tangent(p[name]);
    const corners = {
      AB: intersect(lines.A.p, lines.A.q, lines.B.p, lines.B.q),
      BC: intersect(lines.B.p, lines.B.q, lines.C.p, lines.C.q),
      CD: intersect(lines.C.p, lines.C.q, lines.D.p, lines.D.q),
      DA: intersect(lines.D.p, lines.D.q, lines.A.p, lines.A.q),
    };
    // ShowSegments prints the same letter on the two equal halves at a corner.
    const halves = {
      a: [dist(corners.AB, p.A), dist(corners.AB, p.B)],
      b: [dist(corners.BC, p.B), dist(corners.BC, p.C)],
      c: [dist(corners.CD, p.C), dist(corners.CD, p.D)],
      d: [dist(corners.DA, p.D), dist(corners.DA, p.A)],
    };
    const ok = CORNERS.every((name) => finite(corners[name]));
    return {
      center: centre, radius: RADIUS, points: p, lines, corners, halves, ok,
      circle: circleOf(p.A, p.B, p.C),
    };
  }

  /** The generic segments-cross test, for saying whether the figure is crossed. */
  function segmentsCross(a, b, c, d) {
    const o1 = cross(sub(b, a), sub(c, a));
    const o2 = cross(sub(b, a), sub(d, a));
    const o3 = cross(sub(d, c), sub(a, c));
    const o4 = cross(sub(d, c), sub(b, c));
    return o1 * o2 < -1e-9 && o3 * o4 < -1e-9;
  }

  /** Side lengths, the three possible pairings, and a crossed-figure test. */
  function measurements(s) {
    const g = compute(s);
    if (!g.ok) return { ...g, finite: false, crossed: false };
    const c = g.corners;
    const sides = {
      AB: dist(c.AB, c.BC), BC: dist(c.BC, c.CD),
      CD: dist(c.CD, c.DA), DA: dist(c.DA, c.AB),
    };
    const scaled = (v) => v / Math.max(1, Math.abs(sides.AB), Math.abs(sides.BC),
      Math.abs(sides.CD), Math.abs(sides.DA));
    const pitot = scaled(sides.AB + sides.CD - sides.BC - sides.DA);
    const exscriptible = scaled(sides.AB + sides.BC - sides.CD - sides.DA);
    const alternate = scaled(sides.AB + sides.DA - sides.BC - sides.CD);
    return {
      ...g,
      finite: true,
      sides,
      pitot, exscriptible, alternate,
      tangentGaps: Object.values(g.halves).map(([x, y]) => scaled(x - y)),
      crossed: segmentsCross(c.AB, c.BC, c.CD, c.DA),
    };
  }

  /* ------------------------------------------------------------------ moves */

  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: point(state, name) })),
      ...OPTIONS.map((key) => ({ type: "option", key, value: !state[key] })),
      { type: "reset" },
      { type: "random" },
    ];
  }

  /**
   * A handle move is a pointer/keyboard position; it glides radially onto the
   * fixed circle exactly as CTKMoveableDoub.UpdateLocation does. A click at
   * the centre has no direction and is refused instead of producing NaNs.
   */
  function move(state, m) {
    if (!state || !m) return null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name)) return null;
      const g = glide(m.point);
      if (!g) return null;
      return {
        ...state,
        angles: { ...state.angles, [m.name]: g.angle },
        explored: true, moves: state.moves + 1,
      };
    }
    if (m.type === "option") {
      if (!OPTIONS.includes(m.key)) return null;
      return { ...state, [m.key]: !!m.value, explored: true, moves: state.moves + 1 };
    }
    if (m.type === "reset" || m.type === "random") {
      const next = start({
        ...Object.fromEntries(OPTIONS.map((key) => [key, state[key]])),
        randomB: m.type === "random",
      });
      return { ...next, explored: true, moves: state.moves + 1 };
    }
    return null;
  }

  /** An illustration has nothing to win: it is finished once explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  const fmt = (n) => String(Math.round(n));
  function describe(s) {
    const m = measurements(s);
    if (!m.finite) {
      return "Two tangents have become parallel and the corner has run off the board. Move a blue point back.";
    }
    const [s1, s2, s3, s4] = SIDES.map((name) => `${fmt(m.sides[name])}`);
    const tol = 1e-5;
    if (Math.abs(m.pitot) < tol) {
      return `Inside circle: ${s1} + ${s3} = ${s2} + ${s4}. Opposite sides have the same total.`;
    }
    if (Math.abs(m.exscriptible) < tol) {
      return `Outside circle: ${s1} + ${s2} = ${s3} + ${s4}. Neighbouring sides have the same total.`;
    }
    if (Math.abs(m.alternate) < tol) {
      return `Outside circle: ${s1} + ${s4} = ${s2} + ${s3}. The other pair of neighbouring sides matches.`;
    }
    return `Sides ${s1}, ${s2}, ${s3}, ${s4}. Move a blue point past another one to change how the circle touches them.`;
  }

  return {
    WIDTH, HEIGHT, CX, CY, RADIUS, PARALLEL_EPS, B_RANGE,
    HANDLES, CORNERS, SIDES, OPTIONS, START_ANGLES, TWO_PI,
    centre, add, sub, mul, dot, cross, dist, finite, normAngle,
    pointAt, point, points, glide, intersect, tangent, circleOf,
    start, compute, measurements, segmentsCross, legalMoves, move, result, describe,
  };
})();
