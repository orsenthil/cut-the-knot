"use strict";

/*
 * PythagoreanSegmentDivision — Alexander Bogomolny's applet on the live page
 * https://www.cut-the-knot.org/Curriculum/Geometry/PythagoreanSegmentDivision.shtml
 * (checked 2026-11-28: the page still embeds PythagoreanSegmentDivision twice,
 * once with Show=0 and once with Show=1, and still carries the full explanation).
 *
 * Given a horizontal segment AB, put C on line AB with AC = N·AB. Draw the
 * circle A(B) (centre A, radius AB) and the circle on AC as diameter. They meet
 * at E (above the line) and D (below it); P is their common projection onto
 * AB. Then AE = AB, angle AEC is right (Thales), triangle APE is right at P,
 * and the two triangles share the angle at A. Similarity gives
 *
 *     AP / AE = AE / AC     ->     AP = AE² / AC = AB / N.
 *
 * This file follows PythagoreanSegmentDivisionCanvas.init/Compute and
 * GeoSDoub.Intersect/IntersectCirclesX/Y from the applet's bytecode, including
 * two small faithful details: dragging A or B keeps A.y = B.y (the other
 * endpoint follows vertically), and the dots marked along AC run from 2·AB up
 * to N·AB, so the last dot lands exactly on C. The Show names / Show hint
 * boxes and the N spinner (2..20, default 3) are the applet's options; the
 * Reset button is an addition for this page. There is no win or loss: an
 * illustration is "done" once the player has changed anything.
 *
 * The file is the logic only: no document, no window, no storage. It defines
 * one global, PythagoreanSegmentDivisionCore, and positions are plain data.
 */

const PythagoreanSegmentDivisionCore = (() => {
  // getParameterInfo: WIDTH 400 "(400 seems optimal)", HEIGHT 250.
  const WIDTH = 400;
  const HEIGHT = 250;
  const MIN_N = 2;          // PVNumeric.setMinValue(2.0)
  const MAX_N = 20;         // PVNumeric.setMaxValue(20.0)
  const DEFAULT_N = 3;      // PVNumeric.setLong(3)
  const EDGE = 6;           // presentation clamp for dragged handles

  // init(): step = min(h, w)/5; A = ((w - 4*step)/2, h/2 - 10);
  // B = (A.x + step, A.y). For 400 x 250: A = (100, 115), B = (150, 115).
  const STEP = Math.min(HEIGHT, WIDTH) / 5;
  const START = {
    A: { x: (WIDTH - 4 * STEP) / 2, y: HEIGHT / 2 - 10 },
    B: { x: (WIDTH - 4 * STEP) / 2 + STEP, y: HEIGHT / 2 - 10 },
  };

  const copy = (p) => ({ x: p.x, y: p.y });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const clampPoint = (p) => ({
    x: clamp(p.x, EDGE, WIDTH - EDGE),
    y: clamp(p.y, EDGE, HEIGHT - EDGE),
  });

  /**
   * GeoSDoub.Intersect(DoubCircle, DoubCircle), written out from the bytecode.
   * Centers farther than 1 apart in x use the X form, otherwise the Y form;
   * centers within 1 in both coordinates return the first center twice.
   */
  function circleIntersections(c0, c1) {
    const { x: x0, y: y0 } = c0.c, { x: x1, y: y1 } = c1.c;
    const r0 = c0.r, r1 = c1.r;
    if (Math.abs(x0 - x1) <= 1) {
      if (Math.abs(y0 - y1) <= 1) return [copy(c0.c), copy(c0.c)];
      const slope = -(x0 - x1) / (y0 - y1);
      const s4 = ((y0 * y0 - y1 * y1) + (x0 * x0 - x1 * x1) - r0 * r0 + r1 * r1) / 2 / (y0 - y1);
      const s6 = s4 - y0;
      const k = slope * slope + 1;
      const lin = slope * s6 - x0;
      const quad = s6 * s6 + x0 * x0 - r0 * r0;
      const disc = lin * lin - k * quad;
      if (disc < 0 || !Number.isFinite(disc)) return null;
      const root = Math.sqrt(disc);
      const xA = (-lin + root) / k, xB = (-lin - root) / k;
      return [{ x: xA, y: slope * xA + s4 }, { x: xB, y: slope * xB + s4 }];
    }
    const slope = -(y0 - y1) / (x0 - x1);
    const s4 = ((x0 * x0 - x1 * x1) + (y0 * y0 - y1 * y1) - r0 * r0 + r1 * r1) / 2 / (x0 - x1);
    const s6 = s4 - x0;
    const k = slope * slope + 1;
    const lin = slope * s6 - y0;
    const quad = s6 * s6 + y0 * y0 - r0 * r0;
    const disc = lin * lin - k * quad;
    if (disc < 0 || !Number.isFinite(disc)) return null;
    const root = Math.sqrt(disc);
    const yA = (-lin + root) / k, yB = (-lin - root) / k;
    return [{ x: slope * yA + s4, y: yA }, { x: slope * yB + s4, y: yB }];
  }

  /** A fresh picture. The two endpoints are always level, as in the applet. */
  function start(options) {
    const o = options || {};
    let A = copy(START.A), B = copy(START.B);
    if (finite(o.A)) A = copy(o.A);
    if (finite(o.B)) B = copy(o.B);
    A.y = B.y;
    let n = DEFAULT_N;
    if (o.n !== undefined && Number.isFinite(Number(o.n))) {
      n = clamp(Math.round(Number(o.n)), MIN_N, MAX_N);
    }
    return {
      A, B, n,
      names: o.names !== false,
      hint: o.hint !== false,
      moves: 0,
      explored: false,
    };
  }

  /** Drag A or B, change N, tick either box, or press the added Reset. */
  function legalMoves() {
    return [
      { type: "point", name: "A" }, { type: "point", name: "B" },
      { type: "n", value: DEFAULT_N },
      { type: "names", value: false }, { type: "hint", value: false },
      { type: "reset" },
    ];
  }

  /**
   * Apply one move; a bad move is refused without changing the position.
   * mouseDragged/mouseReleased: the selected handle moves and the other
   * endpoint takes its y, so AB stays horizontal.
   */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (m.name !== "A" && m.name !== "B") return null;
      if (!finite(m.point)) return null;
      const q = clampPoint(m.point);
      next = { ...state };
      if (m.name === "A") {
        next.A = q;
        next.B = { x: state.B.x, y: q.y };
      } else {
        next.B = q;
        next.A = { x: state.A.x, y: q.y };
      }
    } else if (m.type === "n") {
      if (!Number.isFinite(Number(m.value))) return null;
      next = { ...state, n: clamp(Math.round(Number(m.value)), MIN_N, MAX_N) };
    } else if (m.type === "names" || m.type === "hint") {
      if (typeof m.value !== "boolean") return null;
      next = { ...state, [m.type]: m.value };
    } else if (m.type === "reset") {
      // An addition: back to the opening picture, keeping the two tick boxes.
      next = { ...start({ names: state.names, hint: state.hint }), n: state.n };
    } else {
      return null;
    }
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** An illustration has no win or loss; it is finished once explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /** Compute(): the two circles, their intersections E/D, the projection P. */
  function compute(state) {
    if (!state || !finite(state.A) || !finite(state.B)) return null;
    const A = copy(state.A), B = copy(state.B);
    const n = clamp(Math.round(state.n), MIN_N, MAX_N);
    const radius = dist(A, B);                    // GeoSDoub.Dist(A,B)
    const C = { x: A.x + n * radius, y: A.y };
    // DotsToShow[k] = A + (k+2)·AB, k = 0..n-2 (the last one is C).
    const dots = [];
    for (let k = 0; k < n - 1; k++) {
      dots.push({ x: A.x + (k + 2) * radius, y: A.y });
    }
    const circleAB = { c: A, r: radius };
    const O = midpoint(A, C);
    const circleAC = { c: O, r: dist(O, A) };     // CircleFromDiameter(A,C)
    const hits = circleIntersections(circleAB, circleAC);
    if (!hits || hits.length !== 2) {
      return { A, B, C, n, radius, dots, circleAB, circleAC, O,
        E: null, D: null, P: null, finiteGeometry: false };
    }
    // E is the intersection with the smaller y (higher on the screen).
    const E = hits[0].y < hits[1].y ? hits[0] : hits[1];
    const D = hits[0].y < hits[1].y ? hits[1] : hits[0];
    const P = { x: E.x, y: A.y };
    const points = [A, B, C, O, E, D, P, ...dots];
    return {
      A, B, C, O, E, D, P, n, radius, dots, circleAB, circleAC,
      AB: radius, AC: dist(A, C), AE: dist(A, E), EC: dist(E, C),
      EP: dist(E, P), AP: dist(A, P),
      finiteGeometry: points.every(finite),
    };
  }

  /** Measurements used by the status line and the logic test. */
  function facts(state) {
    const g = compute(state);
    if (!g || !g.finiteGeometry) return null;
    const { A, B, C, E, P, D } = g;
    const step = g.radius;
    // The equal stretches A->B->dot[0]->...->C along the diameter line.
    const marks = [A, B, ...g.dots];
    const pieces = marks.slice(1).map((p, i) => Math.abs(p.x - marks[i].x));
    return {
      n: g.n,
      AB: g.AB, AC: g.AC, AE: g.AE, AP: g.AP, EP: g.EP, EC: g.EC,
      step,
      ratioAP_AE: g.AP / g.AE,
      ratioAE_AC: g.AE / g.AC,
      ratioEP_EC: g.EP / g.EC,
      // Thales: angle AEC is right; the projection makes APE right at P.
      rightAEC: dot(sub(A, E), sub(C, E)),
      rightAPE: dot(sub(A, P), sub(E, P)),
      // E, D and P lie on the same perpendicular to AC.
      commonProjection: E.x === D.x && P.x === E.x && P.y === A.y,
      marks, pieces,
      lastDotIsC: Math.abs(marks[marks.length - 1].x - C.x) < 1e-9 &&
        Math.abs(marks[marks.length - 1].y - C.y) < 1e-9,
      midpointForTwo: Math.abs(P.x - (A.x + B.x) / 2),
    };
  }

  return {
    WIDTH, HEIGHT, MIN_N, MAX_N, DEFAULT_N, STEP, START, EDGE,
    copy, finite, dist, midpoint, clamp, clampPoint, circleIntersections,
    start, legalMoves, move, result, compute, facts,
  };
})();
