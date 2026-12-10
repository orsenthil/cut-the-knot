"use strict";

/*
 * Zaslavsky, from Alexander Bogomolny's applet Zaslavsky.
 *
 * Given a triangle ABC and any point P, reflect the three corners in P to
 * get A', B', C' (P is the midpoint of AA', BB' and CC', so A'B'C' is ABC
 * turned by a half turn about P). Draw one line through each of A', B', C',
 * all three lines parallel to a chosen direction. The line through A' meets
 * the sideline BC at X, the line through B' meets CA at Y, and the line
 * through C' meets AB at Z. The theorem says X, Y and Z always lie on one
 * straight line, whatever the triangle, the centre P and the direction.
 *
 * The applet lets the player drag A, B, C and P, and drag a point R round a
 * small circle to choose the parallel direction (the direction of the radius
 * to R). Four checkboxes show or hide the parallels, the line XYZ, the names
 * and a set of helper points (the line through C in the chosen direction,
 * meeting BA' at N, AB' at K and A'B' at Z').
 *
 * Key idea for the proof (and the check): measure heights t along an axis
 * through P perpendicular to the parallels. Moving along a parallel does not
 * change t, and reflection in P negates t, so t_X = -t_A, t_Y = -t_B and
 * t_Z = -t_C. Directed-segment ratios along the sidelines are ratios of
 * height differences, so XB/XC = (t_B + t_A)/(t_C + t_A) and its two cyclic
 * partners, whose product telescopes to 1: Menelaus' condition for X, Y, Z
 * to be collinear. This needs X, Y, Z to be ordinary finite points, so it
 * holds only when the chosen direction is parallel to none of the sidelines
 * and the triangle is not degenerate.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, ZaslavskyCore. The position is plain data
 * (points and four checkbox booleans); every function returns a new position
 * and leaves the one it was given untouched.
 */
const ZaslavskyCore = (() => {
  const WIDTH = 400;
  const HEIGHT = 250;
  const MARGIN = 12;
  const DIR_RADIUS = 24;
  const EPS = 1e-9;

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const len = (p) => Math.hypot(p.x, p.y);
  const dist = (p, q) => len(sub(p, q));

  /** Reflection of p in the centre c: c + (c - p), so c is the midpoint. */
  function reflect(p, c) {
    return { x: c.x + (c.x - p.x), y: c.y + (c.y - p.y) };
  }

  /** Intersection of line(a,b) with line(c,d); null when they are parallel. */
  function intersect(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c);
    const den = cross(r, s);
    if (Math.abs(den) < 1e-10) return null;
    return add(a, mul(r, cross(sub(c, a), s) / den));
  }

  /** A far point on the line through p in direction dir (for GeoSDoub-style lines). */
  function throughPoint(p, dir) {
    return { x: p.x + 100 * dir.x, y: p.y + 100 * dir.y };
  }

  /** The position a new illustration starts from. Horizontal parallels. */
  function start() {
    return {
      A: { x: 95, y: 70 },
      B: { x: 250, y: 180 },
      C: { x: 150, y: 205 },
      P: { x: 195, y: 115 },
      dirCentre: { x: 352, y: 36 },
      R: { x: 352 - DIR_RADIUS, y: 36 },
      showNames: true,
      showParallels: true,
      showLine: true,
      showExtras: false,
    };
  }

  /** Unit vector of the chosen parallel direction, from the radius to R. */
  function direction(s) {
    const d = sub(s.R, s.dirCentre);
    const n = len(d);
    if (n < EPS) return { x: 1, y: 0 };
    return { x: d.x / n, y: d.y / n };
  }

  /** Every constructed point of the figure, from a position. */
  function compute(s) {
    const { A, B, C, P } = s;
    const dir = direction(s);
    const Ap = reflect(A, P);
    const Bp = reflect(B, P);
    const Cp = reflect(C, P);
    const X = intersect(Ap, throughPoint(Ap, dir), B, C);
    const Y = intersect(Bp, throughPoint(Bp, dir), C, A);
    const Z = intersect(Cp, throughPoint(Cp, dir), A, B);
    // Helper line through C in the chosen direction, and where it meets
    // BA' (at N), AB' (at K) and A'B' (at Z').
    const cFar = throughPoint(C, dir);
    const N = intersect(C, cFar, B, Ap);
    const K = intersect(C, cFar, A, Bp);
    const Zp = intersect(C, cFar, Ap, Bp);
    return { A, B, C, P, dirCentre: s.dirCentre, R: s.R, dir, Ap, Bp, Cp, X, Y, Z, N, K, Zp };
  }

  /** Signed parameter t with p = a + t*(b-a) (projection when not collinear). */
  function paramAlong(p, a, b) {
    const d = sub(b, a);
    const n = dot(d, d);
    if (n < EPS) return NaN;
    return dot(sub(p, a), d) / n;
  }

  /** (BX/CX)*(CY/AY)*(AZ/BZ) with directed segments; null when undefined. */
  function menelaus(f) {
    if (!f.X || !f.Y || !f.Z) return null;
    const tX = paramAlong(f.X, f.B, f.C);
    const tY = paramAlong(f.Y, f.C, f.A);
    const tZ = paramAlong(f.Z, f.A, f.B);
    if (!Number.isFinite(tX) || !Number.isFinite(tY) || !Number.isFinite(tZ)) return null;
    if (tX === 1 || tY === 1 || tZ === 1) return null;
    return (tX / (tX - 1)) * (tY / (tY - 1)) * (tZ / (tZ - 1));
  }

  /**
   * Heights along the axis through P perpendicular to the parallels:
   * t_Q = (Q - P) . n where n is a unit vector across the parallels.
   */
  function ordinates(f) {
    const n = { x: -f.dir.y, y: f.dir.x };
    const t = (q) => (q ? dot(sub(q, f.P), n) : null);
    return {
      n, tA: t(f.A), tB: t(f.B), tC: t(f.C),
      tAp: t(f.Ap), tBp: t(f.Bp), tCp: t(f.Cp),
      tX: t(f.X), tY: t(f.Y), tZ: t(f.Z),
    };
  }

  /** Cross product (Y-X) x (Z-X): zero exactly when X, Y, Z are collinear. */
  function collinearCross(f) {
    if (!f.X || !f.Y || !f.Z) return null;
    return cross(sub(f.Y, f.X), sub(f.Z, f.X));
  }

  /**
   * The pair the applet draws the good line through: X and whichever of Y, Z
   * is farther from X (its DrawGoodLine rule). Null when a point is missing.
   */
  function goodPair(f) {
    if (!f.X || !f.Y || !f.Z) return null;
    return dist(f.X, f.Y) < dist(f.X, f.Z) ? [f.X, f.Z] : [f.X, f.Y];
  }

  /** Keep a dragged point usable: vertices and P inside the board, R on its circle. */
  function clampPoint(s, name, q) {
    if (!q) return q;
    if (name === "R") {
      const d = sub(q, s.dirCentre);
      const n = len(d);
      if (n < EPS) return { x: s.R.x, y: s.R.y };
      return {
        x: s.dirCentre.x + (d.x / n) * DIR_RADIUS,
        y: s.dirCentre.y + (d.y / n) * DIR_RADIUS,
      };
    }
    return {
      x: Math.max(MARGIN, Math.min(WIDTH - MARGIN, q.x)),
      y: Math.max(MARGIN, Math.min(HEIGHT - MARGIN, q.y)),
    };
  }

  /** Move one named point (A, B, C, P or R). Unknown names leave the position alone. */
  function move(s, name, q) {
    if (!["A", "B", "C", "P", "R"].includes(name) || !q) return s;
    return Object.assign({}, s, { [name]: clampPoint(s, name, q) });
  }

  /** One of the applet's four checkboxes. */
  function option(s, name, value) {
    if (!["showNames", "showParallels", "showLine", "showExtras"].includes(name)) return s;
    return Object.assign({}, s, { [name]: !!value });
  }

  /** This is an illustration with nothing to win or lose: never an outcome. */
  function result() {
    return null;
  }

  /** The status line. */
  function describe(f) {
    if (!f.X || !f.Y || !f.Z) {
      return "One of the parallels runs parallel to a sideline, so its meeting point " +
        "is not in the picture. Turn the direction dot to bring it back.";
    }
    return "X, Y and Z lie on one straight line. Drag A, B, C, P or the direction dot " +
      "round its circle: the line through X, Y and Z follows, and stays through all three.";
  }

  return {
    WIDTH, HEIGHT, MARGIN, DIR_RADIUS, EPS,
    add, sub, mul, dot, cross, len, dist,
    reflect, intersect, throughPoint,
    start, direction, compute, paramAlong, menelaus, ordinates,
    collinearCross, goodPair,
    clampPoint, move, option, result, describe,
  };
})();
