"use strict";

/*
 * Two Line Pencils - the geometry of Bogomolny's TwoLinePencils applet.
 *
 * Two pencils of straight lines turn about two fixed points (the "lighthouses").
 * One line from each pencil is matched at every step, and the point where a
 * matched pair crosses is highlighted. When the two pencils turn the same way,
 * so that matched lines keep a fixed angle between them, the crossings all lie
 * on one circle through the two vertices. When they turn opposite ways the
 * crossings lie on one hyperbola through them. Nothing here assumes either
 * claim: this file only builds the lines and their intersections, and
 * porting/check-two-line-pencils.mjs checks the claims numerically.
 *
 * The one idea the code relies on: a matched pair is fixed by two angles,
 * theta = i*2PI/N for the first pencil and, for the second,
 * phi = (i+Shift)*2PI/N (Circle) or phi = (N+Shift-i)*2PI/N (Hyperbola).
 * That is exactly the applet's Compute loop. Each line is the line through its
 * vertex in that direction, and a crossing is the intersection of the pair,
 * with the applet's own "parallel" cut-off (|det| < 1 gives NaN).
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, TwoLinePencilsCore, so the page loads it with a plain
 * <script> and porting/check-two-line-pencils.mjs loads it in Node. A position
 * is plain data and every function returns a new one; nothing is changed in
 * place.
 */
const TwoLinePencilsCore = (() => {
  const TAU = 2 * Math.PI;

  /* The applet's own starting values: NLines = 41, Dist = 200, Shift = 5,
     Circle = true. The page embeds it at 600x550 (its parameters say that
     400x300 will do), so the board is 600x550. */
  const DEFAULTS = Object.freeze({
    mode: "circle",
    n: 41,
    shift: 5,
    dist: 200,
    width: 600,
    height: 550,
  });

  /* The panel's PVNumeric ranges, plus where the two vertices may be dragged. */
  const LIMITS = Object.freeze({
    n: [5, 200],
    shift: [-40, 60],
    gap: 80,     // closest the two vertices may come
    margin: 20,  // how near the edge of the board a vertex may sit
  });

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const isNum = (v) => typeof v === "number" && Number.isFinite(v);
  const num = (v, fallback) => (isNum(v) ? v : fallback);
  const isMode = (m) => m === "circle" || m === "hyperbola";
  const round = (v) => Math.round(v * 10) / 10;

  /**
   * A well-formed position: options inside the applet's ranges, and the two
   * vertices on the horizontal centre line, at least LIMITS.gap apart and away
   * from the edges. Every other function starts by calling this, so a position
   * handed in from a page, a saved record or a test is always usable.
   */
  function normal(position) {
    const p = position || {};
    const width = Math.max(2 * LIMITS.margin + LIMITS.gap, num(p.width, DEFAULTS.width));
    const height = Math.max(120, num(p.height, DEFAULTS.height));
    const left = clamp(num(p.left, (width - DEFAULTS.dist) / 2), LIMITS.margin, width - LIMITS.margin - LIMITS.gap);
    const right = clamp(num(p.right, left + DEFAULTS.dist), left + LIMITS.gap, width - LIMITS.margin);
    return {
      mode: isMode(p.mode) ? p.mode : DEFAULTS.mode,
      n: Math.round(clamp(num(p.n, DEFAULTS.n), LIMITS.n[0], LIMITS.n[1])),
      shift: Math.round(clamp(num(p.shift, DEFAULTS.shift), LIMITS.shift[0], LIMITS.shift[1])),
      width,
      height,
      left: round(left),
      right: round(right),
    };
  }

  /** The position a fresh picture starts from, optionally with other options. */
  function start(options) {
    const o = options || {};
    const width = num(o.width, DEFAULTS.width);
    const height = num(o.height, DEFAULTS.height);
    const dist = clamp(num(o.dist, DEFAULTS.dist), LIMITS.gap, width - 2 * LIMITS.margin);
    const left = num(o.left, (width - dist) / 2);
    return normal({
      mode: o.mode,
      n: o.n,
      shift: o.shift,
      width,
      height,
      left,
      right: num(o.right, left + dist),
    });
  }

  /** Move one vertex along the centre line, keeping the pair ordered and apart. */
  function moveFocus(position, which, x) {
    const p = normal(position);
    if (which === "left") return normal({ ...p, left: x });
    if (which === "right") return normal({ ...p, right: x });
    return p;
  }

  /** The two pencil vertices, as the applet's Compute places F[0] and F[1]. */
  function foci(position) {
    const p = normal(position);
    const y = p.height / 2;
    return [{ x: p.left, y }, { x: p.right, y }];
  }

  /** The angle between neighbouring lines: 2*PI/NLines. */
  function step(position) {
    return TAU / normal(position).n;
  }

  /** Per line index, the two matched directions (the applet's local 9 and 11). */
  function angles(position) {
    const p = normal(position);
    const s = TAU / p.n;
    const out = [];
    for (let i = 0; i < p.n; i++) {
      out.push({
        theta: i * s,
        phi: p.mode === "circle" ? (i + p.shift) * s : (p.n + p.shift - i) * s,
      });
    }
    return out;
  }

  /**
   * Intersection of the lines through p1,p2 and p3,p4, transcribed from
   * GeoSDoub.Intersect: the applet returns the point (NaN, NaN) when the
   * determinant is smaller than 1 in absolute value.
   */
  function intersect(p1, p2, p3, p4) {
    const a1 = p1.y - p2.y;
    const b1 = p2.x - p1.x;
    const c1 = p1.x * p2.y - p1.y * p2.x;
    const a2 = p3.y - p4.y;
    const b2 = p4.x - p3.x;
    const c2 = p3.x * p4.y - p3.y * p4.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  const REACH = 1000; // the applet's second point is 1000 units along the line

  /**
   * Every matched pair: its index, its two directions, both lines as two
   * points each, and the crossing point (NaN when the pair is parallel).
   */
  function pairs(position) {
    const p = normal(position);
    const F = foci(p);
    return angles(p).map((a, i) => {
      const left = {
        from: F[0],
        angle: a.theta,
        to: { x: F[0].x + REACH * Math.cos(a.theta), y: F[0].y + REACH * Math.sin(a.theta) },
      };
      const right = {
        from: F[1],
        angle: a.phi,
        to: { x: F[1].x + REACH * Math.cos(a.phi), y: F[1].y + REACH * Math.sin(a.phi) },
      };
      return { index: i, theta: a.theta, phi: a.phi, left, right, point: intersect(left.from, left.to, right.from, right.to) };
    });
  }

  /** The highlighted points only, NaN included (as the applet's DrawEllipse skips them). */
  function crossings(position) {
    return pairs(position).map((pair) => pair.point);
  }

  /** A real crossing: the applet skips a point whose x is NaN. */
  function isPoint(point) {
    return !!point && !Number.isNaN(point.x) && !Number.isNaN(point.y);
  }

  return {
    DEFAULTS,
    LIMITS,
    normal,
    start,
    moveFocus,
    foci,
    step,
    angles,
    pairs,
    crossings,
    intersect,
    isPoint,
  };
})();
