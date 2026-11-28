"use strict";

/*
 * Outer Butterfly — the illustration in Alexander Bogomolny's applet
 * OuterButterfly (cut-the-knot.org/Curriculum/Geometry/OuterButterfly.shtml).
 *
 * The applet puts a point M outside a circle, draws two lines through M that
 * cut the circle in A,B and C,D, and draws a horizontal "classifier" line
 * through M. AD meets that line at Y and CB meets it at X. The linked
 * Lepidoptera article states the complete-quadrangle version of the Butterfly
 * theorem: if a line cuts one pair of opposite sides at equal distances from
 * the centre, it cuts the other pair at equal distances too. In the applet's
 * starting position the two first crossings coincide at M, the classifier is
 * perpendicular to OM, and the conclusion is MX = MY (also OX = OY) although
 * M lies outside the circle.
 *
 * The key algebra is the power of M: MA x MB = MC x MD = |OM^2 - r^2|, with
 * signed lengths; equal products plus equal angles make the two wing tips
 * symmetric. This file is the logic and nothing else: no document, no window,
 * no storage. It defines one global, OuterButterflyCore, so the page loads it
 * with a plain <script> and porting/check-outer-butterfly.mjs loads it in Node.
 *
 * The position is plain data (numbers and plain objects); every function
 * takes a position and returns a new one, leaving its input unchanged.
 */
const OuterButterflyCore = (() => {
  const EPS = 1e-9;

  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /* mulberry32: a repeatable stand-in for the applet's Math.random. */
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** OuterButterflyCanvas.Reset, with Math.random replaced by a seeded source. */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? 400 : o.width;
    const height = o.height === undefined ? 300 : o.height;
    const seed = o.seed === undefined ? 7072 : o.seed >>> 0;
    const random = o.random || rng(seed);
    const base = Math.min(width, height) / 4; // min(w,h)/4 / NCircles, NCircles=1
    const center = o.center
      ? { x: o.center.x, y: o.center.y }
      : { x: width / 2, y: 2 * height / 5 };
    const P = o.P ? { x: o.P.x, y: o.P.y }
      : { x: center.x + base, y: center.y };
    const r = distance(center, P) || base;
    const M = o.M ? { x: o.M.x, y: o.M.y }
      : { x: center.x, y: center.y + 7 * base / 5 };

    /* The applet's two random angles: A below-left, C above-right. */
    const angleA = 6 * Math.PI / 5 + random() * Math.PI / 4;
    const angleC = Math.PI / 6 + random() * Math.PI / 4;
    const A = o.A ? { x: o.A.x, y: o.A.y }
      : { x: center.x + r * Math.cos(angleA), y: center.y + r * Math.sin(angleA) };
    const C = o.C ? { x: o.C.x, y: o.C.y }
      : { x: center.x + r * Math.cos(angleC), y: center.y - r * Math.sin(angleC) };

    /* The classifier is the horizontal MoveableLine Reset puts through M. */
    const line = o.line
      ? { p: { x: o.line.p.x, y: o.line.p.y }, q: { x: o.line.q.x, y: o.line.q.y } }
      : { p: { x: M.x - 200, y: M.y }, q: { x: M.x + 200, y: M.y } };
    const given = o.flags || {};
    const colorIt = Boolean(given.colorIt);
    return {
      width, height, seed, center, P, M, A, C, line,
      flags: {
        showPoints: Boolean(given.showPoints),
        colorIt,
        xor: colorIt && Boolean(given.xor),
      },
    };
  }

  /** MoveableCircle.GetRadius: the circle is defined by its centre O and point P. */
  function radius(s) {
    return Math.max(distance(s.center, s.P), 1e-6);
  }

  /** CTKMoveableDoub.Fix(3) for A and C: keep their angle, put them back on the circle. */
  function onCircle(s, p) {
    const r = radius(s);
    const dx = p.x - s.center.x, dy = p.y - s.center.y;
    const d = Math.hypot(dx, dy);
    if (d < EPS) return { x: s.center.x + r, y: s.center.y };
    return { x: s.center.x + r * dx / d, y: s.center.y + r * dy / d };
  }

  /** The two intersections of the infinite line p-q with the circle, or []. */
  function lineCircle(p, q, c, r) {
    const dx = q.x - p.x, dy = q.y - p.y;
    const A = dx * dx + dy * dy;
    if (A < EPS) return [];
    const fx = p.x - c.x, fy = p.y - c.y;
    const B = 2 * (fx * dx + fy * dy);
    const Cc = fx * fx + fy * fy - r * r;
    const disc = B * B - 4 * A * Cc;
    if (disc < 0) return [];
    const root = Math.sqrt(Math.max(0, disc));
    const t1 = (-B + root) / (2 * A), t2 = (-B - root) / (2 * A);
    return [
      { x: p.x + t1 * dx, y: p.y + t1 * dy },
      { x: p.x + t2 * dx, y: p.y + t2 * dy },
    ];
  }

  /** Intersection of the infinite lines a-b and c-d, or null when parallel. */
  function lineIntersection(a, b, c, d) {
    const rx = b.x - a.x, ry = b.y - a.y;
    const sx = d.x - c.x, sy = d.y - c.y;
    const det = rx * sy - ry * sx;
    /* GeoSDoub.Intersect returns NaN when |det| <= 1: no point is drawn. */
    if (!Number.isFinite(det) || Math.abs(det) <= 1) return null;
    const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / det;
    return { x: a.x + t * rx, y: a.y + t * ry };
  }

  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const footOf = (p, a, b) => {
    const d = sub(b, a), len2 = d.x * d.x + d.y * d.y;
    if (len2 < EPS) return { x: a.x, y: a.y };
    const t = ((p.x - a.x) * d.x + (p.y - a.y) * d.y) / len2;
    return { x: a.x + t * d.x, y: a.y + t * d.y };
  };

  /**
   * OuterButterflyCanvas.Draw, in numbers. The applet names the upper
   * intersection of each secant A or C and the lower one B or D; Draw itself
   * sorts the two crossings by y, so that is the rule used here too.
   */
  function measurements(s) {
    const r = radius(s);
    const line = s.line;
    const u = lineCircle(s.M, s.A, s.center, r);
    const v = lineCircle(s.M, s.C, s.center, r);
    const empty = {
      defined: false, A: null, B: null, C: null, D: null,
      X: null, Y: null, Z: null, W: null,
      mx: NaN, my: NaN, ox: NaN, oy: NaN, oz: NaN, ow: NaN,
      aligned: false, balanced: false,
    };
    if (u.length !== 2 || v.length !== 2) return empty;

    const sorted = (pair) => (pair[0].y > pair[1].y ? pair : [pair[1], pair[0]]);
    const [AP, BP] = sorted(u);
    const [CP, DP] = sorted(v);
    const X = lineIntersection(CP, BP, line.p, line.q);
    const Y = lineIntersection(AP, DP, line.p, line.q);
    const Z = lineIntersection(s.M, s.A, line.p, line.q);
    const W = lineIntersection(s.M, s.C, line.p, line.q);
    if (!X || !Y || !Z || !W) return empty;

    const direction = sub(line.q, line.p);
    const toM = sub(s.M, s.center);
    const dLen = Math.hypot(direction.x, direction.y);
    const mLen = Math.hypot(toM.x, toM.y);
    const tol = 1e-7 * Math.max(1, r);
    /* The applet's starting condition: classifier through M, at right angles to OM. */
    const aligned = dLen > EPS && mLen > EPS &&
      Math.abs(direction.x * toM.x + direction.y * toM.y) <= tol * dLen &&
      Math.abs(cross(direction, sub(s.M, line.p))) <= tol * dLen;
    const foot = footOf(s.center, line.p, line.q);
    const oz = distance(s.center, Z), ow = distance(s.center, W);

    return {
      defined: true, A: AP, B: BP, C: CP, D: DP, X, Y, Z, W, foot,
      mx: distance(s.M, X), my: distance(s.M, Y),
      ox: distance(s.center, X), oy: distance(s.center, Y),
      oz, ow,
      /* The linked article's (B) hypothesis: equal distances from O on AB and CD. */
      balanced: Math.abs(oz - ow) <= tol,
      aligned,
    };
  }

  /** The page's claims, evaluated for one exact position. */
  function claims(s) {
    const m = measurements(s);
    const r = radius(s);
    const tol = 1e-6 * Math.max(1, r);
    const power = Math.abs(s.center.x - s.M.x) ** 2 + Math.abs(s.center.y - s.M.y) ** 2 - r * r;
    const powerOnSpikes = m.defined &&
      Math.abs(distance(s.M, m.A) * distance(s.M, m.B) - Math.abs(power)) <= tol &&
      Math.abs(distance(s.M, m.C) * distance(s.M, m.D) - Math.abs(power)) <= tol;
    return {
      defined: m.defined,
      aligned: m.aligned,
      balanced: m.balanced,
      /* Applet's own starting claim: M is the midpoint of XY, even outside the circle. */
      midpoint: m.defined && m.aligned && Math.abs(m.mx - m.my) <= tol,
      /* The same thing measured from the circle's centre. */
      centreEqual: m.defined && m.aligned && Math.abs(m.ox - m.oy) <= tol,
      /* Formulation (B), valid for any classifier that meets AB and CD equally. */
      quadrangle: m.defined && m.balanced && Math.abs(m.ox - m.oy) <= tol,
      powerOnSpikes,
      measurements: m,
    };
  }

  /** A new position with one named point moved; A, C and O follow the applet. */
  function withPoint(s, name, p) {
    const q = { x: p.x, y: p.y };
    if (name === "M") return { ...s, M: q };
    if (name === "A" || name === "C") return { ...s, [name]: onCircle(s, q) };
    if (name === "P") {
      const next = { ...s, P: q };
      return { ...next, A: onCircle(next, s.A), C: onCircle(next, s.C) };
    }
    if (name === "O") {
      /* MoveableCircle fixes O's x, so dragging it only changes y. */
      const next = { ...s, center: { x: s.center.x, y: q.y } };
      return { ...next, A: onCircle(next, s.A), C: onCircle(next, s.C) };
    }
    return s;
  }

  /** Slide the classifier without changing its direction (the applet's line drag). */
  function withLine(s, mid) {
    const dx = s.line.q.x - s.line.p.x, dy = s.line.q.y - s.line.p.y;
    return {
      ...s,
      line: {
        p: { x: mid.x - dx / 2, y: mid.y - dy / 2 },
        q: { x: mid.x + dx / 2, y: mid.y + dy / 2 },
      },
    };
  }

  /** The panel's three checkboxes; XOR is only available with colour on. */
  function withOption(s, name, value) {
    const flags = { ...s.flags, [name]: Boolean(value) };
    if (!flags.colorIt) flags.xor = false;
    return { ...s, flags };
  }

  /** Reset uses a fresh random seed; the panel's checkboxes stay where they are. */
  function reset(s) {
    return start({ width: s.width, height: s.height, seed: s.seed + 1, flags: s.flags });
  }

  /** An illustration has no win and no loss. */
  function result(/* state */) {
    return null;
  }

  return {
    rng, start, radius, onCircle, lineCircle, lineIntersection,
    measurements, claims, withPoint, withLine, withOption, reset, result,
  };
})();
