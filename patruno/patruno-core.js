"use strict";

/*
 * Patruno — the Broken Chord Theorem, from Alexander Bogomolny's Java applet
 * (cut-the-knot.org/Curriculum/Geometry/Patruno.shtml; the page still embeds
 * the applet and still carries the same explanation).
 *
 * Three draggable points A, B, C lie on a circle. P is the midpoint of the arc
 * ACB (the arc from A to B that contains C), so PA = PB. Drop the perpendicular
 * from P to the longer of the chords AC and BC; its foot M splits the broken
 * line A-C-B into two equal lengths. When AC > BC that says AM = MC + BC.
 * Gregg Patruno's proof adds F on AC with AF = BC: triangles APF and BPC are
 * congruent, so FP = CP, and the isosceles triangle FPC gives FM = MC.
 *
 * This is the logic only: no document, no window, no storage, one global.
 * Positions are plain data. The construction follows the applet's bytecode,
 * including its choices at equal chord lengths and its small quirks: the
 * circumcircle radius is the average of three distances from the circumcentre,
 * and GeoSDoub.NearestPoint returns p unchanged when |K-p|² < 0.1.
 */

const PatrunoCore = (() => {
  // The applet asks for 600 x 450; the 4:3 SVG viewBox here is the same shape,
  // so the opening angles give the same picture at a smaller scale.
  const WIDTH = 400;
  const HEIGHT = 300;
  const CX = WIDTH / 2;
  const CY = HEIGHT / 2;
  const R = (Math.min(WIDTH / 2, HEIGHT / 2) * 3) / 5;

  // PatrunoCanvas.init(): CreatePoint(cx, cy, angle, radius) three times.
  const START_ANGLES = { A: Math.PI, B: -0.2, C: -0.8975979010256552 };
  const HANDLES = ["A", "B", "C"];
  const OPTIONS = ["names", "hint"];
  const EDGE = 1e-6;

  const pt = (x, y) => ({ x, y });
  const add = (p, q) => pt(p.x + q.x, p.y + q.y);
  const sub = (p, q) => pt(p.x - q.x, p.y - q.y);
  const mul = (p, k) => pt(p.x * k, p.y * k);
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const dist = (p, q) => Math.sqrt(sqDist(p, q));
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  /** GeoSDoub.FindOrientation: +1 when c is left of the directed line a→b. */
  function orientation(a, b, c) {
    const v = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
    return v > 0 ? 1 : -1;
  }

  /** GeoSDoub.Intersect of two infinite lines; its parallel cut-off is |det| < 1. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return pt(NaN, NaN);
    return pt((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
  }

  /** GeoSDoub.FindCircumcenter, using the same two perpendicular bisectors. */
  function circumcenter(a, b, c) {
    const m1 = pt((a.x + b.x) / 2, (a.y + b.y) / 2);
    const m2 = pt((b.x + c.x) / 2, (b.y + c.y) / 2);
    return intersect(
      m1, add(m1, pt(b.y - a.y, -(b.x - a.x))),
      m2, add(m2, pt(c.y - b.y, -(c.x - b.x))),
    );
  }

  /** PatrunoCanvas.GetCircle: radius is the mean of the three distances. */
  function getCircle(a, b, c) {
    const center = circumcenter(a, b, c);
    const radius = (dist(center, a) + dist(center, b) + dist(center, c)) / 3;
    return { center, radius };
  }

  /*
   * GeoSDoub.Intersect(DoubCircle, DoubLine). The applet picks IntersectX when
   * |line.m1.y - line.m2.y| > 1 and IntersectY when |line.m1.x - line.m2.x| > 1;
   * both solve a quadratic and list the '+' root first.
   */
  function circleLineIntersections(m, d, circle) {
    const O = circle.center, R0 = circle.radius;
    if (Math.abs(d.y) > 1) {
      const slope = d.x / d.y;
      const intercept = m.x - slope * m.y;
      const qa = slope * slope + 1;
      const qb = slope * (intercept - O.x) - O.y;
      const qc = O.y * O.y + (intercept - O.x) ** 2 - R0 * R0;
      const disc = qb * qb - qa * qc;
      if (disc < 0) return null;
      const root = Math.sqrt(disc);
      const y1 = (-qb + root) / qa, y2 = (-qb - root) / qa;
      return [pt(slope * y1 + intercept, y1), pt(slope * y2 + intercept, y2)];
    }
    if (Math.abs(d.x) > 1) {
      const slope = d.y / d.x;
      const intercept = m.y - slope * m.x;
      const qa = slope * slope + 1;
      const qb = slope * (intercept - O.y) - O.x;
      const qc = O.x * O.x + (intercept - O.y) ** 2 - R0 * R0;
      const disc = qb * qb - qa * qc;
      if (disc < 0) return null;
      const root = Math.sqrt(disc);
      const x1 = (-qb + root) / qa, x2 = (-qb - root) / qa;
      return [pt(x1, slope * x1 + intercept), pt(x2, slope * x2 + intercept)];
    }
    return null;
  }

  /** GeoSDoub.NearestPoint(p, a, b), including its |a-p|² < 0.1 early return. */
  function nearestPoint(p, a, b) {
    if (sqDist(a, p) < 0.1) return p;
    const v = sub(b, a);
    const len2 = dot(v, v);
    if (!Number.isFinite(len2) || len2 === 0) return null;
    const t = dot(v, sub(p, a)) / len2;
    return add(a, mul(v, t));
  }

  /** PatrunoCanvas.FindP: arc midpoint on the same side of AB as C. */
  function findP(a, b, c, circle) {
    const mid = pt((a.x + b.x) / 2, (a.y + b.y) / 2);
    const perp = pt(b.y - a.y, -(b.x - a.x));
    const ends = circleLineIntersections(mid, perp, circle);
    if (!ends || !finite(ends[0]) || !finite(ends[1])) return null;
    const side = orientation(a, b, c);
    return orientation(a, b, ends[0]) === side ? ends[0] : ends[1];
  }

  /** PatrunoCanvas.FindF: K + (|C-L| / |C-K|)(C-K). */
  function findF(c, k, l) {
    const den = dist(c, k);
    if (!Number.isFinite(den) || den === 0) return null;
    const t = dist(c, l) / den;
    return add(k, mul(sub(c, k), t));
  }

  /** The unsigned angle at vertex v, for the proof's ∠PAC = ∠PBC claim. */
  function angle(p, v, q) {
    const u = sub(p, v), w = sub(q, v);
    const den = Math.sqrt(dot(u, u) * dot(w, w));
    if (!den) return NaN;
    return Math.acos(clamp(dot(u, w) / den, -1, 1));
  }

  /** PatrunoCanvas.start(): a circle of radius 90 at the centre of the board. */
  function startPosition() {
    return {
      A: pt(CX + R * Math.cos(START_ANGLES.A), CY + R * Math.sin(START_ANGLES.A)),
      B: pt(CX + R * Math.cos(START_ANGLES.B), CY + R * Math.sin(START_ANGLES.B)),
      C: pt(CX + R * Math.cos(START_ANGLES.C), CY + R * Math.sin(START_ANGLES.C)),
    };
  }

  function clampPoint(p) {
    if (!finite(p)) return null;
    return pt(clamp(p.x, EDGE, WIDTH - EDGE), clamp(p.y, EDGE, HEIGHT - EDGE));
  }

  /** A fresh picture. The two checkboxes start as they do in the second embed. */
  function start(options) {
    const o = options || {};
    const s = startPosition();
    for (const name of HANDLES) {
      if (finite(o[name])) s[name] = clampPoint(o[name]);
    }
    s.names = o.names === undefined ? true : !!o.names;
    s.hint = o.hint === undefined ? false : !!o.hint;
    s.moves = 0;
    s.explored = false;
    return s;
  }

  /**
   * The whole construction at one position, in board units. `measurements`
   * holds the lengths and angles used by the page and by the logic test.
   */
  function compute(s) {
    const { A, B, C } = s;
    const empty = { noDraw: true, ok: false, circle: null, P: null, M: null, K: null, L: null, F: null, ac: 0, bc: 0, longer: "", measurements: null };
    if (!finite(A) || !finite(B) || !finite(C)) return empty;
    // Compute(): with AB shorter than one board unit the applet draws only
    // the two sides through C and leaves the rest of the construction alone.
    if (dist(A, B) < 1) return empty;
    const circle = getCircle(A, B, C);
    const P = findP(A, B, C, circle);
    if (!P || !finite(P) || !finite(circle.center)) {
      return { ...empty, noDraw: false, circle, P };
    }
    // Compute(): equal chords go to the B branch (the test is strictly >).
    const ac = dist(A, C), bc = dist(B, C);
    const K = ac > bc ? A : B;
    const L = ac > bc ? B : A;
    const M = nearestPoint(P, K, C);
    const F = findF(C, K, L);
    const ok = finite(M) && finite(F) && finite(circle.center) &&
      Number.isFinite(circle.radius);
    if (!ok) return { noDraw: false, ok: false, circle, P, M, F, K, L, ac, bc, longer: ac > bc ? "AC" : "BC", measurements: null };
    const measurements = {
      ac, bc,
      ap: dist(P, A), bp: dist(P, B), pc: dist(P, C),
      am: dist(A, M), bm: dist(B, M), cm: dist(C, M), cl: dist(C, L),
      af: dist(F, K), fm: dist(F, M), fp: dist(F, P),
      anglePAC: angle(P, A, C), anglePBC: angle(P, B, C),
      footOnChord: dot(sub(P, M), sub(C, K)),
    };
    return { noDraw: false, ok: true, circle, P, M, K, L, F, ac, bc, longer: ac > bc ? "AC" : "BC", measurements };
  }

  /** The moves a player can make: drag a vertex, check an option, reset. */
  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: state[name] })),
      ...OPTIONS.map((option) => ({ type: "option", option })),
      { type: "reset" },
    ];
  }

  /** The position after a move, or null when the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name)) return null;
      const p = clampPoint(m.point);
      if (!p) return null;
      next = { ...state, [m.name]: p };
    } else if (m.type === "option") {
      if (!OPTIONS.includes(m.option)) return null;
      next = { ...state, [m.option]: !state[m.option] };
    } else if (m.type === "reset") {
      // The applet has no reset control; this restores its opening picture
      // but keeps the player's two checkbox choices, like Pappus' Reset.
      next = { ...start(), names: state.names, hint: state.hint };
    }
    if (!next) return null;
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** An illustration has no win or loss: one change counts as explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, CX, CY, R, START_ANGLES, HANDLES, OPTIONS, EDGE,
    pt, add, sub, mul, dot, cross, clamp, finite, sqDist, dist,
    orientation, intersect, circumcenter, getCircle, circleLineIntersections,
    nearestPoint, findP, findF, angle, startPosition, clampPoint,
    start, compute, legalMoves, move, result,
  };
})();
