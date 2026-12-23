"use strict";

/*
 * Straight Lines In Circle, from Alexander Bogomolny's applet StraightLinesInCircle
 * ("Triangle Sliding on Two Straight Lines").
 *
 * Two straight lines cross at O. A triangle ABP has A on one line and B on the
 * other, and its size and shape stay the same (A and B slide, |AB| is fixed).
 * The picture is a droodle: the third vertex P always lands on one more
 * straight line through O, and on the circle through O, A and B.
 *
 * The idea the code relies on: the two angles of the triangle at A and B are
 * stored (angA, angB), not the position of P. P is where the two rays at those
 * angles meet. Because the angles at A and B always add up to the angle
 * between the two lines (as directed angles, mod pi), O, A, B and P are
 * concyclic and the angle POA never changes however A and B slide. When a
 * line is turned, one stored angle is kept and the other is adjusted to keep
 * that sum, as the applet's UpgradeX and UpgradeY do.
 *
 * This file is the logic only: no document, no window. It defines one global,
 * StraightLinesInCircleCore. The position is plain data (numbers and one
 * object of three booleans); each function returns a new position.
 *
 * Coordinates are the applet's: screen pixels, y downward, in a 400 x 250 box.
 */
const StraightLinesInCircleCore = (() => {
  const W = 400, H = 250;
  const MARGIN = 3;           // points stay this far inside the box
  const MIN_ARM = 30;         // X and Y stay this far from O
  const MIN_SIN = 0.1;        // the lines never get closer than about 6 degrees
  const SIDE = 1;             // the applet's Rotate signs (-1 at B, +1 at A): P opposite O
  const TAU = 2 * Math.PI;

  const P = (x, y) => ({ x, y });
  const sub = (a, b) => P(a.x - b.x, a.y - b.y);
  const add = (a, b) => P(a.x + b.x, a.y + b.y);
  const mul = (a, t) => P(a.x * t, a.y * t);
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const copy = (p) => P(p.x, p.y);

  /** Wrap an angle into (-pi, pi]. */
  function wrap(t) {
    let r = t % TAU;
    if (r > Math.PI) r -= TAU;
    if (r <= -Math.PI) r += TAU;
    return r;
  }
  /** Directed angle from vector u to vector v (screen coordinates). */
  const dirAngle = (u, v) => Math.atan2(cross(u, v), dot(u, v));
  /** Rotate v by t; sg = +1 or -1 picks the turning direction (GeoSDoub.Rotate). */
  function rotate(v, t, sg) {
    const c = Math.cos(t), s = Math.sin(t);
    return P(c * v.x - sg * s * v.y, sg * s * v.x + c * v.y);
  }
  /** Intersection of the lines a + t d1 and b + u d2, or null if parallel. */
  function intersectLines(a, d1, b, d2) {
    const den = cross(d1, d2);
    if (Math.abs(den) < 1e-12) return null;
    const t = cross(sub(b, a), d2) / den;
    return P(a.x + d1.x * t, a.y + d1.y * t);
  }
  /** Foot of the perpendicular from p to the line through o with direction d. */
  function project(p, o, d) {
    const u = mul(d, 1 / Math.hypot(d.x, d.y));
    return add(o, mul(u, dot(sub(p, o), u)));
  }
  /** Where the circle (c, r) meets the line through o with direction d: 0 to 2 points. */
  function circleLine(c, r, o, d) {
    const u = mul(d, 1 / Math.hypot(d.x, d.y));
    const f = add(o, mul(u, dot(sub(c, o), u)));
    const h2 = r * r - dist(c, f) ** 2;
    if (!(h2 >= 0)) return [];
    const h = Math.sqrt(h2);
    return [add(f, mul(u, h)), add(f, mul(u, -h))];
  }
  /** The one of the points nearest to p. */
  function nearest(points, p) {
    return points.reduce((best, q) => (dist(q, p) < dist(best, p) ? q : best));
  }
  function circumcenter(a, b, c) {
    const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
    if (Math.abs(d) < 1e-9) return null;
    const a2 = a.x * a.x + a.y * a.y, b2 = b.x * b.x + b.y * b.y, c2 = c.x * c.x + c.y * c.y;
    return P((a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
             (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d);
  }

  /** The position a new game starts from: the applet's opening picture. */
  function start() {
    const O = P(100, 190), X = P(320, 190), Y = P(100, 50);
    const A = P(167, 190), B = P(100, 140);
    return {
      O, X, Y, A, B,
      len: dist(A, B),
      angB: Math.PI / 6,   // the angle at B (the applet's PAngles.x)
      angA: Math.PI / 3,   // the angle at A (the applet's PAngles.y)
      options: { names: true, hint: false, trace: false },
    };
  }

  /** The third vertex: where the rays at A and B meet (UpgradePFromAngles). */
  function pointP(s) {
    const atA = rotate(sub(s.B, s.A), s.angA, SIDE);
    const atB = rotate(sub(s.A, s.B), s.angB, -SIDE);
    return intersectLines(s.A, atA, s.B, atB);
  }

  /** Angle between the two lines at O, from ray OX to ray OY, directed. */
  const lineAngle = (s) => dirAngle(sub(s.X, s.O), sub(s.Y, s.O));

  /** The circle shown: through A, P, B when O is close to A or B, else A, O, B. */
  function circle(s) {
    const p = pointP(s);
    const near = dist(s.O, s.A) < 5 || dist(s.O, s.B) < 5;
    const c = near ? circumcenter(s.A, p, s.B) : circumcenter(s.A, s.O, s.B);
    if (!c) return null;
    const r = (dist(c, s.A) + dist(c, s.B) + dist(c, near ? p : s.O)) / 3; // the applet averages
    return { c, r };
  }

  const inBox = (p) => p.x >= MARGIN && p.x <= W - MARGIN && p.y >= MARGIN && p.y <= H - MARGIN;
  function valid(s) {
    const p = pointP(s);
    return !!p && [s.O, s.X, s.Y, s.A, s.B, p].every(inBox);
  }
  function withOptions(s, changes) {
    return Object.assign({}, s, { options: Object.assign({}, s.options, changes) });
  }

  /**
   * Drag point `name` ("O", "X", "Y", "A", "B" or "P") to `to`.
   * Returns the new position, or the same one when the drag is not allowed.
   */
  function drag(s, name, to) {
    const next = Object.assign({}, s);
    const dX = sub(s.X, s.O), dY = sub(s.Y, s.O);
    if (name === "A" || name === "B") {
      // The dragged point follows its line; the other keeps |AB| (UpgradeB / UpgradeA).
      const moveA = name === "A";
      const mover = moveA ? project(to, s.O, dX) : project(to, s.O, dY);
      const other = moveA ? s.B : s.A;
      const otherDir = moveA ? dY : dX;
      let hits = circleLine(mover, s.len, s.O, otherDir);
      if (hits.length) {
        const q = nearest(hits, other);
        if (moveA) { next.A = mover; next.B = q; } else { next.B = mover; next.A = q; }
      } else {
        // No room: the dragged point is pulled back (the applet does this on release).
        hits = circleLine(other, s.len, s.O, moveA ? dX : dY);
        if (!hits.length) return s;
        const q = nearest(hits, mover);
        if (moveA) next.A = q; else next.B = q;
      }
    } else if (name === "P") {
      const circ = circle(s);
      if (!circ) return s;
      const v = sub(to, circ.c), n = Math.hypot(v.x, v.y);
      if (n < 1e-9) return s;
      const p = add(circ.c, mul(v, circ.r / n));
      if (dist(p, s.A) < 2 || dist(p, s.B) < 2) return s;
      next.angA = wrap(SIDE * dirAngle(sub(s.B, s.A), sub(p, s.A)));
      next.angB = wrap(-SIDE * dirAngle(sub(s.A, s.B), sub(p, s.B)));
    } else if (name === "X" || name === "Y") {
      const arm = sub(to, s.O);
      if (Math.hypot(arm.x, arm.y) < MIN_ARM) return s;
      const fixed = name === "X" ? dY : dX;
      const sin = cross(arm, fixed) / (Math.hypot(arm.x, arm.y) * Math.hypot(fixed.x, fixed.y));
      if (Math.abs(sin) < MIN_SIN) return s;
      if (name === "X") {
        next.X = copy(to);
        const hits = circleLine(s.B, s.len, s.O, arm);
        if (!hits.length) return s;
        next.A = nearest(hits, s.A);
        next.angA = wrap(-SIDE * lineAngle(next) - s.angB);
      } else {
        next.Y = copy(to);
        const hits = circleLine(s.A, s.len, s.O, arm);
        if (!hits.length) return s;
        next.B = nearest(hits, s.B);
        next.angB = wrap(-SIDE * lineAngle(next) - s.angA);
      }
    } else if (name === "O") {
      const d = sub(to, s.O);
      for (const k of ["O", "X", "Y", "A", "B"]) next[k] = add(s[k], d);
    } else {
      return s;
    }
    return valid(next) ? next : s;
  }

  function setOption(s, name, on) {
    return withOptions(s, { [name]: !!on });
  }

  /** The numbers the picture and the tutor use. */
  function geometry(s) {
    const p = pointP(s);
    const apb = dirAngle(sub(s.A, p), sub(s.B, p));
    return {
      O: s.O, X: s.X, Y: s.Y, A: s.A, B: s.B, P: p,
      circle: circle(s),
      lengthAB: dist(s.A, s.B),
      angleAOB: Math.abs(dirAngle(sub(s.A, s.O), sub(s.B, s.O))),
      angleAPB: Math.abs(apb),
      angleAtA: s.angA, angleAtB: s.angB,
      angleLines: Math.abs(lineAngle(s)),
      lineOP: p ? Math.atan2(p.y - s.O.y, p.x - s.O.x) : null,
    };
  }

  /** One line for the status text. */
  function describe(s) {
    const g = geometry(s);
    const deg = (t) => Math.round((t * 180) / Math.PI);
    return "The two lines meet at " + deg(g.angleLines) + "°; the angle at P is " + deg(g.angleAPB) +
      "°, the angle at O is " + deg(g.angleAOB) + "°.";
  }

  return {
    W, H, start, drag, setOption, pointP, circle, geometry, describe, valid,
  };
})();
