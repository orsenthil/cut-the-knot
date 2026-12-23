"use strict";

/*
 * Poncelet 3E — the geometry behind Alexander Bogomolny's Java applet
 * Poncelet3E (cut-the-knot.org/Curriculum/Geometry/Poncelet3E.shtml; the live
 * page still embeds the applet in two places).
 *
 * A circle O(R) holds a triangle ABC. A second circle I(r) is an excircle of
 * that triangle: the two circles satisfy d² = R² + 2Rr, the same relation the
 * page writes as 1/(d−R) − 1/(d+R) = 1/r. Drag A round the big circle and the
 * two tangents from A to the excircle meet O(R) again at B and C. The feet of
 * I on BC, CA, AB are the extouch points K, L, M. Their circumcentre is I,
 * their centroid G and their orthocentre H all stay put as A moves.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * Positions are plain data so the page and the tutor can share them. The
 * arithmetic follows the applet's own classes: GeoSDoub.Intersect for lines,
 * the axis-switched circle intersections, GeoSDoub.NearestPoint and the
 * try/catch around ComputeTangents that leaves the old B and C in place.
 */

const Poncelet3ECore = (() => {
  // init() uses min(canvas width, canvas height)/4 for R and puts O at
  // (width/2 - 100, height/2). The page embeds the applet at 500 by 450, so
  // R = 112 and O = (150, 225). The scrollbar starts at 200 with maximum
  // 360, but Compute() resets its maximum to (int)(2.5 * R) = 280.
  const WIDTH = 500;
  const HEIGHT = 450;
  const O = { x: 150, y: 225 };
  const R = 112;
  const D_MIN = 5;
  const D_START = 200;
  const D_BAR_MAX = 360;
  const D_MAX = 280;                 // (int)(2.5 * R)
  // Math.random() * PI / 3 + PI puts the first A in the lower-left quadrant.
  // A representative angle of that range keeps the opening picture stable.
  const ANGLE_START = Math.PI + Math.PI / 6;
  const FLAGS = ["names", "altitudes", "medians"];
  const PARALLEL_EPS = 1;            // GeoSDoub.Intersect
  const POINT_EPS = 0.1;             // GeoSDoub.NearestPoint

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const sqDist = (p, q) => {
    const dx = p.x - q.x, dy = p.y - q.y;
    return dx * dx + dy * dy;
  };
  const dist = (p, q) => Math.sqrt(sqDist(p, q));
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const pointOnCircle = (c, r, a) => ({ x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) });

  function barycenter(p, q, r) {
    return { x: (p.x + q.x + r.x) / 3, y: (p.y + q.y + r.y) / 3 };
  }
  function midpoint(p, q) {
    return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  }

  /** GeoSDoub.NearestPoint(p,a,b): foot of the perpendicular, with its 0.1 cut-off. */
  function nearestPoint(p, a, b) {
    if (sqDist(a, p) < POINT_EPS) return { x: p.x, y: p.y };
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /** GeoSDoub.Intersect(a,b,c,d), including its |det| < 1 parallel test. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    const numeratorX = b1 * c2 - b2 * c1;
    const numeratorY = c1 * a2 - c2 * a1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: numeratorX / det, y: numeratorY / det };
  }

  /* The Java Intersect(line,circle) switches axes: |dy| > 1 solves for y
   * (IntersectX), else |dx| > 1 solves for x (IntersectY), else null. */
  function intersectLineCircle(a, b, circle) {
    if (Math.abs(a.y - b.y) > 1) {
      const m = (a.x - b.x) / (a.y - b.y);
      const c = b.x - m * b.y;
      const off = c - circle.x;
      const A = m * m + 1;
      const B = m * off - circle.y;
      const C = circle.y * circle.y + off * off - circle.r * circle.r;
      const disc = B * B - A * C;
      if (!(disc >= 0)) return null;
      const root = Math.sqrt(disc);
      const y1 = (-B + root) / A, y2 = (-B - root) / A;
      return [{ x: m * y1 + c, y: y1 }, { x: m * y2 + c, y: y2 }];
    }
    if (Math.abs(a.x - b.x) > 1) {
      const m = (a.y - b.y) / (a.x - b.x);
      const c = b.y - m * b.x;
      const off = c - circle.y;
      const A = m * m + 1;
      const B = m * off - circle.x;
      const C = circle.x * circle.x + off * off - circle.r * circle.r;
      const disc = B * B - A * C;
      if (!(disc >= 0)) return null;
      const root = Math.sqrt(disc);
      const x1 = (-B + root) / A, x2 = (-B - root) / A;
      return [{ x: x1, y: m * x1 + c }, { x: x2, y: m * x2 + c }];
    }
    return null;
  }

  /** GeoSDoub.Intersect(circle,circle): same axis switch and the same near-centre quirk. */
  function intersectCircles(c1, c2) {
    if (Math.abs(c1.x - c2.x) > 1) {
      const k = -(c1.y - c2.y) / (c1.x - c2.x);
      const b = (c1.x * c1.x - c2.x * c2.x + c1.y * c1.y - c2.y * c2.y
        - c1.r * c1.r + c2.r * c2.r) / (2 * (c1.x - c2.x));
      const off = b - c1.x;
      const A = k * k + 1;
      const B = k * off - c1.y;
      const C = off * off + c1.y * c1.y - c1.r * c1.r;
      const disc = B * B - A * C;
      if (!(disc >= 0)) return null;
      const root = Math.sqrt(disc);
      const y1 = (-B + root) / A, y2 = (-B - root) / A;
      return [{ x: k * y1 + b, y: y1 }, { x: k * y2 + b, y: y2 }];
    }
    if (Math.abs(c1.y - c2.y) > 1) {
      const k = -(c1.x - c2.x) / (c1.y - c2.y);
      const b = (c1.y * c1.y - c2.y * c2.y + c1.x * c1.x - c2.x * c2.x
        - c1.r * c1.r + c2.r * c2.r) / (2 * (c1.y - c2.y));
      const off = b - c1.y;
      const A = k * k + 1;
      const B = k * off - c1.x;
      const C = off * off + c1.x * c1.x - c1.r * c1.r;
      const disc = B * B - A * C;
      if (!(disc >= 0)) return null;
      const root = Math.sqrt(disc);
      const x1 = (-B + root) / A, x2 = (-B - root) / A;
      return [{ x: x1, y: k * x1 + b }, { x: x2, y: k * x2 + b }];
    }
    // Bytecode returns two copies of the first circle's centre here.
    return [{ x: c1.x, y: c1.y }, { x: c1.x, y: c1.y }];
  }

  /** Other(points, A): take the second intersection unless the first is A. */
  function other(points, a) {
    if (!points || !points.length) return null;
    if (!points[1] || dist(points[0], a) >= 1) return points[0];
    return points[1];
  }

  /** ComputeTangents(): the two tangents from A to I, then their second cuts of O. */
  function computeTangents(A, small) {
    const tangentR = Math.sqrt(sqDist(A, small) - small.r * small.r);
    if (!Number.isFinite(tangentR)) return null;
    const helper = { x: A.x, y: A.y, r: tangentR };
    const touches = intersectCircles(helper, small);
    if (!touches || !touches[0] || !touches[1]) return null;
    const big = { x: O.x, y: O.y, r: R };
    const first = other(intersectLineCircle(A, touches[0], big), A);
    const second = other(intersectLineCircle(A, touches[1], big), A);
    if (!first || !second) return null;
    return { B: first, C: second, touches };
  }

  function clampDistance(value) {
    if (!Number.isFinite(value)) return D_START;
    return Math.max(D_MIN, Math.min(D_MAX, Math.round(value)));
  }

  /**
   * Rebuild the whole figure from the three inputs (A's angle, the distance d
   * between the circle centres, the three display flags) and the old figure.
   * `old` matters: a failed tangent computation is swallowed by the applet and
   * leaves its last good B and C on screen.
   */
  function rebuild(input, old) {
    const d = clampDistance(input.d);
    const angle = Number.isFinite(input.angle) ? input.angle : ANGLE_START;
    const flags = {};
    for (const name of FLAGS) flags[name] = !!(input.flags && input.flags[name]);
    const A = pointOnCircle(O, R, angle);
    const r = Math.abs((d * d - R * R) / (2 * R));
    const small = { x: O.x + d, y: O.y, r };
    const big = { x: O.x, y: O.y, r: R };

    // Compute(): r <= 1 returns before anything is rebuilt.
    if (r <= 1) {
      return {
        d, angle, flags, A, r, small, big, tiny: true, noDraw: true,
        B: old && old.B ? { ...old.B } : { ...A },
        C: old && old.C ? { ...old.C } : { ...A },
        K: old && old.K ? { ...old.K } : { ...A },
        L: old && old.L ? { ...old.L } : { ...A },
        M: old && old.M ? { ...old.M } : { ...A },
        G: old && old.G ? { ...old.G } : { ...A },
        H: old && old.H ? { ...old.H } : { ...A },
        Hk: old && old.Hk ? { ...old.Hk } : { ...A },
        Hl: old && old.Hl ? { ...old.Hl } : { ...A },
        Hm: old && old.Hm ? { ...old.Hm } : { ...A },
        Mk: old && old.Mk ? { ...old.Mk } : { ...A },
        Ml: old && old.Ml ? { ...old.Ml } : { ...A },
        Mm: old && old.Mm ? { ...old.Mm } : { ...A },
      };
    }

    // NoDraw is set when A lies inside the excircle; ComputeTangents is then
    // skipped, so B and C stay where the last good computation left them.
    let noDraw = dist(A, small) < small.r;
    const previous = old || {};
    let B = previous.B ? { ...previous.B } : { ...A };
    let C = previous.C ? { ...previous.C } : { ...A };
    let touches = previous.touches || null;
    if (!noDraw) {
      const tangent = computeTangents(A, small);
      if (tangent) {
        B = tangent.B;
        C = tangent.C;
        touches = tangent.touches;
      } else {
        // The Java catches the failed tangent computation and redraws the old
        // B and C; there is no new triangle to show.
        noDraw = true;
      }
    }

    const K = nearestPoint(small, B, C);
    const L = nearestPoint(small, C, A);
    const M = nearestPoint(small, A, B);
    const Hk = nearestPoint(K, L, M);
    const Hl = nearestPoint(L, M, K);
    const Hm = nearestPoint(M, K, L);
    const alt1 = intersect(K, Hk, L, Hl);
    const alt2 = intersect(L, Hl, M, Hm);
    const alt3 = intersect(M, Hm, K, Hk);
    // The applet averages the three altitude crossings; it keeps the previous
    // H if any of them came back with NaN coordinates.
    const H = [alt1, alt2, alt3].every((p) => finite(p))
      ? barycenter(alt1, alt2, alt3)
      : (previous.H ? { ...previous.H } : null);
    const G = barycenter(K, L, M);

    return {
      d, angle, flags, A, r, small, big, touches, noDraw, tiny: false,
      B, C, K, L, M, G, H,
      Hk, Hl, Hm,
      Mk: midpoint(L, M), Ml: midpoint(M, K), Mm: midpoint(K, L),
    };
  }

  /** A fresh position. Options are plain data; unknown keys are ignored. */
  function start(options) {
    const o = options || {};
    const input = {
      d: Number.isFinite(o.d) ? o.d : D_START,
      angle: Number.isFinite(o.angle) ? o.angle : ANGLE_START,
      flags: {
        names: !!(o.flags && o.flags.names),
        altitudes: !!(o.flags && o.flags.altitudes),
        medians: !!(o.flags && o.flags.medians),
      },
    };
    return { ...rebuild(input, null), moves: 0, explored: false };
  }

  function legalMoves(state) {
    return [
      { type: "angle", delta: Math.PI / 36 },
      { type: "angle", delta: -Math.PI / 36 },
      { type: "point", point: (state && state.A) || pointOnCircle(O, R, ANGLE_START) },
      ...FLAGS.map((name) => ({ type: "flag", name, value: !(state && state.flags && state.flags[name]) })),
      { type: "distance", value: D_MIN },
      { type: "distance", value: D_START },
      { type: "distance", value: D_MAX },
      { type: "newTriangle", angle: ANGLE_START },
      { type: "reset" },
    ];
  }

  /** Apply one move; return a new position, or null if the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    let input = { d: state.d, angle: state.angle, flags: { ...state.flags } };
    if (m.type === "angle") {
      if (!Number.isFinite(m.delta)) return null;
      input.angle = state.angle + m.delta;
    } else if (m.type === "point") {
      const p = m.point;
      if (!finite(p) || sqDist(p, O) < 1e-9) return null;
      // RestrictToCircle: the dragged point is projected onto O(R).
      input.angle = Math.atan2(p.y - O.y, p.x - O.x);
    } else if (m.type === "distance") {
      if (!Number.isFinite(m.value)) return null;
      input.d = clampDistance(m.value);
    } else if (m.type === "flag") {
      if (!FLAGS.includes(m.name)) return null;
      input.flags[m.name] = !!m.value;
    } else if (m.type === "newTriangle") {
      // init() picks Math.random() * PI / 3 + PI; the button repeats that.
      input.angle = Number.isFinite(m.angle) ? m.angle : Math.PI + Math.random() * Math.PI / 3;
    } else if (m.type === "reset") {
      // The applet has no reset; this button restores its opening picture.
      input = { d: D_START, angle: ANGLE_START, flags: { names: false, altitudes: false, medians: false } };
    } else {
      return null;
    }
    return { ...rebuild(input, state), moves: (state.moves || 0) + 1, explored: true };
  }

  /** An illustration has nothing to win: it counts as explored after one change. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /** The page's formula as written: 1/(d−R) − 1/(d+R) should equal 1/r. */
  function pageFormula(d, r) {
    return 1 / (d - R) - 1 / (d + R) - 1 / r;
  }

  /**
   * Measurements independent of the drawing code, used to test the page's
   * claims: are K, L, M really on I(r), are the sides tangent, are G, H, I
   * fixed, and does H = 3G − 2I hold?
   */
  function residuals(state) {
    const s = state && state.H ? state : rebuild(state, null);
    const I = s.small;
    const touchError = Math.max(...[s.K, s.L, s.M].map((p) => Math.abs(dist(p, I) - I.r)));
    const distances = [
      Math.abs(dist(I, nearestPoint(I, s.B, s.C)) - I.r),
      Math.abs(dist(I, nearestPoint(I, s.C, s.A)) - I.r),
      Math.abs(dist(I, nearestPoint(I, s.A, s.B)) - I.r),
    ];
    const eulerError = dist(s.H, sub(mul(s.G, 3), mul(I, 2)));
    const collinearity = Math.abs(
      (s.G.x - I.x) * (s.H.y - I.y) - (s.G.y - I.y) * (s.H.x - I.x),
    ) / Math.max(1, I.r);
    return {
      touchError, sideError: Math.max(...distances), eulerError, collinearity,
      ninePoint: midpoint(I, s.H),
      circumradius: R,
    };
  }

  return {
    WIDTH, HEIGHT, O, R, D_MIN, D_START, D_BAR_MAX, D_MAX, ANGLE_START,
    FLAGS, PARALLEL_EPS, POINT_EPS,
    start, legalMoves, move, result, rebuild, residuals, pageFormula,
    barycenter, midpoint, add, sub, mul, dot, sqDist, dist, finite,
    pointOnCircle, clampDistance, nearestPoint, intersect, intersectLineCircle,
    intersectCircles, computeTangents, other,
  };
})();
