"use strict";

/*
 * Vecten, from Alexander Bogomolny's applet Vecten.
 *
 * Build a square outward on each side of triangle ABC. On BC the outer
 * corners are A_b (next to B) and A_c (next to C); on CA they are B_c (next
 * to C) and B_a (next to A); on AB they are C_b (next to B) and C_a (next
 * to A). The page's claims are: AA_b and BB_a meet on the C-altitude;
 * AA_b and CC_b are equal and perpendicular (and cyclically); the line
 * A_c C_a passes through S_b = AA_b meet CC_b and bisects a pair of angles
 * there; AS_a, BS_b and CS_c are concurrent, each through a square's
 * centre; AT_a is equal and perpendicular to T_b T_c (and cyclically);
 * A_c B_c^2 + B_a C_a^2 + A_b C_b^2 = 3(AB^2 + BC^2 + CA^2).
 *
 * The one idea the code relies on is the quarter turn J that takes each
 * directed side to the outward offset of its square: A_b = B + J(C-B),
 * and so on. Every claim above is a short calculation with J (J^2 = -1),
 * which is also how errors() checks them.
 *
 * This file is the page's logic and nothing else: no document, no window,
 * no storage. It defines one global, VectenCore, so the page loads it with
 * a plain <script> and porting/check-vecten.mjs loads it in Node.
 *
 * The position is plain data (the three corners, a mode 0 to 4, two
 * checkbox booleans and a rotation in degrees), so it can be saved and
 * handed to the tutor as it is. Every function returns a new position and
 * leaves the one it was given untouched.
 */
const VectenCore = (() => {
  const WIDTH = 360;
  const HEIGHT = 280;
  const MARGIN = 14;
  const EPS = 1e-9;

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const len = (p) => Math.hypot(p.x, p.y);
  const dist = (p, q) => len(sub(p, q));
  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });

  /** The quarter turn (x, y) -> (-y, x), as a plain vector. */
  const rot90 = (v) => ({ x: -v.y, y: v.x });

  /** Rotate p about centre c by deg degrees (sign +1 follows the matrix). */
  function rotateAround(p, c, deg) {
    const t = (deg * Math.PI) / 180;
    const cos = Math.cos(t), sin = Math.sin(t);
    const v = sub(p, c);
    return { x: c.x + v.x * cos - v.y * sin, y: c.y + v.x * sin + v.y * cos };
  }

  /** Foot of the perpendicular from p to the line through a and b. */
  function foot(p, a, b) {
    const d = sub(b, a);
    const n = dot(d, d);
    if (n < EPS) return { x: a.x, y: a.y };
    return add(a, mul(d, dot(sub(p, a), d) / n));
  }

  /** Intersection of line(a,b) with line(c,d); null when they are parallel. */
  function intersect(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c);
    const den = cross(r, s);
    if (Math.abs(den) < 1e-10) return null;
    return add(a, mul(r, cross(sub(c, a), s) / den));
  }

  /** Distance from p to the line through a and b; Infinity if a = b. */
  function distToLine(p, a, b) {
    const d = sub(b, a);
    const n = len(d);
    if (n < EPS) return Infinity;
    return Math.abs(cross(d, sub(p, a))) / n;
  }

  /** The smaller angle between the rays vp and vq, in radians. */
  function angle(v, p, q) {
    const u = sub(p, v), w = sub(q, v);
    const nu = len(u), nw = len(w);
    if (nu < EPS || nw < EPS) return 0;
    return Math.acos(Math.max(-1, Math.min(1, dot(u, w) / (nu * nw))));
  }

  /** The smaller angle between two directions (lines), in [0, PI/2]. */
  function lineAngleDir(u, w) {
    return Math.atan2(Math.abs(cross(u, w)), Math.abs(dot(u, w)));
  }

  /**
   * The two outer corners of the square on PQ, away from R: the corner
   * next to P first, then the one next to Q. When the three points are
   * collinear there is no "away", so the fixed quarter turn is used.
   */
  function square(P, Q, R) {
    const e = sub(Q, P);
    let off = rot90(e);
    const crThird = cross(e, sub(R, P));
    if (crThird > EPS) off = mul(off, -1);
    return [add(P, off), add(Q, off)];
  }

  /** The position a new illustration starts from. */
  function start() {
    return {
      A: { x: 150, y: 190 },
      B: { x: 225, y: 190 },
      C: { x: 187, y: 128 },
      mode: 0,
      showNames: false,
      hint: false,
      rotateDeg: 0,
    };
  }

  /** Every point of the configuration, from a position. */
  function compute(s) {
    const { A, B, C } = s;
    const [Ca, Cb] = square(A, B, C); // square on AB: C_a next to A, C_b next to B
    const [Ab, Ac] = square(B, C, A); // square on BC: A_b next to B, A_c next to C
    const [Bc, Ba] = square(C, A, B); // square on CA: B_c next to C, B_a next to A
    const Ta = mid(B, Ac); // centre of the BC square
    const Tb = mid(C, Ba); // centre of the CA square
    const Tc = mid(A, Cb); // centre of the AB square
    const Sa = intersect(B, Ba, C, Ca); // a-subscript outer corners
    const Sb = intersect(A, Ab, C, Cb); // b-subscript outer corners
    const Sc = intersect(A, Ac, B, Bc); // c-subscript outer corners
    const Mc = intersect(A, Ab, B, Ba); // AA_b meet BB_a, on the C-altitude
    const Ma = intersect(B, Bc, C, Cb); // BB_c meet CC_b, on the A-altitude
    const Mb = intersect(C, Ca, A, Ac); // CC_a meet AA_c, on the B-altitude
    const Ha = foot(A, B, C);
    const Hb = foot(B, C, A);
    const Hc = foot(C, A, B);
    // The common point of AS_a, BS_b, CS_c: each of those lines also runs
    // through a centre (A through T_a, and so on), and the centre lines
    // still meet where an S point falls on its own vertex (right angles).
    const V = intersect(A, Ta, B, Tb);
    const deg = s.rotateDeg || 0;
    // The applet's two rotated copies, for Property 1 and Property 2.
    const rot1 = [
      rotateAround(Ba, Tb, -deg), rotateAround(A, Tb, -deg), rotateAround(B, Tb, -deg),
      rotateAround(Ab, Ta, deg), rotateAround(A, Ta, deg), rotateAround(B, Ta, deg),
    ];
    const rot2 = [rotateAround(Cb, B, deg), rotateAround(C, B, deg)];
    return {
      A, B, C, Ca, Cb, Ab, Ac, Bc, Ba,
      Ta, Tb, Tc, Sa, Sb, Sc, Ma, Mb, Mc, Ha, Hb, Hc, V,
      rot1, rot2,
      mode: s.mode || 0, showNames: !!s.showNames, hint: !!s.hint, rotateDeg: deg,
    };
  }

  const H45 = Math.PI / 4;

  /** Errors in the page's claims; distances scaled by the triangle's size. */
  function errors(f) {
    const area2 = Math.abs(cross(sub(f.B, f.A), sub(f.C, f.A)));
    if (area2 < EPS) return null;
    const scale = Math.max(1, dist(f.A, f.B), dist(f.B, f.C), dist(f.C, f.A));
    const meets = [
      [f.Mc, f.C, f.Hc, f.A, f.B], [f.Ma, f.A, f.Ha, f.B, f.C], [f.Mb, f.B, f.Hb, f.C, f.A],
    ];
    if (meets.some(([m]) => !m) || !f.Sa || !f.Sb || !f.Sc || !f.V) return null;
    const p1Altitude = Math.max(...meets.map(([m, v, h]) => distToLine(m, v, h) / scale));
    const pairs = [
      [f.A, f.Ab, f.C, f.Cb], [f.B, f.Bc, f.A, f.Ac], [f.C, f.Ca, f.B, f.Ba],
    ];
    let equalLen = 0, equalDot = 0;
    for (const [p, q, r, s] of pairs) {
      const u = sub(q, p), w = sub(s, r);
      equalLen = Math.max(equalLen, Math.abs(len(u) - len(w)) / scale);
      equalDot = Math.max(equalDot, Math.abs(dot(u, w)) / (len(u) * len(w) || 1));
    }
    const through = [
      { S: f.Sb, p: f.Ac, q: f.Ca, l1: [f.A, f.Ab], l2: [f.C, f.Cb] },
      { S: f.Sc, p: f.Ba, q: f.Ab, l1: [f.A, f.Ac], l2: [f.B, f.Bc] },
      { S: f.Sa, p: f.Cb, q: f.Bc, l1: [f.B, f.Ba], l2: [f.C, f.Ca] },
    ];
    let sLine = 0, bisector = 0;
    for (const t of through) {
      sLine = Math.max(sLine, distToLine(t.S, t.p, t.q) / scale);
      const dir = sub(t.q, t.p);
      // The line bisects a pair of angles at S: as undirected lines it
      // makes 45 degrees with each of the two perpendicular lines there.
      // (Which ray of it sits inside which right angle varies.)
      bisector = Math.max(bisector,
        Math.abs(lineAngleDir(sub(t.l1[1], t.l1[0]), dir) - H45),
        Math.abs(lineAngleDir(sub(t.l2[1], t.l2[0]), dir) - H45));
    }
    // The cyclic quadrilateral A C_a C_b S_b behind the 45 degrees. It
    // collapses when S_b falls on A or C_b, so those cases are skipped
    // (the perpendicularity itself is equalDot above).
    const quad = dist(f.Sb, f.A) < EPS || dist(f.Sb, f.Cb) < EPS ? 0
      : Math.abs(angle(f.Sb, f.A, f.Cb) - Math.PI / 2);
    const chord = dist(f.Sb, f.A) < EPS || dist(f.Sb, f.Ca) < EPS ? 0
      : Math.min(Math.abs(angle(f.Sb, f.A, f.Ca) - angle(f.Cb, f.A, f.Ca)),
        Math.abs(angle(f.Sb, f.A, f.Ca) + angle(f.Cb, f.A, f.Ca) - Math.PI));
    // S_b lies on the segment A_c C_a, not only on its line (and cyclically).
    let sBetween = 0;
    for (const { S, p, q } of through) {
      const w = sub(q, p);
      const t = dot(sub(S, p), w) / (dot(w, w) || 1);
      sBetween = Math.max(sBetween, t < 0 ? -t : t > 1 ? t - 1 : 0);
    }
    const onCentre = (T, v, S) => (dist(v, S) < EPS ? 0 : distToLine(T, v, S) / scale);
    const centreOnLine = Math.max(
      onCentre(f.Ta, f.A, f.Sa), onCentre(f.Tb, f.B, f.Sb), onCentre(f.Tc, f.C, f.Sc));
    const concur = Math.max(
      dist(f.A, f.Sa) < EPS ? 0 : distToLine(f.V, f.A, f.Sa) / scale,
      dist(f.B, f.Sb) < EPS ? 0 : distToLine(f.V, f.B, f.Sb) / scale,
      dist(f.C, f.Sc) < EPS ? 0 : distToLine(f.V, f.C, f.Sc) / scale);
    const centrePairs = [
      [f.A, f.Ta, f.Tb, f.Tc], [f.B, f.Tb, f.Tc, f.Ta], [f.C, f.Tc, f.Ta, f.Tb],
    ];
    let centreLen = 0, centreDot = 0;
    for (const [v, T, U, W] of centrePairs) {
      const u = sub(T, v), w = sub(W, U);
      centreLen = Math.max(centreLen, Math.abs(len(u) - len(w)) / scale);
      centreDot = Math.max(centreDot, Math.abs(dot(u, w)) / (len(u) * len(w) || 1));
    }
    const lhs = dist(f.Ac, f.Bc) ** 2 + dist(f.Ba, f.Ca) ** 2 + dist(f.Ab, f.Cb) ** 2;
    const rhs = 3 * (dist(f.A, f.B) ** 2 + dist(f.B, f.C) ** 2 + dist(f.C, f.A) ** 2);
    const formula = Math.abs(lhs - rhs) / (scale * scale);
    return {
      scale, p1Altitude, equalLen, equalDot, sLine, bisector, quad, chord,
      sBetween, centreOnLine, concur, centreLen, centreDot, formula,
    };
  }

  /** The page's six claims, as booleans. */
  function claims(f) {
    const e = errors(f);
    const no = {
      altitudeMeet: false, equalPerpendicular: false, lineAndBisector: false,
      concurrentCentres: false, centreTriangle: false, lengthFormula: false,
    };
    if (!e) return no;
    const T = 1e-7;
    return {
      altitudeMeet: e.p1Altitude < T,
      equalPerpendicular: e.equalLen < T && e.equalDot < T,
      lineAndBisector: e.sLine < T && e.bisector < T && e.quad < T && e.chord < T && e.sBetween < T,
      concurrentCentres: e.centreOnLine < T && e.concur < T,
      centreTriangle: e.centreLen < T && e.centreDot < T,
      lengthFormula: e.formula < T,
    };
  }

  /** Keep a dragged corner inside the board. */
  function clampPoint(q) {
    return {
      x: Math.max(MARGIN, Math.min(WIDTH - MARGIN, q.x)),
      y: Math.max(MARGIN, Math.min(HEIGHT - MARGIN, q.y)),
    };
  }

  /** Move one named corner; the rotation copy starts again from 0 degrees. */
  function move(s, name, q) {
    if (!["A", "B", "C"].includes(name) || !q) return s;
    return Object.assign({}, s, { [name]: clampPoint(q), rotateDeg: 0 });
  }

  /** One of the page's options: the mode (0 to 4), names or extra info. */
  function option(s, name, value) {
    if (name === "mode") {
      const m = Math.round(Number(value));
      if (!Number.isFinite(m) || m < 0 || m > 4) return s;
      return Object.assign({}, s, { mode: m, rotateDeg: 0 });
    }
    if (name === "showNames" || name === "hint") {
      return Object.assign({}, s, { [name]: !!value });
    }
    return s;
  }

  /** The rotation slider: 0 to 90 degrees, as on the original panel. */
  function setRotate(s, deg) {
    const d = Math.max(0, Math.min(90, Number(deg) || 0));
    return Object.assign({}, s, { rotateDeg: d });
  }

  const one = (v) => (Math.round(v * 10) / 10).toFixed(1);

  /** The status line for the chosen property, with its measured numbers. */
  function describe(f) {
    if (Math.abs(cross(sub(f.B, f.A), sub(f.C, f.A))) < EPS) {
      return "The corners are in a line, so the lines have nothing to meet. Move a corner.";
    }
    const deg = (r) => one((r * 180) / Math.PI) + "\u00b0";
    if (f.mode === 1) {
      return `A A_b and B B_a meet at P, on the C-altitude (${one(dist(f.A, f.Ab))} and ${one(dist(f.B, f.Ba))} long).`;
    }
    if (f.mode === 2) {
      return `A A_b is ${one(dist(f.A, f.Ab))} long and C C_b is ${one(dist(f.C, f.Cb))} long, and the two lines are perpendicular.`;
    }
    if (f.mode === 3) {
      return `Line A_c C_a passes through S_b at ${deg(lineAngleDir(sub(f.Ab, f.A), sub(f.Ca, f.Ac)))} to line A S_b: it bisects a pair of angles there.`;
    }
    if (f.mode === 4) {
      const v = f.V ? `at (${one(f.V.x)}, ${one(f.V.y)})` : "at one point";
      return `A S_a, B S_b and C S_c meet ${v}, and each line runs through a square's centre.`;
    }
    return "Squares stand on all three sides. Drag A, B or C, or pick a property to highlight.";
  }

  return {
    WIDTH, HEIGHT, MARGIN, EPS,
    add, sub, mul, dot, cross, len, dist, mid, rot90, rotateAround,
    foot, intersect, distToLine, angle, lineAngleDir, square,
    start, compute, errors, claims, clampPoint, move, option, setRotate, describe,
  };
})();
