"use strict";

/*
 * Euler and Napoleon, from Alexander Bogomolny's applet EulerAndNapoleon.
 *
 * Put an equilateral triangle BCA'' on side BC (and likewise on CA and AB:
 * Napoleon's picture). The lines AA'', BB'', CC'' meet in a Fermat point F.
 * The one idea: the circle round BCA'' also passes through F, so its centre
 * A' is the circumcentre of triangle BCF, and the Euler line of BCF is the
 * line from A' to that triangle's centroid G'. It runs through G, the
 * centroid of ABC.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, EulerAndNapoleonCore. The position is the
 * three corners (in the applet's own screen units, y downwards) and whether
 * the names are shown.
 */
const EulerAndNapoleonCore = (() => {
  // The applet's start, on its 640 x 420 canvas.
  const START = {
    A: { x: 640 * 0.6416666666666666, y: 84 },
    B: { x: 426, y: 210 },
    C: { x: 213, y: 210 },
  };
  // The part of the canvas the page shows; corners are kept inside it.
  const VIEW = { x: 110, y: 10, width: 420, height: 410 };
  const MARGIN = 12;
  const TURN = 1.0471975511965976; // 60 degrees, as the applet writes it
  const FREEZE = 2; // the applet stops computing when A is this close to A''
  const NAMES = ["A", "B", "C"];

  const copy = (p) => ({ x: p.x, y: p.y });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const centroid = (p, q, r) => ({ x: (p.x + q.x + r.x) / 3, y: (p.y + q.y + r.y) / 3 });
  const cross = (o, p, q) => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);

  /** q turned about p by 60 degrees (the applet's Rotate with sense -1). */
  function apex(p, q) {
    const c = Math.cos(TURN), s = Math.sin(TURN);
    const dx = q.x - p.x, dy = q.y - p.y;
    return { x: p.x + c * dx + s * dy, y: p.y - s * dx + c * dy };
  }

  /** Where line pq meets line rs, or null if they are parallel. */
  function meet(p, q, r, s) {
    const ux = q.x - p.x, uy = q.y - p.y, vx = s.x - r.x, vy = s.y - r.y;
    const d = ux * vy - uy * vx;
    if (Math.abs(d) < 1e-9) return null;
    const t = ((r.x - p.x) * vy - (r.y - p.y) * vx) / d;
    return { x: p.x + t * ux, y: p.y + t * uy };
  }

  function clampPoint(p) {
    return {
      x: Math.max(VIEW.x + MARGIN, Math.min(VIEW.x + VIEW.width - MARGIN, p.x)),
      y: Math.max(VIEW.y + MARGIN, Math.min(VIEW.y + VIEW.height - MARGIN, p.y)),
    };
  }

  /** The position to start from. */
  function start(options) {
    const o = options || {};
    const pts = o.points || START;
    return { A: copy(pts.A), B: copy(pts.B), C: copy(pts.C), names: Boolean(o.names) };
  }

  /** One corner moved to p. */
  function withPoint(state, name, p) {
    const next = start({ points: state, names: state.names });
    if (NAMES.includes(name)) next[name] = clampPoint(p);
    return next;
  }

  /** The whole triangle shifted, as far as the board allows. */
  function shifted(state, dx, dy) {
    const xs = NAMES.map((n) => state[n].x), ys = NAMES.map((n) => state[n].y);
    const within = (d, lo, hi) => Math.max(Math.min(lo, 0), Math.min(Math.max(hi, 0), d));
    const sx = within(dx, VIEW.x + MARGIN - Math.min(...xs), VIEW.x + VIEW.width - MARGIN - Math.max(...xs));
    const sy = within(dy, VIEW.y + MARGIN - Math.min(...ys), VIEW.y + VIEW.height - MARGIN - Math.max(...ys));
    const next = start({ points: state, names: state.names });
    for (const n of NAMES) next[n] = { x: state[n].x + sx, y: state[n].y + sy };
    return next;
  }

  function withNames(state, on) {
    return start({ points: state, names: on });
  }

  /** Nothing is won or lost: this is a picture to explore. */
  function result() {
    return null;
  }

  /**
   * Everything the applet works out from the corners. A2, B2, C2 are the
   * apexes A'', B'', C''; A1 is the centre A' of BCA''; M the midpoint of BC;
   * F the Fermat point; G and G1 the centroids of ABC and BCF. F and G1 are
   * null when A sits on A'', where the three lines have no direction.
   */
  function figure(state) {
    const { A, B, C } = state;
    const A2 = apex(B, C), B2 = apex(C, A), C2 = apex(A, B);
    const A1 = centroid(A2, B, C);
    const M = mid(B, C);
    const G = centroid(A, B, C);
    let F = null;
    if (dist(A, A2) >= FREEZE) {
      const hits = [meet(A, A2, B, B2), meet(B, B2, C, C2), meet(C, C2, A, A2)];
      if (hits.every(Boolean)) F = centroid(hits[0], hits[1], hits[2]);
    }
    const radius = (dist(A1, A2) + dist(A1, B) + dist(A1, C)) / 3;
    return {
      A2, B2, C2, A1, M, G, F,
      G1: F ? centroid(B, C, F) : null,
      radius,
      // Positive when the equilateral triangles stick outwards.
      turn: Math.sign(cross(A, B, C)),
    };
  }

  /** The two ends of the shortest segment that covers three points in line. */
  function span(p, q, r) {
    const pairs = [[p, q], [q, r], [r, p]];
    return pairs.reduce((best, now) => (dist(now[0], now[1]) > dist(best[0], best[1]) ? now : best));
  }

  /** What the status line has to know about the shape. */
  function describe(state) {
    const f = figure(state);
    const { A, B, C } = state;
    const long = Math.max(dist(A, B), dist(B, C), dist(C, A));
    const flat = long < 1 || Math.abs(cross(A, B, C)) / long < 1;
    let at = null;
    if (f.F) at = NAMES.find((n) => dist(state[n], f.F) < 1.5) || null;
    return {
      frozen: !f.F,
      flat,
      outward: f.turn > 0,
      fermatAt: at,
    };
  }

  return {
    START, VIEW, MARGIN, NAMES, FREEZE,
    apex, meet, centroid, dist, clampPoint,
    start, withPoint, shifted, withNames, result, figure, span, describe,
  };
})();
