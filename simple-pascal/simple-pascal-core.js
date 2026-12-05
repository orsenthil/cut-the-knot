"use strict";

/*
 * Simple Pascal — Chasing Angles in Pascal's Hexagon, from Alexander
 * Bogomolny's SimplePascal applet (the proof is due to Jan van Yzeren).
 *
 * Six points A0..A5 sit on one circle. P0, P1, P2 are the intersections of the
 * three pairs of opposite sides A0A1/A3A4, A1A2/A4A5 and A2A3/A5A0. Pascal's
 * theorem says those three points lie on one line. The proof adds the circle
 * through A(k+1), A(k+4) and P(k+1): its second crossings B(k,0), B(k,1) with
 * the two opposite sides form a triangle with sides parallel to the triangle
 * A(k), A(k+3), P(k+2). Equal (or supplementary) angles on the two circles
 * give the parallel sides; the two triangles are perspective at P(k), which
 * is exactly the Pascal line. The core computes this picture in board units.
 *
 * This file is the game's logic and nothing else: no document, no window,
 * no storage. It defines one global, SimplePascalCore, so the page loads it with
 * a plain <script> and porting/check-simple-pascal.mjs loads it in Node. The
 * position is plain data (numbers, strings, arrays, plain objects), so it can
 * be saved and handed to the tutor as it is.
 */
const SimplePascalCore = (() => {
  const WIDTH = 480, HEIGHT = 320;
  const CENTER = { x: 190, y: 160 };
  const RADIUS = 64;
  /* The applet's six starting angles on the base circle, in radians. */
  const START_ANGLES = [
    2.748893571891069, 0.39269908169872414, -0.39269908169872414,
    -0.7853981633974483, -1.5707963267948966, -2.356194490192345,
  ];
  const EPS = 1e-9;
  const deg = (r) => (r * 180) / Math.PI;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const mod = (k, n) => ((k % n) + n) % n;
  const onCircle = (c, r, a) => ({ x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) });

  /* GeoSDoub.Intersect(a,b,c,d): line equations scaled so that a near-zero
     determinant (below 1, in the applet's pixel units) means "no crossing". */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1 || !Number.isFinite(det)) return null;
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /* GeoSDoub.FindCircumcenter + GetCircle: perpendicular bisectors meet at
     the centre; the radius is the mean of the three centre-to-point lengths. */
  function circleThrough(a, b, c) {
    const m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const m2 = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
    const d1 = { x: m1.x + (b.y - a.y), y: m1.y - (b.x - a.x) };
    const d2 = { x: m2.x + (c.y - b.y), y: m2.y - (c.x - b.x) };
    const center = intersect(m1, d1, m2, d2);
    if (!center) return null;
    return { center, radius: (dist(center, a) + dist(center, b) + dist(center, c)) / 3 };
  }

  /* GeoSDoub.Intersect(Circle, Line) via IntersectX / IntersectY. The two
     roots come back in the applet's order; Other() below chooses between them. */
  function circleLine(circle, a, b) {
    const m = b.x - a.x, n = b.y - a.y;
    const c = circle.center, r = circle.radius;
    let slope, q, point, bb, cc;
    if (Math.abs(n) > 1) {
      slope = m / n;
      q = b.x - slope * b.y;                       // x = slope*y + q
      point = (t) => ({ x: slope * t + q, y: t });
      bb = 2 * (slope * (q - c.x) - c.y);
      cc = (q - c.x) ** 2 + c.y ** 2 - r * r;
    } else if (Math.abs(m) > 1) {
      slope = n / m;
      q = b.y - slope * b.x;                       // y = slope*x + q
      point = (t) => ({ x: t, y: slope * t + q });
      bb = 2 * (slope * (q - c.y) - c.x);
      cc = c.x ** 2 + (q - c.y) ** 2 - r * r;
    } else {
      return null;
    }
    const aa = 1 + slope * slope;
    const disc = bb * bb - 4 * aa * cc;
    if (disc < 0 || !Number.isFinite(disc)) return null;
    const s = Math.sqrt(disc);
    return [point((-bb + s) / (2 * aa)), point((-bb - s) / (2 * aa))];
  }

  /* The applet's Other(): the first crossing is nearly always the vertex we
     already know, so take the other one unless the first is clearly away. */
  function other(candidates, known) {
    if (!candidates || candidates.length === 0) return null;
    if (dist(candidates[0], known) < 1) return candidates[1] || null;
    return candidates[0];
  }

  /** The minor angle at v between the rays v->p and v->q, in radians. */
  function angle(v, p, q) {
    if (!v || !p || !q) return null;
    const u = { x: p.x - v.x, y: p.y - v.y };
    const w = { x: q.x - v.x, y: q.y - v.y };
    const nu = Math.hypot(u.x, u.y), nw = Math.hypot(w.x, w.y);
    if (nu < EPS || nw < EPS) return null;
    const cos = clamp((u.x * w.x + u.y * w.y) / (nu * nw), -1, 1);
    return Math.acos(cos);
  }

  /** The sine of the turn from a->b to c->d, with the two lengths removed. */
  function parallelError(a, b, c, d) {
    if (!a || !b || !c || !d) return null;
    const u = { x: b.x - a.x, y: b.y - a.y }, v = { x: d.x - c.x, y: d.y - c.y };
    const nu = Math.hypot(u.x, u.y), nv = Math.hypot(v.x, v.y);
    if (nu < EPS || nv < EPS) return null;
    return Math.abs((u.x * v.y - u.y * v.x) / (nu * nv));
  }

  /** Twice the signed area of triangle p,q,r (zero means collinear). */
  function cross(p, q, r) {
    return (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  }

  /** The position a new illustration opens with, from the applet's init(). */
  function start(options) {
    const o = options || {};
    const center = o.center
      ? { x: o.center.x, y: o.center.y }
      : { x: CENTER.x, y: CENTER.y };
    const angles = o.angles || START_ANGLES;
    const A = angles.map((a) => onCircle(center, RADIUS, a));
    return {
      center,
      radius: RADIUS,
      A,
      index: o.index === undefined ? 0 : mod(Math.floor(o.index), 3),
      showNames: o.showNames === undefined ? false : !!o.showNames,
      showAngles: o.showAngles === undefined ? false : !!o.showAngles,
      seen: [false, false, false],
      moved: false,
    };
  }

  /** Drag one hexagon vertex: the applet restricts it to the base circle. */
  function movePoint(state, k, p) {
    if (!Number.isInteger(k) || k < 0 || k > 5 || !p) return state;
    let dx = p.x - state.center.x, dy = p.y - state.center.y;
    let len = Math.hypot(dx, dy);
    if (len < EPS) {
      const old = state.A[k];
      dx = old.x - state.center.x;
      dy = old.y - state.center.y;
      len = Math.hypot(dx, dy) || 1;
    }
    const A = state.A.slice();
    A[k] = { x: state.center.x + (dx / len) * state.radius,
             y: state.center.y + (dy / len) * state.radius };
    return Object.assign({}, state, { A, moved: true });
  }

  /** Drag the base circle: it cannot be resized, but the whole picture moves. */
  function moveCenter(state, p) {
    if (!p) return state;
    const lim = state.radius + 8;
    const center = {
      x: clamp(p.x, lim, WIDTH - lim),
      y: clamp(p.y, lim, HEIGHT - lim),
    };
    const dx = center.x - state.center.x, dy = center.y - state.center.y;
    const A = state.A.map((a) => ({ x: a.x + dx, y: a.y + dy }));
    return Object.assign({}, state, { center, A, moved: true });
  }

  /** The radio group 0/1/2 chooses which of the three circles the proof uses. */
  function setIndex(state, i) {
    if (i !== 0 && i !== 1 && i !== 2) return state;
    const seen = state.seen.slice();
    seen[i] = true;
    return Object.assign({}, state, { index: i, seen });
  }

  /** The two checkboxes from SimplePascalPanel. */
  function toggle(state, name) {
    if (name !== "showNames" && name !== "showAngles") return state;
    return Object.assign({}, state, { [name]: !state[name] });
  }

  /** Back to the starting hexagon, keeping the two display options. */
  function reset(state) {
    return start({ showNames: state.showNames, showAngles: state.showAngles });
  }

  /** The first angle chain in the order the page lists it, for the chosen k. */
  function firstChain(g, k) {
    const i = mod(k, 3), A = g.A, B = g.B[k];
    return [
      angle(B[1], B[0], A[mod(i + 4, 6)]),
      angle(g.P[mod(i + 1, 3)], B[0], A[mod(i + 4, 6)]),
      angle(A[mod(i + 1, 6)], B[0], A[mod(i + 4, 6)]),
      angle(A[mod(i + 5, 6)], A[mod(i + 4, 6)], g.P[mod(i + 2, 3)]),
      angle(A[mod(i + 3, 6)], A[i], A[mod(i + 4, 6)]),
    ];
  }

  /** The second sequence the applet draws with its larger angle marks. */
  function secondChain(g, k) {
    const i = mod(k, 3), A = g.A, B = g.B[k];
    return [
      angle(g.P[mod(i + 1, 3)], A[mod(i + 1, 6)], B[1]),
      angle(A[mod(i + 4, 6)], A[mod(i + 1, 6)], g.P[i]),
      angle(A[mod(i + 4, 6)], A[mod(i + 1, 6)], A[mod(i + 3, 6)]),
      angle(A[i], A[mod(i + 1, 6)], A[mod(i + 3, 6)]),
      angle(A[mod(i + 2, 6)], g.P[mod(i + 1, 3)], g.P[mod(i + 2, 3)]),
      angle(B[0], g.P[i], B[1]),
    ];
  }

  /** Everything the page draws and the logic test checks, from a position. */
  function compute(state) {
    const A = state.A;
    const P = [
      intersect(A[0], A[1], A[3], A[4]),
      intersect(A[1], A[2], A[4], A[5]),
      intersect(A[2], A[3], A[5], A[0]),
    ];
    const centers = [], circles = [], B = [];
    for (let k = 0; k < 3; k++) {
      circles[k] = P[mod(k + 1, 3)]
        ? circleThrough(A[mod(k + 1, 6)], A[mod(k + 4, 6)], P[mod(k + 1, 3)])
        : null;
      centers[k] = circles[k] ? circles[k].center : null;
      B[k] = [null, null];
      if (circles[k]) {
        B[k][0] = other(circleLine(circles[k], A[k], A[mod(k + 1, 6)]), A[mod(k + 1, 6)]);
        B[k][1] = other(
          circleLine(circles[k], A[mod(k + 3, 6)], A[mod(k + 4, 6)]), A[mod(k + 4, 6)]
        );
      }
    }
    const allFinite = P.every((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y));
    const area = allFinite ? cross(P[0], P[1], P[2]) : null;
    const span = allFinite ? Math.max(dist(P[0], P[1]), dist(P[1], P[2]), dist(P[2], P[0]), 1) : null;
    const g = {
      A, P, circles, centers, B,
      area, span, collinear: allFinite && span < 1e5 && Math.abs(area) <= 1e-6 * span,
      finite: allFinite,
      chain: firstChain({ A, P, B }, state.index),
      chain2: secondChain({ A, P, B }, state.index),
      parallels: [0, 1, 2].map((k) => [
        parallelError(A[k], A[mod(k + 3, 6)], B[k][0], B[k][1]),
        parallelError(A[mod(k + 3, 6)], P[mod(k + 2, 3)], B[k][1], P[mod(k + 1, 3)]),
        parallelError(A[k], P[mod(k + 2, 3)], B[k][0], P[mod(k + 1, 3)]),
      ]),
    };
    return g;
  }

  /** The live line under the drawing. Illustration: no win and no loss. */
  function describe(state) {
    const g = compute(state);
    const angles = g.chain.filter((a) => a !== null);
    const angleText = angles.length === 5
      ? ` The five marked angles reach ${deg(angles[0]).toFixed(1)}°` +
        (angles.slice(1).every((a) => Math.abs(a - angles[0]) < 1e-4) ? " each." : " (some as their supplements).")
      : "";
    const pascal = !g.finite
      ? " Some opposite sides are parallel, so that Pascal point sits at infinity."
      : g.collinear
        ? " P0, P1 and P2 lie on one straight line."
        : " Move a vertex back towards a regular hexagon.";
    return `Case ${state.index}: circle through A${state.index + 1}, A${(state.index + 4) % 6} and P${(state.index + 1) % 3}.${pascal}${angleText}`;
  }

  /** Exploration is the "end" of an illustration, for the player's record. */
  function result(state) {
    return state.moved && state.seen.every(Boolean) ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, CENTER, RADIUS, START_ANGLES, EPS,
    deg, dist, clamp, mod, onCircle, intersect, circleThrough, circleLine, other,
    angle, parallelError, cross, start, movePoint, moveCenter, setIndex, toggle,
    reset, compute, describe, result,
  };
})();
