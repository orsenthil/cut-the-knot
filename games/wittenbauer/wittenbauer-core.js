"use strict";

/*
 * Wittenbauer — one setting shared by the points that divide the sides
 * of a quadrilateral ABCD.
 *
 * Every side carries two marked points, each a fraction T of the way
 * along the side from one end and 1-T from the other, so the pair of
 * marked points next to any corner sits exactly T of each neighbouring
 * side away from that corner.  Joining the pair next to A gives a line
 * in the direction T*(B-D), and the line next to C gives the same
 * direction, so those two lines are parallel to the diagonal BD.  The
 * lines next to B and D are likewise parallel to AC.  Four such lines
 * therefore enclose a parallelogram (when the diagonals are not
 * parallel) whose centre moves as T changes.  It meets the
 * quadrilateral's balance point — the crossing of the lines joining
 * the centroids of opposite triangles, MN and PQ — exactly when the
 * marked points are at the thirds of the sides, T = 1/3.  In general
 * centre(T) = G + (6T - 2)(M - G), where G is that balance point and
 * M = (A + B + C + D)/4 is the corner mean the centre reaches at
 * T = 1/2 (the Varignon setting); the centre is therefore the same
 * for every T precisely when G already equals M, as it does for a
 * parallelogram.  For a simple quadrilateral G is the ordinary
 * centre of gravity of the lamina; for a crossed quadrilateral the
 * same point is the signed-area centroid, which is not the balance
 * point of the two lobes.
 *
 * This file is the geometry and nothing else: no document, no window,
 * no storage.  It defines one global, WittenbauerCore, so the page loads
 * it with a plain <script> and porting/check-wittenbauer.mjs loads it
 * in Node.  Positions are plain data in the SVG viewBox units.
 */
const WittenbauerCore = (() => {
  const VIEW = { x: 0, y: 0, width: 400, height: 300 };
  const PAD = 14;

  /* The starting setting, the thirds, and the finishing tolerance:
     a setting counts as finished when it is within 0.01 of 1/3. */
  const START_T = 0.22;
  const THIRD = 1 / 3;
  const FINISH_TOL = 0.01;

  const point = (x, y) => ({ x, y });
  const add = (p, q) => point(p.x + q.x, p.y + q.y);
  const sub = (p, q) => point(p.x - q.x, p.y - q.y);
  const mul = (p, k) => point(p.x * k, p.y * k);
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => point((p.x + q.x) / 2, (p.y + q.y) / 2);
  const centroid3 = (p, q, r) => point((p.x + q.x + r.x) / 3, (p.y + q.y + r.y) / 3);

  /* A point a fraction f of the way from p to q. */
  const along = (p, q, f) => point(p.x + (q.x - p.x) * f, p.y + (q.y - p.y) * f);

  /** Keep a corner inside the board, with room for its label and handle. */
  function clamp(p) {
    return point(
      Math.max(VIEW.x + PAD, Math.min(VIEW.x + VIEW.width - PAD, p.x)),
      Math.max(VIEW.y + PAD, Math.min(VIEW.y + VIEW.height - PAD, p.y)),
    );
  }

  const finitePoint = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp01 = (v) => Math.max(0, Math.min(1, v));

  /** Signed shoelace area of a polygon given as a list of points. */
  function signedAreaOf(pts) {
    let s = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const q = pts[(i + 1) % pts.length];
      s += p.x * q.y - q.x * p.y;
    }
    return s / 2;
  }

  function orient(a, b, c) {
    return cross(sub(b, a), sub(c, a));
  }

  /** Do open segments p-r and q-s cross at an interior point of both? */
  function properCross(p, r, q, s) {
    const d1 = orient(q, s, p);
    const d2 = orient(q, s, r);
    const d3 = orient(p, r, q);
    const d4 = orient(p, r, s);
    return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0))
      && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
  }

  /**
   * "convex", "concave", "crossed" or "degenerate" for corners A, B, C, D
   * taken in that order.
   */
  function classify(a, b, c, d) {
    const cs = [a, b, c, d];
    if (!cs.every(finitePoint)) return "degenerate";
    for (let i = 0; i < 4; i++) {
      if (dist(cs[i], cs[(i + 1) % 4]) < 1e-12) return "degenerate";
    }
    if (dist(a, c) < 1e-12 || dist(b, d) < 1e-12) return "degenerate";
    if (properCross(a, b, c, d) || properCross(b, c, d, a)) return "crossed";
    if (Math.abs(signedAreaOf(cs)) < 1e-12) return "degenerate";
    const turns = [
      orient(a, b, c), orient(b, c, d), orient(c, d, a), orient(d, a, b),
    ];
    const pos = turns.every((t) => t > 1e-12);
    const neg = turns.every((t) => t < -1e-12);
    if (pos || neg) return "convex";
    if (turns.some((t) => Math.abs(t) <= 1e-12)) return "degenerate";
    return "concave";
  }

  /*
   * The eight marked points for a setting T.
   *
   * On side AB the point near A is a fraction T from A (ABB) and the
   * point near B is a fraction T from B (ABA); likewise on BC (BCB
   * near B, BCC near C), on CD (CDD near C, CDC near D) and on DA
   * (DAD near D, DAA near A).  Written as fractions from the first
   * end of each directed side A->B->C->D->A: T and 1-T on every side.
   * Any real T is accepted here so the geometry can describe settings
   * outside [0, 1] as well; dragging a marked point clamps to [0, 1].
   */
  function divisionPoints(a, b, c, d, t) {
    return {
      ABB: along(a, b, t),
      ABA: along(a, b, 1 - t),
      BCB: along(b, c, t),
      BCC: along(b, c, 1 - t),
      CDD: along(c, d, t),
      CDC: along(c, d, 1 - t),
      DAD: along(d, a, t),
      DAA: along(d, a, 1 - t),
    };
  }

  const DIV_KEYS = ["ABB", "DAA", "ABA", "BCB", "BCC", "CDD", "CDC", "DAD"];

  /* Which side a marked point slides on (0=AB, 1=BC, 2=CD, 3=DA) and
     how its fraction along that side turns into T: for a point a
     fraction f from the side's first end, T = f when the point is the
     one near that first end, and T = 1 - f for its partner. */
  const DIV_INFO = {
    ABB: { side: 0, invert: false },
    ABA: { side: 0, invert: true },
    BCB: { side: 1, invert: false },
    BCC: { side: 1, invert: true },
    CDD: { side: 2, invert: false },
    CDC: { side: 2, invert: true },
    DAD: { side: 3, invert: false },
    DAA: { side: 3, invert: true },
  };

  /** Fraction of the way from p to q at which r projects onto line pq. */
  function fractionAlong(p, q, r) {
    const dx = q.x - p.x, dy = q.y - p.y;
    const len2 = dx * dx + dy * dy;
    if (!len2) return null;
    return ((r.x - p.x) * dx + (r.y - p.y) * dy) / len2;
  }

  /** Intersection of line(a,b) with line(c,d), or null when parallel. */
  function lineIntersection(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c);
    const den = cross(r, s);
    const scale = Math.hypot(r.x, r.y) * Math.hypot(s.x, s.y);
    if (!scale || Math.abs(den) <= 1e-12 * scale) return null;
    const t = cross(sub(c, a), s) / den;
    return point(a.x + r.x * t, a.y + r.y * t);
  }

  /**
   * Centroid of a quadrilateral lamina by the signed shoelace formula,
   * or null when the signed area is (nearly) zero — which is exactly
   * when the diagonals are parallel.  For a simple quadrilateral this
   * is the ordinary centre of gravity; for a crossed one it is the
   * signed-area centroid (one lobe counted negatively).
   */
  function polygonCentroid(pts, scale) {
    const sc = scale || Math.max(1, ...pts.map((p) => Math.hypot(p.x, p.y)));
    let a2 = 0, cx = 0, cy = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      const cr = p.x * q.y - q.x * p.y;
      a2 += cr;
      cx += (p.x + q.x) * cr;
      cy += (p.y + q.y) * cr;
    }
    if (Math.abs(a2) <= 1e-12 * sc * sc) return null;
    return point(cx / (3 * a2), cy / (3 * a2));
  }

  function finished(t) {
    return Number.isFinite(t) && Math.abs(t - THIRD) < FINISH_TOL;
  }

  /**
   * Everything drawn from the four corners and the setting t: the
   * marked points, the four lines through the pairs next to each
   * corner, the parallelogram X-Y-Z-W they enclose and its centre,
   * the four triangle centroids M, N, P, Q with the lines MN and PQ
   * and their crossing, the lamina centroid, and the medians of
   * triangles ABC and ADC.  Returns null only for a missing or
   * non-finite corner or setting.
   *
   * Drawing guards kept from the original picture: the inner figure
   * is not drawn at all when the two marked points next to A are
   * closer than one board unit; the four full lines are drawn when
   * T > 1/2; and the side lines are extended when T lies outside
   * [0, 1].  The medians are shown once the setting counts as
   * finished (within 0.01 of a third).
   */
  function compute(a, b, c, d, t) {
    const cs = [a, b, c, d];
    if (!cs.every(finitePoint) || !Number.isFinite(t)) return null;

    const scale = Math.max(1, dist(a, b), dist(b, c), dist(c, d), dist(d, a),
      dist(a, c), dist(b, d));
    const tol = 1e-9 * scale;

    const div = divisionPoints(a, b, c, d, t);

    /* The four lines, through the marked pairs next to A, B, C, D. */
    const lineAtA = [div.ABB, div.DAA];
    const lineAtB = [div.ABA, div.BCB];
    const lineAtC = [div.BCC, div.CDD];
    const lineAtD = [div.CDC, div.DAD];

    const blocked = dist(div.ABB, div.DAA) < 1;
    let X = null, Y = null, Z = null, W = null;
    if (!blocked) {
      X = lineIntersection(lineAtA[0], lineAtA[1], lineAtB[0], lineAtB[1]);
      Y = lineIntersection(lineAtB[0], lineAtB[1], lineAtC[0], lineAtC[1]);
      Z = lineIntersection(lineAtC[0], lineAtC[1], lineAtD[0], lineAtD[1]);
      W = lineIntersection(lineAtD[0], lineAtD[1], lineAtA[0], lineAtA[1]);
    }
    const hasW = !!(X && Y && Z && W);
    const centre = hasW ? midpoint(X, Z) : null;
    const centreAlt = hasW ? midpoint(Y, W) : null;

    /* Centroids of the four corner triangles, named as on the page:
       M of ACD, N of ABC, P of BCD, Q of ABD. */
    const M = centroid3(a, c, d);
    const N = centroid3(a, b, c);
    const P = centroid3(b, c, d);
    const Q = centroid3(a, b, d);
    const bary = lineIntersection(M, N, P, Q);
    const lamina = polygonCentroid(cs, scale);
    const cornerMean = point((a.x + b.x + c.x + d.x) / 4, (a.y + b.y + c.y + d.y) / 4);

    const diagAC = sub(c, a), diagBD = sub(d, b);
    const diagCross = Math.abs(cross(diagAC, diagBD));
    const diagScale = Math.hypot(diagAC.x, diagAC.y) * Math.hypot(diagBD.x, diagBD.y);
    const diagonalsParallel = !diagScale || diagCross <= 1e-12 * diagScale;

    const isFinished = finished(t);

    /* Medians of triangles ABC and ADC: each vertex to the midpoint
       of the opposite side. */
    const mediansOf = (p, q, r) => [
      [p, midpoint(q, r)], [q, midpoint(p, r)], [r, midpoint(p, q)],
    ];

    const wArea = hasW ? Math.abs(signedAreaOf([X, Y, Z, W])) : 0;

    const vecErr = (u, v) => Math.hypot(u.x - v.x, u.y - v.y);
    let parallelogramError = Infinity, centreSpread = Infinity;
    if (hasW) {
      parallelogramError = Math.max(
        vecErr(sub(Y, X), sub(Z, W)),
        vecErr(sub(Z, Y), sub(W, X)),
      );
      centreSpread = dist(centre, centreAlt);
    }

    /* Sine of the angle between a line through a marked pair and the
       diagonal it should run parallel to (0 when exactly parallel). */
    const sinOf = (line, diag) => {
      const dir = sub(line[1], line[0]);
      const dl = Math.hypot(dir.x, dir.y), dg = Math.hypot(diag.x, diag.y);
      if (!dl || !dg) return Infinity;
      return Math.abs(cross(dir, diag)) / (dl * dg);
    };
    const parallelError = Math.max(
      sinOf(lineAtA, diagBD), sinOf(lineAtC, diagBD),
      sinOf(lineAtB, diagAC), sinOf(lineAtD, diagAC),
    );

    const centreBaryError = centre && bary ? dist(centre, bary) : null;
    const laminaBaryError = lamina && bary ? dist(lamina, bary) : null;

    const measures = {
      parallelogramError: parallelogramError,
      centreSpread: centreSpread,
      parallelError: parallelError,
      centreBaryError: centreBaryError,
      laminaBaryError: laminaBaryError,
      tol: tol,
      scale: scale,
    };

    const claims = {
      parallelogram: hasW && centreSpread <= tol && parallelogramError <= tol
        && wArea > 1e-12 * scale * scale,
      sidesParallelToDiagonals: parallelError <= 1e-9,
      centreEqualsBarycenter: centreBaryError !== null && centreBaryError <= tol,
      barycenterEqualsLamina: laminaBaryError !== null && laminaBaryError <= tol,
    };

    return Object.assign({
      A: a, B: b, C: c, D: d, T: t,
      /* Triangle centroids, under both naming schemes. */
      M: M, N: N, P: P, Q: Q,
      centroidACD: M, centroidABC: N, centroidBCD: P, centroidABD: Q,
      lines: { atA: lineAtA, atB: lineAtB, atC: lineAtC, atD: lineAtD },
      X: X, Y: Y, Z: Z, W: W,
      centre: centre, centreAlt: centreAlt,
      bary: bary, lamina: lamina, cornerMean: cornerMean,
      mediansABC: mediansOf(a, b, c),
      mediansADC: mediansOf(a, d, c),
      kind: classify(a, b, c, d),
      diagonalsParallel: diagonalsParallel,
      blocked: blocked,
      hasW: hasW,
      wSignedArea: hasW ? signedAreaOf([X, Y, Z, W]) : null,
      quadSignedArea: signedAreaOf(cs),
      finished: isFinished,
      showMedians: isFinished,
      showFullWLines: !blocked && t > 0.5,
      showExtendedSides: t > 1 || t < 0,
      measures: measures,
      claims: claims,
      tol: tol,
    }, div);
  }

  function geometry(state) {
    if (!state) return null;
    return compute(state.A, state.B, state.C, state.D,
      state.T === undefined ? START_T : state.T);
  }

  /*
   * Start corners: on the 400x300 board, centre (200, 150), radius
   * min(400, 300) / 3 = 100, at the angles -1.4, 1.0, 1.8 and 2.7
   * radians for A, B, C, D respectively, with the setting T = 0.22.
   */
  function start(options) {
    const o = options || {};
    const cx = VIEW.width / 2;
    const cy = VIEW.height / 2;
    const r = Math.min(VIEW.width, VIEW.height) / 3;
    const at = (ang) => point(cx + r * Math.cos(ang), cy + r * Math.sin(ang));
    return {
      A: at(-1.4), B: at(1.0), C: at(1.8), D: at(2.7),
      T: START_T,
      options: {
        showDiagonals: o.showDiagonals === undefined ? false : !!o.showDiagonals,
      },
      moved: false,
    };
  }

  function reset(state) {
    const s = start(state && state.options);
    s.moved = !!(state && state.moved);
    return s;
  }

  /**
   * Move a corner to p (clamped inside the board), or slide a marked
   * point: the new setting comes from where p projects onto the
   * marked point's side, clamped to the side itself, and every
   * marked point then follows.  Unknown names and non-finite points
   * leave the state untouched.
   */
  function move(state, name, p) {
    if (!state || !finitePoint(p)) return state;
    if (name === "A" || name === "B" || name === "C" || name === "D") {
      const next = Object.assign({}, state, { moved: true });
      next[name] = clamp(point(p.x, p.y));
      return next;
    }
    const info = DIV_INFO[name];
    if (!info) return state;
    const cs = [state.A, state.B, state.C, state.D];
    const sideP = cs[info.side], sideQ = cs[(info.side + 1) % 4];
    if (!finitePoint(sideP) || !finitePoint(sideQ)) return state;
    const f = fractionAlong(sideP, sideQ, p);
    if (f === null) return state;
    const fc = clamp01(f);
    const t = clamp01(info.invert ? 1 - fc : fc);
    return Object.assign({}, state, { T: t, moved: true });
  }

  /** Set the shared setting directly, clamped to [0, 1]. */
  function setT(state, t) {
    if (!state || !Number.isFinite(t)) return state;
    return Object.assign({}, state, { T: clamp01(t), moved: true });
  }

  function setOption(state, name, on) {
    if (!state || !state.options
      || !Object.prototype.hasOwnProperty.call(state.options, name)) return state;
    return Object.assign({}, state, {
      options: Object.assign({}, state.options, { [name]: !!on }),
      moved: true,
    });
  }

  /** "done" once the setting is within 0.01 of exactly a third. */
  function result(state) {
    if (!state) return null;
    return finished(state.T === undefined ? START_T : state.T) ? "done" : null;
  }

  function describe(state) {
    const g = geometry(state);
    if (!g) return "Drag a corner so the four points make a quadrilateral.";
    if (!g.hasW) {
      if (g.diagonalsParallel) {
        return "The diagonals AC and BD are parallel, so the four lines do not close "
          + "into a parallelogram. Drag a corner so the diagonals are not parallel.";
      }
      if (g.blocked) {
        return "The two marked points next to A have come together, so no inner "
          + "figure is drawn. Slide them apart along the sides.";
      }
      return "The four lines do not enclose a figure just now. "
        + "Drag a corner or slide a marked point.";
    }
    if (g.finished) {
      return "Spot on — the marked points are at the thirds of the sides, and the "
        + "inner centre meets the balance point of ABCD.";
    }
    if (g.kind === "crossed") {
      return "This quadrilateral crosses itself. All eight marked points still share "
        + "one setting; at the thirds the inner centre meets the signed balance point, "
        + "which need not lie inside the drawing.";
    }
    if (g.claims.centreEqualsBarycenter) {
      return "Here the inner centre already meets the balance point at every setting. "
        + "Slide the marked points and notice it stays put.";
    }
    return "All eight marked points share one setting. Slide any one along its side — "
      + "aim for the thirds of every side, where the inner centre lands on the balance point.";
  }

  return {
    VIEW: VIEW, PAD: PAD, START_T: START_T, THIRD: THIRD, FINISH_TOL: FINISH_TOL,
    point: point, add: add, sub: sub, mul: mul, cross: cross, dot: dot,
    dist: dist, midpoint: midpoint, centroid3: centroid3, along: along,
    clamp: clamp, clamp01: clamp01, fractionAlong: fractionAlong,
    signedAreaOf: signedAreaOf, classify: classify,
    divisionPoints: divisionPoints, DIV_KEYS: DIV_KEYS, DIV_INFO: DIV_INFO,
    lineIntersection: lineIntersection, polygonCentroid: polygonCentroid,
    finished: finished,
    start: start, reset: reset, move: move, setT: setT, setOption: setOption,
    compute: compute, geometry: geometry, result: result, describe: describe,
  };
})();
