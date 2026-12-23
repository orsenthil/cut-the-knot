"use strict";

/*
 * Propeller Tiling — the geometry behind Alexander Bogomolny's applet
 * PropellerTiling (cut-the-knot.org/Curriculum/Geometry/PropellerTiling.shtml;
 * the live page still embeds the Java applet). Stuart Anderson's article on
 * that page proves the asymmetric-propeller theorem with a plane tiling.
 *
 * The applet keeps six draggable points: A0,A1,A2 (named "0","1","2" in the
 * bytecode) and three unlabelled points P0,P1,P2. On init it puts the A points
 * on a slightly jittered equilateral triangle, then P_i = A_i + (2A_i -
 * A_(i+1) - A_(i+2))/3, the reflection of the centroid in A_i. Every repaint
 * recomputes L_i as the image of P_i under the direct similarity centred at
 * A_i that sends A_(i+1) to A_(i+2); Mid_i is the midpoint of P_(i+1) and
 * L_i. One unit cell is those four points for i=0,1,2 plus a half-turn copy
 * about Mid_1; eight more cells are translations by v1=2(Mid_1-Mid_0) and
 * v2=2(Mid_2-Mid_0). Those three vectors are the tiling's periodicities.
 *
 * This file is the logic only: no document, no window, no storage, one
 * global. A position is plain data so the page and the tutor can share it.
 * Functions return new positions; the geometry is derived, never stored.
 */
const PropellerTilingCore = (() => {
  // The applet's page uses a 600x550 applet; this board keeps that width but
  // a shallower height so the 3x3 patch fits a phone screen without a scroll.
  const WIDTH = 600;
  const HEIGHT = 420;
  const EDGE = 2;                     // PointIsEligible's two-pixel margin
  const MIN_SIDE = 1e-7;              // a side that short has no similarity
  const HANDLES = ["A0", "A1", "A2", "P0", "P1", "P2"];
  const TOGGLES = ["names", "tiling"];
  // GeoSDoub.Draw's blue cross-cell segments, as [cell, shape, point] pairs.
  // Point 9+i of a shape is Mid_i.
  const THEOREM_INDEX = [
    [7, 0, 9, 5, 1, 9], [0, 1, 10, 5, 0, 10], [1, 0, 11, 2, 0, 11],
    [1, 0, 9, 3, 1, 9], [4, 1, 10, 7, 1, 10], [7, 0, 11, 8, 0, 11],
    [2, 0, 10, 8, 0, 10], [2, 0, 9, 6, 0, 9],
  ];
  // The four triangles GeoSDoub.Draw fills/outlines in each of the two shapes.
  const TRIANGLE_INDEX = [[0, 1, 2], [0, 3, 6], [1, 4, 7], [2, 5, 8]];

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => {
    const dx = p.x - q.x, dy = p.y - q.y;
    return dx * dx + dy * dy;
  };
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  function clampPoint(p, width, height) {
    if (!finite(p)) return null;
    return {
      x: clamp(p.x, EDGE, width - EDGE),
      y: clamp(p.y, EDGE, height - EDGE),
    };
  }

  /** GeoSDoub.FindOrientation: sign of the cross product at the first point. */
  function orientation(a, b, c) {
    const v = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    return v > 0 ? 1 : -1;
  }

  /**
   * GeoSDoub.ComputeSignedAngle at `a`, straight from the bytecode. Its
   * acos > 0.99 branch returns PI only if |a-b|^2 < 0, which is impossible,
   * so collinear same-direction points give angle 0 rather than PI. That
   * dead branch is kept as the applet has it; the tests pin it down.
   */
  function signedAngle(a, b, c) {
    const ab = dist(a, b), ac = dist(a, c);
    if (!ab || !ac) return NaN;
    const cosine = ((sqDist(a, b) + sqDist(a, c) - sqDist(b, c)) / 2) / (ab * ac);
    const angle = Math.acos(clamp(cosine, -1, 1));
    if (angle > 0.99 && sqDist(a, b) < 0) return Math.PI;
    return orientation(a, b, c) === 1 ? angle : -angle;
  }

  /** GeoSDoub.Rotate(centre, point, angle, direction) with direction 1. */
  function rotate(centre, point, angle, direction) {
    const dir = direction === undefined ? 1 : direction;
    const co = Math.cos(angle), si = Math.sin(angle);
    const dx = point.x - centre.x, dy = point.y - centre.y;
    return {
      x: centre.x + co * dx - dir * si * dy,
      y: centre.y + dir * si * dx + co * dy,
    };
  }

  /** PropellerTilingCanvas.PointAway: centroid reflected in the first point. */
  function pointAway(a, b, c) {
    return {
      x: a.x + (2 * a.x - b.x - c.x) / 3,
      y: a.y + (2 * a.y - b.y - c.y) / 3,
    };
  }

  /**
   * PropellerTilingCanvas.init: jittered equilateral triangle of radius
   * min(width,height)/7 about (width/2-20, height/2). `randoms` holds six
   * numbers in [0,1): three angles then three radii, so the start is
   * reproducible from plain data.
   */
  function initialTriangle(width, height, randoms) {
    const w = width || WIDTH, h = height || HEIGHT;
    const r = randoms || [];
    const at = (i) => Number.isFinite(r[i]) ? clamp(r[i], 0, 1) : Math.random();
    const centre = { x: w / 2 - 20, y: h / 2 };
    const radius = Math.min(w, h) / 7;
    const A = [0, 1, 2].map((i) => {
      const theta = at(i) * Math.PI / 6 + 2 * Math.PI * i / 3;
      const rho = radius / 2 + at(i + 3) * radius / 2;
      return {
        x: centre.x + rho * Math.sin(theta),
        y: centre.y - rho * Math.cos(theta),
      };
    });
    return { A, P: A.map((a, i) => pointAway(a, A[(i + 1) % 3], A[(i + 2) % 3])) };
  }

  /** PropellerTilingCanvas.start(): a fresh illustration, not a game. */
  function start(options) {
    const o = options || {};
    const width = Number.isFinite(o.width) ? o.width : WIDTH;
    const height = Number.isFinite(o.height) ? o.height : HEIGHT;
    const randoms = Array.isArray(o.randoms) && o.randoms.length >= 6
      ? o.randoms.slice(0, 6).map((v) => clamp(Number(v) || 0, 0, 1))
      : [Math.random(), Math.random(), Math.random(),
         Math.random(), Math.random(), Math.random()];
    const seed = initialTriangle(width, height, randoms);
    return {
      width, height, randoms,
      A: seed.A, P: seed.P,
      showNames: !!o.showNames,
      showTiling: o.showTiling !== false,
      moves: 0,
      explored: false,
    };
  }

  /** PropellerTilingCanvas.UpdatePoint: similarity taking B to C about A. */
  function updatePoint(p, a, b, c) {
    const angle = signedAngle(a, b, c);
    const scale = dist(a, c) / dist(a, b);
    const turned = rotate(a, p, angle, 1);
    const d = sub(turned, a);
    return { x: a.x + d.x * scale, y: a.y + d.y * scale };
  }

  /**
   * The whole drawing, in board units. `cells[cell][shape][point]` follows
   * the applet's S[9][2][12] array exactly. `centres` are the black dots
   * (Mid_0 of three mutually neighbouring cells) and `redCentres` are the
   * centres of the hexagons touching the original triangle.
   */
  function compute(state) {
    if (!state || !Array.isArray(state.A) || !Array.isArray(state.P)) return null;
    const A = state.A, P = state.P;
    if (A.length !== 3 || P.length !== 3 || ![...A, ...P].every(finite)) return null;
    if ([0, 1, 2].some((i) => dist(A[i], A[(i + 1) % 3]) < MIN_SIDE)) return null;

    const L = [0, 1, 2].map((i) => updatePoint(P[i], A[i], A[(i + 1) % 3], A[(i + 2) % 3]));
    if (!L.every(finite)) return null;
    const M = [0, 1, 2].map((i) => mid(P[(i + 1) % 3], L[i]));
    const v1 = mul(sub(M[1], M[0]), 2);
    const v2 = mul(sub(M[2], M[0]), 2);
    if (![...M, v1, v2].every(finite)) return null;

    // S[0][0][i], [i+3], [i+6], [i+9] are the A, P, L and Mid arrays:
    // the grouping is by point kind, not by vertex.
    const shape0 = A.concat(P, L, M);
    const shape1 = shape0.map((p) => rotate(M[1], p, Math.PI, 1));
    const base = [shape0, shape1];
    const shifted = (dx, dy) => base.map((shape) => shape.map((p) => add(p, { x: dx, y: dy })));
    const cells = new Array(9);
    cells[0] = base;
    cells[1] = shifted(v1.x, v1.y);
    cells[2] = shifted(-v1.x, -v1.y);
    for (let k = 0; k < 3; k++) {
      cells[3 + k] = cells[k].map((shape) => shape.map((p) => add(p, v2)));
      cells[6 + k] = cells[k].map((shape) => shape.map((p) => sub(p, v2)));
    }

    const guides = [];
    for (let cell = 0; cell < 9; cell++) {
      for (let shape = 0; shape < 2; shape++) {
        for (let i = 0; i < 3; i++) {
          guides.push({
            kind: "spoke", cell, shape,
            a: cells[cell][shape][(i + 1) % 3 + 3],
            b: cells[cell][shape][i + 6],
          });
          guides.push({
            kind: "mid", cell, shape,
            a: cells[cell][shape][9 + i],
            b: cells[cell][shape][9 + (i + 1) % 3],
          });
        }
      }
    }
    const theoremLines = THEOREM_INDEX.map((ix) => ({
      a: cells[ix[0]][ix[1]][ix[2]],
      b: cells[ix[3]][ix[4]][ix[5]],
    }));
    // Ordered to match A0,A1,A2 under the same direct similarity: the
    // centre in the home cell, then those in the +v2 and -v1 neighbours.
    const centres = [cells[0][0][9], cells[5][0][9], cells[2][0][9]];
    const redCentres = [0, 1, 2].map((i) => mid(centres[i], centres[(i + 1) % 3]));

    return {
      A, P, L, M, v1, v2, v3: sub(v2, v1),
      cells, guides, theoremLines, centres, redCentres,
      triangles: cells.map((shapes) => shapes.map((shape) =>
        TRIANGLE_INDEX.map((ids) => ids.map((i) => shape[i])))),
      TRIANGLE_INDEX, THEOREM_INDEX,
    };
  }

  /** The moves a player can make on the illustration. */
  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: state[name] })),
      ...TOGGLES.map((name) => ({ type: "toggle", name })),
      { type: "reset" },
      { type: "random" },
    ];
  }

  /** The next position, or null for a move the illustration cannot draw. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      const name = m.name;
      if (!HANDLES.includes(name) || !finite(m.point)) return null;
      const p = clampPoint(m.point, state.width, state.height);
      if (!p) return null;
      const which = name[0] === "A" ? "A" : "P";
      const index = Number(name[1]);
      const list = state[which].slice();
      list[index] = p;
      next = { ...state, [which]: list };
      const A = which === "A" ? list : state.A;
      if ([0, 1, 2].some((i) => dist(A[i], A[(i + 1) % 3]) < MIN_SIDE)) return null;
    } else if (m.type === "figure") {
      // PropellerTilingCanvas.MOShape: dragging the six-point hexagon moves
      // the A and P points together, so the whole unit cell follows.
      const dx = m.dx, dy = m.dy;
      if (!Number.isFinite(dx) || !Number.isFinite(dy)) return null;
      const A = state.A.map((p) => clampPoint(add(p, { x: dx, y: dy }), state.width, state.height));
      const P = state.P.map((p) => clampPoint(add(p, { x: dx, y: dy }), state.width, state.height));
      if (![...A, ...P].every(finite) ||
          [0, 1, 2].some((i) => dist(A[i], A[(i + 1) % 3]) < MIN_SIDE)) return null;
      next = { ...state, A, P };
    } else if (m.type === "toggle") {
      if (!TOGGLES.includes(m.name)) return null;
      next = { ...state, [m.name === "names" ? "showNames" : "showTiling"]:
        !(m.name === "names" ? state.showNames : state.showTiling) };
    } else if (m.type === "reset") {
      next = start({ width: state.width, height: state.height, randoms: state.randoms,
        showNames: state.showNames, showTiling: state.showTiling });
      return { ...next, moves: state.moves + 1, explored: state.explored };
    } else if (m.type === "random") {
      const randoms = Array.isArray(m.randoms) && m.randoms.length >= 6
        ? m.randoms.slice(0, 6).map((v) => clamp(Number(v) || 0, 0, 1)) : undefined;
      next = start({ width: state.width, height: state.height, randoms,
        showNames: state.showNames, showTiling: state.showTiling });
    } else {
      return null;
    }
    return { ...next, moves: state.moves + 1, explored: true };
  }

  /** A demo has no winner: it is finished once the player has moved it. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, EDGE, MIN_SIDE, HANDLES, TOGGLES,
    THEOREM_INDEX, TRIANGLE_INDEX,
    add, sub, mul, mid, dist, sqDist, finite, clamp, clampPoint,
    orientation, signedAngle, rotate, pointAway, initialTriangle, start,
    updatePoint, compute, legalMoves, move, result,
  };
})();
