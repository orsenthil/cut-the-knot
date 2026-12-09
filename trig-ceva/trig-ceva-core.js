"use strict";

/*
 * Trig Ceva — the geometry behind Bogomolny's applet TrigCeva.
 *
 * Six points sit on a circle. Three of them (indices 0, 2, 4) are the
 * corners A, B, C of a triangle; the other three (1, 3, 5) lie where the
 * cevians from A, B, C meet the circle again. Dragging any point slides it
 * round the circle and snaps it to the nearest mark of a regular N-gon
 * (N from 10 to 36, starting at 18). The applet watches three eyes at the
 * top: when Ceva's trigonometric product
 *
 *   sin(BAD)/sin(DAC) · sin(ACF)/sin(FCB) · sin(CBE)/sin(EBA)
 *
 * lands within 0.01 of 1, the eyes open wide — the three cevian lines are
 * concurrent.
 *
 * The code relies on the applet's own method, transcribed from its
 * bytecode: GeoSDoub.ComputeSignedAngle (law of cosines for the size,
 * a cross-product orientation for the sign, and a dead guard — see below),
 * TrigCevaCanvas.CevaCheck's exact sequence of multiplies and divides,
 * DiscreteCircle.Align's snap to the nearest grade, and the classic
 * 18-gon starting degrees 280, 180, 120, 240, 40, 220.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, TrigCevaCore, so the page loads it with
 * a plain <script> and porting/check-trig-ceva.mjs loads it in Node. The
 * position is plain data, { n, idx }, where idx holds the six point
 * positions as marks 0..n-1 round the circle. Points are carried on the
 * unit circle; the page scales them to the board.
 */
const TrigCevaCore = (() => {
  /* The literal the applet multiplies degrees by (its own double). */
  const DEG2RAD = 0.017453292519943295;
  const MIN_N = 10;
  const MAX_N = 36;
  const DEFAULT_N = 18;
  /* CevaCheck declares success when |product - 1| < 0.01. */
  const TOL = 0.01;
  /* GetPoint's table for the original 18-gon, and those degrees as marks. */
  const CLASSIC_DEGREES = [280, 180, 120, 240, 40, 220];
  const CLASSIC_INDICES = [14, 9, 6, 12, 2, 11];

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const canonical = (k, n) => ((k % n) + n) % n;

  function clampN(n) {
    const v = Math.round(Number(n));
    return Number.isFinite(v) ? clamp(v, MIN_N, MAX_N) : DEFAULT_N;
  }

  /**
   * The starting position. With 18 sides the applet uses its classic
   * degrees; with any other number of sides GetPoint picks a random mark
   * for each point. options.rand (a [0,1) function) can be injected.
   */
  function start(options) {
    const o = options || {};
    const n = clampN(o.n === undefined ? DEFAULT_N : o.n);
    let idx;
    if (Array.isArray(o.indices) && o.indices.length === 6) {
      idx = o.indices.map((k) => canonical(Math.trunc(Number(k)) || 0, n));
    } else if (n === 18) {
      idx = CLASSIC_INDICES.slice();
    } else {
      const rand = typeof o.rand === "function" ? o.rand : Math.random;
      idx = [0, 1, 2, 3, 4, 5].map(() => canonical(Math.floor(rand() * n), n));
    }
    return { n: n, idx: idx };
  }

  /** A new position with point i moved to mark k (taken modulo n). */
  function withIndex(state, i, k) {
    const idx = state.idx.slice();
    if (i >= 0 && i < idx.length) {
      idx[i] = canonical(Math.trunc(Number(k)) || 0, state.n);
    }
    return { n: state.n, idx: idx };
  }

  /** The six points on the unit circle, in applet order 0..5. */
  function unitPoints(state) {
    const grade = 360 / state.n;
    return state.idx.map((k) => {
      const a = k * grade * DEG2RAD;
      return { x: Math.cos(a), y: Math.sin(a) };
    });
  }

  /** The six points' degrees, in applet order. */
  function degreesOf(state) {
    const grade = 360 / state.n;
    return state.idx.map((k) => k * grade);
  }

  /* ------------------------------------------- GeoSDoub, transcribed */

  function sqDist(p, q) {
    const dx = p.x - q.x;
    const dy = p.y - q.y;
    return dx * dx + dy * dy;
  }
  function dist(p, q) {
    return Math.sqrt(sqDist(p, q));
  }

  /* GeoSDoub.FindOrientation: +1 when the cross sum is positive, else -1. */
  function orientation(a, b, c) {
    const s = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
    return s > 0 ? 1 : -1;
  }

  /**
   * GeoSDoub.ComputeSignedAngle(a, b, c): the signed angle at a from the
   * ray to b round to the ray to c. The applet first computes acos of the
   * cosine ratio (left-to-right, as written), then, for angles over
   * 0.99 rad, tests a stray expression: it squares (b - a) with itself —
   * |b-a|^2, always >= 0 — instead of dotting with (c - a), so the
   * "return pi" branch can never fire. The dead branch is kept below so
   * the transcription stays honest; the sign is pure orientation.
   * Coincident points give NaN, exactly as in Java.
   */
  function signedAngle(a, b, c) {
    const num = sqDist(a, b) + sqDist(a, c) - sqDist(b, c);
    const cos = num / 2 / dist(a, b) / dist(a, c);
    const ori = orientation(a, b, c);
    const ang = Math.acos(cos);
    if (ang > 0.99) {
      const selfDx = b.x - a.x;
      const selfDy = b.y - a.y;
      if (selfDx * selfDx + selfDy * selfDy < 0) return Math.PI; // dead in the applet too
    }
    return ori === 1 ? ang : -ang;
  }

  /**
   * TrigCevaCanvas.CevaCheck's product, in its own order. The three
   * denominator angles are replaced by 1 (radian) when they come out
   * exactly zero, as the applet does; the numerators are not.
   */
  function cevaProduct(state) {
    const p = unitPoints(state);
    let a1 = signedAngle(p[0], p[1], p[4]);
    if (a1 === 0) a1 = 1;
    let a2 = signedAngle(p[4], p[5], p[2]);
    if (a2 === 0) a2 = 1;
    let a3 = signedAngle(p[2], p[3], p[0]);
    if (a3 === 0) a3 = 1;
    let v = 1;
    v *= Math.sin(signedAngle(p[0], p[2], p[1]));
    v /= Math.sin(a1);
    v *= Math.sin(signedAngle(p[4], p[0], p[5]));
    v /= Math.sin(a2);
    v *= Math.sin(signedAngle(p[2], p[4], p[3]));
    v /= Math.sin(a3);
    return v;
  }

  /** The applet's verdict: |product - 1| < 0.01 (NaN never passes). */
  function concurrent(state) {
    return Math.abs(cevaProduct(state) - 1) < TOL;
  }

  /* ------------------------------------------- DiscreteCircle.Align */

  /**
   * The mark nearest to a degree value: the applet recovers the polar
   * angle from the east point, brings it into [0, 360), adds half a grade
   * and truncates. Canonicalised modulo n (360 degrees lands back on 0).
   */
  function alignIndex(degrees, n) {
    const grade = 360 / n;
    const d = ((degrees % 360) + 360) % 360;
    return canonical(Math.trunc((d + grade / 2) / grade), n);
  }

  /** Intersection of the lines through unit points a,b and c,d, or null. */
  function lineIntersection(a, b, c, d) {
    const rx = b.x - a.x;
    const ry = b.y - a.y;
    const sx = d.x - c.x;
    const sy = d.y - c.y;
    const cross = rx * sy - ry * sx;
    if (Math.abs(cross) < 1e-12) return null;
    const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / cross;
    return { x: a.x + rx * t, y: a.y + ry * t };
  }

  /** Where the first two cevian lines cross (unit-circle coordinates). */
  function intersectionPoint(state) {
    const p = unitPoints(state);
    return lineIntersection(p[0], p[1], p[2], p[3]);
  }

  /** "done" when the applet's eyes would open; an illustration has no win. */
  function result(state) {
    return concurrent(state) ? "done" : null;
  }

  return {
    DEG2RAD, MIN_N, MAX_N, DEFAULT_N, TOL, CLASSIC_DEGREES, CLASSIC_INDICES,
    clampN, start, withIndex, unitPoints, degreesOf,
    sqDist, dist, orientation, signedAngle, cevaProduct, concurrent,
    alignIndex, lineIntersection, intersectionPoint, result,
  };
})();
