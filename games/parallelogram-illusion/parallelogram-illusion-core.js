"use strict";

/*
 * Parallelogram Illusion, from Alexander Bogomolny's Java applet
 * ParallelogramIllusion. The picture has two sloping parallelograms that share
 * a side; the two red segments BE and CE look different but are equal because
 * E sits on the perpendicular bisector of the horizontal segment BC. The
 * "Show hint" checkbox draws that perpendicular, and "Show line" adds the
 * slanted segment EF.
 *
 * This core is a line-by-line port of the applet's Canvas and Panel bytecode:
 * the three scrollbars (Shift 0..400 /1000, Width 40..500 /500, Height
 * 20..100 /100), ComputePoints' 0.7W/0.8H frame and its width-at-least-shift
 * clamp, GeoSDoub.GetParallelTo's 100-fold step, GeoSDoub.Intersect's |d| < 1
 * NaN guard, and Draw's x-order branch. It has no document, no window and no
 * storage; it defines one global so a page and the Node logic test share it.
 *
 * The live cut-the-knot page still embeds this applet (APPLET
 * CODE="ParallelogramIllusion" WIDTH=500 HEIGHT=350), so those are the board
 * dimensions used here. There is no opponent and no win or loss: a picture
 * counts as explored once a control changes.
 */
const ParallelogramIllusionCore = (() => {
  const WIDTH = 500;
  const HEIGHT = 350;

  /* The applet's three java.awt.Scrollbar constructors, verbatim. */
  const RANGES = {
    shift: { min: 0, max: 400, initial: 285, scale: 1000, label: "Shift" },
    width: { min: 40, max: 500, initial: 425, scale: 500, label: "Width" },
    height: { min: 20, max: 100, initial: 50, scale: 100, label: "Height" },
  };
  const CHECKBOXES = ["showLine", "showHint"];
  const PARALLEL_STEP = 100; // GeoSDoub.GetParallelTo
  const INTERSECT_EPS = 1;   // GeoSDoub.Intersect: |det| < 1 means NaN

  const pt = (x, y) => ({ x, y });
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const cross = (u, v) => u.x * v.y - u.y * v.x;
  const sub = (a, b) => pt(a.x - b.x, a.y - b.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** The scrollbar's integer value, as the applet's getValue() returns it. */
  function rawValue(name, v) {
    const r = RANGES[name];
    if (!r || v === null || v === undefined || v === "") return null;
    const n = Number(v);
    if (!Number.isFinite(n)) return null;
    return clamp(Math.round(n), r.min, r.max);
  }

  /** getValue() / 1000, / 500 or / 100, exactly as adjustmentValueChanged does. */
  const scaled = (name, value) => value / RANGES[name].scale;

  /** The opening picture: the applet's three initial scrollbar values. */
  function start(options) {
    const o = options || {};
    const s = { shift: 285, width: 425, height: 50, showLine: true, showHint: false, explored: false };
    for (const name of Object.keys(RANGES)) {
      const v = rawValue(name, o[name] === undefined ? RANGES[name].initial : o[name]);
      if (v !== null) s[name] = v;
    }
    for (const name of CHECKBOXES) {
      if (o[name] !== undefined) s[name] = !!o[name];
    }
    return s;
  }

  /** The added Reset restores the sliders but keeps the two checkboxes. */
  function reset(s) {
    return start({ showLine: s.showLine, showHint: s.showHint });
  }

  /** A slider or checkbox change returns a new position; unknown keys are refused. */
  function setOption(s, key, value) {
    if (Object.prototype.hasOwnProperty.call(RANGES, key)) {
      const v = rawValue(key, value);
      if (v === null || v === s[key]) return v === null ? s : Object.assign({}, s, { explored: true });
      return Object.assign({}, s, { [key]: v, explored: true });
    }
    if (CHECKBOXES.includes(key)) {
      return Object.assign({}, s, { [key]: !!value, explored: true });
    }
    return s;
  }

  /** GeoSDoub.GetParallelTo(p,q,r) = p + 100*(q-r). */
  function parallel(p, q, r) {
    return pt(p.x + PARALLEL_STEP * (q.x - r.x), p.y + PARALLEL_STEP * (q.y - r.y));
  }

  /** GeoSDoub.Intersect, with its |det| < 1 NaN guard. */
  function intersect(p1, p2, p3, p4) {
    const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
    const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < INTERSECT_EPS) return pt(NaN, NaN);
    return pt((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
  }

  /**
   * ParallelogramIllusionCanvas.ComputePoints(). `size` defaults to the
   * applet tag's 500x350 board; callers may pass another board size.
   */
  function compute(s, size) {
    const w = size && size.width ? size.width : WIDTH;
    const h = size && size.height ? size.height : HEIGHT;
    const maxW = w * 7 / 10;
    const maxH = h * 4 / 5;
    const x0 = (w - maxW * 13 / 10) / 2;
    const y0 = (h - maxH) / 2;

    let dx = maxW * scaled("shift", s.shift);   // the applet's L6
    let side = maxW * scaled("width", s.width); // L8
    const drop = maxH * scaled("height", s.height); // L10
    if (dx > side) side = dx;                   // ComputePoints' if (L6 > L8)

    const A = pt(x0, y0);
    const B = pt(A.x + dx, A.y + drop);
    const C = pt(B.x + side, B.y);
    const D = pt(C.x - dx, C.y - drop);
    const E = pt((B.x + C.x) / 2, A.y);
    const far = parallel(E, A, B);
    const F = intersect(E, far, B, C);

    /* Measurements the page makes claims about. */
    const be = finite(F) ? dist(B, E) : NaN;
    const ce = finite(F) ? dist(C, E) : NaN;
    const mid = pt((B.x + C.x) / 2, B.y);
    const foot = pt(E.x, B.y); // the pink hint: E straight down to BC
    const equal = Number.isFinite(be) && Math.abs(be - ce) <= 1e-7;

    /* Both four-corner figures are parallelograms by construction. */
    const paraABCD = Math.abs(cross(sub(C, D), sub(B, A))) <= 1e-7 &&
      Math.abs(cross(sub(C, B), sub(D, A))) <= 1e-7;
    const paraABFE = !finite(F) || (
      Math.abs(cross(sub(B, A), sub(E, F))) <= 1e-7 &&
      Math.abs(cross(sub(E, A), sub(F, B))) <= 1e-7
    );
    const areaABCD = side * drop;
    const areaABFE = drop * (dx + side / 2);

    return {
      A, B, C, D, E, F, far, foot, mid,
      x0, y0, maxW, maxH, dx, side, drop,
      /* Draw takes this branch exactly when E.x > D.x, i.e. dx > side/2. */
      branch: E.x > D.x,
      fOnBC: finite(F) && F.x >= Math.min(B.x, C.x) - 1e-7 && F.x <= Math.max(B.x, C.x) + 1e-7,
      be, ce, equal, redDiff: be - ce,
      paraABCD, paraABFE, areaABCD, areaABFE,
      hintPerp: Math.abs((E.x - foot.x) * (C.x - B.x) + (E.y - foot.y) * (C.y - B.y)) <= 1e-7,
      hintAtMid: Math.abs(foot.x - mid.x) <= 1e-7 && Math.abs(foot.y - mid.y) <= 1e-7,
      finiteAll: finite(F),
    };
  }

  /**
   * Draw(), as a plain list of segments: frame, hint (pink) and red. The
   * duplicate F-E in the E.x > D.x branch is in the applet's bytecode and is
   * kept here; drawing the same line twice is harmless.
   */
  function drawList(state, g) {
    const list = [];
    const frame = (from, to) => list.push({ kind: "frame", from, to });
    if (g.branch) {
      frame(g.A, g.B);
      frame(g.B, g.F);
      if (state.showLine) frame(g.F, g.E);
      frame(g.F, g.E); // the applet's second, unconditional FatLine(F,E,1)
      frame(g.E, g.A);
    } else {
      frame(g.A, g.B);
      frame(g.B, g.C);
      frame(g.C, g.D);
      frame(g.D, g.A);
      if (state.showLine) frame(g.F, g.E);
    }
    if (state.showHint) list.push({ kind: "hint", from: g.E, to: g.foot });
    list.push({ kind: "red", from: g.B, to: g.E });
    list.push({ kind: "red", from: g.C, to: g.E });
    return list;
  }

  /** The line under the picture. The two rounded lengths are what is measured. */
  function describe(s) {
    const g = compute(s);
    const r = (v) => String(Math.round(v * 10) / 10);
    const verdict = g.equal ? "the same length — your eyes are being fooled"
      : `different by ${r(Math.abs(g.redDiff))} units`;
    const hint = s.showHint
      ? " The pink line drops from E to the middle of BC."
      : " Tick Show hint to see why.";
    return `Red lines: BE ${r(g.be)} and CE ${r(g.ce)} units — ${verdict}.${hint}`;
  }

  /** No win or loss: the illustration ends once the player has explored it. */
  function result(s) {
    return s && s.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, RANGES, CHECKBOXES, PARALLEL_STEP, INTERSECT_EPS,
    pt, dist, cross, sub, finite, clamp, rawValue, scaled,
    start, reset, setOption, parallel, intersect, compute, drawList, describe, result,
  };
})();
