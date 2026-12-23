"use strict";

/*
 * Parallelogram Identity — the geometry of Alexander Bogomolny's Java applet
 * ParallelogramIdentity (cut-the-knot.org/Curriculum/Geometry/ParallelogramIdentity.shtml).
 *
 * The applet draws a parallelogram ABCD, a square on each side, and an outline
 * through the far corners of those squares (view #1). View #2 adds a second
 * dissection: the points D, E, F, G, H, I, J, L, N, M are copied by a vector V
 * and a new square H'E'ST is built on them, together with the square S M'N'L'.
 * Three checkboxes control #1, #2 and the coloured pieces. The four corners can
 * be dragged; dragging a corner moves its neighbour so ABCD stays a
 * parallelogram, exactly as mouseDragged's TranslateT calls do. Dragging the
 * whole parallelogram sets only V.x = 2*(width/2 - centre.x), a faithful quirk:
 * V.y stays zero.
 *
 * This file is the logic only: no document, no window, one global. Positions
 * are plain board-unit data. Rotate, Translate, TranslateBy and ShiftPoints
 * follow the applet's bytecode (GeoSDoub.Rotate with angle PI/2 and sign +1).
 */

const ParallelogramIdentityCore = (() => {
  // getParameterInfo says 400 by 250 will do; the archived page embedded the
  // applet at 600 by 500. The latter gives room for both dissections.
  const WIDTH = 600;
  const HEIGHT = 500;
  const MARGIN = 6;                 // UI-only: keeps every handle on the board
  const HANDLES = ["A", "B", "C", "D", "M"]; // M slides the whole parallelogram
  const CORNERS = ["A", "B", "C", "D"];
  const OPTIONS = ["show1", "show2", "showColors"];
  // GeoSDoub.Rotate(p,q,PI/2,1): p + cos*(q-p) - sin*perp(q-p).
  const COS = Math.cos(Math.PI / 2);
  const SIN = Math.sin(Math.PI / 2);

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const norm2 = (p) => dot(p, p);
  const copy = (p) => ({ x: p.x, y: p.y });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const clampPoint = (p) => {
    if (!finite(p)) return null;
    return { x: clamp(p.x, MARGIN, WIDTH - MARGIN), y: clamp(p.y, MARGIN, HEIGHT - MARGIN) };
  };

  /** GeoSDoub.Rotate(centre, point, PI/2, 1) — a quarter turn in board units. */
  function rotate(centre, point) {
    const dx = point.x - centre.x, dy = point.y - centre.y;
    return { x: centre.x + COS * dx - SIN * dy, y: centre.y + SIN * dx + COS * dy };
  }

  /** ParallelogramIdentityCanvas.Translate(p,q,r) = p + r - q. */
  function translate(p, q, r) {
    return { x: p.x + r.x - q.x, y: p.y + r.y - q.y };
  }

  /** ParallelogramIdentityCanvas.TranslateBy(p,v) = p + v. */
  function translateBy(p, v) {
    return { x: p.x + v.x, y: p.y + v.y };
  }

  /** init(): cx/6, cx/9, cx/8 and cy/8, as in the applet's five offsets. */
  function start(options) {
    const o = options || {};
    const cx = WIDTH / 2, cy = HEIGHT / 2;
    const dx = cx / 6, dy = cy / 9, ex = cx / 8, fy = cy / 8;
    const s = {
      A: { x: cx - dx + ex, y: cy - fy },
      B: { x: cx + dx + ex, y: cy - fy },
      C: { x: cx + dx - ex, y: cy + fy },
      D: { x: cx - dx - ex, y: cy + fy },
      V: { x: 0, y: 0 },
      show1: true, show2: false, showColors: false,
      explored: false, moves: 0,
    };
    for (const name of CORNERS) {
      if (finite(o[name])) s[name] = clampPoint(o[name]);
    }
    if (o.V && finite(o.V)) s.V = copy(o.V);
    for (const key of OPTIONS) {
      if (o[key] !== undefined) s[key] = !!o[key];
    }
    return s;
  }

  /** Reset() rebuilds the same five offsets but leaves the panel checkboxes. */
  function reset(s) {
    return start({
      show1: s.show1, show2: s.show2, showColors: s.showColors,
    });
  }

  /** The panel's three checkboxes; no numeric ranges exist in the applet. */
  function setOption(s, key, value) {
    if (!OPTIONS.includes(key)) return s;
    return Object.assign({}, s, { [key]: !!value, explored: true, moves: (s.moves || 0) + 1 });
  }

  /** The centre of the reference parallelogram (ParaCenter). */
  function centre(s) {
    const sum = CORNERS.reduce((acc, name) => add(acc, s[name]), { x: 0, y: 0 });
    return { x: sum.x / 4, y: sum.y / 4 };
  }

  /**
   * Compute(): the four squares on the sides and the ten points used by the
   * two dissections. The order of the Translate arguments is the applet's.
   */
  function compute(s) {
    const g = { A: s.A, B: s.B, C: s.C, D: s.D, V: s.V };
    g.E = rotate(g.B, g.A);
    g.F = translate(g.E, g.B, g.A);
    g.G = rotate(g.C, g.B);
    g.H = translate(g.G, g.C, g.B);
    g.I = rotate(g.D, g.C);
    g.J = translate(g.I, g.D, g.C);
    g.K = rotate(g.A, g.D);
    g.L = translate(g.K, g.A, g.D);
    g.N = translate(g.L, g.C, g.A);
    g.M = translate(g.N, g.K, g.F);
    // ShiftPoints(): only these ten points are moved by V.
    for (const name of ["D", "E", "F", "G", "H", "I", "J", "L", "N", "M"]) {
      g[name + "p"] = translateBy(g[name], s.V);
    }
    g.S = rotate(g.Ep, g.Hp);
    g.T = translate(g.S, g.Ep, g.Hp);

    g.squares = [
      [g.A, g.B, g.E, g.F], [g.B, g.C, g.G, g.H],
      [g.C, g.D, g.I, g.J], [g.D, g.A, g.K, g.L],
    ];
    g.outline = [
      [g.E, g.H], [g.G, g.J], [g.L, g.N], [g.N, g.M],
      [g.M, g.F], [g.F, g.K], [g.K, g.N],
    ];
    g.diagonal = [g.B, g.D];
    g.secondSquares = [[g.Hp, g.Ep, g.S, g.T], [g.S, g.Mp, g.Np, g.Lp]];
    g.secondLines = [
      [g.Ep, g.Fp], [g.Hp, g.Gp], [g.Gp, g.Jp], [g.Jp, g.Ip],
      [g.Ip, g.Dp], [g.Dp, g.Lp], [g.Fp, g.Mp],
      [g.S, g.Fp], [g.Ip, g.T], [g.Gp, g.T], [g.Dp, g.T], [g.Dp, g.S],
    ];
    // DrawI's coloured pieces, in the applet's painting order. 0 red,
    // 1 yellow, 2 blue, 3 dark orange, 4 cyan (each at alpha 127/255).
    g.fills1 = [
      { shape: "tri", points: [g.K, g.L, g.N], colour: 4 },
      { shape: "tri", points: [g.A, g.F, g.K], colour: 0 },
      { shape: "tri", points: [g.C, g.G, g.J], colour: 0 },
      { shape: "quad", points: [g.K, g.F, g.M, g.N], colour: 1 },
      { shape: "quad", points: [g.A, g.B, g.E, g.F], colour: 2 },
      { shape: "quad", points: [g.B, g.C, g.G, g.H], colour: 2 },
      { shape: "quad", points: [g.C, g.D, g.I, g.J], colour: 2 },
      { shape: "quad", points: [g.D, g.A, g.K, g.L], colour: 2 },
      { shape: "quad", points: [g.A, g.B, g.C, g.D], colour: 3 },
      { shape: "tri", points: [g.B, g.E, g.H], colour: 3 },
    ];
    // DrawII's pieces, painted before DrawI so the first view lies on top.
    g.fills2 = [
      { shape: "tri", points: [g.S, g.Fp, g.Mp], colour: 4 },
      { shape: "tri", points: [g.S, g.Lp, g.Dp], colour: 0 },
      { shape: "tri", points: [g.Dp, g.Ip, g.T], colour: 0 },
      { shape: "quad", points: [g.T, g.Ip, g.Jp, g.Gp], colour: 1 },
      { shape: "quad", points: [g.Hp, g.Ep, g.S, g.T], colour: 2 },
      { shape: "quad", points: [g.S, g.Mp, g.Np, g.Lp], colour: 2 },
      { shape: "tri", points: [g.Ep, g.Fp, g.S], colour: 3 },
      { shape: "tri", points: [g.Dp, g.S, g.T], colour: 3 },
      { shape: "tri", points: [g.T, g.Gp, g.Hp], colour: 3 },
    ];
    return g;
  }

  /**
   * Independent lengths, in board units, for the page's claims. `sides` uses
   * the drawn corners rather than assuming the parallelogram relation, so a
   * measurement can disagree if a corner is ever put somewhere else.
   */
  function measurements(s) {
    const sq = (a, b) => norm2(sub(a, b));
    const sides = sq(s.A, s.B) + sq(s.B, s.C) + sq(s.C, s.D) + sq(s.D, s.A);
    const diagonals = sq(s.A, s.C) + sq(s.B, s.D);
    const u = sub(s.B, s.A), v = sub(s.D, s.A);
    const vectorLeft = norm2(sub(u, v)) + norm2(add(u, v));
    const vectorRight = 2 * (norm2(u) + norm2(v));
    return {
      sides, diagonals, vectorLeft, vectorRight,
      u, v,
      uPlusV: add(u, v), uMinusV: sub(u, v),
      dot: dot(u, v),
    };
  }

  /**
   * mouseDragged on a corner: Mover.UpdateLocation moves the corner, then
   * TranslateT sets the next corner to corner + opposite - opposite-neighbour
   * so A+C = B+D remains true.
   */
  function movePoint(s, name, point) {
    if (!CORNERS.includes(name)) return s;
    const p = clampPoint(point);
    if (!p) return s;
    const next = Object.assign({}, s, { [name]: p });
    // Each neighbour is recomputed from the NEW dragged point and the two
    // corners that did not move.
    if (name === "A") next.B = add(sub(next.A, s.D), s.C);
    if (name === "B") next.C = add(sub(next.B, s.A), s.D);
    if (name === "C") next.D = add(sub(next.C, s.B), s.A);
    if (name === "D") next.A = add(sub(next.D, s.C), s.B);
    return Object.assign(next, { explored: true, moves: (s.moves || 0) + 1 });
  }

  /**
   * Dragging the whole parallelogram: MoveablePoly moves all four corners.
   * mouseDragged then changes V.x only, to twice the distance from the new
   * centre to the canvas centre; V.y is never touched.
   */
  function moveShape(s, delta) {
    if (!finite(delta)) return s;
    let lo = -Infinity, hi = Infinity;
    for (const name of CORNERS) {
      lo = Math.max(lo, MARGIN - s[name].x);
      hi = Math.min(hi, WIDTH - MARGIN - s[name].x);
      lo = Math.max(lo, MARGIN - s[name].y);
      hi = Math.min(hi, HEIGHT - MARGIN - s[name].y);
    }
    if (!Number.isFinite(lo) || !Number.isFinite(hi)) return s;
    const d = { x: clamp(delta.x, lo, hi), y: clamp(delta.y, lo, hi) };
    const next = Object.assign({}, s);
    for (const name of CORNERS) next[name] = add(s[name], d);
    const c = centre(next);
    next.V = { x: 2 * (Math.floor(WIDTH / 2) - c.x), y: s.V.y };
    return Object.assign(next, { explored: true, moves: (s.moves || 0) + 1 });
  }

  /** The moves the page offers: four corners, a whole-shape drag, three boxes. */
  function legalMoves(s) {
    return [
      ...CORNERS.map((name) => ({ type: "point", name, point: s[name] })),
      { type: "shape", delta: { x: 0, y: 0 } },
      ...OPTIONS.map((key) => ({ type: "option", key, value: !s[key] })),
      { type: "reset" },
    ];
  }

  function move(s, m) {
    if (!s || !m) return s;
    if (m.type === "point") return movePoint(s, m.name, m.point);
    if (m.type === "shape") return moveShape(s, m.delta);
    if (m.type === "option") return setOption(s, m.key, m.value);
    if (m.type === "reset") {
      return Object.assign(reset(s), { moves: (s.moves || 0) + 1 });
    }
    return s;
  }

  /** A picture has nothing to win: it is finished once the player explores. */
  function result(s) {
    return s && s.explored ? "done" : null;
  }

  const fmt = (n) => String(Math.round(n));
  function describe(s) {
    const m = measurements(s);
    let text = `Four sides squared: ${fmt(m.sides)}. Two diagonals squared: ${fmt(m.diagonals)} — the same.`;
    if (Math.abs(s.V.x) >= 1) {
      text += ` The second picture sits ${fmt(Math.abs(s.V.x))} units ${s.V.x < 0 ? "left" : "right"}.`;
    }
    return text;
  }

  return {
    WIDTH, HEIGHT, MARGIN, HANDLES, CORNERS, OPTIONS, COS, SIN,
    add, sub, mul, dot, norm2, copy, finite, clamp, clampPoint,
    rotate, translate, translateBy, start, reset, setOption, centre,
    compute, measurements, movePoint, moveShape, legalMoves, move, result, describe,
  };
})();
