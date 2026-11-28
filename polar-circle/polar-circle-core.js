"use strict";

/*
 * Polar Circle — the geometry behind Alexander Bogomolny's Java applet
 * PolarCircle (cut-the-knot.org/Curriculum/Geometry/PolarCircle.shtml; the live
 * page still embeds the applet, twice, at 600 by 550 pixels).
 *
 * The player drags A, B and C. The applet drops the altitude feet Ha, Hb, Hc,
 * meets the altitudes at H, and draws the circumcircle Ci (red), the nine-point
 * circle C9 through the midpoints of HA, HB, HC (magenta) and a green circle Cr
 * centred at H whose radius comes from a scrollbar (20 to 200, starting at
 * 100). It then inverts Ci and C9 in Cr, using InvLine.InvertCinC. When the
 * inverted circles cross-match the other pair within three pixels the applet
 * snaps them to the originals and lights three little "eye" markers.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * Positions are plain data, so the page and the tutor can share them. The
 * construction follows the bytecode: GeoSDoub.NearestPoint, Intersect (with
 * its |determinant| < 1 parallel cut-off), FindCircumcenter (perpendicular
 * bisectors), GetCircumcircle (the *average* of three distances, not one),
 * Inversion.Invert and InvLine.InvertCinC (with its |power| <= 100 line
 * fallback). The independent formulas used by the logic test are exported
 * too and never used by the page.
 */

const PolarCircleCore = (() => {
  // getParameterInfo says 400 by 300 will do; the live page passes 600 by 550,
  // so the same relative opening triangle is used on a 400 by 300 board.
  const WIDTH = 400;
  const HEIGHT = 300;
  const EDGE = 1e-6;
  const BOTTOM_GAP = 2;
  const PARALLEL_EPS = 1;       // GeoSDoub.Intersect
  const INVERT_EPS = 100;       // InvLine.InvertCinC: power cut-off
  const COINCIDE_EPS = 3;       // CirclesCoincide: pixels
  const RADIUS_MIN = 20;        // Scrollbar(0, 100, 5, 20, 200): visible = 5
  const RADIUS_MAX = 200;
  const RADIUS_START = 100;
  const HANDLES = ["A", "B", "C"];

  const cx = WIDTH / 2, cy = HEIGHT / 2;
  const side = WIDTH / 8, drop = HEIGHT / 5;
  const START = {
    A: { x: cx - 2 * side, y: cy + drop },
    B: { x: cx + 2 * side, y: cy + drop },
    // init(): cx + (width/8)cos(pi/3) + 30, cy - (width/8)sin(pi/3) + drop/2
    C: { x: cx + side * Math.cos(Math.PI / 3) + 30,
         y: cy - side * Math.sin(Math.PI / 3) + drop / 2 },
  };

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const cloneCircle = (c) => ({ center: { ...c.center }, r: c.r });

  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: Math.min(WIDTH - EDGE, Math.max(2 + EDGE, p.x)),
      y: Math.min(HEIGHT - BOTTOM_GAP - EDGE, Math.max(EDGE, p.y)),
    };
  }

  function clampRadius(r) {
    if (!Number.isFinite(r)) return RADIUS_START;
    return Math.min(RADIUS_MAX, Math.max(RADIUS_MIN, Math.round(r)));
  }

  /** GeoSDoub.Intersect(a,b,c,d) with its pixel-scale parallel test. */
  function intersect(a, b, c, d) {
    if (!finite(a) || !finite(b) || !finite(c) || !finite(d)) return { x: NaN, y: NaN };
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** The same intersection without the applet's one-pixel cut-off. */
  function intersectExact(a, b, c, d) {
    if (!finite(a) || !finite(b) || !finite(c) || !finite(d)) return null;
    const r = sub(b, a), s = sub(d, c), den = cross(r, s);
    if (Math.abs(den) < 1e-12) return null;
    const t = cross(sub(c, a), s) / den;
    return add(a, mul(r, t));
  }

  /** GeoSDoub.NearestPoint(p, a, b): the altitude foot on line a-b. */
  function foot(p, a, b) {
    if (!finite(p) || !finite(a) || !finite(b)) return { x: NaN, y: NaN };
    // NearestPoint returns its first argument when the point nearly equals a
    // (it tests SqDist(b, p) < 0.1) — keep that small quirk.
    if (dot(sub(b, p), sub(b, p)) < 0.1) return { ...p };
    const d = sub(b, a);
    const len2 = dot(d, d);
    if (len2 === 0) return { x: NaN, y: NaN };
    const t = dot(sub(p, a), d) / len2;
    return add(a, mul(d, t));
  }

  /** GeoSDoub.FindCircumcenter: intersection of two perpendicular bisectors. */
  function circumcenter(p, q, r) {
    const pq = mid(p, q), qr = mid(q, r);
    const u = { x: pq.x + (q.y - p.y), y: pq.y - (q.x - p.x) };
    const v = { x: qr.x + (r.y - q.y), y: qr.y - (r.x - q.x) };
    return intersect(pq, u, qr, v);
  }

  /** GetCircumcircle: the radius is the average of the three distances. */
  function circumcircle(p, q, r) {
    const center = circumcenter(p, q, r);
    if (!finite(center)) return { center, r: NaN };
    return { center, r: (dist(center, p) + dist(center, q) + dist(center, r)) / 3 };
  }

  const power = (p, c) => dot(sub(p, c.center), sub(p, c.center)) - c.r * c.r;

  /** GeoSDoub.FindOrientation: +1 for a left turn, -1 otherwise. */
  function orientation(a, b, c) {
    return cross(sub(b, a), sub(c, a)) > 0 ? 1 : -1;
  }

  /** Inversion.Invert(circle, point): p' = O + R^2/|OP|^2 (P - O). */
  function invertPoint(circle, p) {
    const d2 = dot(sub(p, circle.center), sub(p, circle.center));
    if (!Number.isFinite(d2) || d2 === 0) return { x: NaN, y: NaN };
    const k = (circle.r * circle.r) / d2;
    return add(circle.center, mul(sub(p, circle.center), k));
  }

  /**
   * InvLine.InvertCinC: invert a circle in `inv`. When |power| <= 100 the
   * applet replaces the image by the tangent at the inverted reflection of
   * the source centre — a line, which its InvLine object can also hold.
   */
  function invertCircle(inv, circle) {
    const r = circle.r;
    const p = dot(sub(circle.center, inv.center), sub(circle.center, inv.center)) - r * r;
    if (!(Math.abs(p) > INVERT_EPS)) {
      const reflected = { x: 2 * circle.center.x - inv.center.x,
                          y: 2 * circle.center.y - inv.center.y };
      const at = invertPoint(inv, reflected);
      const second = {
        x: at.x + 100 * (at.y - inv.center.y),
        y: at.y - 100 * (at.x - inv.center.x),
      };
      return { kind: "line", p: at, q: second, power: p };
    }
    const k = ((inv.r * inv.r) / p) * (p < 0 ? -1 : 1);
    const center = add(inv.center, mul(sub(circle.center, inv.center), k));
    return {
      kind: "circle",
      circle: { center, r: r * Math.abs(k) },
      power: p,
    };
  }

  function coincide(a, b) {
    return finite(a.center) && finite(b.center) &&
      dist(a.center, b.center) < COINCIDE_EPS && Math.abs(a.r - b.r) < COINCIDE_EPS;
  }

  /** Two circles' crossing points (independent of the applet's InvLine). */
  function circleIntersections(a, b) {
    if (!finite(a.center) || !finite(b.center)) return [];
    const dvec = sub(b.center, a.center);
    const d = Math.hypot(dvec.x, dvec.y);
    if (!d || d > a.r + b.r || d < Math.abs(a.r - b.r)) return [];
    const t = (a.r * a.r - b.r * b.r + d * d) / (2 * d);
    const h2 = a.r * a.r - t * t;
    if (h2 < 0) return [];
    const h = Math.sqrt(h2);
    const base = add(a.center, mul(dvec, t / d));
    const normal = { x: -dvec.y / d, y: dvec.x / d };
    return h < 1e-9 ? [base] : [add(base, mul(normal, h)), add(base, mul(normal, -h))];
  }

  /* ------------------------------------------------------------- positions */

  function start(options) {
    const o = options || {};
    const s = {};
    for (const name of HANDLES) s[name] = { ...START[name] };
    for (const name of HANDLES) {
      if (finite(o[name])) s[name] = clampPoint(o[name]);
    }
    s.radius = clampRadius(o.radius === undefined ? RADIUS_START : o.radius);
    s.showNames = typeof o.showNames === "boolean" ? o.showNames : false;
    s.explored = false;
    s.moves = 0;
    return s;
  }

  /** The whole construction, in board units, at one position. */
  function compute(state) {
    const s = state;
    const Ma = mid(s.B, s.C), Mb = mid(s.A, s.C), Mc = mid(s.A, s.B);
    const Ha = foot(s.A, s.B, s.C);
    const Hb = foot(s.B, s.C, s.A);
    const Hc = foot(s.C, s.A, s.B);
    const H = intersect(s.A, Ha, s.B, Hb);
    const Ci = circumcircle(s.A, s.B, s.C);
    const C9 = circumcircle(mid(H, s.A), mid(H, s.B), mid(H, s.C));
    const Cr = { center: { ...H }, r: s.radius };
    const ILi = invertCircle(Cr, Ci);
    const IL9 = invertCircle(Cr, C9);

    // CirclesCoincide checks C9 against the inverse of Ci, and Ci against the
    // inverse of C9. EquateTo then copies each original over its inverse.
    const matched = ILi.kind === "circle" && IL9.kind === "circle" &&
      coincide(C9, ILi.circle) && coincide(Ci, IL9.circle);
    const shownIli = matched ? cloneCircle(C9) : ILi;
    const shownIl9 = matched ? cloneCircle(Ci) : IL9;

    // IsInside: all three orientations of H with the sides agree.
    const o1 = orientation(H, s.B, s.C);
    const o2 = orientation(H, s.C, s.A);
    const o3 = orientation(H, s.A, s.B);
    const inside = o1 === o2 && o1 === o3;

    const pA = finite(H) && finite(Ha) ? dot(sub(H, s.A), sub(H, Ha)) : NaN;
    const pB = finite(H) && finite(Hb) ? dot(sub(H, s.B), sub(H, Hb)) : NaN;
    const pC = finite(H) && finite(Hc) ? dot(sub(H, s.C), sub(H, Hc)) : NaN;
    const diameters = [
      { name: "BC", center: mid(s.B, s.C), r: dist(s.B, s.C) / 2 },
      { name: "CA", center: mid(s.C, s.A), r: dist(s.C, s.A) / 2 },
      { name: "AB", center: mid(s.A, s.B), r: dist(s.A, s.B) / 2 },
    ];
    return {
      A: s.A, B: s.B, C: s.C, Ma, Mb, Mc, Ha, Hb, Hc, H,
      Ci, C9, Cr, ILi, IL9, shownIli, shownIl9, matched, inside,
      pA, pB, pC, polarR: Number.isFinite(pA) && pA > 0 ? Math.sqrt(pA) : NaN,
      diameters,
    };
  }

  /** The moves a player can make: three handles, the scrollbar, names, reset. */
  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: state[name] })),
      { type: "radius", value: state.radius },
      { type: "names", value: !state.showNames },
      { type: "reset" },
    ];
  }

  /** The position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name)) return null;
      const p = clampPoint(m.point);
      if (!p) return null;
      next = { ...state, [m.name]: p };
    } else if (m.type === "radius") {
      if (!Number.isFinite(m.value)) return null;
      next = { ...state, radius: clampRadius(m.value) };
    } else if (m.type === "names") {
      next = { ...state, showNames: typeof m.value === "boolean" ? m.value : !state.showNames };
    } else if (m.type === "reset") {
      // The applet has no reset; add one to restore its opening picture while
      // keeping the name-checkbox choice, as the other illustration ports do.
      next = { ...start({ showNames: state.showNames }), moves: state.moves, explored: state.explored };
      return next;
    }
    if (!next) return null;
    return { ...next, moves: state.moves + 1, explored: true };
  }

  /** There is no win or loss: the picture is explored after the first change. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, EDGE, BOTTOM_GAP, PARALLEL_EPS, INVERT_EPS, COINCIDE_EPS,
    RADIUS_MIN, RADIUS_MAX, RADIUS_START, HANDLES, START,
    start, compute, legalMoves, move, result,
    clampPoint, clampRadius, intersect, intersectExact, foot,
    circumcenter, circumcircle, power, orientation,
    invertPoint, invertCircle, coincide, circleIntersections,
    add, sub, mul, dot, cross, dist, mid, finite,
  };
})();
