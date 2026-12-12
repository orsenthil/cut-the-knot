"use strict";

/*
 * Morley Conc, from Alexander Bogomolny's applet MorleyConc (March 2002).
 *
 * The visitor drags the corners of a triangle ABC. The applet cuts each angle
 * into two equal parts or, at the default 1/3, into three, and joins the
 * neighbouring rays to make Morley's equilateral triangles PQR and P'Q'R'.
 * It then builds 25 more triangles from bisectors, perpendiculars, incentres,
 * circumcentres and orthocentres, and joins corresponding vertices of any two
 * of the 27: when the three joining lines meet in one point the triangles are
 * perspective, and "Show Area" gives the area of the little triangle the three
 * lines cut out. The fraction of each vertex angle used by the rays can be
 * changed with the two clickable numbers at the bottom of the applet.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, MorleyConcCore. The position is plain data
 *   { V: [A, B, C], num, den, which1, which2, second, extend, details, area }
 * with points {x, y} in the applet's 400 by 250 board coordinates. Every
 * function returns a new position and does not change the one it was given.
 * The helpers are a line-for-line transcription of the applet's GeoSDoub
 * (Rotate, ComputeAngle, FindOrientation, Intersect, FindIncenter,
 * FindCircumcenter, FindAngleBisector, FindAltitude), MorleyConcCanvas
 * (FormIntersects, GetTri, Morley, Morley1, Bisec, Bisec1, Perp, Incenters,
 * Incenters1, Circumcenters, Circumcenters1, Orthocenters, Orthocenters1,
 * Orthocenter, ConnectTris, PrintArea) and CTKNumberLim (Update/UpdateFast)
 * with CTKNumber.IsHit. The screen's y axis points down, as in Java, and so
 * do the signs.
 */
const MorleyConcCore = (() => {
  /** Applet parameters WIDTH and HEIGHT ("400 seems optimal", "250 seems optimal"). */
  const W = 400, H = 250;
  /** CTKNumberLim.SetLimits(3, 100) for the numerator, (1, 100) for the denominator. */
  const NUM_MIN = 3, NUM_MAX = 100, DEN_MIN = 1, DEN_MAX = 100;
  /** The Choice entries of MorleyConcPanel.Insert, in that exact order. */
  const NAMES = [
    "ABC", "PQR", "P'Q'R'", "UVW", "U'V'W'",
    "LLL (ABC-PQR)", "LLL (PQR-ABC)", "LLL (AQC-AC)",
    "AAA (ABC-PQR)", "AAA (PQR-ABC)",
    "LLL (ABC-P'Q'R')", "LLL (P'Q'R'-ABC)", "LLL (AQ'C-AC)",
    "AAA (ABC-P'Q'R')", "AAA (P'Q'R'-ABC)",
    "III (AQR)", "III (ABR)", "OOO (AQR)", "OOO (ABR)",
    "III (AQ'R')", "III (ABR')", "OOO (AQ'R')", "OOO (ABR')",
    "HHH (AQR)", "HHH (ABR)", "HHH (AQ'R')", "HHH (ABR')",
  ];
  /** Two connector lines closer than this (relative to the board) meet. */
  const MEET = 1e-9;

  /* ----------------------------------------- GeoSDoub, as written in Java */

  const sq = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
  const dist = (p, q) => Math.sqrt(sq(p, q));

  /** ComputeAngle: the angle at a between b and c, by the law of cosines. */
  function angle(a, b, c) {
    const cos = (sq(a, b) + sq(a, c) - sq(b, c)) / (2 * dist(a, b) * dist(a, c));
    return Math.acos(cos);
  }

  /** FindOrientation: +1 when the signed area is positive, else -1. */
  function orientation(a, b, c) {
    const s = c.x * (a.y - b.y) + c.y * (b.x - a.x) + (a.x * b.y - b.x * a.y);
    return s > 0 ? 1 : -1;
  }

  /** Rotate: b about a through angle, with the turn direction `sign`. */
  function rotate(a, b, t, sign) {
    const co = Math.cos(t), si = Math.sin(t);
    return {
      x: a.x + co * (b.x - a.x) - sign * si * (b.y - a.y),
      y: a.y + sign * si * (b.x - a.x) + co * (b.y - a.y),
    };
  }

  /** Intersect(p1,p2,p3,p4): NaN when the lines are nearly parallel (|det| < 1). */
  function intersect(p1, p2, p3, p4) {
    const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
    const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** FindIncenter: the two internal bisectors at a and b, crossed. */
  function incenter(a, b, c) {
    const o = orientation(a, b, c);
    return intersect(a, rotate(a, b, angle(a, b, c) / 2, o),
      b, rotate(b, c, angle(b, c, a) / 2, o));
  }

  /** FindCircumcenter: two perpendicular bisectors, crossed. */
  function circumcenter(a, b, c) {
    const m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const m2 = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
    const e1 = { x: m1.x + (b.y - a.y), y: m1.y - (b.x - a.x) };
    const e2 = { x: m2.x + (c.y - b.y), y: m2.y - (c.x - b.x) };
    return intersect(m1, e1, m2, e2);
  }

  /** FindAngleBisector: where the bisector at a crosses the side bc. */
  function bisectorFoot(a, b, c) {
    const o = orientation(a, b, c);
    return intersect(a, rotate(a, b, angle(a, b, c) / 2, o), b, c);
  }

  /** FindAltitude: where the perpendicular from a crosses the side bc. */
  function altitudeFoot(a, b, c) {
    const e = { x: a.x + c.y - b.y, y: a.y - c.x + b.x };
    return intersect(a, e, b, c);
  }

  /** Orthocenter: two altitudes of triangle a, b, c, crossed. */
  function orthocenter(a, b, c) {
    const f1 = altitudeFoot(a, b, c), f2 = altitudeFoot(b, c, a);
    return intersect(a, f1, b, f2);
  }

  /* -------------------------------- MorleyConcCanvas, as written in Java */

  const copyPoint = (p) => ({ x: p.x, y: p.y });
  const clone = (s) => ({
    V: s.V.map(copyPoint),
    num: s.num, den: s.den,
    which1: s.which1, which2: s.which2,
    second: s.second, extend: s.extend, details: s.details, area: s.area,
  });

  /** FormIntersects: the two Morley triangles from the fraction den / num. */
  function formIntersects(V, num, den) {
    const A = angle(V[0], V[1], V[2]);
    const B = angle(V[1], V[2], V[0]);
    const C = angle(V[2], V[0], V[1]);
    const ratio = den / num;
    const o = orientation(V[0], V[1], V[2]);
    const build = (a, b, c, o1, o2) => {
      const r = [
        rotate(V[0], V[1], a, o1), rotate(V[0], V[2], a, -o1),
        rotate(V[1], V[2], b, o1), rotate(V[1], V[0], b, -o1),
        rotate(V[2], V[0], c, o1), rotate(V[2], V[1], c, -o1),
      ];
      return [
        intersect(V[1], r[2], V[2], r[5]),
        intersect(V[2], r[4], V[0], r[1]),
        intersect(V[0], r[0], V[1], r[3]),
      ];
    };
    return [
      build(A * ratio, B * ratio, C * ratio, o, -o),
      build((Math.PI - A) * ratio, (Math.PI - B) * ratio, (Math.PI - C) * ratio, -o, o),
    ];
  }

  /** The cached Morley triangles, as the applet's Morleys field holds them. */
  const morleys = (s) => formIntersects(s.V, s.num, s.den);

  /** Morley1(g, sign): UVW (sign +1) or U'V'W' (sign -1), from other rays. */
  function morley1(V, num, den, sign) {
    const A = angle(V[0], V[1], V[2]);
    const B = angle(V[1], V[2], V[0]);
    const C = angle(V[2], V[0], V[1]);
    const ratio = den / num;
    const pick = (t) => sign > 0 ? t * ratio : (Math.PI - t) * ratio;
    const a = pick(A), b = pick(B), c = pick(C);
    const o = sign * orientation(V[0], V[1], V[2]);
    const r = [
      rotate(V[0], V[1], a, o), rotate(V[0], V[2], a, -o),
      rotate(V[1], V[2], b, o), rotate(V[1], V[0], b, -o),
      rotate(V[2], V[0], c, o), rotate(V[2], V[1], c, -o),
    ];
    return [
      intersect(V[1], r[3], V[2], r[4]),
      intersect(V[2], r[5], V[0], r[0]),
      intersect(V[0], r[1], V[1], r[2]),
    ];
  }

  /** Opposite side of vertex i in triangle t: t[(i+1)%3] to t[(i+2)%3]. */
  const opposite = (t, i) => [t[(i + 1) % 3], t[(i + 2) % 3]];

  /** Bisec(g, first, second): bisectors of `first` crossed with sides of `second`. */
  function bis(first, second) {
    return [0, 1, 2].map((i) => {
      const f = bisectorFoot(first[i], first[(i + 1) % 3], first[(i + 2) % 3]);
      const s = opposite(second, i);
      return intersect(first[i], f, s[0], s[1]);
    });
  }

  /** Bisec1(g, first, second): bisectors at `first`'s vertices on `second`'s sides. */
  function bis1(first, second) {
    return [0, 1, 2].map((i) => {
      const s = opposite(second, i);
      return bisectorFoot(first[i], s[0], s[1]);
    });
  }

  /** Perp(g, first, second): feet of perpendiculars from first to second's sides. */
  function perp(first, second) {
    return [0, 1, 2].map((i) => {
      const s = opposite(second, i);
      return altitudeFoot(first[i], s[0], s[1]);
    });
  }

  /** Incenters(g, first, second): incentres of (A; second side) and cyclic. */
  function incenters(first, second) {
    return [0, 1, 2].map((i) => {
      const s = opposite(second, i);
      return incenter(first[i], s[0], s[1]);
    });
  }

  /** Incenters1(g, first, second): incentres of (second vertex; first side). */
  function incenters1(first, second) {
    return [0, 1, 2].map((i) => {
      const f = opposite(first, i);
      return incenter(second[i], f[0], f[1]);
    });
  }

  function circumcenters(first, second) {
    return [0, 1, 2].map((i) => {
      const s = opposite(second, i);
      return circumcenter(first[i], s[0], s[1]);
    });
  }

  function circumcenters1(first, second) {
    return [0, 1, 2].map((i) => {
      const f = opposite(first, i);
      return circumcenter(second[i], f[0], f[1]);
    });
  }

  function orthocenters(first, second) {
    return [0, 1, 2].map((i) => {
      const s = opposite(second, i);
      return orthocenter(first[i], s[0], s[1]);
    });
  }

  function orthocenters1(first, second) {
    return [0, 1, 2].map((i) => {
      const f = opposite(first, i);
      return orthocenter(second[i], f[0], f[1]);
    });
  }

  /**
   * GetTri(g, index), the exact tableswitch of MorleyConcCanvas. The switch's
   * default is the ABC branch, so an index outside 0..26 is ABC, not wrapped.
   */
  function triangle(s, index) {
    const n = Math.trunc(index);
    const V = s.V;
    if (!(n >= 0 && n <= 26)) return V.map(copyPoint);
    const M = morleys(s);
    const P = M[0], Q = M[1];
    switch (n) {
      case 0: return V.map(copyPoint);
      case 1: return P.map(copyPoint);
      case 2: return Q.map(copyPoint);
      case 3: return morley1(V, s.num, s.den, 1);
      case 4: return morley1(V, s.num, s.den, -1);
      case 5: return bis(V, P);
      case 6: return bis(P, V);
      case 7: return bis1(P, V);
      case 8: return perp(V, P);
      case 9: return perp(P, V);
      case 10: return bis(V, Q);
      case 11: return bis(Q, V);
      case 12: return bis1(Q, V);
      case 13: return perp(V, Q);
      case 14: return perp(Q, V);
      case 15: return incenters(V, P);
      case 16: return incenters1(V, P);
      case 17: return circumcenters(V, P);
      case 18: return circumcenters1(V, P);
      case 19: return incenters(V, Q);
      case 20: return incenters1(V, Q);
      case 21: return circumcenters(V, Q);
      case 22: return circumcenters1(V, Q);
      case 23: return orthocenters(V, P);
      case 24: return orthocenters1(V, P);
      case 25: return orthocenters(V, Q);
      default: return orthocenters1(V, Q); // 26
    }
  }

  /** The connector lines that ConnectTris draws between corresponding vertices. */
  function connectors(t1, t2) {
    return t1.map((p, i) => [p, t2[i]]);
  }

  /** Pairwise intersections of three connector lines, in ConnectTris's order. */
  function crossings(t1, t2) {
    const L = connectors(t1, t2);
    return [
      intersect(L[0][0], L[0][1], L[1][0], L[1][1]),
      intersect(L[1][0], L[1][1], L[2][0], L[2][1]),
      intersect(L[2][0], L[2][1], L[0][0], L[0][1]),
    ];
  }

  /** Heron's formula from PrintArea: area of the triangle of the three lines. */
  function area(t1, t2) {
    const c = crossings(t1, t2);
    const a = dist(c[0], c[1]), b = dist(c[1], c[2]), d = dist(c[2], c[0]);
    const s = (a + b + d) / 2;
    return Math.sqrt(s * (s - a) * (s - b) * (s - d));
  }

  /** A scale-free measure of how far the three connectors are from one point. */
  function concurrencyGap(t1, t2) {
    const c = crossings(t1, t2);
    const scale = Math.max(1, ...t1.concat(t2).map((p) => Math.hypot(p.x, p.y)));
    return (dist(c[0], c[1]) + dist(c[1], c[2]) + dist(c[2], c[0])) / scale;
  }

  /** Do the three joining lines meet? Exact concurrences are ~1e-13, near hits ~1e-8. */
  const isPerspective = (t1, t2) => concurrencyGap(t1, t2) < MEET;

  /** A triangle is equilateral when all three sides are the same length. */
  function isEquilateral(t, tol) {
    if (!t.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))) return false;
    const d = [dist(t[0], t[1]), dist(t[1], t[2]), dist(t[2], t[0])];
    const m = Math.max(...d);
    return m > 0 && Math.max(...d.map((x) => Math.abs(x - m))) <= (tol || 1e-8) * m;
  }

  /** The six trisector rays DrawMorleys draws for Morley triangle k (0 or 1). */
  function rays(s, k) {
    const M = morleys(s)[k], V = s.V, out = [];
    for (let i = 0; i < 3; i++) {
      out.push([M[i], V[(i + 1) % 3]]);
      out.push([M[i], V[(i + 2) % 3]]);
    }
    return out;
  }

  /** The three sides of a triangle, in order. */
  const sides = (t) => [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]];

  /** The interior angle at each vertex of a triangle, for the Details marks. */
  const angles = (t) => [0, 1, 2].map((i) => angle(t[i], t[(i + 1) % 3], t[(i + 2) % 3]));

  /* ----------------------------------------------------- state transitions */

  /** The applet's ResetAngles(), with integer division and the 400 by 250 board. */
  function start() {
    const r = Math.min(Math.floor(W / 3), Math.floor(H / 3));
    const cx = Math.floor(W / 2), cy = Math.floor(H / 2);
    const V = [-1, 0, 1].map((i) => {
      const t = 2.0943951023931953 * i;
      return { x: cx + r * Math.cos(t), y: cy + r * Math.sin(t) };
    });
    return { V: V, num: 3, den: 1, which1: 0, which2: 1,
      second: false, extend: false, details: false, area: false };
  }

  /** CTKNumberLim.Update/UpdateFast with incr 1: click left lowers, right raises. */
  function stepNumber(value, right, min, max) {
    return right ? (value < max ? value + 1 : value) : (value > min ? value - 1 : value);
  }

  /** CTKNumber.IsHit: the click is in the right half of the number's border. */
  function hitRight(x, borderX, borderWidth) {
    return x > borderX + Math.floor(borderWidth / 2);
  }

  const FLAGS = ["second", "extend", "details", "area"];

  /** The moves the page's buttons, dropdowns and clickable numbers allow. */
  function move(s, m) {
    const next = clone(s);
    if (m.type === "drag" && Number.isInteger(m.i) && m.i >= 0 && m.i < 3 &&
        Number.isFinite(m.x) && Number.isFinite(m.y)) {
      next.V[m.i] = { x: Math.max(6, Math.min(W - 6, m.x)), y: Math.max(6, Math.min(H - 6, m.y)) };
    } else if (m.type === "num") {
      next.num = stepNumber(s.num, m.right, NUM_MIN, NUM_MAX);
    } else if (m.type === "den") {
      next.den = stepNumber(s.den, m.right, DEN_MIN, DEN_MAX);
    } else if (m.type === "which1" && Number.isInteger(m.value) && m.value >= 0 && m.value < 27) {
      next.which1 = m.value;
    } else if (m.type === "which2" && Number.isInteger(m.value) && m.value >= 0 && m.value < 27) {
      next.which2 = m.value;
    } else if (m.type === "toggle" && FLAGS.includes(m.key)) {
      next[m.key] = !next[m.key];
    } else if (m.type === "reset") {
      return start();
    }
    return next;
  }

  /** The illustration has no win or loss; the UI marks it done once explored. */
  function result() { return null; }

  /** A spoken description of the current picture for #status. */
  function describe(s) {
    const t1 = triangle(s, s.which1), t2 = triangle(s, s.which2);
    const a = area(t1, t2);
    return `${NAMES[s.which1]} and ${NAMES[s.which2]} at ${s.den}/${s.num} of each angle: ` +
      (isPerspective(t1, t2) ? "the three joining lines meet in one point" : "the three joining lines do not meet in one point") +
      (Number.isFinite(a) ? `; the little triangle they cut out has area ${a.toFixed(2)}.` : "; the area is undefined.");
  }

  return {
    W: W, H: H, NAMES: NAMES, MEET: MEET,
    NUM_MIN: NUM_MIN, NUM_MAX: NUM_MAX, DEN_MIN: DEN_MIN, DEN_MAX: DEN_MAX,
    start: start, move: move, result: result, clone: clone,
    angle: angle, orientation: orientation, rotate: rotate, intersect: intersect,
    incenter: incenter, circumcenter: circumcenter, bisectorFoot: bisectorFoot,
    altitudeFoot: altitudeFoot, orthocenter: orthocenter,
    formIntersects: formIntersects, morleys: morleys, morley1: morley1,
    triangle: triangle, rays: rays, sides: sides, angles: angles,
    connectors: connectors, crossings: crossings, area: area,
    concurrencyGap: concurrencyGap, isPerspective: isPerspective,
    isEquilateral: isEquilateral, describe: describe, dist: dist,
    stepNumber: stepNumber, hitRight: hitRight,
  };
})();
