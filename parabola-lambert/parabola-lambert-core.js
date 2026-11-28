"use strict";

/*
 * ParabolaLambert — the geometry behind Alexander Bogomolny's Java applet
 * "Two Tangents to Parabola" (cut-the-knot.org/m/Geometry/ParabolaLambert.shtml).
 *
 * Two points A and B ride on a parabola. Their tangents meet at S. A' and B'
 * are the perpendicular feet from A and B onto the directrix; F is the focus.
 * The page claims that S is the circumcentre of A'B'F, that three pairs of
 * angles are equal, that triangles BFS, SFA and B'FA' are similar, and that
 * F lies on AB exactly when S lies on A'B' — in which case the tangents are
 * perpendicular (the orthoptic property).
 *
 * The applet's two scrollbars set t1 = 180 and t2 = -130 on a range of
 * -250..260 with step 10; three checkboxes show names, angle arcs and the
 * circumcircle. All four are transcribed here. Its canvas is 560 by 500,
 * its focal parameter is a = 60, the directrix offset is Dh = 100, the curve
 * is sampled every Dt = 2 pixels, and Parabola(x) = x*x/4/a with Java's
 * integer truncation. That last quirk is kept: the drawn points sit on a
 * slightly pixel-rounded curve, while the claims are exact for the smooth
 * parabola. `ideal` below gives that exact curve so both can be checked.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * A position is plain data, so the page and the tutor can share it as it is.
 */

const ParabolaLambertCore = (() => {
  // ParabolaLambertCanvas constructor, applet <APPLET WIDTH=560 HEIGHT=500>.
  const WIDTH = 560;
  const HEIGHT = 500;
  const A = 60;                  // focal parameter a
  const DT = 2;                  // curve sampling step
  const DH = 100;                // vertical offset of the vertex/directrix
  const T_MIN = -250;            // Scrollbar(min 0, max 260, step 10)
  const T_MAX = 260;
  const STEP = 10;
  const PARALLEL_EPS = 1;        // GeoSDoub.Intersect: |det| < 1 means "parallel"
  const TANGENT_RUN = 50;        // DrawTangent1/2: AT.x = A.x + 50
  const FOCAL = A;               // a numeric alias: measures() has a point named A
  const FLAGS = ["showNames", "showAngles", "showCircle"];
  const DEFAULTS = { t1: 180, t2: -130, showNames: false, showAngles: false, showCircle: false };

  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  /** Scrollbar value -> integer t on its 10-unit lattice. */
  function clampT(t) {
    if (!Number.isFinite(t)) return null;
    const snapped = Math.round(t / STEP) * STEP;
    return Math.max(T_MIN, Math.min(T_MAX, snapped));
  }

  /** Parabola(int x): x*x/4/a with two truncating Java integer divisions. */
  function parabola(t) {
    if (!Number.isFinite(t)) return NaN;
    const x = Math.trunc(t);
    return Math.trunc(Math.trunc((x * x) / 4) / A);
  }

  /** Compute(H, t): H - a - Parabola(t) - Dh, the applet's screen y. */
  function computeY(t) {
    return HEIGHT - A - parabola(t) - DH;
  }

  /** The exact smooth curve, used only to test the page's claims. */
  function idealPoint(t) {
    return { x: WIDTH / 2 + t, y: HEIGHT - A - DH - (t * t) / (4 * A) };
  }

  function focus() {
    return { x: WIDTH / 2, y: HEIGHT - 2 * A - DH };
  }

  function pointAt(t) {
    return { x: WIDTH / 2 + t, y: computeY(t) };
  }

  function footAt(t) {
    return { x: WIDTH / 2 + t, y: HEIGHT - DH };
  }

  /** DrawTangent1/2: the tangent direction has slope -t/(2a). */
  function tangentAt(t) {
    const p = pointAt(t);
    return {
      p: p,
      q: { x: p.x + TANGENT_RUN, y: p.y - (TANGENT_RUN * t) / (2 * A) },
    };
  }

  /** GeoSDoub.Intersect as used by DrawTangents, including its |det|<1 test. */
  function intersect(line, other) {
    const a1 = line.p.y - line.q.y;
    const b1 = line.q.x - line.p.x;
    const c1 = line.p.x * line.q.y - line.p.y * line.q.x;
    const a2 = other.p.y - other.q.y;
    const b2 = other.q.x - other.p.x;
    const c2 = other.p.x * other.q.y - other.p.y * other.q.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return {
      x: (b1 * c2 - b2 * c1) / det,
      y: (c1 * a2 - c2 * a1) / det,
    };
  }

  /** GeoSDoub.FindCircumcenter, then GetCircle's averaged radius. */
  function circumcircle(p, q, r) {
    const d = 2 * (p.x * (q.y - r.y) + q.x * (r.y - p.y) + r.x * (p.y - q.y));
    if (Math.abs(d) < 1e-12) return { center: { x: NaN, y: NaN }, radius: NaN };
    const p2 = p.x * p.x + p.y * p.y;
    const q2 = q.x * q.x + q.y * q.y;
    const r2 = r.x * r.x + r.y * r.y;
    const center = {
      x: (p2 * (q.y - r.y) + q2 * (r.y - p.y) + r2 * (p.y - q.y)) / d,
      y: (p2 * (r.x - q.x) + q2 * (p.x - r.x) + r2 * (q.x - p.x)) / d,
    };
    return { center, radius: (dist(center, p) + dist(center, q) + dist(center, r)) / 3 };
  }

  /** The opening position; options let a test or a saved record restore one. */
  function start(options) {
    const o = options || {};
    const s = { ...DEFAULTS };
    for (const key of ["t1", "t2"]) {
      if (Number.isFinite(o[key])) {
        const t = clampT(o[key]);
        if (t !== null) s[key] = t;
      }
    }
    for (const name of FLAGS) {
      if (typeof o[name] === "boolean") s[name] = o[name];
    }
    s.moves = 0;
    s.explored = false;
    return s;
  }

  /** Everything that can be pressed or dragged at this position. */
  function legalMoves(s) {
    const ts = [];
    for (let t = T_MIN; t <= T_MAX; t += STEP) ts.push(t);
    return [
      ...ts.map((t) => ({ type: "t1", t })),
      ...ts.map((t) => ({ type: "t2", t })),
      ...FLAGS.map((name) => ({ type: "toggle", name })),
      { type: "reset" },
    ];
  }

  /** A move returns a new position, or null when the move is not allowed. */
  function move(s, m) {
    if (!s || !m) return null;
    const next = { ...s };
    if (m.type === "t1" || m.type === "t2") {
      const t = clampT(m.t);
      if (t === null) return null;
      next[m.type] = t;
    } else if (m.type === "drag") {
      if (m.name !== "A" && m.name !== "B") return null;
      if (!Number.isFinite(m.point) && !finite(m.point)) return null;
      const t = clampT(m.point.x - WIDTH / 2);
      if (t === null) return null;
      next[m.name === "A" ? "t1" : "t2"] = t;
    } else if (m.type === "toggle" || m.type === "show") {
      if (!FLAGS.includes(m.name)) return null;
      if (m.type === "toggle") next[m.name] = !next[m.name];
      else {
        if (typeof m.on !== "boolean") return null;
        next[m.name] = m.on;
      }
    } else if (m.type === "reset") {
      return { ...start(), moves: (s.moves || 0) + 1, explored: true };
    } else {
      return null;
    }
    next.moves = (s.moves || 0) + 1;
    next.explored = true;
    return next;
  }

  /** Nothing can be won: a picture counts as explored after one change. */
  function result(s) {
    return s && s.explored ? "done" : null;
  }

  /** The whole drawing at this position, in board units. */
  function compute(s) {
    const t1 = s.t1, t2 = s.t2;
    const tangentA = tangentAt(t1);
    const tangentB = tangentAt(t2);
    const F = focus();
    const AP = footAt(t1);
    const BP = footAt(t2);
    return {
      t1, t2,
      A: tangentA.p, B: tangentB.p,
      AT: tangentA.q, BT: tangentB.q,
      tangentA, tangentB,
      F, AP, BP,
      S: intersect(tangentA, tangentB),
      circle: circumcircle(F, AP, BP),
      directrixY: HEIGHT - DH,
      vertex: { x: WIDTH / 2, y: HEIGHT - A - DH },
    };
  }

  /** The unrounded curve: the picture the page's five claims describe. */
  function ideal(s) {
    const t1 = s.t1, t2 = s.t2;
    const F = focus();
    const AP = footAt(t1);
    const BP = footAt(t2);
    const pA = idealPoint(t1);
    const pB = idealPoint(t2);
    // The intersection of the two ideal tangents: x = (t1+t2)/2 and
    // y = vertex - t1*t2/(4a), measured from the left/top of the board.
    const S = {
      x: WIDTH / 2 + (t1 + t2) / 2,
      y: HEIGHT - A - DH - (t1 * t2) / (4 * A),
    };
    return { A: pA, B: pB, AP, BP, F, S, circle: circumcircle(F, AP, BP) };
  }

  /** Angle at v, in degrees, between the rays v->p and v->q. */
  function angle(p, v, q) {
    const u = sub(p, v), w = sub(q, v);
    const den = Math.hypot(u.x, u.y) * Math.hypot(w.x, w.y);
    if (!den) return NaN;
    return (Math.acos(Math.max(-1, Math.min(1, dot(u, w) / den))) * 180) / Math.PI;
  }

  /** Signed perpendicular distance from p to the line through a and b. */
  function signedDistance(p, a, b) {
    const d = sub(b, a), len = Math.hypot(d.x, d.y);
    if (!len) return NaN;
    return cross(d, sub(p, a)) / len;
  }

  function ratioSpread(a, b) {
    if (!a.length || !b.length) return NaN;
    let max = 0;
    const ka = a[0], kb = b[0];
    for (let i = 1; i < a.length; i++) {
      max = Math.max(max, Math.abs(a[i] / ka - b[i] / kb));
    }
    return max;
  }

  /**
   * Independent measurements of each claim on the smooth parabola:
   *  1) |SF| = |SA'| = |SB'|;
   *  2) angle FAS = FA'B' = FSB;
   *  3) angle FBS = FB'A' = FSA;
   *  4) triangles BFS, SFA and B'FA' are similar;
   *  5) F on AB iff S on A'B', and then angle ASB = 90 degrees.
   */
  function measures(s) {
    const g = ideal(s);
    const { A, B, AP, BP, F, S } = g;
    const radii = [dist(S, F), dist(S, AP), dist(S, BP)];
    const spread = (xs) => Math.max(...xs) - Math.min(...xs);
    // Exact tangent directions of the smooth curve at t1 and t2, (1, -t/2a).
    const dirA = { x: 1, y: -s.t1 / (2 * FOCAL) };
    const dirB = { x: 1, y: -s.t2 / (2 * FOCAL) };
    const scale = Math.max(1, Math.abs(s.t1), Math.abs(s.t2));
    const inscribed = angle(F, AP, BP);
    const central = angle(F, S, BP);
    const tri = (p, q, r) => [dist(p, q), dist(q, r), dist(r, p)];
    const bfs = tri(B, F, S);
    const sfa = tri(S, F, A);
    const bfa = tri(BP, F, AP);
    return {
      circumradiusSpread: spread(radii),
      angle1Spread: spread([angle(F, A, S), angle(F, AP, BP), angle(F, S, B)]),
      angle2Spread: spread([angle(F, B, S), angle(F, BP, AP), angle(F, S, A)]),
      triangleSpread: Math.max(ratioSpread(bfs, sfa), ratioSpread(bfs, bfa)),
      fOnAB: signedDistance(F, A, B) / scale,
      sOnAprimeBprime: (S.y - (HEIGHT - DH)) / scale,
      tangentDot: dot(dirA, dirB) / (Math.hypot(dirA.x, dirA.y) * Math.hypot(dirB.x, dirB.y)),
      asb: angle(A, S, B),
      // The proof's extra facts: the tangent at A goes through the midpoint of
      // FA' at right angles, and the central angle FSB' is twice the inscribed
      // angle FA'B'. The central angle is reflex whenever that inscribed angle
      // is obtuse, so both branches of the angle identity are measured here.
      tangentBisect: Math.abs(cross(dirA, sub({ x: (F.x + AP.x) / 2, y: (F.y + AP.y) / 2 }, A))) +
        Math.abs(dot(dirA, sub(AP, F))),
      centralAngleGap: Math.min(Math.abs(2 * inscribed - central),
        Math.abs(360 - 2 * inscribed - central)),
      ideal: g,
    };
  }

  /** Sample the curve the way DrawParabola does: t = -280..280 by Dt = 2. */
  function curve() {
    const half = Math.min(WIDTH / 2, Math.round(Math.sqrt(4 * A * (HEIGHT - A))));
    const pts = [];
    for (let t = -half; t <= half; t += DT) pts.push(pointAt(t));
    return pts;
  }

  return {
    WIDTH, HEIGHT, A, DT, DH, T_MIN, T_MAX, STEP, PARALLEL_EPS,
    TANGENT_RUN, FLAGS, DEFAULTS,
    start, legalMoves, move, result, compute, ideal, measures, curve,
    parabola, computeY, idealPoint, focus, pointAt, footAt, tangentAt,
    intersect, circumcircle, angle, signedDistance, clampT,
  };
})();
