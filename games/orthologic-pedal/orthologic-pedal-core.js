"use strict";

/*
 * Orthologic Pedal, from Alexander Bogomolny's applet OrthologicPedal.
 *
 * Drop perpendiculars from a point P onto the three sides of triangle ABC.
 * Their feet A', B', C' form the pedal triangle. The applet shows two facts:
 * the perpendiculars from A, B, C onto the opposite sides of A'B'C' meet at
 * one point P' (the pedal triangle is orthologic to ABC), and that P' is the
 * isogonal conjugate of P - the lines AP and AP' lean equally away from the
 * two sides at A, and likewise at B and C.
 *
 * The one idea the code relies on is that every constructed point is either a
 * foot of a perpendicular (GeoSDoub.NearestPoint) or an intersection of two
 * lines (GeoSDoub.Intersect). Those two methods are transcribed literally,
 * including NearestPoint's 0.1-square-distance shortcut and Intersect's
 * one-unit parallel test. P' is the intersection of the lines through A and B;
 * the third line is left as a measurable claim, not assumed.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, OrthologicPedalCore, so the page loads it
 * with a plain <script> and porting/check-orthologic-pedal.mjs loads it in
 * Node. The position is plain data (points, numbers and drawing flags), so it
 * can be saved for the tutor. Every function returns a new position and never
 * changes the one it was given.
 */
const OrthologicPedalCore = (() => {
  const WIDTH = 600;         // the archived applet tag is width="600"
  const HEIGHT = 450;        // height="450"
  const INIT_ANGLES = [-1.6, -4.0, -0.2]; // OrthologicPedalCanvas.init

  const copy = (p) => ({ x: p.x, y: p.y });
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const dist = (p, q) => Math.sqrt(sqDist(p, q));
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  /**
   * GeoSDoub.Intersect(p,q,r,s): lines in ax+by+c=0 form, with the applet's
   * absolute one-unit test for parallel lines. Its NaN answer is kept.
   */
  function intersect(p, q, r, s) {
    const a1 = p.y - q.y, b1 = q.x - p.x, c1 = p.x * q.y - p.y * q.x;
    const a2 = r.y - s.y, b2 = s.x - r.x, c2 = r.x * s.y - r.y * s.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.NearestPoint(p,a,b): foot on the infinite line ab. */
  function nearestPoint(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    if (sqDist(a, p) < 0.1) return copy(p); // the applet's own shortcut
    const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /** GeoSDoub.FindCircumcenter, with its perpendicular-bisector intersection. */
  function circumcenter(a, b, c) {
    const m1 = midpoint(a, b), m2 = midpoint(b, c);
    const p1 = { x: m1.x + b.y - a.y, y: m1.y - (b.x - a.x) };
    const p2 = { x: m2.x + c.y - b.y, y: m2.y - (c.x - b.x) };
    return intersect(m1, p1, m2, p2);
  }

  /** OrthologicPedalCanvas.GetCircle: average of the three radii. */
  function circumcircle(a, b, c) {
    const center = circumcenter(a, b, c);
    return { x: center.x, y: center.y,
      r: (dist(center, a) + dist(center, b) + dist(center, c)) / 3 };
  }

  /** GeoSDoub.FindOrientation, as the bytecode computes it (+1 on screen-clockwise). */
  function orientation(o, p, q) {
    const s = q.x * (o.y - p.y) + q.y * (p.x - o.x) + o.x * p.y - p.x * o.y;
    return s > 0 ? 1 : -1;
  }

  /** GeoSDoub.ComputeSignedAngle: law of cosines with the orientation's sign. */
  function signedAngle(o, p, q) {
    const cos = (sqDist(o, p) + sqDist(o, q) - sqDist(p, q)) / (2 * dist(o, p) * dist(o, q));
    const angle = Math.acos(cos); // the applet does not clamp the cosine
    if (angle > 0.99 && sqDist(p, o) < 0) return Math.PI; // its unreachable guard
    return orientation(o, p, q) === 1 ? angle : -angle;
  }

  /** OrthologicPedalCanvas.AngleToShow: the smaller of two absolute signed angles. */
  function angleToShow(a, b, p, q) {
    const ap = signedAngle(a, b, p), aq = signedAngle(a, b, q);
    return Math.abs(ap) < Math.abs(aq) ? ap : aq;
  }

  /** InsideTest.IsInside(p,a,b): the angle at p is at least a right angle. */
  function inside(p, a, b) {
    return dot(sub(p, a), sub(p, b)) <= 0;
  }

  /** Orthocenter and incenter, for the classical special cases of P. */
  function orthocenter(a, b, c) {
    return intersect(a, nearestPoint(a, b, c), b, nearestPoint(b, a, c));
  }

  function incenter(a, b, c) {
    const side = (p, q) => dist(p, q);
    const aLen = side(b, c), bLen = side(a, c), cLen = side(a, b);
    const sum = aLen + bLen + cLen;
    return { x: (aLen * a.x + bLen * b.x + cLen * c.x) / sum,
      y: (aLen * a.y + bLen * b.y + cLen * c.y) / sum };
  }

  /** The opening figure of OrthologicPedalCanvas.init(). */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? WIDTH : o.width;
    const height = o.height === undefined ? HEIGHT : o.height;
    const cx = width / 2, cy = height / 2;
    const radius = Math.floor(Math.min(width, height) / 3); // Java int division by 3
    const at = (angle) => ({ x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) });
    const A = at(INIT_ANGLES[0]), B = at(INIT_ANGLES[1]), C = at(INIT_ANGLES[2]);
    const circle = circumcircle(A, B, C);
    return {
      width, height, A, B, C,
      P: { x: circle.x, y: circle.y },
      showNames: false, showRightAngles: false, showIsogonal: false,
    };
  }

  /** Move one of the four draggable points; the other three stay put. */
  function movePoint(state, name, q) {
    if (!/^[ABCP]$/.test(name) || !q || !Number.isFinite(q.x) || !Number.isFinite(q.y)) return state;
    const next = { ...state };
    next[name] = copy(q);
    return next;
  }

  /** The three options of OrthologicPedalPanel, which only affect drawing. */
  function setFlag(state, name, value) {
    const key = name === "names" ? "showNames"
      : name === "rightAngles" ? "showRightAngles"
        : name === "isogonal" ? "showIsogonal" : null;
    if (!key) return state;
    return { ...state, [key]: Boolean(value) };
  }

  /** Compute() of the applet, in its own operation order. */
  function compute(s) {
    const Ap = nearestPoint(s.P, s.B, s.C);
    const Bp = nearestPoint(s.P, s.C, s.A);
    const Cp = nearestPoint(s.P, s.A, s.B);
    const Aa = nearestPoint(s.A, Bp, Cp);
    const Bb = nearestPoint(s.B, Ap, Cp);
    const Cc = nearestPoint(s.C, Bp, Ap);
    const Pp = intersect(s.A, Aa, s.B, Bb);
    return { Ap, Bp, Cp, Aa, Bb, Cc, Pp };
  }

  /** Residual of the third perpendicular at P': |cross(Cc−C, Pp−C)| / scale. */
  function concurrencyError(s, d) {
    const dir = sub(d.Cc, s.C), toP = sub(d.Pp, s.C);
    const scale = Math.max(1, Math.hypot(dir.x, dir.y) * Math.hypot(toP.x, toP.y));
    if (!finite(d.Pp) || !finite(d.Bb)) return NaN;
    return Math.abs(cross(dir, toP)) / scale;
  }

  /** Isogonality: reflect AP across the internal bisector at each vertex. */
  function isogonalError(s, d) {
    const vertices = [["A", "B", "C"], ["B", "A", "C"], ["C", "A", "B"]];
    const scale = Math.max(1, dist(s.A, s.B), dist(s.B, s.C), dist(s.A, s.C));
    return vertices.map(([v, u, w]) => {
      const V = s[v];
      const eu = sub(s[u], V), ew = sub(s[w], V);
      const nu = Math.hypot(eu.x, eu.y), nw = Math.hypot(ew.x, ew.y);
      const bis = { x: eu.x / nu + ew.x / nw, y: eu.y / nu + ew.y / nw };
      const nb = Math.hypot(bis.x, bis.y);
      const vp = sub(s.P, V), vq = sub(d.Pp, V);
      const nvp = Math.hypot(vp.x, vp.y), nvq = Math.hypot(vq.x, vq.y);
      // A P' practically at a vertex gives no ray to measure; the applet has
      // the same singularity, so leave it to the caller to skip the case.
      if (!nb || !nvp || !finite(d.Pp) || nvq < 1e-7 * scale) return NaN;
      const unit = { x: vp.x / nvp, y: vp.y / nvp };
      const reflected = { x: 2 * dot(bis, unit) * bis.x / (nb * nb) - unit.x,
        y: 2 * dot(bis, unit) * bis.y / (nb * nb) - unit.y };
      return Math.abs(cross(reflected, vq)) / nvq;
    });
  }

  /** How far each pedal foot is from being a right angle at A', B', C'. */
  function pedalRightAngles(s, d) {
    return [
      Math.abs(dot(sub(d.Ap, s.P), sub(d.Ap, s.B))) / Math.max(1, dist(s.P, s.B) ** 2),
      Math.abs(dot(sub(d.Bp, s.P), sub(d.Bp, s.C))) / Math.max(1, dist(s.P, s.C) ** 2),
      Math.abs(dot(sub(d.Cp, s.P), sub(d.Cp, s.A))) / Math.max(1, dist(s.P, s.A) ** 2),
    ];
  }

  /** The three pedal feet are collinear exactly when P lies on the circumcircle. */
  function pedalArea(s, d) {
    return Math.abs(cross(sub(d.Bp, d.Ap), sub(d.Cp, d.Ap))) / 2;
  }

  /** A short spoken description for the live status line. */
  function describe(s, d) {
    const derived = d || compute(s);
    if (!finite(derived.Pp)) {
      return "The three feet line up, so the meeting point runs away. Move P off that circle.";
    }
    const worst = concurrencyError(s, derived);
    if (!Number.isFinite(worst)) return "Move P away from a corner to rebuild the picture.";
    return "The lines from A, B and C meet at P' (gap " + worst.toExponential(1) + ").";
  }

  return {
    start, movePoint, setFlag, compute, nearestPoint, intersect, circumcenter,
    circumcircle, signedAngle, angleToShow, inside, orthocenter, incenter,
    concurrencyError, isogonalError, pedalRightAngles, pedalArea, describe,
    dist, dot, cross, sum: (a, b) => ({ x: a.x + b.x, y: a.y + b.y }),
  };
})();
