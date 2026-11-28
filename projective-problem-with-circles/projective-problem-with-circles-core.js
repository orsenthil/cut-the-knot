"use strict";

/*
 * Projective Problem with Circles — the geometry behind Bogomolny's applet
 * ProjectiveProblemWithCircles (the live cut-the-knot page still embeds it).
 *
 * The applet puts M and N on a chord of a fixed circle and lets P glide around
 * that circle. It lays off BM = MP to the left of M and CN = NP to the right of
 * N, then draws through B and C two lines making half the angle MPN with BC.
 * Their crossing is A. The page claims that triangle ABC is isosceles, that
 * 2*angle(MAN) + angle(MPN) = 180 degrees, and that as P runs round its circle
 * A runs round another circle whose centre Q is an arc midpoint of MN and lies
 * on AP. This file is that construction only: no document, no window, no
 * storage, one global. Positions are plain data so the page and the tutor can
 * share them. The numeric routines follow the applet's GeoSDoub bytecode,
 * including its |determinant| < 1 parallel cut-off and its averaged
 * circumcircle radius.
 */

const ProjectiveProblemWithCirclesCore = (() => {
  // The applet's HTML declares 500 by 450; its panel slider is
  // new Scrollbar(HORIZONTAL, 0, 5, -60, 65), so DY is an integer -60..65.
  const VIEW = { width: 500, height: 450 };
  const DY_MIN = -60;
  const DY_MAX = 65;
  const DY0 = 0;
  const ANGLE0 = Math.PI / 6; // the applet's reset(): 0.5235987755982988
  const OPTIONS = ["showNames", "premise", "statement", "hint"];
  const MIN_SEGMENT = 1; // Compute() refuses PM <= 1 or PN <= 1

  const P = (x, y) => ({ x, y });
  const add = (a, b) => P(a.x + b.x, a.y + b.y);
  const sub = (a, b) => P(a.x - b.x, a.y - b.y);
  const mul = (a, t) => P(a.x * t, a.y * t);
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const sqDist = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  const dist = (a, b) => Math.sqrt(sqDist(a, b));
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const midpoint = (a, b) => P((a.x + b.x) / 2, (a.y + b.y) / 2);

  /** GeoSDoub.ComputeAngle(a,b,c): the angle at the FIRST argument. */
  function angle(a, b, c) {
    const s = dist(a, b), t = dist(a, c), u = dist(b, c);
    if (!s || !t) return NaN;
    // The applet hands acos its raw quotient; clamping only guards rounding.
    return Math.acos(clamp((s * s + t * t - u * u) / (2 * s * t), -1, 1));
  }

  /** GeoSDoub.FindOrientation(a,b,c), positive for a counter-clockwise turn. */
  function orientation(a, b, c) {
    return cross(sub(b, a), sub(c, a)) > 0 ? 1 : -1;
  }

  /**
   * GeoSDoub.ComputeSignedAngle(a,b,c): angle at a from ray a->b to ray a->c,
   * with the applet's near-antipodal 0.99 special case.
   */
  function signedAngle(a, b, c) {
    const s = dist(a, b), t = dist(a, c), u = dist(b, c);
    if (!s || !t) return NaN;
    const cos = (s * s + t * t - u * u) / (2 * s * t);
    const value = Math.acos(clamp(cos, -1, 1));
    if (value > 0.99 && dot(sub(b, a), sub(c, a)) < 0) return Math.PI;
    return orientation(a, b, c) === 1 ? value : -value;
  }

  /** GeoSDoub.Rotate(p,q,angle,sign): rotate q around p in screen coordinates. */
  function rotate(p, q, th, sign) {
    const cs = Math.cos(th), sn = Math.sin(th);
    const dx = q.x - p.x, dy = q.y - p.y;
    return P(p.x + cs * dx - sign * sn * dy, p.y + sign * sn * dx + cs * dy);
  }

  /** GeoSDoub.Intersect(a,b,c,d): NaN point when |det| < 1 (pixel units). */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return P(NaN, NaN);
    return P((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
  }

  /** GeoSDoub.FindCircumcenter, then GetCircumcircle's averaged radius. */
  function findCircumcenter(a, b, c) {
    const m1 = midpoint(a, b), m2 = midpoint(b, c);
    const p1 = P(m1.x + b.y - a.y, m1.y - (b.x - a.x));
    const p2 = P(m2.x + c.y - b.y, m2.y - (c.x - b.x));
    return intersect(m1, p1, m2, p2);
  }

  function circumcircle(a, b, c) {
    const centre = findCircumcenter(a, b, c);
    const r = (dist(centre, a) + dist(centre, b) + dist(centre, c)) / 3;
    return { c: centre, r };
  }

  /** Wrap an angle into (-pi, pi], the range of the applet's stored Angle. */
  function wrapAngle(a) {
    if (!Number.isFinite(a)) return ANGLE0;
    let t = a % (2 * Math.PI);
    if (t <= -Math.PI) t += 2 * Math.PI;
    if (t > Math.PI) t -= 2 * Math.PI;
    return t;
  }

  /** The fixed circle and the chord: applet reset() with the slider at DY. */
  function base(dy, a) {
    const O = P(VIEW.width / 2, VIEW.height / 2);
    const R = dist(O, P(VIEW.width / 2 - VIEW.width / 8, VIEW.height / 2 + dy));
    return {
      O, R,
      M: P(VIEW.width / 2 - VIEW.width / 8, VIEW.height / 2 + dy),
      N: P(VIEW.width / 2 + VIEW.width / 8, VIEW.height / 2 + dy),
      // reset() uses minus sin, and Angle is positive above the centre.
      P: P(O.x + R * Math.cos(a), O.y - R * Math.sin(a)),
    };
  }

  /**
   * The true Q of the page: the arc midpoint of MN on the side of A, which is
   * also the centre of A's circle. (The applet's labelled Q is a separate
   * rightmost-point marker; see the maths section on the page.)
   */
  function arcCentre(O, R, M, N, A) {
    const mid = midpoint(M, N);
    const d = sub(N, M);
    const len = Math.hypot(d.x, d.y);
    if (!len) return P(O.x + R, O.y);
    const u = P(-d.y / len, d.x / len);
    const b = 2 * dot(u, sub(mid, O));
    const c = sqDist(mid, O) - R * R;
    const disc = b * b - 4 * c;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const q1 = add(mid, mul(u, (-b + root) / 2));
    const q2 = add(mid, mul(u, (-b - root) / 2));
    const toward = sub(A, mid);
    return dot(sub(q1, mid), toward) >= dot(sub(q2, mid), toward) ? q1 : q2;
  }

  /** The whole construction in board units, or null in a degenerate picture. */
  function geometry(state) {
    if (!state) return null;
    const dy = clamp(Math.round(state.dy), DY_MIN, DY_MAX);
    const b = base(dy, state.angle);
    const O = b.O, R = b.R, M = b.M, N = b.N, p = b.P;
    const pm = dist(p, M), pn = dist(p, N);
    if (pm <= MIN_SEGMENT || pn <= MIN_SEGMENT) return null;

    // Compute(): lay off the two equal lengths along the base line.
    const B = P(M.x - pm, M.y);
    const C = P(N.x + pn, N.y);
    const mpn = angle(p, M, N);
    const half = mpn / 2;
    const side = p.y >= M.y ? -1 : 1;
    const rotatedC = rotate(B, C, half, side);
    const rotatedB = rotate(C, B, half, -side);
    const A = intersect(B, rotatedC, C, rotatedB);
    if (!finite(A)) return null;

    const bigCircle = circumcircle(A, B, C);
    const onA = circumcircle(A, M, N);
    const Mb = midpoint(p, B), Mc = midpoint(p, C);
    const circleAP = circumcircle(A, Mb, Mc);
    const right = P(bigCircle.c.x + bigCircle.r, bigCircle.c.y);
    // CTKArc.SetAngle(p,q): start from p to Ro, sweep from q back to p.
    const arcL = {
      c: bigCircle.c, r: bigCircle.r, from: A, to: B,
      start: signedAngle(bigCircle.c, A, right),
      value: signedAngle(bigCircle.c, B, A),
    };
    const arcR = {
      c: bigCircle.c, r: bigCircle.r, from: C, to: A,
      start: signedAngle(bigCircle.c, C, right),
      value: signedAngle(bigCircle.c, A, C),
    };
    const Q = arcCentre(O, R, M, N, A);

    return {
      O, R, M, N, P: p, B, C, A, Q, Mb, Mc,
      pm, pn, half, side, mpn,
      man: angle(A, M, N),
      apex: angle(A, B, C),
      baseB: angle(B, C, A),
      baseC: angle(C, A, B),
      bigCircle, circumcircle: onA, circleAP,
      circleM: { c: M, r: pm }, circleN: { c: N, r: pn },
      arcs: [arcL, arcR],
      baseLine: { a: P(0, M.y), b: P(VIEW.width, M.y) },
    };
  }

  /** A fresh picture: the applet's DY slider at 0, P at 30 degrees. */
  function start(options) {
    const o = options || {};
    const dy = Number.isFinite(o.dy) ? Math.round(clamp(o.dy, DY_MIN, DY_MAX)) : DY0;
    const a = Number.isFinite(o.angle) ? wrapAngle(o.angle) : ANGLE0;
    const s = { dy, angle: a, moves: 0, explored: false };
    for (const key of OPTIONS) s[key] = key === "showNames" ? (o[key] !== false) : !!o[key];
    return s;
  }

  /** The whole-button reset; the slider's own reset keeps DY and Angle. */
  function reset(state) {
    const fresh = start({});
    if (state) {
      fresh.explored = !!state.explored;
      fresh.moves = (state.moves || 0) + 1;
    }
    return fresh;
  }

  function touched(s, move) {
    return { ...s, moves: (s.moves || 0) + 1, explored: true, move };
  }

  /** Drag P: the applet's circle glider snaps the pointer onto the circle. */
  function moveP(state, target) {
    if (!state || !finite(target)) return null;
    const O = base(state.dy, state.angle).O;
    const dx = target.x - O.x, dy = target.y - O.y;
    if (Math.hypot(dx, dy) < 1e-9) return state;
    const next = touched(state, "drag P");
    next.angle = wrapAngle(Math.atan2(-dy, dx));
    return next;
  }

  /** The integer scrollbar: -60..65; it rebuilds M, N and the circle. */
  function setDy(state, value) {
    if (!state || !Number.isFinite(value)) return null;
    const dy = Math.round(clamp(value, DY_MIN, DY_MAX));
    const next = touched(state, "offset");
    next.dy = dy;
    return next;
  }

  /** Set the stored angle directly (the tutor's move form). */
  function setAngle(state, value) {
    if (!state || !Number.isFinite(value)) return null;
    const next = touched(state, "angle");
    next.angle = wrapAngle(value);
    return next;
  }

  function toggle(state, key) {
    if (!state || !OPTIONS.includes(key)) return null;
    const next = touched(state, key);
    next[key] = !state[key];
    return next;
  }

  function legalMoves(state) {
    const moves = [{ type: "point", name: "P" }, { type: "reset" }];
    for (const value of [DY_MIN, DY_MIN + 1, DY0, DY_MAX - 1, DY_MAX]) {
      moves.push({ type: "dy", value });
    }
    for (const key of OPTIONS) moves.push({ type: "toggle", key });
    if (state) moves.push({ type: "point", name: "P", point: state.P });
    return moves;
  }

  function move(state, m) {
    if (!state || !m) return null;
    if (m.type === "point" && m.name === "P") return moveP(state, m.point);
    if (m.type === "dy") return setDy(state, m.value);
    if (m.type === "angle") return setAngle(state, m.value);
    if (m.type === "toggle") return toggle(state, m.key);
    if (m.type === "reset") return reset(state);
    return null;
  }

  const degrees = (r) => (r * 180) / Math.PI;

  /** The status line: measured angles in words, with every option named. */
  function describe(state) {
    if (!state) return "";
    const g = geometry(state);
    if (!g) return "P is too close to M or N; move it away to see the construction again.";
    const show = OPTIONS.filter((k) => state[k])
      .map((k) => (k === "showNames" ? "names" : k)).join(", ") || "nothing";
    const ok = Math.abs(2 * g.man + g.mpn - Math.PI) < 1e-7;
    return `P is on the circle. Angle MPN ${degrees(g.mpn).toFixed(1)} degrees, angle MAN ${degrees(g.man).toFixed(1)} degrees: ` +
      `twice MAN plus MPN is ${ok ? "180" : "not 180"} degrees. Offset ${state.dy}. Showing ${show}.`;
  }

  /** A picture cannot be won: it counts as finished once it has been explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    VIEW, DY_MIN, DY_MAX, DY0, ANGLE0, OPTIONS, MIN_SEGMENT,
    start, reset, base, geometry, describe, result, legalMoves, move,
    moveP, setDy, setAngle, toggle,
    angle, signedAngle, orientation, rotate, intersect,
    findCircumcenter, circumcircle, arcCentre, midpoint, add, sub, mul,
    dot, cross, dist, sqDist, finite, clamp, wrapAngle, degrees,
  };
})();
