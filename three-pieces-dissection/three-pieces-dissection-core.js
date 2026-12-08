"use strict";

/*
 * Three Pieces Dissection — pure geometry core (no DOM).
 *
 * Ports Alexander Bogomolny's ThreePiecesDissection applet, which illustrates
 * Vo Duc Dien's construction for Problem 8 of the 2010 All-Russian Olympiad:
 *
 *   In an acute triangle ABC whose median AM is longer than side AB, cut the
 *   triangle into three pieces that can be reassembled into a rhombus.
 *
 * Dien's construction starts from the midpoints E of AB and F of AC, makes two
 * parallel straight cuts E-E' and F-F' to side BC (controlled by the Slant
 * angle), and rotates the two cut-off triangles EBE' and FCF' by Angle
 * (up to 180 degrees) around E and F so that B and C meet at A.
 *
 * Whenever E' and F' lie on segment BC, rotating by 180 degrees produces a
 * parallelogram E'F'F''E'' of the same area as ABC. It is a rhombus if and
 * only if |EE'| = |FF'| = |EF|/2 = |BC|/4 (equivalently |EE'| + |FF'| = |E'F'|),
 * which requires E' and F' to lie on the hint circles centered at E and F of
 * radius |EF|/2, and therefore requires the A-altitude h to satisfy h <= a/2
 * (Hubert Shutrick's Law-of-Sines condition: 2 sin B sin C <= sin A).
 *
 * The applet opens on Bogomolny's counterexample triangle with angles
 * 81.5, 64.5 and 34 degrees, where the Olympiad premise (median longer than an
 * adjacent side) holds at all three vertices yet h > side/2 at all three, so
 * Dien's two-parallel-cuts construction cannot produce a rhombus from any vertex.
 */

var ThreePiecesDissectionCore = (function () {
  const WIDTH = 440;
  const HEIGHT = 320;
  const MARGIN = 16;
  const GOOD_TOL = 1.5; // matches applet's Math.abs(dEEs + dFFs - dEsFs) < 1.5

  const DEG = Math.PI / 180;
  const RAD = 180 / Math.PI;

  const ANGLE_MIN = 0;
  const ANGLE_MAX = 180;
  const ANGLE_INIT = 0;

  const SLANT_MIN = -30;
  const SLANT_MAX = 180;
  const SLANT_INIT = 60;

  // Initial angles in radians from ThreePiecesDissectionCanvas.init():
  // B = 64.5 deg (1.1257373675363425 rad), C = 34.0 deg (0.593411945678072 rad),
  // leaving A = 81.5 deg.
  const INIT_B_RAD = 1.1257373675363425;
  const INIT_C_RAD = 0.593411945678072;

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function dist(p, q) {
    return Math.hypot(p.x - q.x, p.y - q.y);
  }

  function midpoint(p, q) {
    return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  }

  /** Signed 2x area (P1 - P0) x (P2 - P0). Matches GeoSDoub.FindOrientation. */
  function cross2(p0, p1, p2) {
    return p2.x * (p0.y - p1.y) + p2.y * (p1.x - p0.x) + (p0.x * p1.y - p1.x * p0.y);
  }

  function findOrientation(p0, p1, p2) {
    return cross2(p0, p1, p2) > 0 ? 1 : -1;
  }

  /** Rotate p1 around center p0 by rad with direction dir (+1 or -1). Matches GeoSDoub.Rotate. */
  function rotate(p0, p1, rad, dir) {
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    return {
      x: p0.x + c * dx - dir * s * dy,
      y: p0.y + dir * s * dx + c * dy,
    };
  }

  /** Intersection of infinite lines (a, b) and (c, d), or null if parallel. */
  function lineIntersection(a, b, c, d) {
    const rx = b.x - a.x;
    const ry = b.y - a.y;
    const sx = d.x - c.x;
    const sy = d.y - c.y;
    const denom = rx * sy - ry * sx;
    if (Math.abs(denom) < 1e-10) return null;
    const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / denom;
    return { x: a.x + t * rx, y: a.y + t * ry };
  }

  /** Matches InsideTest.IsInside(p, b, c): (p-b).(p-c) <= 0. */
  function isInside(p, b, c) {
    return (p.x - b.x) * (p.x - c.x) + (p.y - b.y) * (p.y - c.y) <= 1e-9;
  }

  /** Angle at vertex v between rays v->p and v->q, in radians. */
  function vertexAngle(v, p, q) {
    const ax = p.x - v.x;
    const ay = p.y - v.y;
    const bx = q.x - v.x;
    const by = q.y - v.y;
    const na = Math.hypot(ax, ay);
    const nb = Math.hypot(bx, by);
    if (na < 1e-12 || nb < 1e-12) return 0;
    return Math.acos(clamp((ax * bx + ay * by) / (na * nb), -1, 1));
  }

  /** Build the applet's default 81.5 / 64.5 / 34 degree triangle in board coordinates. */
  function initialVertices() {
    const B = { x: WIDTH / 6, y: (4 * HEIGHT) / 5 };
    const C = { x: WIDTH - WIDTH / 5, y: (4 * HEIGHT) / 5 };
    const rayB = rotate(B, C, INIT_B_RAD, -1);
    const rayC = rotate(C, B, INIT_C_RAD, 1);
    const A = lineIntersection(B, rayB, C, rayC);
    return [A, B, C];
  }

  /** Create the initial state matching ThreePiecesDissectionCanvas. */
  function start(opts) {
    const o = opts || {};
    const V = o.V
      ? o.V.map((p) => ({ x: p.x, y: p.y }))
      : initialVertices();
    return {
      V: V,
      rotation: ((o.rotation || 0) % 3 + 3) % 3,
      angle: clamp(o.angle !== undefined ? o.angle : ANGLE_INIT, ANGLE_MIN, ANGLE_MAX),
      slant: clamp(o.slant !== undefined ? o.slant : SLANT_INIT, SLANT_MIN, SLANT_MAX),
      showNames: o.showNames !== undefined ? Boolean(o.showNames) : true,
      showInfo: Boolean(o.showInfo),
      showHint: Boolean(o.showHint),
    };
  }

  /** Return a new state with movable vertex index (0, 1, 2) moved to point p. */
  function withVertex(state, index, p) {
    if (index < 0 || index > 2) return state;
    const nextV = state.V.map((pt, i) =>
      i === index
        ? { x: clamp(p.x, MARGIN, WIDTH - MARGIN), y: clamp(p.y, MARGIN, HEIGHT - MARGIN) }
        : { x: pt.x, y: pt.y }
    );
    return Object.assign({}, state, { V: nextV });
  }

  /** Return a new state with active vertex rotated by +1 (cycles A, B, C). */
  function rotateVertices(state) {
    return Object.assign({}, state, { rotation: (state.rotation + 1) % 3 });
  }

  function withAngle(state, angle) {
    return Object.assign({}, state, { angle: clamp(Math.round(angle), ANGLE_MIN, ANGLE_MAX) });
  }

  function withSlant(state, slant) {
    return Object.assign({}, state, { slant: clamp(Math.round(slant), SLANT_MIN, SLANT_MAX) });
  }

  function withFlag(state, flag, value) {
    if (flag !== "showNames" && flag !== "showInfo" && flag !== "showHint") return state;
    const next = Object.assign({}, state);
    next[flag] = Boolean(value);
    return next;
  }

  /** Return the active (A, B, C) triple for a given rotation (0, 1, 2). */
  function activeVertices(state) {
    const r = ((state.rotation || 0) % 3 + 3) % 3;
    const V = state.V;
    if (r === 0) return { A: V[0], B: V[1], C: V[2] };
    if (r === 1) return { A: V[1], B: V[2], C: V[0] };
    return { A: V[2], B: V[0], C: V[1] };
  }

  /**
   * Compute all exact rhombus-producing cut solutions (Fs, Es, slantDeg)
   * where |F Fs| = |EF|/2 = a/4 and both Fs and Es lie on segment BC.
   */
  function rhombusSolutions(A, B, C, orient) {
    const a = dist(B, C);
    if (a < 1e-9) return [];
    const F = midpoint(A, C);
    const E = midpoint(A, B);
    const r = dist(E, F) / 2; // = a / 4

    // Unit vector along BC from B to C.
    const ux = (C.x - B.x) / a;
    const uy = (C.y - B.y) / a;

    // Foot of F on line BC, parameterized as B + t * u.
    const tF = (F.x - B.x) * ux + (F.y - B.y) * uy;
    const footX = B.x + tF * ux;
    const footY = B.y + tF * uy;
    const distF = Math.hypot(F.x - footX, F.y - footY); // = h / 2

    const disc = r * r - distF * distF;
    if (disc < -1e-9) return [];

    const delta = Math.sqrt(Math.max(0, disc));
    const ts = delta < 1e-7 ? [tF] : [tF - delta, tF + delta];
    const out = [];

    for (let i = 0; i < ts.length; i++) {
      const tFs = ts[i];
      const tEs = tFs - a / 2; // since vector E->F equals (1/2)(B->C)
      const Fs = { x: B.x + tFs * ux, y: B.y + tFs * uy };
      const Es = { x: B.x + tEs * ux, y: B.y + tEs * uy };
      const inside = isInside(Fs, B, C) && isInside(Es, B, C);

      // Slant angle: angle from F->C to F->Fs in direction -orient.
      const vFCx = C.x - F.x;
      const vFCy = C.y - F.y;
      const vFFsx = Fs.x - F.x;
      const vFFsy = Fs.y - F.y;
      const dot = vFCx * vFFsx + vFCy * vFFsy;
      const cross = vFCx * vFFsy - vFCy * vFFsx;
      // Rotate(F, C, rad, -orient) maps (vFCx, vFCy) to
      // (cos*vFCx + orient*sin*vFCy, -orient*sin*vFCx + cos*vFCy)
      // so sin(rad) has sign (-orient * cross).
      let slantDeg = Math.atan2(-orient * cross, dot) * RAD;
      if (slantDeg < -30) slantDeg += 180;
      if (slantDeg > 180) slantDeg -= 180;

      out.push({ Fs: Fs, Es: Es, slantDeg: slantDeg, inside: inside });
    }
    return out;
  }

  /** Full geometric evaluation of the current state, matching Compute() and Draw(). */
  function compute(state) {
    const active = activeVertices(state);
    const A = active.A;
    const B = active.B;
    const C = active.C;

    const a = dist(B, C);
    const b = dist(C, A);
    const c = dist(A, B);
    const area = Math.abs(cross2(A, B, C)) / 2;
    const valid = area > 1e-3 && a > 1e-3 && b > 1e-3 && c > 1e-3;

    if (!valid) {
      return {
        valid: false,
        A: A, B: B, C: C,
        doFill: false,
        good: false,
        finished: false,
        solutions: [],
      };
    }

    const orient = findOrientation(A, B, C);
    const M = midpoint(B, C);
    const F = midpoint(A, C);
    const E = midpoint(A, B);
    const X = midpoint(E, F);
    const rHint = dist(X, E);

    const slantRad = state.slant * DEG;
    const rotFC = rotate(F, C, slantRad, -orient);
    const Fs = lineIntersection(F, rotFC, B, C);

    let Es = null;
    let G = null;
    let dEEs = NaN;
    let dFFs = NaN;
    let dEsFs = NaN;
    let good = false;
    let doFill = false;

    if (Fs) {
      const parE = { x: E.x + 100 * (F.x - Fs.x), y: E.y + 100 * (F.y - Fs.y) };
      Es = lineIntersection(E, parE, B, C);
      if (Es) {
        G = midpoint(Es, Fs);
        dEEs = dist(E, Es);
        dFFs = dist(F, Fs);
        dEsFs = dist(Es, Fs);
        good = Math.abs(dEEs + dFFs - dEsFs) < GOOD_TOL;
        doFill = isInside(Fs, B, C) && isInside(Es, B, C);
      }
    }

    const angleRad = state.angle * DEG;
    const Cm = rotate(F, C, angleRad, orient);
    const Fm = Fs ? rotate(F, Fs, angleRad, orient) : null;
    const Bm = rotate(E, B, angleRad, -orient);
    const Em = Es ? rotate(E, Es, angleRad, -orient) : null;

    const finished = good && doFill;

    // Angles in radians and degrees
    const radA = vertexAngle(A, B, C);
    const radB = vertexAngle(B, C, A);
    const radC = vertexAngle(C, A, B);
    const angles = {
      A: radA * RAD,
      B: radB * RAD,
      C: radC * RAD,
    };

    // Medians and the applet's median-between-adjacent-sides test
    const mA = dist(A, M);
    const mB = dist(B, F);
    const mC = dist(C, E);
    const medianOk = {
      A: (c > mA && mA > b) || (c < mA && mA < b),
      B: (a > mB && mB > c) || (a < mB && mB < c),
      C: (b > mC && mC > a) || (b < mC && mC < a),
    };

    // Heron's formula altitude h to side a = BC (matches Draw())
    const s = (a + b + c) / 2;
    const heronArea = Math.sqrt(Math.max(0, s * (s - a) * (s - b) * (s - c)));
    const h = (2 * heronArea) / a;
    const halfA = a / 2;

    const solutions = rhombusSolutions(A, B, C, orient);
    const validSolutions = solutions.filter((sol) => sol.inside);

    return {
      valid: true,
      orient: orient,
      A: A, B: B, C: C,
      M: M, E: E, F: F, X: X, G: G,
      Es: Es, Fs: Fs,
      Bm: Bm, Cm: Cm, Em: Em, Fm: Fm,
      sides: { a: a, b: b, c: c },
      medians: { A: mA, B: mB, C: mC },
      medianOk: medianOk,
      angles: angles,
      isAcute: angles.A < 90 - 1e-6 && angles.B < 90 - 1e-6 && angles.C < 90 - 1e-6,
      area: area,
      h: h,
      halfA: halfA,
      shutrickLhs: 2 * Math.sin(radB) * Math.sin(radC),
      shutrickRhs: Math.sin(radA),
      dEEs: dEEs,
      dFFs: dFFs,
      dEsFs: dEsFs,
      good: good,
      doFill: doFill,
      finished: finished,
      circleE: { center: E, radius: rHint },
      circleF: { center: F, radius: rHint },
      bMoving: Em ? [E, Bm, Em] : null,
      cMoving: Fm ? [F, Cm, Fm] : null,
      pentagon: Es && Fs ? [A, E, Es, Fs, F] : null,
      solutions: solutions,
      validSolutions: validSolutions,
    };
  }

  return {
    WIDTH: WIDTH,
    HEIGHT: HEIGHT,
    GOOD_TOL: GOOD_TOL,
    ANGLE_MIN: ANGLE_MIN,
    ANGLE_MAX: ANGLE_MAX,
    ANGLE_INIT: ANGLE_INIT,
    SLANT_MIN: SLANT_MIN,
    SLANT_MAX: SLANT_MAX,
    SLANT_INIT: SLANT_INIT,
    start: start,
    withVertex: withVertex,
    rotateVertices: rotateVertices,
    withAngle: withAngle,
    withSlant: withSlant,
    withFlag: withFlag,
    activeVertices: activeVertices,
    compute: compute,
  };
})();
