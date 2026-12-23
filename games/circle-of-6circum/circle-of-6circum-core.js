"use strict";

/*
 * Circle of six circumcenters.
 *
 * A triangle ABC is cut by its three medians into six small triangles, all
 * having the centroid G as a vertex. Each small triangle also has one vertex
 * of ABC and one midpoint of a side. The six circumcenters of those small
 * triangles always lie on one circle.
 *
 * The picture is kept in a one-parameter family. Let MA, MB, MC be the
 * points on the three medians with
 *
 *   Mk = G + u (G - Vk)          (V = A, B, C)
 *
 * The ordinary side midpoints are the case u = 1/2. Dragging any Mk changes
 * the common number u, and the other two Mk follow on their own medians, so
 * triangle MA MB MC stays homothetic to its starting position with centre G.
 * Dragging a vertex of ABC puts the Mk back at the side midpoints (u = 1/2).
 * G itself is never dragged: it is always the centroid of ABC.
 *
 * For each u except the degenerate cases named in geometry(), this file
 * computes the six circumcenters, the circle through them, the two triangles
 * formed by the stationary and the moving perpendicular bisectors (called
 * S and D below), the three isosceles trapezoids made from opposite sides of
 * the hexagon of circumcenters, and the two fixed pivot points found from
 * the six extra circles. The two triangles of circumcenters are stored in
 * the same order as the applet that this ports: PO[0..2] and QO[0..2], where
 *   PO = [cc(G,B,MC), cc(G,C,MA), cc(G,A,MB)]
 *   QO = [cc(G,C,MB), cc(G,A,MC), cc(G,B,MA)]
 * (cc = circumcenter). The hexagon visits them in the order
 * PO0, QO1, PO2, QO0, PO1, QO2.
 *
 * No DOM, no window: plain data in, plain data out.
 */
const CircleOf6circumCore = (() => {
  const VIEW = { width: 400, height: 300 };
  const START = {
    A: { x: 70, y: 235 },
    B: { x: 330, y: 235 },
    C: { x: 200, y: 55 },
  };
  const U_MIN = -1.5;
  const U_MAX = 2;
  const OPTION_NAMES = [
    "names", "circle", "hexagon", "bisectors", "triangles",
    "moreCircles", "diagonals", "symAxes", "circum", "homothety",
  ];
  const DEFAULT_OPTIONS = {
    names: false,
    circle: true,
    hexagon: false,
    bisectors: false,
    triangles: false,
    moreCircles: false,
    diagonals: false,
    symAxes: false,
    circum: false,
    homothety: false,
  };

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const centroid = (V) => ({
    x: (V[0].x + V[1].x + V[2].x) / 3,
    y: (V[0].y + V[1].y + V[2].y) / 3,
  });
  const avgDist = (c, pts) =>
    pts.reduce((s, p) => s + dist(c, p), 0) / pts.length;

  function clampToBoard(p) {
    return {
      x: clamp(p.x, 16, VIEW.width - 16),
      y: clamp(p.y, 16, VIEW.height - 16),
    };
  }

  /** Circumcenter of a non-collinear triple, or null when they are collinear. */
  function circumcenter(a, b, c) {
    const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
    if (!Number.isFinite(d) || Math.abs(d) < 1e-9) return null;
    const a2 = a.x * a.x + a.y * a.y;
    const b2 = b.x * b.x + b.y * b.y;
    const c2 = c.x * c.x + c.y * c.y;
    return {
      x: (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
      y: (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d,
    };
  }

  /** Intersection of line(a,b) with line(c,d), or null when parallel. */
  function lineIntersection(a, b, c, d) {
    const rx = b.x - a.x, ry = b.y - a.y;
    const sx = d.x - c.x, sy = d.y - c.y;
    const cross = rx * sy - ry * sx;
    if (!Number.isFinite(cross) || Math.abs(cross) < 1e-12) return null;
    const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / cross;
    return { x: a.x + rx * t, y: a.y + ry * t };
  }

  /** 0, 1 or 2 intersection points of two circles. */
  function circleIntersection(c1, r1, c2, r2) {
    const dx = c2.x - c1.x, dy = c2.y - c1.y;
    const d = Math.hypot(dx, dy);
    if (!d || d > r1 + r2 || d < Math.abs(r1 - r2)) return [];
    const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
    const base = { x: c1.x + (dx * a) / d, y: c1.y + (dy * a) / d };
    if (h < 1e-9) return [base];
    return [
      { x: base.x - (dy * h) / d, y: base.y + (dx * h) / d },
      { x: base.x + (dy * h) / d, y: base.y - (dx * h) / d },
    ];
  }

  /*
   * The applet's six-argument Intersect helper, transcribed literally: the
   * line through a in the direction (b.y - c.y, c.x - b.x) -- perpendicular
   * to bc -- meets the line through d perpendicular to ef.
   */
  function helperIntersect6(a, b, c, d, e, f) {
    const p1 = { x: a.x + b.y - c.y, y: a.y - b.x + c.x };
    const p2 = { x: d.x + e.y - f.y, y: d.y - e.x + f.x };
    return lineIntersection(a, p1, d, p2);
  }

  /** The applet's SelectUnique: the point of the first pair nearer to the second. */
  function selectUnique(first, second) {
    if (!first || first.length < 2 || !second || second.length < 2) return null;
    const m0 = Math.min(dist(first[0], second[0]), dist(first[0], second[1]));
    const m1 = Math.min(dist(first[1], second[0]), dist(first[1], second[1]));
    return m0 < m1 ? first[0] : first[1];
  }

  /** A point on the perpendicular bisector of pq, plus the bisector direction. */
  function perpBisector(p, q) {
    const m = midpoint(p, q);
    return [m, { x: m.x + (q.y - p.y), y: m.y - (q.x - p.x) }];
  }

  function bisectorTriangle(G, pts) {
    // Vertices opposite pts[0], pts[1], pts[2]: pairwise intersections of
    // the perpendicular bisectors of G-pts[1] & G-pts[2], and so on.
    const lines = pts.map((p) => perpBisector(G, p));
    return [
      lineIntersection(lines[1][0], lines[1][1], lines[2][0], lines[2][1]),
      lineIntersection(lines[2][0], lines[2][1], lines[0][0], lines[0][1]),
      lineIntersection(lines[0][0], lines[0][1], lines[1][0], lines[1][1]),
    ];
  }

  /** The symmedian (Lemoine) point of a triangle: opposite sides squared as weights. */
  function lemoinePoint(T) {
    if (!T || T.some((p) => !p)) return null;
    const w = [
      dist(T[1], T[2]) ** 2,
      dist(T[0], T[2]) ** 2,
      dist(T[0], T[1]) ** 2,
    ];
    const s = w[0] + w[1] + w[2];
    if (!s) return null;
    return {
      x: (w[0] * T[0].x + w[1] * T[1].x + w[2] * T[2].x) / s,
      y: (w[0] * T[0].y + w[1] * T[1].y + w[2] * T[2].y) / s,
    };
  }

  /** The two Brocard points of a triangle, as an unordered pair. */
  function brocardPoints(T) {
    if (!T || T.some((p) => !p)) return null;
    const a = dist(T[1], T[2]), b = dist(T[0], T[2]), c = dist(T[0], T[1]);
    if (!a || !b || !c) return null;
    const fromTrilinear = (t) => {
      const w = [a * t[0], b * t[1], c * t[2]];
      const s = w[0] + w[1] + w[2];
      return {
        x: (w[0] * T[0].x + w[1] * T[1].x + w[2] * T[2].x) / s,
        y: (w[0] * T[0].y + w[1] * T[1].y + w[2] * T[2].y) / s,
      };
    };
    return [
      fromTrilinear([c / b, a / c, b / a]),
      fromTrilinear([b / c, c / a, a / b]),
    ];
  }

  /** Circle through the first non-collinear triple among pts, or null. */
  function circleThroughPoints(pts) {
    const clean = pts.filter(Boolean);
    for (let i = 0; i < clean.length; i++) {
      for (let j = i + 1; j < clean.length; j++) {
        for (let k = j + 1; k < clean.length; k++) {
          const centre = circumcenter(clean[i], clean[j], clean[k]);
          if (centre) return { centre, radius: avgDist(centre, clean) };
        }
      }
    }
    return null;
  }

  /* One of the six extra circles: centre of abc where the fourth point is
   * the meeting point of the diagonals a-c and b-d (the applet's method). */
  function extraCircle(a, b, c, d) {
    const meet = lineIntersection(a, c, b, d);
    if (!meet) return null;
    const centre = circumcenter(a, b, meet);
    if (!centre) return null;
    return { centre, radius: avgDist(centre, [a, b, meet]), meet };
  }

  function start(options) {
    const o = options || {};
    const state = {
      A: { x: START.A.x, y: START.A.y },
      B: { x: START.B.x, y: START.B.y },
      C: { x: START.C.x, y: START.C.y },
      u: 0.5,
      pair: 0,
      options: Object.assign({}, DEFAULT_OPTIONS),
    };
    if (o && Number.isFinite(o.u)) state.u = clamp(o.u, U_MIN, U_MAX);
    if (o && Number.isFinite(o.pair)) state.pair = ((Math.round(o.pair) % 4) + 4) % 4;
    if (o && ["A", "B", "C"].every((n) => o[n] && Number.isFinite(o[n].x) && Number.isFinite(o[n].y))) {
      state.A = clampToBoard(o.A);
      state.B = clampToBoard(o.B);
      state.C = clampToBoard(o.C);
    }
    if (o && o.options) {
      for (const name of OPTION_NAMES) {
        if (typeof o.options[name] === "boolean") state.options[name] = o.options[name];
      }
    }
    return state;
  }

  /** Everything derived from a state: the full picture in plain data. */
  function geometry(state) {
    const V = [state.A, state.B, state.C];
    const G = centroid(V);
    const u = state.u;
    const sideMid = [
      midpoint(V[1], V[2]),
      midpoint(V[0], V[2]),
      midpoint(V[0], V[1]),
    ];
    const M = V.map((v) => ({
      x: G.x + u * (G.x - v.x),
      y: G.y + u * (G.y - v.y),
    }));
    const twiceArea = Math.abs(
      (V[1].x - V[0].x) * (V[2].y - V[0].y) - (V[1].y - V[0].y) * (V[2].x - V[0].x));

    const PO = [
      circumcenter(G, V[1], M[2]),
      circumcenter(G, V[2], M[0]),
      circumcenter(G, V[0], M[1]),
    ];
    const QO = [
      circumcenter(G, V[2], M[1]),
      circumcenter(G, V[0], M[2]),
      circumcenter(G, V[1], M[0]),
    ];
    const six = PO.concat(QO);
    const hexagon = [PO[0], QO[1], PO[2], QO[0], PO[1], QO[2]];

    const osPO = (PO.every(Boolean)) ? circumcenter(PO[0], PO[1], PO[2]) : null;
    const odQO = (QO.every(Boolean)) ? circumcenter(QO[0], QO[1], QO[2]) : null;
    const sixCircle = circleThroughPoints(six);

    const S = bisectorTriangle(G, V);
    const D = bisectorTriangle(G, M);
    const oS = S.every(Boolean) ? circumcenter(S[0], S[1], S[2]) : null;
    const oD = D.every(Boolean) ? circumcenter(D[0], D[1], D[2]) : null;

    // The applet's bisector intersections, in its own order.
    const sP = PO.every(Boolean) ? [
      helperIntersect6(PO[0], V[1], M[1], PO[1], V[2], M[2]),
      helperIntersect6(PO[1], V[2], M[2], PO[2], V[0], M[0]),
      helperIntersect6(PO[2], V[0], M[0], PO[0], V[1], M[1]),
    ] : [null, null, null];
    const sQ = QO.every(Boolean) ? [
      helperIntersect6(QO[0], V[1], M[1], QO[1], V[2], M[2]),
      helperIntersect6(QO[1], V[2], M[2], QO[2], V[0], M[0]),
      helperIntersect6(QO[2], V[0], M[0], QO[0], V[1], M[1]),
    ] : [null, null, null];
    const oSbis = sP.every(Boolean) ? circumcenter(sP[0], sP[1], sP[2]) : null;
    let oDbis = null;
    if (sQ.every(Boolean)) {
      const avg = (dist(sQ[0], sQ[1]) + dist(sQ[1], sQ[2]) + dist(sQ[2], sQ[0])) / 3;
      // The applet's own fallback when the moving triangle is tiny.
      oDbis = avg < 3 ? osPO : circumcenter(sQ[0], sQ[1], sQ[2]);
    }

    // Six lines through pairs of circumcenters: three stationary bisector
    // sides of S and three moving sides of D, two points on each.
    const bisectorLines = PO.every(Boolean) && QO.every(Boolean) ? [
      { a: PO[2], b: QO[1], kind: "S", name: "AG" },
      { a: PO[0], b: QO[2], kind: "S", name: "BG" },
      { a: PO[1], b: QO[0], kind: "S", name: "CG" },
      { a: PO[1], b: QO[2], kind: "D", name: "GMA" },
      { a: PO[2], b: QO[0], kind: "D", name: "GMB" },
      { a: PO[0], b: QO[1], kind: "D", name: "GMC" },
    ] : [];

    const trapezoids = PO.every(Boolean) && QO.every(Boolean) ? [
      [PO[0], QO[1], QO[0], PO[1]],
      [QO[1], PO[2], PO[1], QO[2]],
      [PO[2], QO[0], QO[2], PO[0]],
    ] : [];

    const circ = PO.every(Boolean) && QO.every(Boolean) ? [
      extraCircle(PO[0], PO[1], QO[2], QO[0]),
      extraCircle(PO[1], PO[2], QO[0], QO[1]),
      extraCircle(PO[2], PO[0], QO[1], QO[2]),
      extraCircle(QO[0], QO[1], PO[1], PO[2]),
      extraCircle(QO[1], QO[2], PO[2], PO[0]),
      extraCircle(QO[2], QO[0], PO[0], PO[1]),
    ] : [];
    let pivotP = null;
    let pivotQ = null;
    if (circ.length === 6 && circ.every(Boolean)) {
      pivotP = selectUnique(
        circleIntersection(circ[2].centre, circ[2].radius, circ[1].centre, circ[1].radius),
        circleIntersection(circ[2].centre, circ[2].radius, circ[0].centre, circ[0].radius));
      pivotQ = selectUnique(
        circleIntersection(circ[4].centre, circ[4].radius, circ[5].centre, circ[5].radius),
        circleIntersection(circ[4].centre, circ[4].radius, circ[3].centre, circ[3].radius));
    }

    const exceptional = Math.abs(dist(M[0], G) - dist(V[0], G)) < 1;
    const valid = twiceArea > 1e-6 && six.every(Boolean) && sixCircle !== null;

    return {
      valid, V, G, M, sideMid, u,
      PO, QO, six, hexagon,
      osPO, odQO,
      rPO: osPO ? avgDist(osPO, PO) : null,
      rQO: odQO ? avgDist(odQO, QO) : null,
      sixCircle, S, D, oS, oD,
      sP, sQ, oSbis, oDbis,
      bisectorLines, trapezoids, extraCircles: circ,
      pivotP, pivotQ, exceptional,
    };
  }

  function moveVertex(state, name, point) {
    if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return state;
    if (name !== "A" && name !== "B" && name !== "C") return state;
    const next = Object.assign({}, state, { options: Object.assign({}, state.options) });
    next[name] = clampToBoard(point);
    next.u = 0.5; // moving a vertex puts the M points back at the side midpoints
    return next;
  }

  function moveM(state, which, point) {
    if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return state;
    const idx = { MA: 0, MB: 1, MC: 2, "0": 0, "1": 1, "2": 2 }[String(which)];
    if (idx === undefined) return state;
    const V = [state.A, state.B, state.C];
    const G = centroid(V);
    const vx = V[idx].x - G.x, vy = V[idx].y - G.y;
    const len2 = vx * vx + vy * vy;
    if (!len2) return state;
    // Mk = G - u (Vk - G), so u is minus the signed projection along the median.
    const u = -((point.x - G.x) * vx + (point.y - G.y) * vy) / len2;
    return Object.assign({}, state, {
      u: clamp(u, U_MIN, U_MAX),
      options: Object.assign({}, state.options),
    });
  }

  function setU(state, u) {
    if (!Number.isFinite(u)) return state;
    return Object.assign({}, state, {
      u: clamp(u, U_MIN, U_MAX),
      options: Object.assign({}, state.options),
    });
  }

  function cyclePair(state) {
    return Object.assign({}, state, {
      pair: ((state.pair + 1) % 4 + 4) % 4,
      options: Object.assign({}, state.options),
    });
  }

  function setOption(state, name, value) {
    if (OPTION_NAMES.indexOf(name) < 0) return state;
    const options = Object.assign({}, state.options);
    options[name] = Boolean(value);
    if (name === "bisectors" && !options[name]) {
      options.circum = false;
      options.homothety = false;
    }
    if ((name === "circum" || name === "homothety") && options[name]) {
      options.bisectors = true;
    }
    return Object.assign({}, state, { options });
  }

  /** A demo: nothing is won or lost. */
  function result() {
    return null;
  }

  return {
    VIEW, START, U_MIN, U_MAX, OPTION_NAMES, DEFAULT_OPTIONS,
    start, geometry, result,
    moveVertex, moveM, setU, cyclePair, setOption, clampToBoard,
    circumcenter, lineIntersection, circleIntersection,
    centroid, midpoint, dist, avgDist,
    helperIntersect6, selectUnique,
    lemoinePoint, brocardPoints, circleThroughPoints,
  };
})();
