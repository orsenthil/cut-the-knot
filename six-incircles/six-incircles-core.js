"use strict";

/*
 * Six Incircles, from Alexander Bogomolny's applet SixIncircles.
 *
 * ABC is equilateral and M is a point inside it. Dropping perpendiculars from
 * M to the sides (feet A', B', C') and joining M to the three corners cuts the
 * triangle into six small triangles, each with a right angle at a foot. The
 * diameters of their six incircles, taken alternately, have equal sums.
 *
 * The idea behind it: a right triangle's incircle has diameter
 * (leg + leg - hypotenuse). In either triple the legs MA', MB', MC' and the
 * hypotenuses MA, MB, MC all appear once, so what is left is three half-sides,
 * and AB' + BC' + CA' = A'B + B'C + C'A (both are half the perimeter).
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, SixIncirclesCore. The position is plain
 * data: { m: {x, y}, names, hint }, in board units.
 */
const SixIncirclesCore = (() => {
  /* The applet's canvas: 600 wide, and 450 of its 500 pixels of height are
     left once its control row and imprint are taken off. */
  const WIDTH = 600;
  const HEIGHT = 450;
  /* The part of the canvas the page shows, and how close M may get to its rim. */
  const VIEW = { x: 40, y: 0, width: 520, height: HEIGHT };
  const EDGE = 12;
  /* The applet's bar thickness (its field H). */
  const BAR_H = 8;
  /* A point on a side counts as inside, as the applet's sign test allows. */
  const ON_LINE = 1e-6;
  /* A circle this small (board units) is a flat triangle's: nothing to see. */
  const FLAT = 0.05;
  /* The applet names the points of a parallel line only when they are this far
     from the foot next to them. */
  const NAME_GAP = 15;

  /** The applet's init(): the equilateral triangle and the first M, for a w by h canvas. */
  function layout(w, h) {
    const k = Math.sqrt(3) / 2;
    const side = Math.min(w * k, h) * 9 / 10;
    const left = (w - side) / 2;
    const top = (h - side * k) / 2;
    const A = { x: left, y: h - top * 3 / 2 };
    const B = { x: w - left, y: A.y };
    const C = { x: Math.trunc(w / 2), y: top / 2 };
    const M = {
      x: (A.x + 3 * B.x + 2 * C.x) / 6,
      y: (A.y + 3 * B.y + 2 * C.y) / 6,
    };
    return { A, B, C, M, side };
  }

  const T = layout(WIDTH, HEIGHT);
  const A = T.A, B = T.B, C = T.C, SIDE = T.side;

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const copy = (p) => ({ x: p.x, y: p.y });

  function clampPoint(p) {
    const x = Number.isFinite(p.x) ? p.x : T.M.x;
    const y = Number.isFinite(p.y) ? p.y : T.M.y;
    return {
      x: clamp(x, VIEW.x + EDGE, VIEW.x + VIEW.width - EDGE),
      y: clamp(y, VIEW.y + EDGE, VIEW.y + VIEW.height - EDGE),
    };
  }

  /** The opening picture: M where the applet puts it, both boxes unticked. */
  function start() {
    return { m: copy(T.M), names: false, hint: false };
  }

  /** The position with M moved (kept on the board; it may leave the triangle). */
  function move(state, p) {
    return { m: clampPoint(p), names: state.names, hint: state.hint };
  }

  /** The position with one of the two boxes, "names" or "hint", set. */
  function option(state, key, on) {
    const next = { m: copy(state.m), names: state.names, hint: state.hint };
    if (key === "names" || key === "hint") next[key] = !!on;
    return next;
  }

  /* Twice the signed area of m, p, q divided by the side: the distance of m
     from the line pq, positive on the far side from the triangle. */
  function offside(m, p, q) {
    return (q.x * (m.y - p.y) + q.y * (p.x - m.x) + m.x * p.y - p.x * m.y) / SIDE;
  }

  /** The applet's DoDraw: is M in the closed triangle? */
  function inside(m) {
    return offside(m, B, C) <= ON_LINE && offside(m, C, A) <= ON_LINE &&
      offside(m, A, B) <= ON_LINE;
  }

  /** Is M inside the triangle and on one of its sides? */
  function onSide(m) {
    return inside(m) && [offside(m, B, C), offside(m, C, A), offside(m, A, B)]
      .some((d) => Math.abs(d) < FLAT);
  }

  /** The foot of the perpendicular from p to the line ab. */
  function foot(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /** The pedal points A', B', C'. */
  function feet(m) {
    return { Ap: foot(m, B, C), Bp: foot(m, C, A), Cp: foot(m, A, B) };
  }

  /* Where the line through m parallel to uv meets the line pq. */
  function cut(m, u, v, p, q) {
    const rx = u.x - v.x, ry = u.y - v.y, sx = q.x - p.x, sy = q.y - p.y;
    const t = ((p.x - m.x) * sy - (p.y - m.y) * sx) / (rx * sy - ry * sx);
    return { x: m.x + rx * t, y: m.y + ry * t };
  }

  /**
   * The six ends of the hint's three lines through M. Ab and Ac are on the
   * line parallel to BC (Ab on AB, Ac on AC), and so on round the triangle.
   */
  function parallels(m) {
    return {
      Ab: cut(m, B, C, A, B), Ac: cut(m, B, C, A, C),
      Ba: cut(m, A, C, B, A), Bc: cut(m, A, C, B, C),
      Ca: cut(m, A, B, C, A), Cb: cut(m, A, B, C, B),
    };
  }

  /** The incircle of the triangle pqr; a flat triangle gets radius 0. */
  function incircle(p, q, r) {
    const a = dist(q, r), b = dist(r, p), c = dist(p, q), sum = a + b + c;
    if (!(sum > 0)) return { x: p.x, y: p.y, r: 0 };
    const area2 = Math.abs((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
    return {
      x: (a * p.x + b * q.x + c * r.x) / sum,
      y: (a * p.y + b * q.y + c * r.y) / sum,
      r: area2 / sum,
    };
  }

  /* The six small triangles in the applet's order: the corner and the foot
     that go with M. The even ones fill the first bar, the odd ones the second. */
  const PIECES = [
    ["A", "Cp"], ["B", "Cp"], ["B", "Ap"], ["C", "Ap"], ["C", "Bp"], ["A", "Bp"],
  ];
  const NAMES = ["AMC'", "BMC'", "BMA'", "CMA'", "CMB'", "AMB'"];

  /** The six incircles, in the applet's order. */
  function circles(m) {
    const f = feet(m), corner = { A, B, C };
    return PIECES.map(([k, g]) => incircle(m, corner[k], f[g]));
  }

  /**
   * The applet's two bars (DrawTubes): the six diameters laid end to end,
   * circles 0, 2, 4 on top and 1, 3, 5 underneath, both starting at the same
   * x so that the pair sits in the middle of the canvas.
   */
  function bars(m) {
    const widths = circles(m).map((c) => 2 * c.r);
    const all = widths.reduce((s, w) => s + w, 0);
    const x0 = (WIDTH - all / 2) / 2;
    const rows = [0, 1].map((row) => {
      let x = x0;
      const pieces = [0, 1, 2].map((k) => {
        const i = 2 * k + row;
        const piece = { i, x, y: HEIGHT - 4 * BAR_H + row * BAR_H, width: widths[i] };
        x += widths[i];
        return piece;
      });
      return { pieces, total: x - x0 };
    });
    return { x0, widths, top: rows[0], bottom: rows[1] };
  }

  /** The two sides of the reduced equation AB' + BC' + CA' = A'B + B'C + C'A. */
  function halves(m) {
    const f = feet(m);
    return {
      left: dist(A, f.Bp) + dist(B, f.Cp) + dist(C, f.Ap),
      right: dist(f.Ap, B) + dist(f.Bp, C) + dist(f.Cp, A),
    };
  }

  /** Which of the hint's six point names the applet writes. */
  function hintNames(m) {
    const f = feet(m), p = parallels(m), shown = [];
    if (dist(f.Ap, p.Cb) > NAME_GAP) shown.push("Cb", "Bc");
    if (dist(f.Bp, p.Ac) > NAME_GAP) shown.push("Ac", "Ca");
    if (dist(f.Cp, p.Ba) > NAME_GAP) shown.push("Ba", "Ab");
    return shown;
  }

  /** The status line: the picture in words. */
  function describe(state) {
    const m = state.m;
    if (!inside(m)) {
      return "M is outside the triangle, so the six small triangles, their circles " +
        "and the bars are hidden. Move M back inside.";
    }
    const b = bars(m);
    const top = b.top.total.toFixed(1), bottom = b.bottom.total.toFixed(1);
    const same = Math.abs(b.top.total - b.bottom.total) < 1e-6;
    const sums = same
      ? `The top bar and the bottom bar are both ${top} units long.`
      : `The top bar is ${top} units long and the bottom bar ${bottom}.`;
    const gone = b.widths.filter((w) => w / 2 < FLAT).length;
    if (gone) {
      return `${onSide(m) ? "M is on a side" : "M is very close to a side"}: ` +
        `${gone} of the six circles have shrunk to nothing. ${sums}`;
    }
    return `Six circles, two bars of three diameters each. ${sums}`;
  }

  return {
    WIDTH, HEIGHT, VIEW, EDGE, BAR_H, NAME_GAP, FLAT, A, B, C, SIDE, NAMES, PIECES,
    layout, start, move, option, clampPoint, inside, onSide, foot, feet, parallels,
    incircle, circles, bars, halves, hintNames, describe,
  };
})();
