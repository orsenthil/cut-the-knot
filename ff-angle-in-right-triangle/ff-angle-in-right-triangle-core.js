"use strict";

/*
 * Acute Angle Bisectors in a Right Triangle, from Alexander Bogomolny's
 * applet FFAngleInRightTriangle (problem 4, British Mathematical Olympiad
 * 1995).
 *
 * Triangle ABC has its right angle at C. The bisectors of the angles at A
 * and B meet the opposite sides at P and Q; M and N are the feet of the
 * perpendiculars from P and Q to AB. How big is the angle MCN? The code
 * keeps the right angle true by construction: it stores A, B and the angle
 * at A, and computes C from them. Dragging C slides it round the circle on
 * diameter AB; if C crosses the line AB, the names A and B change places.
 *
 * DOM-free; defines one global, FfAngleInRightTriangleCore. Coordinates are
 * the applet's picture units (550 by 418, y downwards).
 */
const FfAngleInRightTriangleCore = (() => {
  const WIDTH = 550, HEIGHT = 418;
  /* Not in the applet: the corners stay on the picture, A and B stay apart,
     and the acute angles stay at least a degree from 0 and 90. */
  const MARGIN = 14, MIN_AB = 40;
  const MIN_ANGLE = Math.PI / 180, MAX_ANGLE = Math.PI / 2 - MIN_ANGLE;
  const FLAGS = ["names", "premises", "hint", "extra"];

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const inBox = (p) => p.x >= MARGIN - 1e-9 && p.x <= WIDTH - MARGIN + 1e-9 &&
    p.y >= MARGIN - 1e-9 && p.y <= HEIGHT - MARGIN + 1e-9;

  /** C for the hypotenuse AB and the angle at A (always on the same turn). */
  function apex(A, B, angleA) {
    const co = Math.cos(angleA), si = Math.sin(angleA);
    const ux = B.x - A.x, uy = B.y - A.y;
    return { x: A.x + co * (co * ux + si * uy), y: A.y + co * (co * uy - si * ux) };
  }

  /** Where the line through p and q meets the line through r and s. */
  function meet(p, q, r, s) {
    const ax = q.x - p.x, ay = q.y - p.y, bx = s.x - r.x, by = s.y - r.y;
    const t = ((r.x - p.x) * by - (r.y - p.y) * bx) / (ax * by - ay * bx);
    return { x: p.x + t * ax, y: p.y + t * ay };
  }

  /** Where the bisector of the angle at v meets the line pq. */
  function bisectorFoot(v, p, q) {
    const a = dist(v, p), b = dist(v, q);
    return { x: (p.x * b + q.x * a) / (a + b), y: (p.y * b + q.y * a) / (a + b) };
  }

  function foot(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
    return { x: a.x + t * dx, y: a.y + t * dy };
  }

  function circumcenter(a, b, c) {
    const bx = b.x - a.x, by = b.y - a.y, cx = c.x - a.x, cy = c.y - a.y;
    const d = 2 * (bx * cy - by * cx);
    const bb = bx * bx + by * by, cc = cx * cx + cy * cy;
    return { x: a.x + (cy * bb - by * cc) / d, y: a.y + (bx * cc - cx * bb) / d };
  }

  /** Every point of the picture, computed the way the applet names them. */
  function figure(state) {
    const A = state.A, B = state.B, C = state.C;
    const P = bisectorFoot(A, B, C);
    const Q = bisectorFoot(B, C, A);
    const M = foot(P, A, B);
    const N = foot(Q, A, B);
    const H = foot(C, A, B);
    const L = circumcenter(C, M, N);
    const radius = (dist(L, C) + dist(L, M) + dist(L, N)) / 3;
    return { A, B, C, P, Q, M, N, H, L, radius };
  }

  const make = (state, A, B, angleA) => Object.assign({}, state, {
    A: { x: A.x, y: A.y }, B: { x: B.x, y: B.y }, C: apex(A, B, angleA), angleA,
  });

  /** The applet's opening picture; all four tick boxes are off. */
  function start() {
    const A = { x: WIDTH / 10, y: (HEIGHT * 4) / 5 };
    const B = { x: WIDTH - WIDTH / 10, y: (HEIGHT * 4) / 5 };
    return make({
      show: { names: false, premises: false, hint: false, extra: false },
      moved: false, looked: false,
    }, A, B, Math.PI / 6);
  }

  const allowed = (A, B, angleA) =>
    dist(A, B) >= MIN_AB - 1e-9 && inBox(apex(A, B, angleA));

  /** Drag A or B: the angle at A is kept and C follows. */
  function moveEnd(state, which, to) {
    if ((which !== "A" && which !== "B") || !to) return state;
    const from = state[which];
    const want = { x: clamp(to.x, MARGIN, WIDTH - MARGIN), y: clamp(to.y, MARGIN, HEIGHT - MARGIN) };
    const at = (t) => ({ x: from.x + (want.x - from.x) * t, y: from.y + (want.y - from.y) * t });
    const ok = (p) => (which === "A" ? allowed(p, state.B, state.angleA) : allowed(state.A, p, state.angleA));
    let p = want;
    if (!ok(want)) {
      // go as far towards the target as the limits let us
      let lo = 0, hi = 1;
      for (let i = 0; i < 30; i++) {
        const mid = (lo + hi) / 2;
        if (ok(at(mid))) lo = mid; else hi = mid;
      }
      p = at(lo);
    }
    if (dist(p, from) < 1e-6) return state;
    const A = which === "A" ? p : state.A, B = which === "B" ? p : state.B;
    return Object.assign(make(state, A, B, state.angleA), { moved: true });
  }

  /** Drag C: it slides round the circle on AB, and the angle at A follows. */
  function moveC(state, to) {
    let A = state.A, B = state.B;
    const o = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
    const r = dist(A, B) / 2, d = to ? dist(to, o) : 0;
    if (!(d > 1e-9)) return state;
    const C = { x: o.x + ((to.x - o.x) * r) / d, y: o.y + ((to.y - o.y) * r) / d };
    // crossing the line AB swaps the two names
    if (C.x * (A.y - B.y) + C.y * (B.x - A.x) + (A.x * B.y - B.x * A.y) > 0) {
      const t = A; A = B; B = t;
    }
    const cos = ((C.x - A.x) * (B.x - A.x) + (C.y - A.y) * (B.y - A.y)) / (dist(A, C) * dist(A, B) || 1);
    const raw = dist(A, C) < 1e-9 ? Math.PI / 2 : Math.acos(clamp(cos, -1, 1));
    const angleA = clamp(raw, MIN_ANGLE, MAX_ANGLE);
    if (!inBox(apex(A, B, angleA))) return state;
    const next = make(state, A, B, angleA);
    if (dist(next.C, state.C) < 1e-6) return state;
    next.moved = true;
    return next;
  }

  /** Drag the inside of the triangle: all of it slides, kept on the picture. */
  function translate(state, dx, dy) {
    const pts = [state.A, state.B, state.C];
    const lim = (d, key, size) => clamp(d,
      Math.min(0, MARGIN - Math.min(...pts.map((p) => p[key]))),
      Math.max(0, size - MARGIN - Math.max(...pts.map((p) => p[key]))));
    const x = lim(dx, "x", WIDTH), y = lim(dy, "y", HEIGHT);
    if (!x && !y) return state;
    const shift = (p) => ({ x: p.x + x, y: p.y + y });
    return Object.assign({}, state, {
      A: shift(state.A), B: shift(state.B), C: shift(state.C), moved: true,
    });
  }

  /** Tick or untick one of the applet's boxes. */
  function setShow(state, key, on) {
    if (!FLAGS.includes(key)) return state;
    const show = Object.assign({}, state.show, { [key]: !!on });
    return Object.assign({}, state, {
      show, looked: state.looked || show.hint || show.extra,
    });
  }

  /** A demonstration: explored once moved and the hint or extra was opened. */
  const result = (state) => (state.moved && state.looked ? "done" : null);

  return {
    WIDTH, HEIGHT, MARGIN, MIN_AB, MIN_ANGLE, MAX_ANGLE, FLAGS,
    start, figure, apex, meet, moveEnd, moveC, translate, setShow, result,
  };
})();
