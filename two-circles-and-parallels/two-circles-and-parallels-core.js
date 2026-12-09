"use strict";

/*
 * Two Circles And Parallels, from Alexander Bogomolny's applet
 * TwoCirclesAndParallels (a Mathematical Droodle on cut-the-knot.org:
 * problem 3 of the 34th USAMO, 2005).
 *
 * Let P lie on the side AB of triangle ABC. CircleA is the circumcircle of
 * APC and CircleB the circumcircle of BPC. Let Q be another point of AB.
 * Through Q draw the parallel to AC meeting CircleB again at A', and the
 * parallel to BC meeting CircleA again at B'. The page claims that
 * P, Q, A' and B' are concyclic and that A', C and B' are collinear.
 *
 * The applet's SelectPoint chooses which intersection is A' or B': if Q is
 * inside the circle it takes the intersection on the same side of AB as C;
 * if Q is outside (or on) the circle it takes the farther of the two
 * intersections from Q. The second rule matters: in the opening drawing Q
 * is outside CircleA and both intersections with the parallel to BC lie on
 * C's side of AB, and only the farther one, B', makes the theorem true.
 * That choice is kept here exactly.
 *
 * One deliberate difference from the applet follows the page instead: the
 * applet restricts P and Q to the whole line AB (RestrictToLine is the
 * nearest point of the infinite line), but the page states the puzzle with
 * P on the side AB and Q on the segment AB. Dragged onto the extension of
 * AB, the applet's construction can fail (the check script shows this with
 * a literal transcription), so here P and Q are clamped to the segment AB,
 * as the page states. A and B carry P and Q at the same fraction of AB,
 * exactly as the applet's UpgradePoints does.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, TwoCirclesAndParallelsCore, so the page
 * loads it with a plain <script> and the check script loads it in Node.
 * The position is plain data, so it can be saved and handed to the tutor.
 *
 * Circumcentres use the closed-form perpendicular-bisector determinant and
 * the radius is the mean of the three distances from the centre, which is
 * the applet's own GetCircle; in exact arithmetic the three distances are
 * equal. Line-circle intersections solve the parametric quadratic along
 * the parallel direction.
 */
const TwoCirclesAndParallelsCore = (() => {
  const WIDTH = 450;
  const HEIGHT = 400;
  const MARGIN = 12;
  const COEF_P = 0.7;               // applet: P = 0.7*A + 0.3*B at the start
  const COEF_Q = 0.4;               // applet: Q = 0.4*A + 0.6*B at the start
  const NEAR = 1;                   // applet Compute guard: dist(P,A) > 1
  const MIN_SIDE = 20;
  const MIN_AREA = 400;
  const POINTS = ["A", "B", "C", "P", "Q"];
  const OPTIONS = ["showNames", "showHint"];

  const copy = (p) => ({ x: p.x, y: p.y });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const clampToBoard = (p) => ({
    x: clamp(p.x, MARGIN, WIDTH - MARGIN),
    y: clamp(p.y, MARGIN, HEIGHT - MARGIN),
  });
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const dist = (p, q) => Math.sqrt(sqDist(p, q));
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const cross = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const crossDir = (u, v) => u.x * v.y - u.y * v.x;
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });

  /** The applet's coefficient convention: coef*A + (1-coef)*B, in [0, 1]. */
  function along(A, B, coef) {
    const t = clamp(coef, 0, 1);
    return { x: A.x * t + B.x * (1 - t), y: A.y * t + B.y * (1 - t) };
  }

  /** Applet UpgradePoints: coef = ((p-B).(A-B)) / |A-B|^2, clamped to the
   *  segment here (the page puts P and Q on the segment AB). */
  function projectionCoef(A, B, p) {
    const d = sqDist(A, B);
    if (d < 1e-12) return COEF_P;
    return clamp(dot(sub(p, B), sub(A, B)) / d, 0, 1);
  }

  /** The point of segment AB nearest p (used to keep a handle on AB). */
  function projectToSegment(A, B, p) {
    const coef = projectionCoef(A, B, p);
    return along(A, B, coef);
  }

  /** Circumcentre by the perpendicular-bisector determinant. */
  function circumcenter(p0, p1, p2) {
    const d = 2 * (p0.x * (p1.y - p2.y) + p1.x * (p2.y - p0.y) + p2.x * (p0.y - p1.y));
    if (!Number.isFinite(d) || Math.abs(d) < 1e-12) return { x: NaN, y: NaN };
    const s0 = p0.x * p0.x + p0.y * p0.y;
    const s1 = p1.x * p1.x + p1.y * p1.y;
    const s2 = p2.x * p2.x + p2.y * p2.y;
    return {
      x: (s0 * (p1.y - p2.y) + s1 * (p2.y - p0.y) + s2 * (p0.y - p1.y)) / d,
      y: (s0 * (p2.x - p1.x) + s1 * (p0.x - p2.x) + s2 * (p1.x - p0.x)) / d,
    };
  }

  /** Applet GetCircle: centre from the circumcentre, radius the mean of
   *  its three distances to the defining points. */
  function getCircle(p0, p1, p2) {
    const o = circumcenter(p0, p1, p2);
    const r = (dist(o, p0) + dist(o, p1) + dist(o, p2)) / 3;
    return { x: o.x, y: o.y, r };
  }

  /** Sign of the turn p -> q -> r (+1 or -1), as GeoSDoub.FindOrientation.
   *  Only equality of two orientations is ever used, so the sign
   *  convention cancels. */
  function findOrientation(p, q, r) {
    return cross(p, q, r) > 0 ? 1 : -1;
  }

  /** Intersections of the line through Q in the direction of (towards - C)
   *  with a circle, by the parametric quadratic. Returns [] or [p, q]
   *  (a double point twice when tangent). */
  function lineCircle(Q, towards, C, circle) {
    if (!finite(Q) || !finite(towards) || !finite(C) || !finite(circle) ||
        !Number.isFinite(circle.r)) return [];
    const dir = sub(towards, C);
    const len = Math.hypot(dir.x, dir.y);
    if (!(len > 1e-12)) return [];
    const u = { x: dir.x / len, y: dir.y / len };
    const w = sub(Q, circle);
    const b = dot(w, u);
    const c = dot(w, w) - circle.r * circle.r;
    const disc = b * b - c;
    if (disc < 0) return [];
    const s = Math.sqrt(disc);
    return [
      { x: Q.x + u.x * (-b + s), y: Q.y + u.y * (-b + s) },
      { x: Q.x + u.x * (-b - s), y: Q.y + u.y * (-b - s) },
    ];
  }

  /** Is Q strictly inside the circle? The applet tests dist < radius; the
   *  tiny tolerance keeps Q exactly on the circle (which happens whenever
   *  Q = P, since P is on both circles) on the outside branch, as the
   *  applet's >= comparison intends, instead of leaving it to rounding. */
  function insideCircle(Q, circle) {
    return dist(Q, circle) < circle.r - 1e-9 * Math.max(1, circle.r);
  }

  /** TwoCirclesAndParallelsCanvas.SelectPoint, semantically: the parallel
   *  through Q to the line C->towards meets the circle at two points.
   *  Inside the circle, take the one on C's side of AB; outside, take the
   *  farther from Q (ties keep the first, as the applet's >= does). */
  function selectPoint(Q, towards, C, A, B, circle) {
    const hits = lineCircle(Q, towards, C, circle);
    if (!hits.length) return null;
    if (hits.length === 1) return hits[0];
    if (insideCircle(Q, circle)) {
      return findOrientation(hits[0], A, B) === findOrientation(C, A, B) ? hits[0] : hits[1];
    }
    return dist(Q, hits[0]) >= dist(Q, hits[1]) ? hits[0] : hits[1];
  }

  /** Angle at the vertex, in [0, PI] (GeoSDoub.ComputeAngle). */
  function angleAt(vertex, p, q) {
    const u = sub(p, vertex), v = sub(q, vertex);
    const du = Math.hypot(u.x, u.y), dv = Math.hypot(v.x, v.y);
    if (!du || !dv) return NaN;
    return Math.acos(clamp(dot(u, v) / (du * dv), -1, 1));
  }

  function defaultStart() {
    /* The applet's opening drawing on its 450x400 page (Java integer
       division): A = (450/6, 3*400/4), B = (5*450/6, A.y),
       C = (450/2, 1.5*(400/5)). */
    const A = { x: 75, y: 300 };
    const B = { x: 375, y: 300 };
    const C = { x: 225, y: 120 };
    return { A, B, C, P: along(A, B, COEF_P), Q: along(A, B, COEF_Q) };
  }

  /** The position a new exploration starts from. Individual points and
   *  the along-AB coefficients may be overridden (the check uses this).
   *  Names start shown: the applet page passes ShowNames=1 and its panel
   *  sets the names checkbox from it. The hint checkbox starts unticked. */
  function start(options) {
    const o = options || {}, d = defaultStart();
    const s = { moves: 0, explored: false };
    for (const key of ["A", "B", "C"]) {
      s[key] = o[key] && finite(o[key]) ? copy(o[key]) : copy(d[key]);
    }
    s.coefP = Number.isFinite(o.coefP) ? clamp(o.coefP, 0, 1) : COEF_P;
    s.coefQ = Number.isFinite(o.coefQ) ? clamp(o.coefQ, 0, 1) : COEF_Q;
    if (o.P && finite(o.P)) s.coefP = projectionCoef(s.A, s.B, o.P);
    if (o.Q && finite(o.Q)) s.coefQ = projectionCoef(s.A, s.B, o.Q);
    s.P = along(s.A, s.B, s.coefP);
    s.Q = along(s.A, s.B, s.coefQ);
    s.showNames = o.showNames === undefined ? true : !!o.showNames;
    s.showHint = o.showHint === undefined ? false : !!o.showHint;
    return s;
  }

  /** The five draggable points. A' and B' are constructed, not dragged. */
  function legalMoves() {
    return POINTS.slice();
  }

  /** Drag a point. A and B carry P and Q at the same fractions of AB
   *  (applet UpgradePoints); P and Q snap onto the segment AB and update
   *  their fractions; C moves freely. Refuses a collapsed triangle. */
  function movePoint(s, name, p) {
    if (POINTS.indexOf(name) < 0 || !p || !finite(p)) return s;
    const q = clampToBoard(p);
    const pts = {};
    for (const key of POINTS) pts[key] = copy(s[key]);
    let coefP = s.coefP, coefQ = s.coefQ;

    if (name === "A" || name === "B") {
      pts[name] = q;
      pts.P = along(pts.A, pts.B, coefP);
      pts.Q = along(pts.A, pts.B, coefQ);
    } else if (name === "P") {
      coefP = projectionCoef(s.A, s.B, q);
      pts.P = along(s.A, s.B, coefP);
    } else if (name === "Q") {
      coefQ = projectionCoef(s.A, s.B, q);
      pts.Q = along(s.A, s.B, coefQ);
    } else {
      pts.C = q;
    }

    const bad = POINTS.some((key) => !finite(pts[key]) ||
      pts[key].x < MARGIN - 1e-9 || pts[key].x > WIDTH - MARGIN + 1e-9 ||
      pts[key].y < MARGIN - 1e-9 || pts[key].y > HEIGHT - MARGIN + 1e-9) ||
      dist(pts.A, pts.B) < MIN_SIDE ||
      Math.abs(cross(pts.A, pts.B, pts.C)) < MIN_AREA;
    if (bad) return s;
    return Object.assign({}, s, pts, {
      coefP, coefQ, moves: s.moves + 1, explored: true,
    });
  }

  /** The two display options from the applet's panel. */
  function setOption(s, key, value) {
    if (OPTIONS.indexOf(key) < 0) return s;
    return Object.assign({}, s, { [key]: !!value, explored: true });
  }

  /** Restore the opening drawing, keeping the display options. */
  function reset(s) {
    return start({ showNames: s.showNames, showHint: s.showHint });
  }

  /** Everything the page draws, recomputed from the five points. */
  function compute(s) {
    const { A, B, C, P, Q } = s;
    const base = {
      A, B, C, P, Q, Ap: null, Bp: null,
      circleA: null, circleB: null, circleP: null,
      collinearDist: null, cyclicErr: null,
      parallelSinA: null, parallelSinB: null,
      sameSideA: null, sameSideB: null, qInsideA: null, qInsideB: null,
      hintAngles: [], degenerate: true, noDraw: false,
    };
    /* Applet Compute: a circle through a point within 1 of P is not
       recomputed, and failures set NoDraw. Here that is one guard. */
    if (dist(P, A) <= NEAR || dist(P, B) <= NEAR) {
      return Object.assign(base, { noDraw: true });
    }

    const circleA = getCircle(A, C, P);
    const circleB = getCircle(B, C, P);
    if (!finite(circleA) || !finite(circleB) ||
        !Number.isFinite(circleA.r) || !Number.isFinite(circleB.r)) {
      return Object.assign(base, { circleA, circleB });
    }
    /* Bp = SelectPoint(B, CircleA); Ap = SelectPoint(A, CircleB). */
    const Bp = selectPoint(Q, B, C, A, B, circleA);
    const Ap = selectPoint(Q, A, C, A, B, circleB);
    const out = Object.assign(base, { circleA, circleB, Ap, Bp });
    if (!Ap || !Bp) return out;

    const circleP = getCircle(Ap, Bp, P);
    const sideC = cross(A, B, C);
    const lineLen = dist(Ap, Bp);
    const sinOf = (u, v) => {
      const du = Math.hypot(u.x, u.y), dv = Math.hypot(v.x, v.y);
      return du && dv ? crossDir(u, v) / (du * dv) : null;
    };
    out.circleP = finite(circleP) && Number.isFinite(circleP.r) ? circleP : null;
    out.collinearDist = lineLen > 1e-12 ? cross(Ap, Bp, C) / lineLen : null;
    out.cyclicErr = out.circleP ? dist(out.circleP, Q) - out.circleP.r : null;
    out.parallelSinA = sinOf(sub(Ap, Q), sub(A, C));
    out.parallelSinB = sinOf(sub(Bp, Q), sub(B, C));
    out.sameSideA = cross(A, B, Ap) * sideC > 0;
    out.sameSideB = cross(A, B, Bp) * sideC > 0;
    out.qInsideA = insideCircle(Q, circleA);
    out.qInsideB = insideCircle(Q, circleB);
    out.degenerate = false;

    /* The applet's hint marks three families of equal angles:
       group 1 sets angle at A' (Bp,P) and at Q (A,Bp) against angle B;
       group 2 sets angle at B' (C,P) and at Q (Ap,B) against angle A;
       group 3 sets the angles at P and Q subtending A'B' against angle C. */
    const triples = [
      [1, Ap, Bp, P], [1, B, A, C], [1, Q, A, Bp],
      [2, Bp, C, P], [2, Q, Ap, B], [2, A, C, B],
      [3, P, Ap, Bp], [3, Q, Ap, Bp], [3, C, A, B],
    ];
    out.hintAngles = triples.map(([group, vertex, p, q]) => ({
      group, vertex: copy(vertex), p: copy(p), q: copy(q),
      value: angleAt(vertex, p, q),
    }));
    return out;
  }

  /** The line under the drawing. An illustration has no winner. */
  function describe(s) {
    const g = compute(s);
    if (g.noDraw) return "Move P away from A and B so both circles can be drawn.";
    if (g.degenerate) return "Move the points so the two parallels meet the circles again.";
    return "A', C and B' are on one straight line, and P, Q, A' and B' are on one circle. Drag any point to test it.";
  }

  /** No win, loss or finish: this is a demonstration the player explores. */
  function result() {
    return null;
  }

  return {
    WIDTH, HEIGHT, MARGIN, COEF_P, COEF_Q, NEAR, MIN_SIDE, MIN_AREA,
    POINTS, OPTIONS,
    copy, finite, clamp, clampToBoard, sqDist, dist, sub, dot, cross,
    crossDir, midpoint, along, projectionCoef, projectToSegment,
    circumcenter, getCircle, findOrientation, lineCircle, insideCircle, selectPoint,
    angleAt, start, legalMoves, movePoint, setOption, reset, compute,
    describe, result,
  };
})();
