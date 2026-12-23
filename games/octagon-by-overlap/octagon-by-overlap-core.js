"use strict";

/*
 * Octagon By Overlap, from Alexander Bogomolny's applet OctagonByOverlap.
 *
 * In a parallelogram ABCD the midpoints M, N, P, Q of the four sides are
 * joined to the non-adjacent vertices. Eight lines cut out an octagon X1..X8
 * in the middle. The applet's page (Stuart Anderson's solution) asks for the
 * octagon's area: eight quarter-parallelogram triangles plus four overlap
 * regions I, J, K, L cover every point three times and the octagon four, so
 * 8/4 + 1/4 + 1/4 + 1/3 + 1/3 = 3 + O and O = 1/6.
 *
 * The one idea the code relies on is affine invariance: midpoints, centroids
 * and area ratios survive any stretch of the board, so the octagon and the
 * four overlap regions are computed for the particular parallelogram the
 * player drags and always give the same ratios. Dragging a corner reflects
 * its opposite corner in the fixed centre (200, 150) and levels the two
 * horizontal sides, exactly as OctagonByOverlapCanvas.mouseDragged does.
 *
 * No document, no window, no storage: one global, OctagonByOverlapCore.
 * The position is plain data and every function returns a new position.
 */
const OctagonByOverlapCore = (() => {
  const WIDTH = 400;
  const HEIGHT = 300;
  const MARGIN = 12;
  /* OctagonByOverlapCanvas.init(): Center = (width/2, height/2), and
     s = (int)(min(Center.x, Center.y) / 2) = 75 for the 400x300 board. */
  const CENTER = { x: WIDTH / 2, y: HEIGHT / 2 };
  const INIT_S = Math.floor(Math.min(CENTER.x, CENTER.y) / 2);
  const FILL_KEYS = ["fill0", "fill1", "fill2", "fill3"];
  const GRID_KEYS = ["grid0", "grid1", "grid2", "grid3"];
  const TRI_KEYS = ["tri0", "tri1", "tri2", "tri3", "tri4", "tri5", "tri6", "tri7"];

  const pt = (x, y) => ({ x: x, y: y });
  const copy = (p) => pt(p.x, p.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const clampPoint = (p) => pt(clamp(p.x, MARGIN, WIDTH - MARGIN),
    clamp(p.y, MARGIN, HEIGHT - MARGIN));
  const reflect = (p) => pt(2 * CENTER.x - p.x, 2 * CENTER.y - p.y);

  /* Midpoint(P1,P2,P3) and Centroid(P1,P2,P3,P4) in the bytecode write into
     their first argument; the port returns a fresh point instead. */
  const midpoint = (p, q) => pt((p.x + q.x) / 2, (p.y + q.y) / 2);
  const centroid = (p, q, r) => pt((p.x + q.x + r.x) / 3, (p.y + q.y + r.y) / 3);

  /** Twice the signed area of a polygon; the caller takes the absolute value. */
  function twiceArea(points) {
    let sum = 0;
    for (let i = 0; i < points.length; i++) {
      const p = points[i], q = points[(i + 1) % points.length];
      sum += p.x * q.y - q.x * p.y;
    }
    return sum;
  }
  const area = (points) => Math.abs(twiceArea(points)) / 2;

  /** A legal position described by its two free handles A and D. */
  function fromHandles(a, d, options) {
    const A = clampPoint(a);
    const dy = 2 * CENTER.y - A.y;
    const D = clampPoint(pt(d.x, dy));
    const result = {
      A: A,
      B: pt(2 * CENTER.x - D.x, A.y),
      C: pt(2 * CENTER.x - A.x, dy),
      D: D,
      names: false,
      explored: false,
    };
    return withOptions(result, options);
  }

  /** Fill in the player's checkboxes, in the applet's own order and ranges. */
  function withOptions(state, options) {
    const o = options || {};
    const out = Object.assign({}, state);
    out.names = o.names === undefined ? state.names : !!o.names;
    for (const key of FILL_KEYS) out[key] = o[key] === undefined ? !!state[key] : !!o[key];
    for (const key of GRID_KEYS) out[key] = o[key] === undefined ? !!state[key] : !!o[key];
    for (const key of TRI_KEYS) out[key] = o[key] === undefined ? !!state[key] : !!o[key];
    return out;
  }

  /** The opening picture from OctagonByOverlapCanvas.init(). */
  function start(options) {
    const s = INIT_S;
    const r = Math.round(1.5 * s);
    const base = {
      A: pt(CENTER.x - s, CENTER.y + s),
      B: pt(CENTER.x + r, CENTER.y + s),
      C: pt(CENTER.x + s, CENTER.y - s),
      D: pt(CENTER.x - r, CENTER.y - s),
      names: false,
      explored: false,
    };
    return withOptions(base, options);
  }

  /* OctagonByOverlapCanvas.mouseDragged(): UpdateLocation puts the selected
     point at the pointer, UpdatePoints reflects the opposite point in the
     fixed Centre, and the two horizontal sides are levelled. B.x and D.x are
     never touched by a drag of A or C, and A.x and C.x never by B or D. */
  function moveVertex(state, name, pointer) {
    if (!pointer || !Number.isFinite(pointer.x) || !Number.isFinite(pointer.y)) return state;
    if (["A", "B", "C", "D"].indexOf(name) < 0) return state;
    const q = clampPoint(pointer);
    const A = state.A, B = state.B, C = state.C, D = state.D;
    let nA = A, nB = B, nC = C, nD = D;
    if (name === "A") {
      nA = q; nC = reflect(q);
      nB = pt(B.x, nA.y); nD = pt(D.x, nC.y);
    } else if (name === "B") {
      nB = q; nD = reflect(q);
      nA = pt(A.x, nB.y); nC = pt(C.x, nD.y);
    } else if (name === "C") {
      nC = q; nA = reflect(q);
      nD = pt(D.x, nC.y); nB = pt(B.x, nA.y);
    } else {
      nD = q; nB = reflect(q);
      nC = pt(C.x, nD.y); nA = pt(A.x, nB.y);
    }
    return Object.assign({}, state, {
      A: nA, B: nB, C: nC, D: nD, explored: true,
    });
  }

  function setOption(state, key, value) {
    if (key === "names") return Object.assign({}, state, { names: !!value, explored: true });
    if (FILL_KEYS.indexOf(key) >= 0 || GRID_KEYS.indexOf(key) >= 0 || TRI_KEYS.indexOf(key) >= 0) {
      return Object.assign({}, state, { [key]: !!value, explored: true });
    }
    return state;
  }

  /** The applet's 4 + 4 + 8 checkboxes, on or off together. */
  function setAll(state, on) {
    const patch = { explored: true };
    for (const key of FILL_KEYS.concat(GRID_KEYS, TRI_KEYS)) patch[key] = !!on;
    return Object.assign({}, state, patch);
  }

  /** Restore the opening shape, keeping the player's options. */
  function reset(state) {
    const patch = {};
    for (const key of ["names"].concat(FILL_KEYS, GRID_KEYS, TRI_KEYS)) patch[key] = state[key];
    return start(patch);
  }

  /* OctagonByOverlapCanvas.Compute(), in the bytecode's own order. X0, X2,
     X4, X6 are centroids; X1, X3, X5, X7 are midpoints. */
  function compute(state) {
    const A = state.A, B = state.B, C = state.C, D = state.D;
    const M = midpoint(A, B);
    const N = midpoint(B, C);
    const P = midpoint(C, D);
    const Q = midpoint(D, A);
    const X = new Array(8);
    X[0] = centroid(A, B, D);
    X[2] = centroid(B, C, A);
    X[4] = centroid(C, D, B);
    X[6] = centroid(D, A, C);
    X[1] = midpoint(A, N);
    X[3] = midpoint(B, P);
    X[5] = midpoint(C, Q);
    X[7] = midpoint(D, M);

    /* The constructor also builds two tables of subtriangles, Tri12 and
       Tri8. They are kept here so the logic test can compare them with a
       literal transcription of the constructor's array writes. */
    const tri12 = [
      [X[0], M, B], [X[2], N, C], [X[4], P, D], [X[6], Q, A],
    ];
    const tri8 = [
      [X[1], B, N], [X[3], C, P], [X[5], D, Q], [X[7], A, M],
    ];

    /* ShapeFill(): quad(M,X3,P,X7), quad(N,X1,Q,X5),
       quad(B,X0,D,X4), quad(A,X2,C,X6). */
    const regions = {
      I: [M, X[3], P, X[7]],
      J: [N, X[1], Q, X[5]],
      K: [B, X[0], D, X[4]],
      L: [A, X[2], C, X[6]],
    };

    /* TriangleFill(), in checkbox order T0..T7. */
    const triangles = [
      [D, A, M], [A, B, Q], [B, C, M], [C, D, N],
      [D, A, P], [A, B, N], [B, C, P], [C, D, Q],
    ];

    const paraArea = area([A, B, C, D]);
    const octagonArea = area(X);
    const triAreas = triangles.map((t) => area(t));
    const regionAreas = {
      I: area(regions.I), J: area(regions.J),
      K: area(regions.K), L: area(regions.L),
    };
    /* The page's sum of the areas of the twelve covering pieces. */
    const sumAreas = triAreas.reduce((a, b) => a + b, 0)
      + regionAreas.I + regionAreas.J + regionAreas.K + regionAreas.L;

    return {
      A: A, B: B, C: C, D: D,
      M: M, N: N, P: P, Q: Q,
      X: X, octagon: X, regions: regions, triangles: triangles,
      tri12: tri12, tri8: tri8,
      area: paraArea, octagonArea: octagonArea,
      triAreas: triAreas, regionAreas: regionAreas, sumAreas: sumAreas,
      ratio: paraArea > 0 ? octagonArea / paraArea : NaN,
    };
  }

  /** The status line: an illustration has no winner to announce. */
  function describe(state) {
    const g = compute(state);
    return `The middle octagon covers ${(g.ratio || 0).toFixed(6)} of the parallelogram: one sixth. `
      + "I and J are each one quarter; K and L are each one third. "
      + "The twelve pieces cover every point three times, and the octagon four times.";
  }

  /** No win, loss or finish: a demonstration the player explores. */
  function result() {
    return null;
  }

  return {
    WIDTH, HEIGHT, MARGIN, CENTER, INIT_S,
    FILL_KEYS, GRID_KEYS, TRI_KEYS,
    pt, copy, clamp, clampPoint, reflect, midpoint, centroid, area,
    start, fromHandles, withOptions, moveVertex, setOption, setAll, reset,
    compute, describe, result,
  };
})();
