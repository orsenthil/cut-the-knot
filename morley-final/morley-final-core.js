"use strict";

/*
 * Morley Final, from Alexander Bogomolny's applet MorleyFinal (1999).
 *
 * The drawing is not the first Morley triangle but the background to Morley's
 * 1929 theory of an n-line: reflect the origin in the three sides of a
 * triangle, take the three cube roots of the resulting "turns", and the nine
 * perpendicular bisectors they produce are the axes of the 3-line. Three
 * families of three parallel axes meet at 60 degrees and cut out 27
 * equilateral triangles. The applet also shows the ordinary and spurious
 * trisectors and a draggable cardioid whose centre/cusp can be moved.
 *
 * Everything here is pure geometry on plain points {x, y}. No DOM, no
 * storage, one global: MorleyFinalCore. The page only draws what this returns.
 */
const MorleyFinalCore = (() => {
  const TAU = 2 * Math.PI;
  const DEFAULT_WIDTH = 400;   // the applet's suggested "(400 seems optimal)"
  const DEFAULT_HEIGHT = 250;  // the applet's suggested "(250 seems optimal)"

  const pt = (x, y) => ({ x, y });
  const add = (p, q) => pt(p.x + q.x, p.y + q.y);
  const sub = (p, q) => pt(p.x - q.x, p.y - q.y);
  const mul = (p, k) => pt(p.x * k, p.y * k);
  const dot = (p, q) => p.x * q.x + p.y * q.y;

  function sqDist(p, q) {
    const dx = p.x - q.x, dy = p.y - q.y;
    return dx * dx + dy * dy;
  }
  const dist = (p, q) => Math.sqrt(sqDist(p, q));

  /** The angle at b, from the law of cosines (ComputeAngle in the applet). */
  function angle(a, b, c) {
    return Math.acos((sqDist(a, b) + sqDist(b, c) - sqDist(a, c)) /
      (2 * dist(a, b) * dist(b, c)));
  }

  /** Sign of the determinant of the three homogeneous points (FindOrientation). */
  function orientation(a, b, c) {
    const s = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
    return s > 0 ? 1 : -1;
  }

  /** Rotate the ray pivot->end through angle radians, signed by orientation. */
  function rotate(pivot, end, turn, orient) {
    const c = Math.cos(turn), s = Math.sin(turn) * orient;
    const dx = end.x - pivot.x, dy = end.y - pivot.y;
    return pt(pivot.x + c * dx - s * dy, pivot.y + s * dx + c * dy);
  }

  /**
   * Intersection of the lines ab and cd. A line through p,q is written
   * (p.y-q.y)x + (q.x-p.x)y + (p.x q.y - p.y q.x) = 0 (Intersect in the applet).
   */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const den = a1 * b2 - a2 * b1;
    return pt((b1 * c2 - b2 * c1) / den, (c1 * a2 - c2 * a1) / den);
  }

  /* The applet's DoubComplex: a pair of doubles with these four operations. */
  const conj = (z) => pt(z.x, -z.y);
  function prod(z, w) { return pt(z.x * w.x - z.y * w.y, z.x * w.y + z.y * w.x); }
  function div(z, w) {
    const n = sqDist(w, pt(0, 0));
    if (n <= 0.001) return pt(Infinity, Infinity); // DoubComplex.s_Eps
    return pt((z.x * w.x + z.y * w.y) / n, (z.y * w.x - z.x * w.y) / n);
  }
  const sum = (z, w) => pt(z.x + w.x, z.y + w.y);
  const diff = (z, w) => pt(z.x - w.x, z.y - w.y);
  /** DoubComplex.Primary(n, k) = exp(2 pi i k / n). */
  const primary = (n, k) => pt(Math.cos(TAU * k / n), Math.sin(TAU * k / n));

  /** The applet's Root: modulus^1/n at the principal n-th of the argument. */
  function root(z, n) {
    const r = Math.sqrt(sqDist(z, pt(0, 0)));
    let theta = Math.acos(z.x / r);
    if (z.y < 0) theta = TAU - theta;
    theta /= n;
    return pt(r * Math.cos(theta), r * Math.sin(theta));
  }

  /** Term(A,B,C,D) = A(C D) / ((C-B)(D-B)) from DrawAxes. */
  function term(a, b, c, d) {
    const upper = prod(a, prod(c, d));
    const lower = prod(diff(c, b), diff(d, b));
    return div(upper, lower);
  }

  /** Reflection of the origin in the line through a,b (DoubLine.ComputeReflection). */
  function reflection(a, b) {
    if (Math.abs(a.x - b.x) < 1) return pt(2 * a.x, 0); // the applet's own branch
    const v = sub(b, a), t = -dot(a, v) / dot(v, v);
    return mul(add(a, mul(v, t)), 2);
  }

  /** Nine axes: S(i,j) has perpendicular bisector through S/2, direction (S.y,-S.x). */
  function axesOf(state) {
    const [v0, v1, v2] = state.vertices;
    const x1 = reflection(v0, v1), x2 = reflection(v1, v2), x3 = reflection(v2, v0);
    const t1 = root(div(x1, conj(x1)), 3);
    const t2 = root(div(x2, conj(x2)), 3);
    const t3 = root(div(x3, conj(x3)), 3);
    const out = [];
    for (let i = 0; i < 3; i++) {
      const a = prod(t2, primary(3, i));
      for (let j = 0; j < 3; j++) {
        const b = prod(t3, primary(3, j));
        const s = sum(sum(term(x1, t1, a, b), term(x2, a, b, t1)),
          term(x3, b, t1, a));
        const half = pt(s.x / 2, s.y / 2);
        out.push({ p: half, q: pt(half.x + s.y, half.y - s.x), family: (i + j) % 3, i, j });
      }
    }
    return out;
  }

  /** RegularCardioid.Draw: 50 segments from cusp round to cusp. */
  function cardioidPoints(center, cusp) {
    const h = pt(2 * center.x - cusp.x, 2 * center.y - cusp.y);
    const radius = 2 * dist(cusp, center);
    if (radius < 1e-9) return [pt(cusp.x, cusp.y)]; // degenerate drag: no NaN in the SVG
    let theta = Math.acos((cusp.x - h.x) / radius);
    if (cusp.y - h.y < 0) theta = TAU - theta;
    const co = Math.cos(theta), si = Math.sin(theta);
    const pts = [pt(cusp.x, cusp.y)];
    const n = 50;
    for (let k = 1; k <= n; k++) {
      const t = TAU * k / n;
      const u = radius * (1 - Math.cos(t));
      const a = u * Math.cos(t), b = u * Math.sin(t);
      pts.push(pt(cusp.x + a * co + b * si, cusp.y + a * si - b * co));
    }
    return pts;
  }

  /** Every line the applet can paint, derived freshly from the position. */
  function compute(state) {
    const v = state.vertices;
    const angles = [angle(v[1], v[0], v[2]), angle(v[2], v[1], v[0]), angle(v[0], v[2], v[1])];
    const orient = orientation(v[0], v[1], v[2]);
    const ray = [
      rotate(v[0], v[1], angles[0] / 3, orient),
      rotate(v[0], v[2], angles[0] / 3, -orient),
      rotate(v[1], v[2], angles[1] / 3, orient),
      rotate(v[1], v[0], angles[1] / 3, -orient),
      rotate(v[2], v[0], angles[2] / 3, orient),
      rotate(v[2], v[1], angles[2] / 3, -orient),
    ];
    const morleys = [
      intersect(v[0], ray[0], v[1], ray[3]),
      intersect(v[1], ray[2], v[2], ray[5]),
      intersect(v[2], ray[4], v[0], ray[1]),
    ];
    /* DrawSectors pairs: vertex, Morley point. */
    const pairs = [[0, 0], [0, 2], [1, 0], [1, 1], [2, 1], [2, 2]];
    const internal = pairs.map(([i, j]) => ({ p: v[i], q: morleys[j] }));
    /* DrawExternalTrisector for the three cyclic (i,j,k) triples. */
    const triples = [[0, 1, 2], [1, 2, 0], [2, 0, 1]];
    const external = [];
    const spurious = [];
    for (const [i, j, k] of triples) {
      const ext = (Math.PI - angle(v[i], v[j], v[k])) / 3;
      const extOrient = -orientation(v[i], v[j], v[k]);
      for (let m = 1; m <= 3; m++) {
        external.push({ p: v[i], q: rotate(v[i], v[j], m * ext, extOrient) });
      }
      const third = angle(v[i], v[j], v[k]) / 3;
      const spOrient = orientation(v[i], v[j], v[k]);
      for (let m = 1; m <= 3; m++) {
        for (let l = 1; l <= 3; l++) {
          const turn = m * third + 2 * l * Math.PI / 3;
          spurious.push({ p: v[i], q: rotate(v[i], v[j], turn, spOrient) });
        }
      }
    }
    return {
      vertices: v.map((p) => pt(p.x, p.y)),
      angles,
      morleys,
      internal,
      external,
      spurious,
      axes: axesOf(state),
      cardioid: cardioidPoints(state.center, state.cusp),
      center: pt(state.center.x, state.center.y),
      cusp: pt(state.cusp.x, state.cusp.y),
    };
  }

  /** ResetAngles: the applet's equilateral starting triangle. */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? DEFAULT_WIDTH : o.width;
    const height = o.height === undefined ? DEFAULT_HEIGHT : o.height;
    const cx = Math.trunc(width / 2), cy = Math.trunc(height / 2);
    const r = Math.trunc(height / 7); // Java integer division by 7
    const vertices = [];
    for (let i = -1; i <= 1; i++) {
      const a = TAU / 3 * i;
      vertices.push(pt(cx + r * Math.cos(a), cy + r * Math.sin(a)));
    }
    const show = { axes: false, trisectors: false, cardioid: false, extended: false, spurious: false };
    if (o.show) for (const key in show) if (o.show[key]) show[key] = true;
    return { width, height, vertices, center: pt(cx, cy), cusp: pt(cx, cy + 20), show };
  }

  /** The applet ignores a drag outside the canvas (PointIsEligible). */
  function clampTo(state, p) {
    return pt(Math.max(0, Math.min(state.width, p.x)),
      Math.max(0, Math.min(state.height, p.y)));
  }

  const NAMES = ["A", "B", "C", "center", "cusp"];
  function movePoint(state, name, p) {
    const i = NAMES.indexOf(name);
    if (i < 0) return state;
    const q = clampTo(state, p);
    const next = Object.assign({}, state);
    if (i < 3) {
      next.vertices = state.vertices.slice();
      next.vertices[i] = q;
    } else if (i === 3) next.center = q;
    else next.cusp = q;
    return next;
  }

  /** RegularCardioid.UpdateLocation moves centre and cusp together. */
  function moveCardioid(state, p) {
    const q = clampTo(state, p);
    const shift = sub(q, state.center);
    return Object.assign({}, state, {
      center: q,
      cusp: clampTo(state, add(state.cusp, shift)),
    });
  }

  function setFlag(state, flag, on) {
    if (!(flag in state.show)) return state;
    return Object.assign({}, state, { show: Object.assign({}, state.show, { [flag]: !!on }) });
  }

  function toggleFlag(state, flag) { return setFlag(state, flag, !state.show[flag]); }

  /** The page's counting claim for n lines: n^(n-2) families of n axes. */
  function axisCounts(n) {
    return { families: Math.pow(n, n - 2), lines: Math.pow(n, n - 1) };
  }

  return {
    start, movePoint, moveCardioid, setFlag, toggleFlag, clampTo,
    compute, angle, orientation, rotate, intersect,
    axesOf, cardioidPoints, axisCounts,
    complex: { conj, prod, div, sum, diff, primary, root, term, reflection },
    names: NAMES, WIDTH: DEFAULT_WIDTH, HEIGHT: DEFAULT_HEIGHT,
  };
})();
