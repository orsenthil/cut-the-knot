"use strict";

/*
 * Six Concyclic Points II: the geometry behind Alexander Bogomolny's applet
 * SixConcyclicPoints2 (a "mathematical droodle").
 *
 * The incircle of triangle ABC, centre I, touches BC, CA, AB at D, E, F. The
 * line through A parallel to BC meets DF at Y and DE at Z, and E', F' are the
 * midpoints of DZ and DY. Then A, E, F, I, E' and F' all lie on one circle:
 * it is the nine-point circle of triangle DYZ, because AY = AF = AE = AZ makes
 * YE and ZF altitudes of DYZ, and I is halfway from D to their meeting point.
 *
 * SixConcyclicPoints2Canvas.Compute is transcribed step by step, with the
 * GeoSDoub routines it calls, including their cut-offs: two lines whose
 * determinant is under 1 have no intersection (NaN), and the foot of a
 * perpendicular snaps when the point is within sqrt(0.1) of the line's first
 * end. The applet's green circle is fixed by A, E', F' alone.
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, SixConcyclicPoints2Core, so the page loads it with a
 * plain <script> and porting/check-six-concyclic-points-2.mjs loads it in Node.
 * Positions are plain data; functions return a new position.
 */
const SixConcyclicPoints2Core = (() => {
  /* The canvas of the 500x450 applet: less 22 for the checkboxes and 10 for
     the imprint line. */
  const VIEW = { width: 500, height: 418 };
  const NAMES = ["A", "B", "C"];
  const OPTION_KEYS = ["showNames", "showPremises", "showStatement1", "showStatement2", "showHint"];
  const EDGE = 10;     // a dragged corner stays this far inside the board
  const FLAT = 1;      // a side or height under one unit: no figure to draw
  const MERGE = 1;     // two marked points closer than this look like one

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** GeoSDoub.Intersect: the lines pq and rs; |det| < 1 gives NaN. */
  function intersect(p, q, r, s) {
    const a1 = p.y - q.y, b1 = q.x - p.x, c1 = p.x * q.y - p.y * q.x;
    const a2 = r.y - s.y, b2 = s.x - r.x, c2 = r.x * s.y - r.y * s.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.ComputeAngle: the angle at v, by the law of cosines. */
  function computeAngle(v, p, q) {
    const half = (sqDist(v, p) + sqDist(v, q) - sqDist(p, q)) / 2;
    return Math.acos(half / dist(v, p) / dist(v, q));
  }

  /** GeoSDoub.FindOrientation. */
  function orientation(a, b, c) {
    const s = a.x * (b.y - c.y) + a.y * (c.x - b.x) + b.x * c.y - c.x * b.y;
    return s > 0 ? 1 : -1;
  }

  /** GeoSDoub.Rotate: p turned about the centre o. */
  function rotate(o, p, angle, sense) {
    const cos = Math.cos(angle), sin = Math.sin(angle);
    return {
      x: o.x + cos * (p.x - o.x) - sense * sin * (p.y - o.y),
      y: o.y + sense * sin * (p.x - o.x) + cos * (p.y - o.y),
    };
  }

  /** GeoSDoub.FindIncenter: where the bisectors at A and B cross. */
  function incenter(a, b, c) {
    const halfA = computeAngle(a, b, c) / 2;
    const halfB = computeAngle(b, c, a) / 2;
    const sense = orientation(a, b, c);
    return intersect(a, rotate(a, b, halfA, sense), b, rotate(b, c, halfB, sense));
  }

  /** GeoSDoub.NearestPoint(P, X, Y): the foot of P on the line XY. */
  function nearestPoint(p, x, y) {
    const dx = y.x - x.x, dy = y.y - x.y;
    if (sqDist(x, p) < 0.1) return { x: p.x, y: p.y };
    const t = (dx * (p.x - x.x) + dy * (p.y - x.y)) / (dx * dx + dy * dy);
    return { x: x.x + dx * t, y: x.y + dy * t };
  }

  /** GeoSDoub.FindCircumcenter and the canvas's GetCircle (mean radius). */
  function circle(a, b, c) {
    const m = midpoint(a, b), n = midpoint(b, c);
    const o = intersect(
      m, { x: m.x + b.y - a.y, y: m.y - b.x + a.x },
      n, { x: n.x + c.y - b.y, y: n.y - c.x + b.x });
    return { x: o.x, y: o.y, r: (dist(o, a) + dist(o, b) + dist(o, c)) / 3 };
  }

  /** Is the triangle so thin or small that there is nothing to construct? */
  function isFlat(a, b, c) {
    const sides = [dist(b, c), dist(c, a), dist(a, b)];
    const twice = Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
    return Math.min(...sides) < FLAT || twice / Math.max(...sides) < FLAT;
  }

  /** SixConcyclicPoints2Canvas.Compute, in its own order. */
  function compute(state) {
    const A = state.A, B = state.B, C = state.C;
    const I = incenter(A, B, C);
    const D = nearestPoint(I, B, C);
    const E = nearestPoint(I, C, A);
    const F = nearestPoint(I, A, B);
    // GetParallelTo: a second point on the line through A parallel to BC.
    const par = { x: A.x + 100 * (B.x - C.x), y: A.y + 100 * (B.y - C.y) };
    const Z = intersect(A, par, D, E);
    const Y = intersect(A, par, D, F);
    const Ep = midpoint(D, Z);
    const Fp = midpoint(D, Y);
    const H = intersect(E, Y, F, Z);
    const six = circle(A, Ep, Fp);
    const inc = circle(D, E, F);
    const flat = isFlat(A, B, C);
    const points = { I, D, E, F, Y, Z, Ep, Fp, H };
    const complete = !flat && Object.values(points).every(finite) &&
      finite(six) && finite(inc);
    // How far the worst of the six points is from the green circle.
    const spread = finite(six)
      ? Math.max(...[A, E, F, I, Ep, Fp].map((p) => Math.abs(dist(p, six) - six.r)))
      : NaN;
    const mergedE = !flat && dist(E, Ep) < MERGE;
    const mergedF = !flat && dist(F, Fp) < MERGE;
    return Object.assign(points, {
      circle: six, incircle: inc, flat, complete, spread, mergedE, mergedF,
      distinct: 6 - (mergedE ? 1 : 0) - (mergedF ? 1 : 0),
    });
  }

  /** DoubLine.Draw: the part of the line pq inside the board, or null. */
  function clipLine(p, q) {
    const dx = q.x - p.x, dy = q.y - p.y;
    if (!finite(p) || !finite(q) || Math.hypot(dx, dy) < 1e-9) return null;
    let lo = -Infinity, hi = Infinity;
    for (const [at, d, max] of [[p.x, dx, VIEW.width], [p.y, dy, VIEW.height]]) {
      if (d === 0) {
        if (at < 0 || at > max) return null;
        continue;
      }
      const s = -at / d, t = (max - at) / d;
      lo = Math.max(lo, Math.min(s, t));
      hi = Math.min(hi, Math.max(s, t));
    }
    if (!(lo <= hi)) return null;
    return [{ x: p.x + dx * lo, y: p.y + dy * lo }, { x: p.x + dx * hi, y: p.y + dy * hi }];
  }

  const inside = (p) => ({
    x: clamp(p.x, EDGE, VIEW.width - EDGE),
    y: clamp(p.y, EDGE, VIEW.height - EDGE),
  });

  /** SixConcyclicPoints2Canvas.init: the opening triangle (integer division). */
  function start(options) {
    const o = options || {};
    const w = VIEW.width, h = VIEW.height, div = (a, b) => Math.floor(a / b);
    const state = {
      A: { x: div(w, 2), y: div(h, 3) },
      B: { x: div(w, 3), y: div(h * 7, 8) },
      C: { x: div(w * 2, 3), y: div(h * 6, 7) },
      showNames: false, showPremises: false, showStatement1: false,
      showStatement2: false, showHint: false,
      moves: 0, explored: false,
    };
    for (const name of NAMES) if (finite(o[name])) state[name] = inside(o[name]);
    for (const key of OPTION_KEYS) if (typeof o[key] === "boolean") state[key] = o[key];
    return state;
  }

  const touched = (state) => ({ ...state, moves: state.moves + 1, explored: true });

  /** A new position with one corner moved. */
  function withPoint(state, name, p) {
    if (!NAMES.includes(name) || !finite(p)) return state;
    return touched({ ...state, [name]: inside(p) });
  }

  /** The applet's other drag: the whole triangle, without changing its shape. */
  function withShift(state, dx, dy) {
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return state;
    const xs = NAMES.map((n) => state[n].x), ys = NAMES.map((n) => state[n].y);
    const sx = clamp(dx, EDGE - Math.min(...xs), VIEW.width - EDGE - Math.max(...xs));
    const sy = clamp(dy, EDGE - Math.min(...ys), VIEW.height - EDGE - Math.max(...ys));
    if (!sx && !sy) return state;
    const next = { ...state };
    for (const n of NAMES) next[n] = { x: state[n].x + sx, y: state[n].y + sy };
    return touched(next);
  }

  /** A new position with one of the applet's five checkboxes changed. */
  function withOption(state, key, value) {
    if (!OPTION_KEYS.includes(key)) return state;
    return touched({ ...state, [key]: Boolean(value) });
  }

  /** An illustration has no win and no loss; exploring finishes it. */
  function result(state) {
    return state.explored ? "done" : null;
  }

  return {
    VIEW, NAMES, OPTION_KEYS, EDGE, FLAT, MERGE,
    start, compute, withPoint, withShift, withOption, result,
    dist, midpoint, finite, intersect, incenter, nearestPoint, circle, clipLine, isFlat,
  };
})();
