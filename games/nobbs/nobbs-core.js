"use strict";

/*
 * Nobbs' points and the Gergonne line — pure geometry, no DOM. Ported from
 * Alexander Bogomolny's Java applet Nobbs (classes/Nobbs.zip), whose page is
 * cut-the-knot.org/Curriculum/Geometry/Nobbs.shtml. The live page has lost the
 * applet; the 14 July 2007 Wayback capture embeds `code="Nobbs"` twice, with
 * ShowNames 0 and 1, and credits Bogomolny.
 *
 * The applet puts three draggable points A, B, C on a circle (centre O, point
 * R on the radius) and draws the tangent at each. Their crossings are the
 * outer triangle: AP = tangent(B)∩tangent(C), BP = tangent(C)∩tangent(A),
 * CP = tangent(A)∩tangent(B) — the page's vertices A, B, C, with the circle
 * as their incircle and A, B, C here as the contact points A', B', C'.
 * The Nobbs points are the crossings of a side of the contact triangle with
 * the matching side of the outer triangle:
 *
 *   CQ = (B C) ∩ (BP CP) = A''   (page notation)
 *   AQ = (C A) ∩ (CP AP) = B''
 *   BQ = (A B) ∩ (AP BP) = C''
 *
 * The theorem on the page is that A'', B'', C'' are always collinear (the
 * Gergonne line), which also follows from Desargues: the two triangles are
 * perspective from the Gergonne point G = AA'∩BB'∩CC'. The page adds that the
 * line is the polar of G in the incircle, and that an equilateral configuration
 * sends it to infinity. All three claims are checked in porting/check-nobbs.mjs.
 *
 * Line intersections copy GeoSDoub.Intersect from the bytecode, including its
 * |determinant| < 1 parallel cut-off: degenerate crossings are NaNs, which is
 * exactly why the old applet stops drawing when a triangle is equilateral.
 * An exact intersection is also provided for measuring the theorem's residuals.
 * This file defines one global, NobbsCore, and keeps no state of its own.
 */
const NobbsCore = (() => {
  // NobbsCanvas.init(), with the applet's own 520x450 on-page size.
  const WIDTH = 520;
  const HEIGHT = 450;
  const MIN_RADIUS = 12; // a guard against a zero-radius circle; the applet has none
  const MARGIN = 6; // keep draggable handles inside the board
  const RADIUS = Math.floor(Math.min(WIDTH, HEIGHT) / 10); // min(w,h)/10 = 45
  const CX = WIDTH / 2 - 2 * RADIUS; // w/2 - 2*radius = 170
  const CY = HEIGHT / 2 - 15; // h/2 - 15 = 210
  const START_ANGLES = [0, Math.PI / 2, 4.1887902047863905]; // 0, 90°, 240°

  const POINTS = ["A", "B", "C", "O", "R"];
  const CONTACT = ["A", "B", "C"];
  const OPTIONS = ["showNames", "magicAxis", "gergonnePoint"];

  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const round = (v) => Math.round(v * 1000) / 1000;
  const nanPoint = () => ({ x: NaN, y: NaN });

  function clampPoint(p) {
    return {
      x: Math.max(MARGIN, Math.min(WIDTH - MARGIN, round(p.x))),
      y: Math.max(MARGIN, Math.min(HEIGHT - MARGIN, round(p.y))),
    };
  }

  /** O + radius * unit vector; the applet's first three points sit here. */
  function circlePoint(O, r, angle) {
    return { x: O.x + r * Math.cos(angle), y: O.y + r * Math.sin(angle) };
  }

  /** CTKMoveableDoub.UpdateLocation for a circle glider: radial projection. */
  function projectToCircle(p, O, r) {
    if (!finite(p) || !finite(O) || !(r > 0)) return p;
    const d = dist(p, O);
    if (d < 1e-12) return { ...p };
    return { x: O.x + ((p.x - O.x) * r) / d, y: O.y + ((p.y - O.y) * r) / d };
  }

  /** GeoSDoub.Intersect(a,b,c,d), line by line, |det| < 1 gives NaN. */
  function intersectPoints(a, b, c, d) {
    if (![a, b, c, d].every(finite)) return nanPoint();
    const a1 = a.y - b.y;
    const b1 = b.x - a.x;
    const c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y;
    const b2 = d.x - c.x;
    const c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return nanPoint();
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  const intersect = (l, m) => intersectPoints(l.a, l.b, m.a, m.b);

  /** The same crossing with a mathematical (not pixel-sized) parallel test. */
  function intersectExact(a, b, c, d) {
    if (![a, b, c, d].every(finite)) return null;
    const r = sub(b, a), s = sub(d, c);
    const den = cross(r, s);
    if (Math.abs(den) < 1e-9) return null;
    const t = cross(sub(c, a), s) / den;
    return add(a, mul(r, t));
  }

  /** NobbsCanvas.GetTangent: rotate the radius vector by 90 degrees. */
  function tangentLine(p, O) {
    return { a: p, b: { x: p.x - (p.y - O.y), y: p.y + (p.x - O.x) } };
  }

  function radius(state) {
    return dist(state.O, state.R);
  }

  /** The state the applet opens with, optionally overridden for the tests. */
  function start(options) {
    const o = options || {};
    const O = { x: CX, y: CY };
    const state = {
      O,
      R: { x: O.x - RADIUS, y: O.y },
      A: circlePoint(O, RADIUS, START_ANGLES[0]),
      B: circlePoint(O, RADIUS, START_ANGLES[1]),
      C: circlePoint(O, RADIUS, START_ANGLES[2]),
      showNames: o.showNames === true,
      magicAxis: o.magicAxis === true,
      gergonnePoint: o.gergonnePoint === true,
      moves: 0,
      explored: false,
    };
    if (finite(o.O)) state.O = clampPoint(o.O);
    if (finite(o.R)) state.R = clampPoint(o.R);
    const r = radius(state);
    for (const name of CONTACT) {
      if (finite(o[name])) state[name] = projectToCircle(clampPoint(o[name]), state.O, r);
    }
    for (const key of OPTIONS) {
      if (typeof o[key] === "boolean") state[key] = o[key];
    }
    return state;
  }

  /** One configuration, exactly as NobbsCanvas.DrawConfiguration builds it. */
  function compute(state) {
    const O = state.O;
    const tA = tangentLine(state.A, O);
    const tB = tangentLine(state.B, O);
    const tC = tangentLine(state.C, O);
    // The applet names the outer corners AP, BP, CP after the opposite
    // contact point; those are the page's A, B, C.
    const AP = intersect(tB, tC);
    const BP = intersect(tC, tA);
    const CP = intersect(tA, tB);
    const AQ = intersectPoints(state.C, state.A, CP, AP);
    const BQ = intersectPoints(state.A, state.B, AP, BP);
    const CQ = intersectPoints(state.B, state.C, BP, CP);
    const G = intersectPoints(state.A, AP, state.B, BP);
    // MagicAxis: use B'' and C'', unless they are closer than 5 board units,
    // in which case use B'' and A''. This is the applet's own fallback. It
    // needs only those two points: a third missing crossing does not stop the
    // old applet from drawing a line between the other two.
    const axisGap = dist(AQ, BQ);
    const magicAxis = axisGap > 5 ? [AQ, BQ] : [AQ, CQ];
    return {
      circle: { center: O, radius: radius(state) },
      tangents: [tA, tB, tC],
      contactSides: [
        { a: state.A, b: state.B }, { a: state.B, b: state.C }, { a: state.C, b: state.A },
      ],
      outerSides: [
        { a: AP, b: BP }, { a: BP, b: CP }, { a: CP, b: AP },
      ],
      cevians: [
        { a: state.A, b: AP }, { a: state.B, b: BP }, { a: state.C, b: CP },
      ],
      vertices: { AP, BP, CP },
      nobbs: { A2: CQ, B2: AQ, C2: BQ }, // page's A'', B'', C''
      appletNames: { AQ, BQ, CQ },
      G,
      magicAxis,
      valid: [AP, BP, CP, AQ, BQ, CQ].every(finite),
    };
  }

  /** The construction with exact crossings, for measuring the theorems. */
  function exactConfiguration(state) {
    const O = state.O;
    const tA = tangentLine(state.A, O);
    const tB = tangentLine(state.B, O);
    const tC = tangentLine(state.C, O);
    const ie = (l, m) => intersectExact(l.a, l.b, m.a, m.b);
    const AP = ie(tB, tC), BP = ie(tC, tA), CP = ie(tA, tB);
    if (!AP || !BP || !CP) return null;
    const A2 = intersectExact(state.B, state.C, BP, CP);
    const B2 = intersectExact(state.C, state.A, CP, AP);
    const C2 = intersectExact(state.A, state.B, AP, BP);
    const G1 = intersectExact(state.A, AP, state.B, BP);
    const G2 = intersectExact(state.B, BP, state.C, CP);
    const G3 = intersectExact(state.C, CP, state.A, AP);
    return { AP, BP, CP, A2, B2, C2, G1, G2, G3, G: G1 };
  }

  function distanceToLine(p, a, b) {
    if (![p, a, b].every(finite)) return Infinity;
    const d = sub(b, a);
    if (Math.hypot(d.x, d.y) < 1e-12) return Infinity;
    return Math.abs(cross(d, sub(p, a))) / Math.hypot(d.x, d.y);
  }

  function spread(points) {
    if (points.some((p) => !p || !finite(p))) return Infinity;
    let worst = 0;
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) worst = Math.max(worst, dist(points[i], points[j]));
    }
    return worst;
  }

  /** Residuals for the page's three claims; zero when the claims hold. */
  function residuals(state) {
    const e = exactConfiguration(state);
    if (!e || !e.A2 || !e.B2 || !e.C2 || !e.G1 || !e.G2 || !e.G3) {
      return { collinearity: Infinity, concurrency: Infinity, polar: Infinity, crossings: null };
    }
    const r = radius(state);
    const O = state.O;
    const polarOf = (p) => {
      if (!finite(p) || !finite(e.G1) || r <= 0) return Infinity;
      return Math.abs(dot(sub(p, O), sub(e.G1, O)) - r * r) / (r * r);
    };
    return {
      collinearity: distanceToLine(e.C2, e.A2, e.B2),
      concurrency: spread([e.G1, e.G2, e.G3]),
      polar: Math.max(polarOf(e.A2), polarOf(e.B2), polarOf(e.C2)),
      crossings: { A2: e.A2, B2: e.B2, C2: e.C2, G: e.G1 },
    };
  }

  /** Equilateral contact triangle (and so equilateral outer triangle). */
  function equilateral(state, tolerance) {
    // Pointer drags land on rounded board coordinates, so a small relative
    // tolerance is needed for a hand-dragged equilateral triangle.
    const tol = tolerance === undefined ? 1e-4 : tolerance;
    const e = exactConfiguration(state);
    if (!e) return false;
    const near = (a, b) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
    const sides = (p, q, r) => [dist(p, q), dist(q, r), dist(r, p)];
    const inner = sides(state.A, state.B, state.C);
    const outer = sides(e.AP, e.BP, e.CP);
    return near(inner[0], inner[1]) && near(inner[1], inner[2]) &&
      near(outer[0], outer[1]) && near(outer[1], outer[2]);
  }

  /** Moves the player can make: the five draggable points, three checks, reset. */
  function legalMoves(state) {
    return [
      ...POINTS.map((name) => ({ type: "point", name, point: state[name] })),
      ...OPTIONS.map((name) => ({ type: "toggle", name, value: !state[name] })),
      { type: "reset" },
    ];
  }

  /** Clamp a shift so that the centre, radius handle and all contacts stay on. */
  function clampShift(state, dx, dy) {
    const shift = { x: Number.isFinite(dx) ? dx : 0, y: Number.isFinite(dy) ? dy : 0 };
    const all = [state.O, state.R, state.A, state.B, state.C];
    const loX = Math.min(...all.map((p) => p.x + shift.x));
    const hiX = Math.max(...all.map((p) => p.x + shift.x));
    const loY = Math.min(...all.map((p) => p.y + shift.y));
    const hiY = Math.max(...all.map((p) => p.y + shift.y));
    if (loX < MARGIN) shift.x += MARGIN - loX;
    if (hiX > WIDTH - MARGIN) shift.x -= hiX - (WIDTH - MARGIN);
    if (loY < MARGIN) shift.y += MARGIN - loY;
    if (hiY > HEIGHT - MARGIN) shift.y -= hiY - (HEIGHT - MARGIN);
    return { x: round(shift.x), y: round(shift.y) };
  }

  /** The position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!POINTS.includes(m.name) || !finite(m.point)) return null;
      const q = clampPoint(m.point);
      if (m.name === "O") {
        const d = clampShift(state, q.x - state.O.x, q.y - state.O.y);
        const delta = { x: d.x, y: d.y };
        next = { ...state };
        for (const name of POINTS) next[name] = add(state[name], delta);
      } else if (m.name === "R") {
        const r = dist(state.O, q);
        if (r < MIN_RADIUS) return null;
        next = { ...state, R: q };
        // MoveableCircle.UpdateBPoints projects each boundary point outward.
        for (const name of CONTACT) next[name] = projectToCircle(state[name], state.O, r);
      } else {
        next = { ...state, [m.name]: projectToCircle(q, state.O, radius(state)) };
      }
    } else if (m.type === "toggle") {
      if (!OPTIONS.includes(m.name) || typeof m.value !== "boolean") return null;
      next = { ...state, [m.name]: m.value };
    } else if (m.type === "reset") {
      const flags = {};
      for (const key of OPTIONS) flags[key] = state[key];
      next = { ...start(flags) };
    }
    if (!next) return null;
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** Nothing is won or lost: exploring the picture counts as finished. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, MARGIN, MIN_RADIUS, RADIUS, CX, CY, START_ANGLES,
    POINTS, CONTACT, OPTIONS,
    start, compute, exactConfiguration, residuals, equilateral, legalMoves, move, result,
    radius, circlePoint, projectToCircle, tangentLine,
    intersect, intersectPoints, intersectExact, distanceToLine, spread,
    clampPoint, clampShift, add, sub, mul, dot, cross, dist, finite, round, nanPoint,
  };
})();
