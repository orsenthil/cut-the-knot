"use strict";

/*
 * Pythagoras By Similarity — Alexander Bogomolny's Java applet
 * PythagorasBySimilarity (https://www.cut-the-knot.org/pythagoras/PythagorasBySimilarity.shtml,
 * which still embeds it at 560 x 500). The live page gives Givental's
 * "three little pigs" version of Euclid VI.31: on the legs and hypotenuse
 * of a right triangle stand three similar houses, each a square living room
 * plus a right-triangle attic. The two smaller attics fill the big attic, so
 * the two smaller living rooms must fill the big one: a² + b² = c².
 *
 * The construction below follows PythagorasBySimilarityCanvas.Reset,
 * Compute and CreateHouse from the bytecode, with GeoSDoub.FindOrientation,
 * Rotate, Intersect, NearestPoint and ComputeSignedAngle from CTKGeometry.zip.
 * A slides sideways, B slides vertically and C is free, so A.y = C.y and
 * B.x = C.x always: the angle at C stays right. The whole triangle can be
 * dragged by its middle handle, as the applet's MoveablePoly allows. The
 * only option is the "Show hint" checkbox: it reveals the altitude and the
 * matching split of the big attic. The applet has no win or loss, and no
 * reset button; the Reset added on the page restores its starting points.
 *
 * This file is the logic only: no document, no window, no storage. It defines
 * one global; a position is plain data, so the page and the tutor can share it.
 */
const PythagorasBySimilarityCore = (() => {
  // The page embeds the applet at WIDTH x HEIGHT. Reset uses integer division.
  const WIDTH = 560;
  const HEIGHT = 500;
  const EDGE = 6;              // presentation clamp for the handles
  const MIN_LEG = 2;           // Compute's NoDraw guard
  const HALF_PI = Math.PI / 2;
  const HOUSE_BASE_Y = HEIGHT - 15;

  // Reset(): C = (W/4, H/3), A = (3W/8, C.y), B = (C.x, H/6).
  const START = {
    A: { x: 210, y: Math.floor(HEIGHT / 3) },
    B: { x: Math.floor(WIDTH / 4), y: Math.floor(HEIGHT / 6) },
    C: { x: Math.floor(WIDTH / 4), y: Math.floor(HEIGHT / 3) },
  };
  const HANDLES = ["A", "B", "C", "triangle"];
  const CLR = {
    a: "#d95c50",             // side BC: the applet's red house
    b: "#e0b93c",             // side CA: the applet's yellow house
    c: "#4a90d9",             // side AB: the applet's blue house
  };

  const copy = (p) => ({ x: p.x, y: p.y });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => {
    const d = sub(q, p);
    return dot(d, d);
  };
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const clampPoint = (p) =>
    finite(p) ? { x: clamp(p.x, EDGE, WIDTH - EDGE), y: clamp(p.y, EDGE, HEIGHT - EDGE) } : null;

  /** GeoSDoub.FindOrientation: +1 for a left turn, -1 otherwise. */
  function findOrientation(a, b, c) {
    return cross(sub(b, a), sub(c, a)) > 0 ? 1 : -1;
  }

  /**
   * GeoSDoub.Rotate(pivot, point, angle, flag). The flag mirrors the turn;
   * the applet passes -orientation to put the squares outside the triangle.
   */
  function rotate(pivot, point, angle, flag) {
    const co = Math.cos(angle);
    const si = Math.sin(angle) * flag;
    const d = sub(point, pivot);
    return { x: pivot.x + co * d.x - si * d.y, y: pivot.y + si * d.x + co * d.y };
  }

  /** GeoSDoub.Intersect, including its pixel-sized parallel cut-off. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** The same crossing without the pixel cut-off, for measuring the claims. */
  function intersectExact(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c), den = cross(r, s);
    if (!Number.isFinite(den) || Math.abs(den) < 1e-12) return null;
    return add(a, mul(r, cross(sub(c, a), s) / den));
  }

  /** GeoSDoub.NearestPoint(p, a, b): the foot of the perpendicular. */
  function nearestPoint(p, a, b) {
    const d = sub(b, a);
    const len2 = dot(d, d);
    if (sqDist(a, p) < 0.1) return copy(p);
    if (!len2) return copy(a);
    return add(a, mul(d, dot(sub(p, a), d) / len2));
  }

  /** GeoSDoub.ComputeSignedAngle(p, q, r), the angle at q times its turn. */
  function computeSignedAngle(p, q, r) {
    const numerator = sqDist(p, q) + sqDist(p, r) - sqDist(q, r);
    const denom = 2 * dist(p, q) * dist(p, r);
    const angle = Math.acos(denom ? clamp(numerator / denom, -1, 1) : 0);
    if (angle > 0.99 && dot(sub(q, p), sub(q, p)) < 0) return Math.PI;
    return findOrientation(p, q, r) * angle;
  }

  /**
   * CreateHouse(x, y, side, j, angle, flag): a square living room and the
   * right-triangle attic whose two base angles are angle and pi/2 - angle.
   */
  function createHouse(x, y, side, j, angle, flag) {
    const v = [
      { x, y },
      { x: x + side, y },
      { x: x + side, y: y - side },
      { x, y: y - side },
    ];
    let ray1, ray2, p1, p2;
    if (flag > 0) {
      ray1 = rotate(v[2], v[3], angle, flag);
      ray2 = rotate(v[3], v[2], HALF_PI - angle, -flag);
      p1 = v[2]; p2 = v[3];
    } else {
      ray1 = rotate(v[3], v[2], angle, -flag);
      ray2 = rotate(v[2], v[3], HALF_PI - angle, flag);
      p1 = v[3]; p2 = v[2];
    }
    const apex = intersect(p1, ray1, p2, ray2);
    return { index: j, side, angle, flag, square: v, attic: [v[2], v[3], apex], apex };
  }

  /** Polygon area (unsigned); NaN if any vertex is not finite. */
  function area(points) {
    let twice = 0;
    for (let i = 0; i < points.length; i++) {
      const p = points[i], q = points[(i + 1) % points.length];
      if (!finite(p) || !finite(q)) return NaN;
      twice += p.x * q.y - p.y * q.x;
    }
    return Math.abs(twice) / 2;
  }

  /**
   * The whole drawing at one position, in board units. Side a = |BC|,
   * b = |CA|, c = |AB| (c is the hypotenuse). `noDraw` reproduces Compute's
   * early return when either leg is shorter than two pixels.
   */
  function compute(state) {
    const A = state.A, B = state.B, C = state.C;
    const a = dist(B, C), b = dist(C, A), c = dist(A, B);
    const noDraw = dist(A, C) < MIN_LEG || dist(B, C) < MIN_LEG ||
      !finite(A) || !finite(B) || !finite(C);
    const g = {
      A, B, C, a, b, c, noDraw,
      Ba: null, Ab: null, Ac: null, Ca: null, Cb: null, Bc: null,
      D: null, houses: [], Dp: null, orientation: 0, signedAngle: 0, gap: 0,
    };
    if (noDraw) return g;

    const orientation = findOrientation(C, A, B);
    g.orientation = orientation;
    g.Ba = rotate(A, B, HALF_PI, -orientation);
    g.Ab = rotate(B, A, HALF_PI, orientation);
    g.Ac = rotate(A, C, HALF_PI, -orientation);
    g.Ca = rotate(C, A, HALF_PI, orientation);
    g.Cb = rotate(C, B, HALF_PI, -orientation);
    g.Bc = rotate(B, C, HALF_PI, orientation);
    g.D = nearestPoint(C, A, B);
    g.signedAngle = computeSignedAngle(B, C, A);

    const signed = g.signedAngle;
    const gap = (WIDTH - (a + b + c)) / 6;
    g.gap = gap;
    let x = 0;
    const y = HOUSE_BASE_Y;
    g.houses.push(createHouse(x, y, a, 0, signed, orientation));
    x += a + 2 * gap;
    g.houses.push(createHouse(x, y, b, 1, signed, orientation));
    x += b + 2 * gap;
    const bigAngle = orientation > 0 ? HALF_PI - Math.abs(signed) : Math.abs(signed);
    g.houses.push(createHouse(x, y, c, 2, bigAngle, 1));
    g.Dp = nearestPoint(g.houses[2].apex, g.houses[2].square[2], g.houses[2].square[3]);
    return g;
  }

  /** The squares and attics of the three houses, in the applet's colours. */
  function areas(state) {
    const g = compute(state);
    const suites = [
      { side: g.a, key: "a", color: CLR.a },
      { side: g.b, key: "b", color: CLR.b },
      { side: g.c, key: "c", color: CLR.c },
    ];
    return suites.map((s, j) => ({
      key: s.key, color: s.color, side: s.side,
      living: finite(g.houses[j]?.apex) ? area(g.houses[j].square) : NaN,
      attic: finite(g.houses[j]?.apex) ? area(g.houses[j].attic) : NaN,
      sideSquared: s.side * s.side,
    }));
  }

  /** The pieces that Show hint colours: the split triangle and split attic. */
  function hintPieces(state) {
    const g = compute(state);
    if (g.noDraw) return null;
    const big = g.houses[2];
    return {
      ACD: [g.A, g.C, g.D],
      BCD: [g.B, g.C, g.D],
      altitude: [g.C, g.D],
      bigSquare: big.square,
      roofLeft: [big.apex, big.square[3], g.Dp],
      roofRight: [big.apex, big.square[2], g.Dp],
      roofSplit: [big.apex, g.Dp],
    };
  }

  /** Independent measurements of the page's claims, in board units. */
  function measurements(state) {
    const g = compute(state);
    const A = areas(state);
    const h = hintPieces(state);
    const triangleArea = area([g.A, g.B, g.C]);
    return {
      a: g.a, b: g.b, c: g.c,
      squares: A.map((s) => s.living),
      attics: A.map((s) => s.attic),
      squareSum: A[0].living + A[1].living,
      hypotenuseSquare: A[2].living,
      atticSum: A[0].attic + A[1].attic,
      hypotenuseAttic: A[2].attic,
      triangleParts: h ? area(h.ACD) + area(h.BCD) : NaN,
      triangleArea,
      roofParts: h ? area(h.roofLeft) + area(h.roofRight) : NaN,
      m: A.map((s) => (s.side ? s.attic / s.sideSquared : NaN)),
      livingOverAttic: A.map((s) => s.attic ? s.living / s.attic : NaN),
      rightAngleDot: dot(sub(g.A, g.C), sub(g.B, g.C)),
      noDraw: g.noDraw,
    };
  }

  /**
   * Sam Zbarsky's perimeter problem from the page: one small triangle has
   * perimeter 2, the whole one 10. Similar triangles make areas proportional
   * to perimeter², and the small areas add to the big one.
   */
  function samPerimeter(pSmall = 2, pBig = 10) {
    return Math.sqrt(pBig * pBig - pSmall * pSmall);
  }

  /** A/B = C/D implies A/C = B/D (Euclid V.16, as the page states it). */
  function alternateRatio(a, b, c, d) {
    return { direct: a / c, alternate: b / d };
  }

  /* ------------------------------------------------------------- positions */

  function start(options) {
    const o = options || {};
    const s = {
      A: copy(START.A), B: copy(START.B), C: copy(START.C),
      hint: o.hint === true, moves: 0, explored: false,
    };
    for (const name of ["A", "B", "C"]) {
      if (finite(o[name])) s[name] = clampPoint(o[name]);
    }
    // The right angle is a constraint, not an option: A rides C's row and
    // B rides C's column, just as Fix(2) and Fix(1) do in the applet.
    s.A.y = s.C.y;
    s.B.x = s.C.x;
    return s;
  }

  function legalMoves(state) {
    return [
      { type: "point", name: "A", point: state.A },
      { type: "point", name: "B", point: state.B },
      { type: "point", name: "C", point: state.C },
      { type: "shape", by: { x: 0, y: 0 } },
      { type: "hint", on: !state.hint },
      { type: "reset" },
    ];
  }

  function move(state, m) {
    if (!state || !m) return null;
    const next = { ...state };
    if (m.type === "point") {
      if (!["A", "B", "C"].includes(m.name) || !finite(m.point)) return null;
      const q = clampPoint(m.point);
      if (m.name === "A") next.A = { x: q.x, y: state.C.y };
      else if (m.name === "B") next.B = { x: state.C.x, y: q.y };
      else {
        next.C = q;
        next.A = { x: state.A.x, y: q.y };
        next.B = { x: q.x, y: state.B.y };
      }
    } else if (m.type === "shape") {
      if (!finite(m.by)) return null;
      const pts = [state.A, state.B, state.C];
      const loX = Math.max(...pts.map((p) => EDGE - p.x));
      const hiX = Math.min(...pts.map((p) => WIDTH - EDGE - p.x));
      const loY = Math.max(...pts.map((p) => EDGE - p.y));
      const hiY = Math.min(...pts.map((p) => HEIGHT - EDGE - p.y));
      const dx = clamp(m.by.x, loX, hiX);
      const dy = clamp(m.by.y, loY, hiY);
      next.A = add(state.A, { x: dx, y: dy });
      next.B = add(state.B, { x: dx, y: dy });
      next.C = add(state.C, { x: dx, y: dy });
    } else if (m.type === "hint") {
      if (typeof m.on !== "boolean") return null;
      next.hint = m.on;
    } else if (m.type === "reset") {
      // Reset() rebuilds the points but does not touch the Show hint checkbox.
      return { ...start({ hint: state.hint }), moves: state.moves + 1, explored: true };
    } else return null;
    return { ...next, moves: state.moves + 1, explored: true };
  }

  /** An illustration has nothing to win: the first change counts as explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, EDGE, MIN_LEG, HALF_PI, HOUSE_BASE_Y, START, HANDLES, CLR,
    start, legalMoves, move, result,
    compute, createHouse, areas, hintPieces, measurements,
    samPerimeter, alternateRatio,
    findOrientation, rotate, intersect, intersectExact, nearestPoint,
    computeSignedAngle, area, dist, sqDist, add, sub, mul, dot, cross,
    clamp, clampPoint, finite, copy,
  };
})();
