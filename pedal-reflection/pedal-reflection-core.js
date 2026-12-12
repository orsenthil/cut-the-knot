"use strict";

/*
 * Pedal Reflection, from Alexander Bogomolny's applet PedalReflection.
 *
 * Take a triangle ABC and the three feet of its altitudes: Ha on BC, Hb on CA,
 * Hc on AB. They form the orthic triangle. Choose a point P on the side AB and
 * draw a line through P parallel to HcHa until it meets BC; from there a line
 * parallel to HaHb until it meets CA; from there parallel to HbHc until it
 * meets AB. Do the same three steps again and the sixth leg ends exactly at P:
 * the broken line is a closed hexagon whose sides are parallel to the orthic
 * triangle. The key idea is that the first three legs define an affine map T
 * of the line AB onto itself, and T is the half-turn of that line about Hc
 * (its slope is -1), so T(T(P)) = P and the hexagon closes for every triangle
 * and every starting point.
 *
 * This file is the game's logic and nothing else: no document, no window,
 * no storage. It defines one global, PedalReflectionCore, so the page loads it
 * with a plain <script> and porting/check-pedal-reflection.mjs loads it in Node.
 *
 * The position is plain data (four points, one number and two booleans), so it
 * can be saved and handed to the tutor as it is. Every function returns a new
 * position and leaves the one it was given untouched.
 */
const PedalReflectionCore = (() => {
  // The applet's canvas was 400 by 250 by default (the cut-the-knot page asked
  // for 300 by 300). The SVG board is 360 by 240, and the opening triangle uses
  // the applet's own fractions of the canvas: equilateral, centred at
  // (width/2, 2*height/3), radius min(width/2, 2*height/3)/2, one vertex up.
  const WIDTH = 360;
  const HEIGHT = 240;
  const MARGIN = 14;
  const EPS = 1e-9;

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const len = (p) => Math.hypot(p.x, p.y);
  const dist = (p, q) => len(sub(p, q));

  /** Foot of the perpendicular from p to the line through a and b. */
  function foot(p, a, b) {
    const d = sub(b, a);
    const n = dot(d, d);
    if (n < EPS) return { x: a.x, y: a.y };
    return add(a, mul(d, dot(sub(p, a), d) / n));
  }

  /** Intersection of line(a,b) with line(c,d); null when they are parallel. */
  function intersect(a, b, c, d) {
    const r = sub(b, a);
    const s = sub(d, c);
    const lr = len(r);
    const ls = len(s);
    if (lr < EPS || ls < EPS) return null;
    const den = cross(r, s);
    if (Math.abs(den) <= EPS * lr * ls) return null;
    return add(a, mul(r, cross(sub(c, a), s) / den));
  }

  /** The position a new illustration starts from. */
  function start() {
    const cx = WIDTH / 2;
    const cy = HEIGHT * 2 / 3;
    const r = Math.min(cx, cy) / 2;
    const points = [];
    for (let i = 0; i < 3; i++) {
      const angle = (2 * Math.PI / 3) * (i - 1);
      points[(i + 1) % 3] = { x: cx + r * Math.sin(angle), y: cy - r * Math.cos(angle) };
    }
    const [A, B, C] = points;
    // The applet's slider starts at CreateMidPoint(0.3), which is
    // 0.3*m1 + 0.7*m2: 0.7 of the way from A to B.
    const slide = 0.7;
    return {
      A, B, C,
      P: { x: A.x + slide * (B.x - A.x), y: A.y + slide * (B.y - A.y) },
      slide,
      showPedal: false,
      showAltitudes: false,
    };
  }

  /**
   * Every point and segment of the applet's picture, from a position.
   * The six chain points may contain null when two lines are parallel.
   */
  function compute(s) {
    const { A, B, C, P } = s;
    const Ha = foot(A, B, C); // the applet's S3, on BC
    const Hb = foot(B, C, A); // the applet's S4, on CA
    const Hc = foot(C, A, B); // the applet's S5, on AB

    // The applet's DrawReflections: six legs, each parallel to one side of
    // the orthic triangle, meeting the sides BC, CA, AB, BC, CA, AB in turn.
    const steps = [
      [Hc, Ha, B, C],
      [Ha, Hb, A, C],
      [Hb, Hc, A, B],
      [Hc, Ha, B, C],
      [Ha, Hb, A, C],
      [Hb, Hc, A, B],
    ];
    const chain = [];
    let q = P;
    for (const [d1, d2, t1, t2] of steps) {
      q = q ? intersect(q, add(q, sub(d1, d2)), t1, t2) : null;
      chain.push(q);
    }

    const legs = [];
    let prev = P;
    for (const q of chain) {
      legs.push([prev, q]);
      prev = q;
    }

    // The applet's light grey lines from each vertex to the two feet beside it.
    const footLines = [[A, Hb], [A, Hc], [B, Ha], [B, Hc], [C, Ha], [C, Hb]];
    const orthic = [[Ha, Hb], [Hb, Hc], [Hc, Ha]];
    const altitudes = [[A, Ha], [B, Hb], [C, Hc]];

    // The light grey lines on the far side of each landing point.
    const guides = [];
    const guide = (q, x, y) => {
      if (q) guides.push([q, x], [q, y]);
    };
    guide(chain[0], B, C);
    guide(chain[1], A, C);
    guide(chain[2], A, B);
    guide(chain[3], B, C);
    guide(chain[4], A, C);
    guide(chain[5], A, B);

    const last = chain[5];
    const closureError = last && Number.isFinite(last.x) ? dist(last, P) : null;
    return {
      A, B, C, P, Ha, Hb, Hc,
      chain, legs, footLines, orthic, altitudes, guides,
      closureError,
      closed: closureError !== null && closureError < 0.5,
    };
  }

  /**
   * Keep a dragged point usable: vertices stay on the board, and P is
   * projected onto the segment AB (the applet's DoubLine restricts it to
   * the segment). For P the answer carries the parameter t along AB.
   */
  function clampPoint(s, name, q) {
    if (!q || !Number.isFinite(q.x) || !Number.isFinite(q.y)) return null;
    if (name === "P") {
      const d = sub(s.B, s.A);
      const n = dot(d, d);
      const t = n < EPS ? 0 : Math.max(0, Math.min(1, dot(sub(q, s.A), d) / n));
      return { x: s.A.x + t * d.x, y: s.A.y + t * d.y, t };
    }
    return {
      x: Math.max(MARGIN, Math.min(WIDTH - MARGIN, q.x)),
      y: Math.max(MARGIN, Math.min(HEIGHT - MARGIN, q.y)),
    };
  }

  /**
   * Move one named point. Moving a vertex keeps the slider's parameter along
   * AB (the applet's UpdateEndPoints keeps m_T), so P glides with the side.
   */
  function move(s, name, q) {
    if (!q) return s;
    if (name === "P") {
      const p = clampPoint(s, "P", q);
      if (!p) return s;
      return Object.assign({}, s, { P: { x: p.x, y: p.y }, slide: p.t });
    }
    if (!["A", "B", "C"].includes(name)) return s;
    const p = clampPoint(s, name, q);
    if (!p) return s;
    const next = Object.assign({}, s, { [name]: p });
    const d = sub(next.B, next.A);
    next.P = { x: next.A.x + next.slide * d.x, y: next.A.y + next.slide * d.y };
    return next;
  }

  /** One of the applet's two checkboxes. */
  function option(s, name, value) {
    if (name !== "showPedal" && name !== "showAltitudes") return s;
    return Object.assign({}, s, { [name]: !!value });
  }

  /** The status line: what the red path did. */
  function describe(s) {
    const f = compute(s);
    if (f.closureError === null) return "The lines run parallel here; move a corner of the triangle.";
    if (f.closed) return "The red path closes: after six steps it is back at the dot it started from.";
    return "The picture is too slanted here to trust; move a corner of the triangle.";
  }

  return {
    WIDTH, HEIGHT, EPS,
    add, sub, mul, dot, cross, len, dist,
    foot, intersect,
    start, compute, clampPoint, move, option, describe,
  };
})();
