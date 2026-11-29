"use strict";

/*
 * Radical Axis — the construction behind Alexander Bogomolny's Java applet
 * RadicalAxis (cut-the-knot.org/Curriculum/Geometry/RadicalAxis.shtml; the live
 * page still embeds RadicalAxis1).
 *
 * The applet puts the centre O at (width/3, 3*height/4) and picks two points
 * C and D at random angles theta and theta/1.5 on a circle of radius 140.
 * A and B are the ends of the horizontal diameter. E, F and G are the
 * midpoints of AC, CD and DB. The line through E perpendicular to AF meets
 * the tangent at A in M; the line through G perpendicular to BF meets the
 * tangent at B in N. The page claims MN is parallel to CD. Its proof uses
 * radical axes: M and N are radical centres of three circles and so lie on
 * the radical axis of the big circle and the circle with diameter EG.
 *
 * This file is the construction only: no document, no window, no storage.
 * One global, plain-data positions, no mutation of the position passed in.
 * The numbers and the |determinant| < 1 parallel test follow the bytecode of
 * RadicalAxisCanvas.Reset/Draw/Perp/AdjustToRadius and GeoSDoub.Intersect.
 */
const RadicalAxisCore = (() => {
  // The live page embeds the applet with WIDTH=560, HEIGHT=500.
  const WIDTH = 560;
  const HEIGHT = 500;
  const RADIUS = 140;       // Reset(): local 4 = 140
  const THETA_START = Math.PI / 3; // the applet draws Math.random()*PI/6+PI/6;
  const THETA_DIVISOR = 1.5;       // fixed here so a new picture is repeatable
  const PARALLEL_EPS = 1;   // GeoSDoub.Intersect: |det| < 1 gives NaN
  const HANDLES = ["O", "C", "D"];
  const OPTIONS = ["showNames", "showHint", "showStatement"];
  const POINT_NAMES = ["A", "B", "C", "D", "E", "F", "G", "M", "N", "O", "O1", "O2", "O3"];

  const point = (x, y) => ({ x, y });
  const add = (p, q) => point(p.x + q.x, p.y + q.y);
  const sub = (p, q) => point(p.x - q.x, p.y - q.y);
  const mul = (p, k) => point(p.x * k, p.y * k);
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const midpoint = (a, b) => point((a.x + b.x) / 2, (a.y + b.y) / 2);

  /** GeoSDoub.Intersect(DoubPoint,DoubPoint,DoubPoint,DoubPoint), line for line. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return point(NaN, NaN);
    return point((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
  }

  /** The same crossing without the applet's pixel-scale parallel cut-off. */
  function intersectExact(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c), det = cross(r, s);
    if (Math.abs(det) < 1e-12) return null;
    return add(a, mul(r, cross(sub(c, a), s) / det));
  }

  /** RadicalAxisCanvas.Perp: the line through p at right angles to q-r. */
  function perpThrough(p, q, r) {
    return [p, point(p.x + (q.y - r.y) * 10, p.y - (q.x - r.x) * 10)];
  }

  /**
   * AdjustToRadius(a, b): scale b about O until it is as far from O as a.
   * Applet behaviour: a zero distance to O leaves b exactly where it is.
   */
  function adjustToRadius(s, a, b) {
    const wanted = dist(s.O, a);
    const current = dist(s.O, b);
    if (current === 0) return { ...b };
    const k = wanted / current;
    return point(s.O.x + k * (b.x - s.O.x), s.O.y + k * (b.y - s.O.y));
  }

  /** The position a new picture starts from. A fixed angle keeps tests repeatable. */
  function start(options) {
    const o = options || {};
    const O = finite(o.O) ? { ...o.O } : point(WIDTH / 3, (HEIGHT * 3) / 4);
    const theta = Number.isFinite(o.theta) ? o.theta : THETA_START;
    const radius = Number.isFinite(o.radius) ? o.radius : RADIUS;
    const make = (angle) => point(O.x + radius * Math.cos(angle), O.y - radius * Math.sin(angle));
    return {
      O,
      C: finite(o.C) ? { ...o.C } : make(theta),
      D: finite(o.D) ? { ...o.D } : make(theta / THETA_DIVISOR),
      showNames: o.showNames === undefined ? false : !!o.showNames,
      showHint: !!o.showHint,
      showStatement: !!o.showStatement,
      moves: 0,
      explored: false,
    };
  }

  /** Radius of the current circle: the applet never stores it, it uses dist(O,C). */
  function radius(s) {
    return dist(s.O, s.C);
  }

  /** The moves a player can make: the three handles, three checkboxes, reset. */
  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name })),
      ...OPTIONS.map((name) => ({ type: "option", name })),
      { type: "reset" },
    ];
  }

  /** The next position, or null for a move the applet has no way to make. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name) || !finite(m.point)) return null;
      const p = { ...m.point };
      next = { ...state, [m.name]: p };
      // mouseDragged(): moving O rescales D; moving C or D rescales the other
      // one, so both handles stay on the same circle centred at O.
      if (m.name === "O") next.D = adjustToRadius(next, next.C, next.D);
      else if (m.name === "C") next.D = adjustToRadius(next, next.C, next.D);
      else next.C = adjustToRadius(next, next.D, next.C);
    } else if (m.type === "option") {
      if (!OPTIONS.includes(m.name)) return null;
      next = { ...state, [m.name]: !!m.value };
    } else if (m.type === "reset") {
      // Reset() rebuilds O, C and D but does not touch the three checkboxes.
      next = start({
        theta: m.theta,
        showNames: state.showNames,
        showHint: state.showHint,
        showStatement: state.showStatement,
      });
    }
    if (!next) return null;
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** An illustration has nothing to win: the first change counts as explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /** Every point and line the applet's Draw() constructs, in board units. */
  function compute(s) {
    const R = radius(s);
    const O = s.O;
    const A = point(O.x - R, O.y);
    const B = point(O.x + R, O.y);
    const C = s.C, D = s.D;
    const E = midpoint(A, C);
    const F = midpoint(C, D);
    const G = midpoint(D, B);
    const tangentA = perpThrough(A, A, O);
    const tangentB = perpThrough(B, B, O);
    const lineEM = perpThrough(E, A, F);     // perpendicular from E to AF
    const lineGN = perpThrough(G, F, B);     // perpendicular from G to BF
    const M = intersect(tangentA[0], tangentA[1], lineEM[0], lineEM[1]);
    const N = intersect(tangentB[0], tangentB[1], lineGN[0], lineGN[1]);
    const O3 = intersect(O, F, E, G);        // diagonals of the Varignon parallelogram
    const O1 = midpoint(O, A);
    const O2 = midpoint(O, B);
    const lines = {
      tangentA, tangentB, AC: [A, C], CD: [C, D], DB: [D, B],
      EG: [E, G], OF: [O, F], AF: [A, F], BF: [B, F],
      EM: lineEM, GN: lineGN, MN: [M, N],
      O1O3: [O1, O3], O2O3: [O2, O3],
    };
    const circles = [
      { name: "c", center: O, r: R },
      { name: "c1", center: O1, r: R / 2 },
      { name: "c2", center: O2, r: R / 2 },
      { name: "c3", center: O3, r: dist(O3, E) },
    ];
    // Draw()'s "statement" extras: the equal-piece tick marks and right angles.
    const extras = {
      EMxGN: intersect(lineEM[0], lineEM[1], lineGN[0], lineGN[1]),
      EMxAF: intersect(lineEM[0], lineEM[1], A, F),
      GNxBF: intersect(lineGN[0], lineGN[1], B, F),
    };
    return {
      R, A, B, C, D, E, F, G, M, N, O, O1, O2, O3,
      lines, circles, extras,
      points: { A, B, C, D, E, F, G, M, N, O, O1, O2, O3 },
      nan: !finite(M) || !finite(N) || !finite(O3),
    };
  }

  /** Signed power of p with respect to a circle. */
  function power(p, center, r) {
    return dist(p, center) ** 2 - r * r;
  }

  /**
   * Independent measurements of the page's claims, using exact crossings
   * rather than the applet's |det| < 1 cut-off, so tiny figures still count.
   */
  function residuals(s) {
    const g = compute(s);
    const A = g.A, B = g.B, F = g.F, C = g.C, D = g.D;
    const exactM = intersectExact(A, g.lines.tangentA[1], g.E, g.lines.EM[1]);
    const exactN = intersectExact(B, g.lines.tangentB[1], g.G, g.lines.GN[1]);
    const exactO3 = intersectExact(g.O, F, g.E, g.G);
    const scale = Math.max(1, g.R, ...[g.O, C, D].map((p) => Math.max(Math.abs(p.x), Math.abs(p.y))));
    if (!exactM || !exactN || !exactO3) {
      return { ok: false, scale, parallelCD: Infinity, radicalM: Infinity, radicalN: Infinity };
    }
    const dirCD = sub(D, C), dirMN = sub(exactN, exactM);
    const parallelCD = Math.abs(cross(dirCD, dirMN)) / (Math.hypot(dirCD.x, dirCD.y) * Math.hypot(dirMN.x, dirMN.y) || 1);
    const radial = Math.abs(dot(sub(F, g.O), dirCD)) / (Math.hypot(dirCD.x, dirCD.y) || 1);
    const c3r = dist(exactO3, g.E);
    const radicalM = Math.max(
      Math.abs(power(exactM, g.O, g.R) - power(exactM, g.O1, g.R / 2)),
      Math.abs(power(exactM, g.O, g.R) - power(exactM, exactO3, c3r)),
    ) / (scale * scale);
    const radicalN = Math.max(
      Math.abs(power(exactN, g.O, g.R) - power(exactN, g.O2, g.R / 2)),
      Math.abs(power(exactN, g.O, g.R) - power(exactN, exactO3, c3r)),
    ) / (scale * scale);
    return { ok: true, exactM, exactN, exactO3, scale, parallelCD, radial, radicalM, radicalN };
  }

  /** Only used by the page's pointer handling to keep handles on the board. */
  function clampPoint(p) {
    if (!finite(p)) return null;
    return point(Math.min(WIDTH - 8, Math.max(8, p.x)), Math.min(HEIGHT - 8, Math.max(8, p.y)));
  }

  return {
    WIDTH, HEIGHT, RADIUS, THETA_START, THETA_DIVISOR, PARALLEL_EPS,
    HANDLES, OPTIONS, POINT_NAMES,
    point, add, sub, mul, dot, cross, dist, finite, midpoint,
    start, radius, legalMoves, move, result, compute, residuals,
    intersect, intersectExact, perpThrough, adjustToRadius, power, clampPoint,
  };
})();
