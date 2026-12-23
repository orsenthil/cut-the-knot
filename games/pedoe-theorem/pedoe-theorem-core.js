"use strict";

/*
 * Pedoe Theorem — the construction behind the Java applet PedoeTheorem
 * (cut-the-knot.org/Outline/Geometry/PedoeTheorem.shtml). The 2014 archive of
 * that page embeds <APPLET CODE="PedoeTheorem" ... 450x400>; the live page now
 * shows a GeoGebra picture with the same text.
 *
 * The applet keeps four movable corners Am, Bm, Cm, Dm and a movable point M
 * on the angle bisector at A. After every corner drag it rebuilds ABCD with
 * A and B on the top horizontal (y = Am.y) and C and D on the bottom
 * horizontal (y = Cm.y), with D.x = C.x - (B.x - A.x); it then puts M at
 * (1-coef)*A + coef*bisectorFoot, using its stored projection parameter
 * `coef` (initially 0.6). Dragging M projects it onto the bisector and
 * overwrites coef, so the next corner drag restores the same spot.
 *
 * CircleM is centred at M with radius (MH + MG)/2, where G and H are the
 * feet of the perpendiculars from M to AD and AB. Its two crossings with the
 * diagonal BD are E (the higher one) and F (the lower one). CircleO is
 * centred where the perpendicular to BD through the foot of M meets the
 * angle bisector at C; its radius is (OU + OV)/2 for the feet U on CD and V
 * on CB. Pedoe's claim is that this circle really passes through E and F and
 * touches both BC and CD. The checkbox options are names, circle, line and
 * second bisector; all start off.
 *
 * This file is the logic only: no document, no window, no storage, one
 * global. Positions are plain data in board units. The intersection,
 * projection and circle-line routines follow GeoSDoub/DoubLine bytecode,
 * including the applet's |determinant| < 1 parallel test and its axis-based
 * circle-line split.
 */

const PedoeTheoremCore = (() => {
  // The archived page loaded the applet at 450x400; the drawing canvas under
  // its two south panels is about 450x360. init() uses width/5 and height/5
  // with integer division, so the offsets below are 90 and 72.
  const WIDTH = 450;
  const HEIGHT = 360;
  const MARGIN = 6;                      // UI only: no handle can be lost
  const HANDLES = ["Am", "Bm", "Cm", "Dm", "M"];
  const OPTIONS = ["names", "circle", "line", "secondBisector"];
  const PARALLEL_EPS = 1;                // GeoSDoub.Intersect
  const SPAN = WIDTH / 5 - 0;            // integer division below, see START

  const START = {
    Am: { x: 90, y: 288 },
    Bm: { x: 270, y: 288 },
    Cm: { x: 360, y: 72 },
    Dm: { x: 180, y: 72 },
  };

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => {
    const d = sub(p, q);
    return dot(d, d);
  };
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const copy = (p) => ({ x: p.x, y: p.y });
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const clampPoint = (p) => finite(p)
    ? { x: clamp(p.x, MARGIN, WIDTH - MARGIN), y: clamp(p.y, MARGIN, HEIGHT - MARGIN) }
    : null;

  /** GeoSDoub.Intersect(DoubPoint, DoubPoint, DoubPoint, DoubPoint). */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const den = a1 * b2 - a2 * b1;
    if (Math.abs(den) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / den, y: (c1 * a2 - c2 * a1) / den };
  }

  /** The same intersection with an exact parallel test, for the logic test. */
  function intersectExact(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c), den = cross(r, s);
    if (Math.abs(den) < 1e-12) return null;
    return add(a, mul(r, cross(sub(c, a), s) / den));
  }

  /** GeoSDoub.ComputeAngle at p, between q and r. */
  function angleAt(p, q, r) {
    const len = dist(p, q) * dist(p, r);
    if (!len) return NaN;
    const c = (sqDist(p, q) + sqDist(p, r) - sqDist(q, r)) / (2 * len);
    return Math.acos(clamp(c, -1, 1));
  }

  /** GeoSDoub.FindOrientation: +1 for a left turn in screen coordinates. */
  function orientation(p, q, r) {
    return cross(sub(q, p), sub(r, p)) > 0 ? 1 : -1;
  }

  /** GeoSDoub.Rotate(centre, point, angle, sign). */
  function rotate(p, q, angle, sign) {
    const c = Math.cos(angle), s = Math.sin(angle), d = sub(q, p);
    return { x: p.x + c * d.x - sign * s * d.y,
             y: p.y + sign * s * d.x + c * d.y };
  }

  /** GeoSDoub.FindAngleBisector(p,q,r): rotate q by half the angle and meet qr. */
  function angleBisector(p, q, r) {
    const half = angleAt(p, q, r) / 2;
    const turned = rotate(p, q, half, orientation(p, q, r));
    return intersect(p, turned, q, r);
  }

  /** GeoSDoub.NearestPoint(p,a,b), including the applet's degenerate guard. */
  function nearestPoint(p, a, b) {
    if (sqDist(a, b) < 0.1) return copy(a);
    const d = sub(b, a);
    const t = dot(sub(p, a), d) / dot(d, d);
    return add(a, mul(d, t));
  }

  /** GeoSDoub.Intersect(DoubCircle,DoubLine), split by axis as in bytecode. */
  function circleLine(circle, a, b) {
    if (Math.abs(a.y - b.y) > 1) {
      // IntersectX: x = s*y + intercept, solved for y.
      const s = (a.x - b.x) / (a.y - b.y);
      const intercept = b.x - s * b.y;
      const dx = intercept - circle.x, dy = circle.y;
      const linear = s * dx - dy;
      const constant = dy * dy + dx * dx - circle.r * circle.r;
      const disc = linear * linear - (s * s + 1) * constant;
      if (disc < 0) return null;
      const root = Math.sqrt(disc), den = s * s + 1;
      const y1 = (-linear + root) / den, y2 = (-linear - root) / den;
      return [
        { x: s * y1 + intercept, y: y1 },
        { x: s * y2 + intercept, y: y2 },
      ];
    }
    if (Math.abs(a.x - b.x) > 1) {
      // IntersectY: y = s*x + intercept, solved for x.
      const s = (a.y - b.y) / (a.x - b.x);
      const intercept = b.y - s * b.x;
      const dy = intercept - circle.y, cx = circle.x;
      const linear = s * dy - cx;
      const constant = cx * cx + dy * dy - circle.r * circle.r;
      const disc = linear * linear - (s * s + 1) * constant;
      if (disc < 0) return null;
      const root = Math.sqrt(disc), den = s * s + 1;
      const x1 = (-linear + root) / den, x2 = (-linear - root) / den;
      return [
        { x: x1, y: s * x1 + intercept },
        { x: x2, y: s * x2 + intercept },
      ];
    }
    return null;                             // both spans under one pixel
  }

  /** Vec from a to b, turned a quarter circle, as DoubCircle.Tangent does. */
  function quarter(p, q) {
    return { x: p.x + (p.y - q.y), y: p.y - (p.x - q.x) };
  }

  const distToLine = (p, a, b) => {
    const d = sub(b, a), len = Math.hypot(d.x, d.y);
    return len ? Math.abs(cross(d, sub(p, a))) / len : Infinity;
  };

  /* ------------------------------------------------------------- positions */

  function start(options) {
    const o = options || {};
    const s = {};
    for (const name of ["Am", "Bm", "Cm", "Dm"]) {
      s[name] = finite(o[name]) ? clampPoint(o[name]) : copy(START[name]);
    }
    s.coef = Number.isFinite(o.coef) ? clamp(o.coef, -2, 3) : 0.6;
    for (const key of OPTIONS) s[key] = o[key] !== undefined ? !!o[key] : false;
    s.explored = false;
    s.moves = 0;
    createBisector(s);
    return s;
  }

  /** Compute(): A and B take the top corners, C and D the bottom corners. */
  function vertices(s) {
    const swap = s.Am.x >= s.Bm.x;
    return {
      A: { x: swap ? s.Bm.x : s.Am.x, y: s.Am.y },
      B: { x: swap ? s.Am.x : s.Bm.x, y: s.Am.y },
      C: { x: swap ? s.Dm.x : s.Cm.x, y: s.Cm.y },
      D: { x: swap ? s.Cm.x : s.Dm.x, y: s.Cm.y },
    };
  }

  /** CreateBisector(): CreateMidPoint(1-coef) on the line A -> foot. */
  function createBisector(s) {
    const v = vertices(s);
    const foot = angleBisector(v.A, v.B, v.D);
    s.M = finite(foot)
      ? add(mul(v.A, 1 - s.coef), mul(foot, s.coef))
      : copy(v.A);
    return { foot, ...v };
  }

  /** The whole drawing at one position, in board units. */
  function compute(s) {
    const v = vertices(s);
    const { A, B, C, D } = v;
    const bisectorFoot = angleBisector(A, B, D);
    const M = copy(s.M);
    const H = nearestPoint(M, A, B);
    const G = nearestPoint(M, A, D);
    const rM = (dist(M, H) + dist(M, G)) / 2;
    const circleM = { x: M.x, y: M.y, r: rM };

    const crossings = circleLine(circleM, B, D);
    const noDraw = !crossings;
    let E = null, F = null, O = null, U = null, V = null, rO = NaN;
    if (crossings) {
      E = crossings[0].y < crossings[1].y ? crossings[0] : crossings[1];
      F = E === crossings[0] ? crossings[1] : crossings[0];
      const N = nearestPoint(M, B, D);
      const bisectorC = angleBisector(C, D, B);
      // When M sits on BD the line through N still has to be perpendicular
      // to BD, so GetCircle uses a perpendicular offset instead of M.
      const guide = dist(N, M) > 2 ? M : quarter(N, E);
      O = intersect(guide, N, C, bisectorC);
      U = nearestPoint(O, C, D);
      V = nearestPoint(O, C, B);
      rO = (dist(O, U) + dist(O, V)) / 2;
    }
    const circleO = O ? { x: O.x, y: O.y, r: rO } : null;
    const W = circleO && !noDraw
      ? intersect(circleM, circleO, B, D) : null;

    return {
      A, B, C, D, M, G, H, E, F, U, V, W, O,
      circleM, circleO, bisectorFoot,
      bisectorC: finite(angleBisector(C, D, B)) ? angleBisector(C, D, B) : null,
      noDraw,
      edges: [[A, B], [B, C], [C, D], [D, A], [B, D]],
    };
  }

  /**
   * Independent measurements of the page's claims, so a test can verify the
   * formulas rather than repeat the construction. Distances are unsigned
   * except where a signed value is named.
   */
  function claims(s) {
    const g = compute(s);
    const { A, B, C, D, M, G, H } = g;
    const alpha = angleAt(A, D, B);            // internal angle at A
    const tangentB = g.circleO
      ? Math.sqrt(Math.max(0, sqDist(B, g.O) - g.circleO.r ** 2)) : NaN;
    const tangentD = g.circleO
      ? Math.sqrt(Math.max(0, sqDist(D, g.O) - g.circleO.r ** 2)) : NaN;
    const collinear = (p, q, r) => distToLine(r, p, q);
    const angle = (p, vertex, q) => {
      const u = sub(p, vertex), v = sub(q, vertex);
      const len = Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y);
      if (!len) return NaN;
      return Math.acos(clamp(dot(u, v) / len, -1, 1));
    };
    const ok = !!g.circleO && finite(g.E) && finite(g.F) &&
      [g.O, g.U, g.V, g.E, g.F].every(finite);
    return {
      good: ok,
      noDraw: g.noDraw,
      parallelogram: Math.hypot((A.x + C.x) - (B.x + D.x), (A.y + C.y) - (B.y + D.y)),
      onM: distToLine(M, A, g.bisectorFoot),
      radiusM: [distToLine(M, A, B) - g.circleM.r, distToLine(M, A, D) - g.circleM.r],
      alpha,
      throughEF: ok ? [dist(g.E, g.O) - g.circleO.r, dist(g.F, g.O) - g.circleO.r] : [NaN, NaN],
      tangentLines: ok ? [distToLine(g.O, C, D) - g.circleO.r,
                          distToLine(g.O, C, B) - g.circleO.r] : [NaN, NaN],
      DU_DG: ok ? [dist(D, g.U), dist(D, G)] : [NaN, NaN],
      CU: ok ? dist(C, g.U) : NaN,
      CD_plus_DG: ok ? dist(C, D) + dist(D, G) : NaN,
      BH: ok ? dist(B, H) : NaN,
      tangentB,
      DG: ok ? dist(D, G) : NaN,
      tangentD,
      BV: ok ? dist(B, g.V) : NaN,
      UGV_collinear: ok ? collinear(g.U, G, g.V) : NaN,
      EGH_collinear: ok ? collinear(g.E, G, H) : NaN,
      GHV_collinear: ok ? collinear(G, H, g.V) : NaN,
      vertexUDG: ok ? angle(g.U, D, G) : NaN,
      vertexGAH: angle(G, A, H),
      vertexHBV: ok ? angle(H, B, g.V) : NaN,
      alphaAngle: alpha,
      supplement: Math.PI - alpha,
      baseAngles: ok ? [angle(D, g.U, G), angle(g.U, G, D),
                        angle(A, G, H), angle(G, H, A),
                        angle(B, H, g.V), angle(H, g.V, B)] : [NaN, NaN, NaN, NaN, NaN, NaN],
    };
  }

  /** The moves a player can make: five handles, four options and a reset. */
  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name })),
      ...OPTIONS.map((key) => ({ type: "option", key })),
      { type: "reset" },
    ];
  }

  /**
   * Apply one move. Dragging a corner keeps ABCD a parallelogram exactly as
   * UpgradePoints does; dragging M projects it onto the bisector and changes
   * coef without rebuilding M. Corner drags rebuild M from the stored coef.
   */
  function move(state, m) {
    if (!m) return null;
    if (m.type === "reset") {
      // The applet has no reset; this page addition restores the opening
      // picture (including coef = 0.6) and keeps the panel's checkboxes.
      return start(OPTIONS.reduce((o, k) => (o[k] = state[k], o), {}));
    }
    if (m.type === "option") {
      if (!OPTIONS.includes(m.key)) return null;
      return Object.assign({}, state, { [m.key]: !state[m.key], explored: true, moves: state.moves + 1 });
    }
    if (m.type !== "point" || !HANDLES.includes(m.name)) return null;
    if (!finite(m.point)) return null;
    const p = clampPoint(m.point);
    if (!p) return null;
    const next = Object.assign({}, state, { [m.name]: p, explored: true, moves: state.moves + 1 });
    // Mover.UpdateLocation has already moved the selected point when the
    // applet's UpgradePoints runs, so the width uses the NEW x of that point.
    const width = next.Bm.x - next.Am.x;
    if (m.name === "Am") {
      next.Dm = { x: next.Cm.x - width, y: next.Dm.y };
      next.Bm = { x: next.Bm.x, y: p.y };
    } else if (m.name === "Bm") {
      // The bytecode uses Cm.x + width here, which breaks the parallelogram
      // the page's theorem needs. The page wins: keep D = C - (B - A).
      next.Dm = { x: next.Cm.x - width, y: next.Dm.y };
      next.Am = { x: next.Am.x, y: p.y };
    } else if (m.name === "Cm") {
      next.Dm = { x: next.Cm.x - width, y: next.Cm.y };
    } else if (m.name === "Dm") {
      next.Cm = { x: next.Dm.x + width, y: next.Dm.y };
    }
    if (m.name === "M") {
      const v = vertices(next);
      const foot = angleBisector(v.A, v.B, v.D);
      next.M = nearestPoint(p, v.A, foot);
      const d = sub(foot, v.A), len = dot(d, d);
      if (len) next.coef = dot(sub(next.M, v.A), d) / len;
    } else {
      createBisector(next);
    }
    return next;
  }

  /** The illustration ends (as "done") once the player has explored it. */
  function result(state) {
    return state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, MARGIN, HANDLES, OPTIONS, START, SPAN,
    add, sub, mul, dot, cross, dist, sqDist, finite, copy,
    clamp, clampPoint, intersect, intersectExact, angleAt, orientation,
    rotate, angleBisector, nearestPoint, circleLine, quarter, distToLine,
    start, vertices, createBisector, compute, claims, legalMoves, move, result,
  };
})();
