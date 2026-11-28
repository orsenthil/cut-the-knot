"use strict";

/*
 * Perspective2 — the geometry behind Alexander Bogomolny's Java applet
 * Perspective2 (cut-the-knot.org/Curriculum/Geometry/Perspective2.shtml; the
 * live page still embeds the applet). It is the Ponzo illusion set inside a
 * drawn room: a small rectangle marks the far wall, spokes converge on it from
 * the canvas edges, and two *identical* cartoon pictures are draggable inside
 * the room. The far picture looks smaller although neither is resized.
 *
 * Everything here follows Perspective2Canvas and Perspective2Panel from the
 * bytecode: the canvas is 360x460 (the APPLET tag's size), the seven scrollbar
 * defaults and ranges come from Perspective2Panel's Scrollbar constructors, the
 * far-box arithmetic uses Java's truncating int division, the perspective rays
 * use the applet's geometric ratios 0.85 (walls) and 0.9 (floor/ceiling), and
 * intersections use GeoSDoub.Intersect's |det| < 1 parallel cut-off. The two
 * wall methods really do draw the same integer spokes twice (a copy quirk),
 * and the far picture starts one third of the way above the box's foot, as in
 * the original.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * The position is plain data, so the page and the tutor can share it.
 */

const Perspective2Core = (() => {
  // Perspective2Canvas's fields and the APPLET WIDTH/HEIGHT on the page.
  const WIDTH = 360;
  const HEIGHT = 460;
  const IMG_W = 109;             // Images/Toon.gif
  const IMG_H = 148;
  const WALL_RATIO = 0.85;       // DrawLeftWall / DrawRightWall
  const FLOOR_RATIO = 0.9;       // DrawFloor / DrawCeiling
  const PARALLEL_EPS = 1;        // GeoSDoub.Intersect

  // Perspective2Panel: Scrollbar(orientation, value, visible, min, max).
  // The four line counts and three position/size sliders, in panel order.
  const RANGES = {
    NLinesWH: { min: 0, max: 22, value: 10 },
    NLinesWV: { min: 0, max: 22, value: 8 },
    NLinesCF: { min: 1, max: 22, value: 3 },
    NLinesCFA: { min: 0, max: 22, value: 8 },
    XPos: { min: 0, max: 110, value: 60 },
    YPos: { min: 0, max: 110, value: 25 },
    RelSize: { min: 0, max: 110, value: 10 },
  };
  const OPTIONS = Object.keys(RANGES);

  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const idiv = (n, d) => Math.trunc(n / d);   // Java int / int truncates toward zero
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  /** GeoSDoub.Intersect(a,b,c,d), line for line from the bytecode. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const den = a1 * b2 - a2 * b1;
    if (Math.abs(den) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / den, y: (c1 * a2 - c2 * a1) / den };
  }

  /** The geometric-series denominator used by both wall methods. */
  function wallDenominator(count, side) {
    const exponent = count + (side === 0 ? 1 : 0);
    return (Math.pow(WALL_RATIO, exponent) - 1) / (WALL_RATIO - 1);
  }

  /** The geometric-series denominator used by floor and ceiling. */
  function capDenominator(count) {
    return (Math.pow(FLOOR_RATIO, count + 1) - 1) / (FLOOR_RATIO - 1);
  }

  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: Math.min(WIDTH, Math.max(0, p.x)),
      y: Math.min(HEIGHT, Math.max(0, p.y)),
    };
  }

  function clampOption(name, value) {
    const r = RANGES[name];
    if (!r || !Number.isFinite(value)) return null;
    return Math.min(r.max, Math.max(r.min, Math.trunc(value)));
  }

  /** The two starting image top-left corners, from Perspective2Canvas.update. */
  function start(options) {
    const o = options || {};
    const s = { width: WIDTH, height: HEIGHT };
    for (const name of OPTIONS) s[name] = RANGES[name].value;
    for (const name of OPTIONS) {
      if (o[name] !== undefined) {
        const v = clampOption(name, o[name]);
        if (v !== null) s[name] = v;
      }
    }
    // Recompute the far picture from the knobs, as the applet does on first draw.
    const box = farBox(s);
    s.near = { x: 10, y: HEIGHT - IMG_H - 1 };
    s.far = {
      x: box.x - idiv(IMG_W, 2) + 10,   // Java int: Toon.getWidth()/2 === 54
      y: box.y + box.h - IMG_H + 30,
    };
    if (finite(o.near)) s.near = clampPoint(o.near);
    if (finite(o.far)) s.far = clampPoint(o.far);
    s.moves = 0;
    s.explored = false;
    return s;
  }

  /** The far wall rectangle: nlW, nlH, X and Y from Draw()/update(). */
  function farBox(s) {
    const w = idiv(s.width * s.RelSize, 100);
    const h = idiv(s.height * s.RelSize, 100);
    return {
      x: idiv((s.width - w) * s.XPos, 100),
      y: idiv((s.height - h) * s.YPos, 100),
      w,
      h,
    };
  }

  function segment(a, b, group, kind, step) {
    return { a, b, group, kind, step: step || 0, nan: !finite(a) || !finite(b) };
  }

  /**
   * The entire drawing at one position, in board units. `segments` carries the
   * applet's own order: left-wall integer spokes, left-wall rays, the right
   * wall's duplicate spokes and rays, then floor and ceiling spokes and rays.
   * Every segment keeps its `group` and `step` so the page can style it and the
   * logic test can check the perspective ratios.
   */
  function compute(s) {
    const Wc = s.width, Hc = s.height;
    const box = farBox(s);
    const bx = box.x, by = box.y, bw = box.w, bh = box.h;
    const nwh = s.NLinesWH, nwv = s.NLinesWV;
    const ncf = s.NLinesCF, ncfa = s.NLinesCFA;
    const segments = [];

    /* ---- DrawLeftWall / DrawRightWall, block 1: the integer spokes.
       Both methods emit this identical pair; the copy is kept faithfully. */
    for (let wall = 0; wall < 2; wall++) {
      const group = wall === 0 ? "left" : "right";
      for (let i = 0; i <= nwh; i++) {
        const k = i === 0 ? -1 : 0;
        segments.push(segment(
          { x: bx + bw, y: by + idiv(i * bh, nwh + 1) + k },
          { x: Wc, y: idiv(i * Hc, nwh + 1) + k },
          group, "spoke"));
        segments.push(segment(
          { x: bx, y: by + bh - idiv(i * bh, nwh + 1) + k },
          { x: 0, y: Hc - idiv(i * Hc, nwh + 1) + k },
          group, "spoke"));
      }
    }

    /* ---- DrawLeftWall, block 2: rays that crowd towards the far wall. */
    for (let side = 0; side < 2; side++) {
      let step = bx / wallDenominator(nwv, side);
      let start = side === 0 ? 0 : -step / 2;
      for (let j = 0; start + step < bx && j < (side === 0 ? nwv : nwv + 1); j++) {
        start += step;
        const p = { x: start, y: 0 }, q = { x: start, y: Hc };
        for (let m = 0; m < (side === 0 ? nwh + 1 : nwh); m += 2) {
          const t1 = side === 0 ? m + 1 : m + 2;
          const t2 = side === 0 ? m : m + 1;
          const p1 = intersect(p, q,
            { x: 0, y: (t1 * Hc) / (nwh + 1) },
            { x: bx, y: by + (t1 * bh) / (nwh + 1) + 1 });
          const p2 = intersect(p, q,
            { x: 0, y: (t2 * Hc) / (nwh + 1) },
            { x: bx, y: by + (t2 * bh) / (nwh + 1) + 1 });
          segments.push(segment(p1, p2, "left", "ray", step));
        }
        step *= WALL_RATIO;
      }
    }

    /* ---- DrawRightWall, block 2: the same from the right-hand edge. */
    for (let side = 0; side < 2; side++) {
      let step = (Wc - bx - bw) / wallDenominator(nwv, side);
      let start = Wc + (side === 0 ? 0 : step / 2);
      for (let j = 0; start - step > bx + bw && j < (side === 0 ? nwv : nwv + 1); j++) {
        start -= step;
        const p = { x: start, y: 0 }, q = { x: start, y: Hc };
        for (let m = 0; m < (side === 0 ? nwh + 1 : nwh); m += 2) {
          const t1 = side === 0 ? m + 1 : m + 2;
          const t2 = side === 0 ? m : m + 1;
          const p1 = intersect(p, q,
            { x: Wc, y: (t1 * Hc) / (nwh + 1) },
            { x: bx + bw, y: by + (t1 * bh) / (nwh + 1) });
          const p2 = intersect(p, q,
            { x: Wc, y: (t2 * Hc) / (nwh + 1) },
            { x: bx + bw, y: by + (t2 * bh) / (nwh + 1) });
          segments.push(segment(p1, p2, "right", "ray", step));
        }
        step *= WALL_RATIO;
      }
    }

    /* ---- DrawFloor / DrawCeiling, block 1: their integer spokes. */
    for (let i = 0; i < ncf; i++) {
      const k = i === 0 ? -1 : 0;
      segments.push(segment(
        { x: bx + bw - idiv(i * bw, ncf) + k, y: by + bh },
        { x: Wc - idiv(i * Wc, ncf) + k, y: Hc },
        "floor", "spoke"));
      segments.push(segment(
        { x: idiv(i * Wc, ncf) + k, y: 0 },
        { x: bx + idiv(i * bw, ncf) + k, y: by },
        "ceiling", "spoke"));
    }

    /* ---- DrawFloor, block 2: horizontal lines nearing the far wall. */
    {
      let step = (Hc - by - bh) / capDenominator(ncfa);
      const p = { x: 0, y: Hc - 1 }, q = { x: Wc - 1, y: Hc - 1 };
      const r = { x: bx, y: by + bh }, t = { x: bx + bw, y: by + bh };
      let y = Hc;
      for (let j = 0; j < ncfa; j++) {
        y -= step;
        const a = { x: 0, y }, b = { x: Wc, y };
        segments.push(segment(intersect(p, r, a, b), intersect(q, t, a, b),
          "floor", "ray", step));
        step *= FLOOR_RATIO;
      }
    }

    /* ---- DrawCeiling, block 2: the same downwards from the top edge. */
    {
      let step = by / capDenominator(ncfa);
      const p = { x: bx, y: by }, q = { x: bx + bw, y: by };
      const r = { x: 0, y: 0 }, t = { x: Wc, y: 0 };
      let y = 0;
      for (let j = 0; j < ncfa; j++) {
        y += step;
        const a = { x: 0, y }, b = { x: Wc, y };
        segments.push(segment(intersect(p, r, a, b), intersect(q, t, a, b),
          "ceiling", "ray", step));
        step *= FLOOR_RATIO;
      }
    }

    return {
      box,
      segments,
      counts: {
        spokes: 4 * (nwh + 1) + 2 * ncf,
        rays: segments.filter((l) => l.kind === "ray").length,
        nan: segments.filter((l) => l.nan).length,
      },
      figures: {
        near: { x: s.near.x, y: s.near.y, w: IMG_W, h: IMG_H },
        far: { x: s.far.x, y: s.far.y, w: IMG_W, h: IMG_H },
      },
    };
  }

  /** Every pressable thing the illustration offers. */
  function legalMoves(state) {
    return [
      ...OPTIONS.map((name) => ({ type: "option", name, value: state[name] })),
      { type: "figure", name: "near", point: state.near },
      { type: "figure", name: "far", point: state.far },
      { type: "reset" },
    ];
  }

  /** A move returns a fresh position, or null if the applet would refuse it. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "option") {
      const value = clampOption(m.name, m.value);
      if (value === null) return null;
      next = { ...state, [m.name]: value };
      // The panel's AdjustmentListener re-reads all seven scrollbars on every
      // change, so a moved knob keeps the figure positions from before it.
    } else if (m.type === "figure") {
      if (m.name !== "near" && m.name !== "far") return null;
      const p = clampPoint(m.point);
      if (!p) return null;
      next = { ...state, [m.name]: p };
    } else if (m.type === "reset") {
      next = start({});
    } else {
      return null;
    }
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** There is no win or loss: exploring the picture finishes the play. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, IMG_W, IMG_H, WALL_RATIO, FLOOR_RATIO, PARALLEL_EPS,
    RANGES, OPTIONS,
    start, move, legalMoves, result, compute, farBox, clampPoint, clampOption,
    intersect, wallDenominator, capDenominator, segment, finite, idiv,
    add, sub, mul, dist,
  };
})();
