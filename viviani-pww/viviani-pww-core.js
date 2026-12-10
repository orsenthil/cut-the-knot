"use strict";

/*
 * Viviani's theorem, drawn as a proof without words.
 *
 * A point P can be dragged anywhere on the board. Inside the equilateral
 * triangle ABC (or on a side) the three perpendicular distances from P to
 * the sides add up to the altitude h, wherever P is:
 *
 *     PP_a + PP_b + PP_c = h
 *
 * where P_a, P_b, P_c are the feet on BC, CA and AB. The picture proves it
 * with the lines through P parallel to the sides. One of the cut points on
 * AB is called L here (the page's L). Dropping from L to the feet S on BC
 * and U on CA, and meeting the parallel through P at T and the parallel
 * through A at V, gives three lengths that match the three distances:
 *
 *     TS = PP_a,   LU = PP_b,   LT = PP_c,   and VL = LU.
 *
 * The vertical pieces VL, LT and TS stack along the altitude VS, whose
 * length is h, so the three distances add up to h.
 *
 * The computation follows the original construction step by step: for each
 * vertex i, H[i] is the foot from P to the opposite side line, and L[i],
 * R[i] are where the line through P parallel to the opposite side meets
 * the two sides at Vi (L[i] on Vi to the third vertex, R[i] on Vi to the
 * next). Then S is the foot from L[1] to BC, U its foot to CA, T is where
 * the vertical L[1]S meets L[0]R[0] (the parallel through P to BC), and V
 * is where L[1]S meets the parallel to BC through A.
 *
 * Outside the triangle the plain distances no longer add to h; with a sign
 * (positive inside each side line) they still do. Dragging outside is kept:
 * the feet then fall on the side lines, sometimes outside the segments.
 *
 * This file is only the geometry: no document, no window, no storage. It
 * defines one global, VivianiPwwCore, and the position is plain data.
 */
const VivianiPwwCore = (() => {
  const WIDTH = 400;
  const HEIGHT = 250;
  const CENTRE = { x: 200, y: 150 };
  const RADIUS = 130;

  const copy = (p) => ({ x: p.x, y: p.y });
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
  const finitePt = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  /* The vertices: A at the top and B, C at the bottom, on a circle. */
  function vertices() {
    const out = [];
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 - i * (2 * Math.PI / 3);
      out.push({
        x: CENTRE.x + RADIUS * Math.cos(a),
        y: CENTRE.y + RADIUS * Math.sin(a),
      });
    }
    return out;
  }

  /* GeoSDoub.NearestPoint(p, a, b): the foot on the infinite line ab,
     except that a point within sqrt(0.1) of a is returned unchanged. */
  function nearestPoint(p, a, b) {
    if (sqDist(p, a) < 0.1) return copy(p);
    const dx = b.x - a.x, dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    if (!len2) return copy(a);
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
    return { x: a.x + t * dx, y: a.y + t * dy };
  }

  /* GeoSDoub.GetParallelTo(p, q, r): a far point on the line through p
     parallel to q-r. */
  function getParallelTo(p, q, r) {
    return { x: p.x + 100 * (q.x - r.x), y: p.y + 100 * (q.y - r.y) };
  }

  /* GeoSDoub.Intersect(p1, p2, p3, p4): the crossing of lines p1p2 and
     p3p4 by cross products. The original refuses a determinant below 1;
     that only bites in a sub-pixel sliver, so here a crossing is null
     only when the lines are parallel. */
  function intersect(p1, p2, p3, p4) {
    const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
    const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
    const d = a1 * b2 - a2 * b1;
    if (Math.abs(d) < 1e-12) return null;
    return { x: (b1 * c2 - b2 * c1) / d, y: (c1 * a2 - c2 * a1) / d };
  }

  /* The opening position: P at (7A.x + B.x)/8, two thirds down the board,
     names and hint shown, statement hidden. */
  function start(options) {
    const o = options || {};
    const V = vertices();
    let P = { x: (7 * V[0].x + V[1].x) / 8, y: (2 * HEIGHT) / 3 };
    if (finitePt(o.P)) P = copy(o.P);
    else if (Number.isFinite(o.x) && Number.isFinite(o.y)) P = { x: o.x, y: o.y };
    return {
      P: { x: clamp(P.x, 0, WIDTH), y: clamp(P.y, 0, HEIGHT) },
      showNames: o.showNames !== undefined ? !!o.showNames : true,
      showHint: o.showHint !== undefined ? !!o.showHint : true,
      showStatement: o.showStatement !== undefined ? !!o.showStatement &&
        (o.showHint !== undefined ? !!o.showHint : true) : false,
      moves: 0,
      explored: false,
    };
  }

  function clone(s, patch) {
    return Object.assign({
      P: copy(s.P),
      showNames: s.showNames, showHint: s.showHint, showStatement: s.showStatement,
      moves: (s.moves || 0) + 1, explored: true,
    }, patch || {});
  }

  /* Moves: {type:"P", x, y} drags P, {type:"showNames"|"showHint"|
     showStatement", value} toggles a layer, {type:"reset"} puts P back
     where it started. Returns null for a move that is not allowed;
     turning the hint off also turns the statement off, and the statement
     cannot be shown without the hint. */
  function move(s, m) {
    if (!s || !finitePt(s.P) || !m || typeof m.type !== "string") return null;
    if (m.type === "P") {
      if (!Number.isFinite(m.x) || !Number.isFinite(m.y)) return null;
      return clone(s, { P: { x: clamp(m.x, 0, WIDTH), y: clamp(m.y, 0, HEIGHT) } });
    }
    if (m.type === "showNames" || m.type === "showHint" || m.type === "showStatement") {
      const patch = {};
      patch[m.type] = !!m.value;
      if (m.type === "showHint" && !m.value) patch.showStatement = false;
      if (m.type === "showStatement" && m.value && !s.showHint) return null;
      return clone(s, patch);
    }
    if (m.type === "reset") {
      const fresh = start({ showNames: s.showNames, showHint: s.showHint, showStatement: s.showStatement });
      fresh.explored = true;
      fresh.moves = (s.moves || 0) + 1;
      return fresh;
    }
    return null;
  }

  function legalMoves() {
    return [
      { type: "P" },
      { type: "showNames" }, { type: "showHint" }, { type: "showStatement" },
      { type: "reset" },
    ];
  }

  /* A picture has no win and no loss. */
  function result() { return null; }

  /* Signed distance from p to the line a-b, positive on the same side as
     the opposite vertex `inside`. */
  function signedDistance(p, a, b, inside) {
    const len = dist(a, b);
    if (!len) return 0;
    const cross = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    const ref = (b.x - a.x) * (inside.y - a.y) - (b.y - a.y) * (inside.x - a.x);
    return (cross / len) * (ref < 0 ? -1 : 1);
  }

  /* Everything the page draws, derived from P alone. */
  function geometry(state) {
    const P = copy(state.P);
    const V = vertices();
    const A = V[0], B = V[1], C = V[2];

    const H = [], L = [], R = [];
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3;
      const k = 3 - i - j;
      H[i] = nearestPoint(P, V[j], V[k]);
      const par = getParallelTo(P, V[k], V[j]);
      L[i] = intersect(par, P, V[i], V[k]);
      R[i] = intersect(par, P, V[i], V[j]);
    }

    const hintL = L[1];
    const S = nearestPoint(hintL, V[1], V[2]);
    const T = intersect(hintL, S, L[0], R[0]);
    const U = nearestPoint(hintL, V[0], V[2]);
    const Vp = intersect(getParallelTo(V[0], V[1], V[2]), V[0], hintL, S);

    /* The three lines through P parallel to the sides, as the segments
       between their two cut points: parallel to BC, CA and AB. */
    const parallels = [
      [R[0], L[0]], // through P parallel to BC, from AB to AC
      [L[1], R[1]], // through P parallel to CA, from AB to BC
      [R[2], L[2]], // through P parallel to AB, from BC to CA
    ];

    const signed = [
      signedDistance(P, B, C, A),
      signedDistance(P, C, A, B),
      signedDistance(P, A, B, C),
    ];
    const distances = H.map((h) => dist(P, h));
    const side = dist(A, B);
    const altitude = dist(A, nearestPoint(A, B, C));

    const hintLen = (p, q) => (p && q ? dist(p, q) : NaN);
    return {
      V, A, B, C, P, H, L, R, parallels,
      feet: H,
      Pa: H[0], Pb: H[1], Pc: H[2],
      distances, signed,
      inside: signed.every((d) => d >= -1e-9),
      side, altitude,
      sumDistances: distances[0] + distances[1] + distances[2],
      sumSigned: signed[0] + signed[1] + signed[2],
      hint: {
        L: hintL, S, T, U, V: Vp,
        TS: hintLen(T, S), LU: hintLen(hintL, U), LT: hintLen(hintL, T),
        VL: hintLen(Vp, hintL), VS: hintLen(Vp, S), LS: hintLen(hintL, S),
      },
      statement: [
        // Colour group 1: TS and PP_a; group 2: LT and PP_c; group 3:
        // LU, VL and PP_b (VL and LU have the same length).
        { name: "TS", a: T, b: S, group: 1 },
        { name: "PPa", a: P, b: H[0], group: 1 },
        { name: "LT", a: hintL, b: T, group: 2 },
        { name: "PPc", a: P, b: H[2], group: 2 },
        { name: "LU", a: hintL, b: U, group: 3 },
        { name: "VL", a: Vp, b: hintL, group: 3 },
        { name: "PPb", a: P, b: H[1], group: 3 },
      ],
    };
  }

  /* The line under the drawing. Numbers are board units. */
  function describe(state) {
    const g = geometry(state);
    const f = (v) => (Math.round(v * 10) / 10).toFixed(1);
    const parts = `${f(g.distances[0])} + ${f(g.distances[1])} + ${f(g.distances[2])}`;
    if (g.inside) {
      return `Distances to BC, CA and AB: ${parts} = ${f(g.sumDistances)}, ` +
        `the altitude. Drag P anywhere inside the triangle; the sum stays ${f(g.altitude)}.`;
    }
    return `P is outside the triangle: the plain distances ${parts} add to ` +
      `${f(g.sumDistances)}, not the altitude ${f(g.altitude)}. ` +
      `Counting a distance as negative outside its side line, they add to ${f(g.sumSigned)}.`;
  }

  /* The position handed to the player's record and the tutor, in board units. */
  function position(state) {
    const g = geometry(state);
    return {
      P: g.P, V: g.V, H: g.H, L: g.L, R: g.R,
      hint: { L: g.hint.L, S: g.hint.S, T: g.hint.T, U: g.hint.U, V: g.hint.V },
      distances: g.distances, signed: g.signed,
      sumDistances: g.sumDistances, sumSigned: g.sumSigned,
      altitude: g.altitude, side: g.side, inside: g.inside,
      showNames: state.showNames, showHint: state.showHint,
      showStatement: state.showStatement,
    };
  }

  return {
    WIDTH, HEIGHT, CENTRE, RADIUS,
    clamp, copy, dist, sqDist, finitePt,
    vertices, nearestPoint, getParallelTo, intersect, signedDistance,
    start, move, legalMoves, result, geometry, describe, position,
  };
})();
