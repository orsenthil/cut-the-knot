"use strict";

/*
 * Radical In Butterfly — the illustration in Alexander Bogomolny's applet
 * RadicalInButterfly (cut-the-knot.org/Curriculum/Geometry/RadicalInButterfly.shtml).
 *
 * Four points A, B, C, D ride on one circle. The chords AB and CD meet at M;
 * the horizontal chord through M has ends P and Q, so M is the midpoint of PQ.
 * AD meets PQ at X and BC meets PQ at Y. Reflect B, C and the whole circle in
 * M: the reflected circle passes through P and Q, and A, B', C', D are cyclic.
 * The three radical axes PQ, AD and B'C' meet at X, so X is the reflection of
 * Y in M and M is the midpoint of XY — Butterfly's theorem.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, RadicalInButterflyCore, so the page loads it
 * with a plain <script> and porting/check-radical-in-butterfly.mjs loads it in
 * Node. The position is plain data; every function returns a new position.
 */

const RadicalInButterflyCore = (() => {
  const WIDTH = 420;
  const HEIGHT = 320;
  /* RadicalInButterflyCanvas.init: centre (w/2, 11h/20), radius min(w,h)/3.5. */
  const CX = WIDTH / 2;
  const CY = HEIGHT * 11 / 20;
  const RADIUS = Math.min(WIDTH, HEIGHT) / 3.5;
  /* FromCircle's five fixed angles, in the applet's order A, C, B, D. */
  const ANGLES = {
    A: 5 * Math.PI / 4,
    C: 13 * Math.PI / 8,
    B: 20 * Math.PI / 9,
    D: 11 * Math.PI / 4,
  };
  const NAMES = ["A", "B", "C", "D"];
  const TOL = 1e-6;

  const point = (x, y) => ({ x, y });
  const sub = (p, q) => point(p.x - q.x, p.y - q.y);
  const add = (p, q) => point(p.x + q.x, p.y + q.y);
  const mul = (p, k) => point(p.x * k, p.y * k);
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const finite = (p) => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y);
  const reflect = (p, m) => point(2 * m.x - p.x, 2 * m.y - p.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** GeoSDoub.Intersect: |determinant| < 1 gives NaN, i.e. no point. */
  function intersectLines(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c);
    const det = cross(r, s);
    if (!Number.isFinite(det) || Math.abs(det) < 1) return null;
    const t = cross(sub(c, a), s) / det;
    return add(a, mul(r, t));
  }

  /** The two crossings of the infinite line p-q with circle (c, r), or null. */
  function lineCircle(c, r, p, q) {
    const d = sub(q, p);
    const len2 = d.x * d.x + d.y * d.y;
    if (!(len2 > 0)) return null;
    const f = sub(p, c);
    const b = 2 * (f.x * d.x + f.y * d.y);
    const k = f.x * f.x + f.y * f.y - r * r;
    const disc = b * b - 4 * len2 * k;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    return [
      add(p, mul(d, (-b + root) / (2 * len2))),
      add(p, mul(d, (-b - root) / (2 * len2))),
    ];
  }

  /** Midpoint of the two crossings of a circle with equal radii. */
  function circleCircle(c, r, c2, r2) {
    const d = dist(c, c2);
    if (!(d > 0) || d > r + r2 || d < Math.abs(r - r2)) return null;
    const u = sub(c2, c);
    const a = (r * r - r2 * r2 + d * d) / (2 * d);
    const h2 = r * r - a * a;
    if (h2 < 0) return null;
    const h = Math.sqrt(h2);
    const base = add(c, mul(u, a / d));
    const perp = point(-u.y * h / d, u.x * h / d);
    return [add(base, perp), sub(base, perp)];
  }

  /** GeoSDoub.FindCircumcenter, by two perpendicular bisectors. */
  function circumcenter(a, b, c) {
    const m1 = mul(add(a, b), 0.5), m2 = mul(add(b, c), 0.5);
    const d1 = sub(b, a), d2 = sub(c, b);
    const p1 = point(m1.x - d1.y, m1.y + d1.x);
    const p2 = point(m2.x - d2.y, m2.y + d2.x);
    return intersectLines(m1, p1, m2, p2);
  }

  /** GeoSDoub.FindOrientation: +1 for one turn, -1 for the other. */
  function orientation(a, b, c) {
    return cross(sub(b, a), sub(c, a)) > 0 ? 1 : -1;
  }

  /** CTKMoveableDoub.Fix(3): a dragged point goes back onto the circle. */
  function onCircle(s, p) {
    const d = sub(p, { x: CX, y: CY });
    const len = Math.hypot(d.x, d.y);
    if (!(len > TOL)) return point(CX + RADIUS, CY);
    return point(CX + RADIUS * d.x / len, CY + RADIUS * d.y / len);
  }

  /** The original picture, at the applet's fixed angles and checkbox states. */
  function start(options) {
    const o = options || {};
    const flags = o.flags || {};
    const p = {};
    for (const name of NAMES) {
      p[name] = o[name]
        ? onCircle(o, o[name])
        : point(CX + RADIUS * Math.cos(ANGLES[name]), CY + RADIUS * Math.sin(ANGLES[name]));
    }
    return {
      width: WIDTH, height: HEIGHT, center: point(CX, CY), radius: RADIUS,
      A: p.A, B: p.B, C: p.C, D: p.D,
      flags: {
        names: Boolean(flags.names),
        reflections: Boolean(flags.reflections),
        /* The applet leaves the "radical axes" checkbox ticked but disables it
         * when reflections are off; ShowRadicals is then false. */
        radicals: Boolean(flags.radicals),
      },
      explored: Boolean(o.explored),
    };
  }

  /** A new position after one move. Unknown moves are refused. */
  function move(s, m) {
    if (!m) return null;
    if (m.type === "reset") {
      const fresh = start({ flags: s.flags });
      fresh.explored = Boolean(s.explored || compute(s).finished || m.keepExplored);
      return fresh;
    }
    if (m.type === "point" && NAMES.includes(m.name) && finite(m.point)) {
      const next = Object.assign({}, s, { [m.name]: onCircle(s, m.point) });
      next.explored = s.explored || compute(next).finished;
      return next;
    }
    if (m.type === "flag" && ["names", "reflections", "radicals"].includes(m.name)) {
      const flags = Object.assign({}, s.flags, { [m.name]: Boolean(m.value) });
      const next = Object.assign({}, s, { flags });
      next.explored = s.explored || compute(next).finished;
      return next;
    }
    return null;
  }

  /** The geometry the applet's Compute() draws, as plain data. */
  function compute(s) {
    const empty = {
      defined: false, chord: false, finished: false,
      M: null, P: null, Q: null, X: null, Y: null,
      Bp: null, Cp: null, T: null, S: null, S2: null,
      claims: {
        midpointPQ: false, power: false, reflectedCircle: false,
        cyclic: false, concurrent: false, midpointXY: false,
      },
      residuals: {},
    };
    /* Compute() returns before touching anything if two points are closer
     * than 4 board units. */
    for (let i = 0; i < NAMES.length; i++) {
      for (let j = i + 1; j < NAMES.length; j++) {
        if (dist(s[NAMES[i]], s[NAMES[j]]) < 4) return empty;
      }
    }

    const M = intersectLines(s.A, s.B, s.C, s.D);
    if (!finite(M)) return empty;

    /* The applet draws the horizontal line through M to M.x + 200, then
     * cuts the original circle with it. */
    const cut = lineCircle(s.center, s.radius, M, point(M.x + 200, M.y));
    let P, Q, chord = false;
    if (cut) {
      /* Pick the end on the same side of line MA as D, as Compute() does. */
      const side = orientation(M, s.A, s.D);
      [P, Q] = orientation(M, s.A, cut[0]) === side ? cut : [cut[1], cut[0]];
      chord = true;
    } else {
      /* The applet's fallback: fake ends on the canvas edge, not on T. */
      P = point(0, M.y);
      Q = point(s.width, M.y);
    }

    const X = intersectLines(P, Q, s.A, s.D);
    const Y = intersectLines(P, Q, s.B, s.C);
    const Bp = reflect(s.B, M), Cp = reflect(s.C, M);
    const T = { center: reflect(s.center, M), radius: s.radius };
    const o = circumcenter(s.A, Bp, s.D);
    const S2 = finite(o)
      ? (dist(o, s.A) + dist(o, Bp) + dist(o, s.D)) / 3
      : NaN;
    const S = finite(o) && Number.isFinite(S2) ? { center: o, radius: S2 } : null;

    const r = s.radius;
    const tol = TOL * Math.max(1, r);
    const close = (a, b) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
    const near = (a, b) => finite(a) && finite(b) && dist(a, b) <= tol;
    const onCircleOf = (p, c) => Boolean(finite(p) && c && close(dist(p, c.center), c.radius));

    const points = [P, Q, X, Y, Bp, Cp];
    const defined = points.every(finite) && chord && Boolean(S);
    const dPQ = chord ? dist(P, Q) : NaN;
    const dXY = finite(X) && finite(Y) ? dist(X, Y) : NaN;
    const powerAB = dist(s.A, M) * dist(s.B, M);
    const powerCD = dist(s.C, M) * dist(s.D, M);
    const powerBp = dist(s.A, M) * dist(Bp, M);
    const powerCp = dist(Cp, M) * dist(s.D, M);

    /* CompareCircles(): the two circles meet at P and Q, and this is only
     * tested when both "reflections" and "radical axes" are showing. */
    const hits = circleCircle(s.center, r, T.center, T.radius);
    const matches = Boolean(hits) && (
      (dist(P, hits[0]) + dist(Q, hits[1]) < 4) ||
      (dist(Q, hits[0]) + dist(P, hits[1]) < 4)
    );
    const activeRadicals = s.flags.reflections && s.flags.radicals;
    const finished = defined && activeRadicals && matches;

    const midPQ = chord ? mul(add(P, Q), 0.5) : null;
    const midXY = finite(X) && finite(Y) ? mul(add(X, Y), 0.5) : null;
    /* Distance from X to line B'C': the third radical axis. */
    const bpLine = sub(Cp, Bp);
    const bpLen = Math.hypot(bpLine.x, bpLine.y);
    const concurrence = finite(X) && bpLen > 0
      ? Math.abs(cross(sub(X, Bp), bpLine)) / bpLen
      : NaN;

    return {
      defined, chord, finished, M, P, Q, X, Y, Bp, Cp, T, S,
      residuals: {
        powerGap: Math.abs(powerAB - powerCD),
        powerGapReflected: Math.abs(powerBp - powerCp),
        pq: dPQ, xy: dXY,
        midpointPQ: midPQ ? dist(midPQ, M) : NaN,
        midpointXY: midXY ? dist(midXY, M) : NaN,
        concurrence,
        cyclic: S ? close(dist(S.center, s.A), S.radius) &&
          close(dist(S.center, s.D), S.radius) &&
          close(dist(S.center, Bp), S.radius) &&
          close(dist(S.center, Cp), S.radius) : false,
      },
      claims: {
        midpointPQ: chord && near(midPQ, M),
        power: close(powerAB, powerCD),
        powerReflected: close(powerBp, powerCp),
        reflectedCircle: chord && onCircleOf(P, T) && onCircleOf(Q, T),
        cyclic: onCircleOf(Bp, S) && onCircleOf(Cp, S) && onCircleOf(s.A, S) && onCircleOf(s.D, S),
        concurrent: Number.isFinite(concurrence) && concurrence <= tol,
        midpointXY: defined && near(midXY, M),
      },
    };
  }

  /** The page's claims for one position, plus an honest done flag. */
  function claims(s) {
    const g = compute(s);
    return Object.assign({}, g.claims, {
      done: Boolean(s.explored) || g.finished,
      defined: g.defined,
      residuals: g.residuals,
    });
  }

  function result(s) {
    return claims(s).done ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, CX, CY, RADIUS, ANGLES, NAMES,
    start, move, onCircle, intersectLines, lineCircle, circleCircle,
    circumcenter, orientation, reflect, compute, claims, result,
  };
})();
