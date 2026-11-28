"use strict";

/*
 * ParaAndSimTry — the geometry of Alexander Bogomolny's Java applet
 * ParaAndSimTry (cut-the-knot.org/Curriculum/Geometry/ParaAndSimTry.shtml).
 *
 * The applet draws a parallelogram ABCD, two similar triangles PAB and BCQ,
 * and the constructed point P. B as the origin gives D = A + C, so the third
 * triangle PDQ turns out to be similar to both of the given ones. This file
 * is the logic only: no document, no window, no storage, one global.
 *
 * The position is plain data, so the page and the tutor can share it. Every
 * function takes a position and returns a new one. The construction follows
 * ParaAndSimTryCanvas.Compute from the bytecode: alpha = GeoSDoub.ComputeAngle
 * (C,B,Q), beta = ComputeAngle(Q,C,B), then P is the intersection of the line
 * through A and GeoSDoub.Rotate(A,B,alpha,-1) with the line through B and
 * GeoSDoub.Rotate(B,A,beta,1). K, L and M are the midpoints of BD, BP and BQ.
 */

const ParaAndSimTryCore = (() => {
  // The 2006 archive embedded the applet at 450 by 400. The control strip took
  // 22 of those pixels, so the canvas (and this board) is 450 by 378; 380 keeps
  // the same H/4 = 95 starting grid.
  const WIDTH = 450;
  const HEIGHT = 380;
  const EDGE = 12;               // handles stay inside the frame (the Java canvas did not clamp)
  const PARALLEL_EPS = 1;        // GeoSDoub.Intersect: |det| < 1 means NaN

  const HANDLES = ["A", "B", "C", "D", "Q"];
  const OPTIONS = ["names", "premise", "statement", "hint1", "hint2"];
  const DEFAULT_SHOW = { names: true, premise: false, statement: false, hint1: false, hint2: false };

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });

  /** GeoSDoub.ComputeAngle(a,b,c): the angle at a, by the law of cosines. */
  function angleAt(a, b, c) {
    const ab2 = (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
    const ac2 = (a.x - c.x) ** 2 + (a.y - c.y) ** 2;
    const bc2 = (b.x - c.x) ** 2 + (b.y - c.y) ** 2;
    const v = (ab2 + ac2 - bc2) / (2 * Math.sqrt(ab2) * Math.sqrt(ac2));
    return Math.acos(v);
  }

  /** GeoSDoub.Rotate(p, centre, angle, direction), with screen y pointing down. */
  function rotate(p, centre, angle, direction) {
    const co = Math.cos(angle), si = Math.sin(angle), d = direction;
    return {
      x: p.x + co * (centre.x - p.x) - d * si * (centre.y - p.y),
      y: p.y + d * si * (centre.x - p.x) + co * (centre.y - p.y),
    };
  }

  /** GeoSDoub.Intersect(a,b,c,d), including the |det| < 1 parallel test. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** The same intersection without the pixel-scale cut-off, for the tests. */
  function intersectExact(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c), den = cross(r, s);
    if (Math.abs(den) < 1e-12) return null;
    const t = cross(sub(c, a), s) / den;
    return add(a, { x: r.x * t, y: r.y * t });
  }

  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: Math.min(WIDTH - EDGE, Math.max(EDGE, p.x)),
      y: Math.min(HEIGHT - EDGE, Math.max(EDGE, p.y)),
    };
  }

  /** ParaAndSimTryCanvas.init(): the five starting spots, in order D C B A Q. */
  function start(options) {
    const o = options || {};
    const u = WIDTH / 5;          // Dimension.width / 5
    const v = HEIGHT / 4;         // Dimension.height / 4
    const D = { x: u, y: HEIGHT - v };
    const C = { x: 3 * u, y: D.y };
    const B = { x: WIDTH - u, y: v };
    const A = { x: B.x - (C.x - D.x), y: v };
    const Q = { x: (B.x + C.x) / 2 + 100, y: (4 * B.y + C.y) / 5 };
    const base = { A, B, C, D, Q };
    const s = { moves: 0, explored: false, show: { ...DEFAULT_SHOW } };
    for (const name of HANDLES) {
      s[name] = clampPoint(base[name]);
      if (finite(o[name])) s[name] = clampPoint(o[name]);
    }
    // The parallelogram constraint A + C = B + D survives custom starts;
    // the applet's own opening spots already satisfy it.
    s.D = add(sub(s.A, s.B), s.C);
    for (const key of OPTIONS) {
      if (typeof o.show === "object" && o.show !== null && typeof o.show[key] === "boolean") {
        s.show[key] = o.show[key];
      }
    }
    return s;
  }

  /**
   * The completed picture. `alpha` and `beta` are the two angles the applet
   * copies from BCQ onto AB; `nan` records GeoSDoub.Intersect's NaN point.
   */
  function compute(s) {
    const alpha = angleAt(s.C, s.B, s.Q);
    const beta = angleAt(s.Q, s.C, s.B);
    const turnedA = rotate(s.A, s.B, alpha, -1);
    const turnedB = rotate(s.B, s.A, beta, 1);
    const P = intersect(s.A, turnedA, s.B, turnedB);
    const K = midpoint(s.B, s.D);
    const L = midpoint(s.B, P);
    const M = midpoint(s.B, s.Q);
    return { alpha, beta, turnedA, turnedB, P, K, L, M, nan: !finite(P) };
  }

  /** The moves a player can make: five handles, five checkboxes and Reset. */
  function legalMoves(s) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: s[name] })),
      ...OPTIONS.map((key) => ({ type: "option", key, value: !s.show[key] })),
      { type: "reset" },
    ];
  }

  /**
   * UpgradePoints from the bytecode: dragging A or C re-places D, dragging B
   * or D re-places C, and dragging Q moves nothing else. The checkboxes only
   * change what is drawn; Reset restores the spots but keeps the options.
   */
  function move(s, m) {
    if (!s || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name)) return null;
      const p = clampPoint(m.point);
      if (!p) return null;
      next = { ...s, show: { ...s.show }, [m.name]: p };
      if (m.name === "A" || m.name === "C") next.D = add(sub(next.A, next.B), next.C);
      if (m.name === "B" || m.name === "D") next.C = add(next.D, sub(next.B, next.A));
    } else if (m.type === "option") {
      if (!OPTIONS.includes(m.key) || typeof m.value !== "boolean") return null;
      next = { ...s, show: { ...s.show, [m.key]: m.value } };
    } else if (m.type === "reset") {
      next = start({ show: s.show });
    }
    if (!next) return null;
    return { ...next, moves: (s.moves || 0) + 1, explored: true };
  }

  /** An illustration has nothing to win: it counts as explored after a change. */
  function result(s) {
    return s && s.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, EDGE, PARALLEL_EPS, HANDLES, OPTIONS, DEFAULT_SHOW,
    add, sub, dot, cross, dist, finite, midpoint, angleAt, rotate, intersect,
    intersectExact, clampPoint, start, compute, legalMoves, move, result,
  };
})();
