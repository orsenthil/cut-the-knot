#!/usr/bin/env node
"use strict";

/*
 * Logic test for muller/muller-core.js.
 *
 *   node porting/check-muller.mjs
 *
 * The applet's page (Muller-Lyer Illusion) says one thing: "Depending on the
 * orientation of the arrowheads a segment may look shorter or longer". The
 * claim underneath is that the two segments are the same length. Checked here:
 *
 *   1. the scroll bars' ranges (Scrollbar(orient, value, visible, min, max)
 *      gives the reachable range min .. max - visible) and starting values;
 *   2. a second, literal transcription of MullerIllusionCanvas.Draw/Arrow from
 *      the bytecode, recording a mock Graphics, compared with the core: every
 *      value of every option with the others at start and at both extremes,
 *      then 20000 random option sets;
 *   3. the two bars are the same length for every L and W (exhaustive), and
 *      the strokes of both bars start on a bar edge and end on the bar's ends,
 *      for every option set in a large sweep;
 *   4. the strokes of the two bars have opposite slants, so they differ only
 *      in orientation; A = 0 makes them upright and the two bars alike.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("muller/muller-core.js", "MullerCore");

/* ------------------------------------------- 1. the scroll bars, from the bytecode */

/* new Scrollbar(HORIZONTAL=0, value, visible, min, max), in the order the panel built them. */
const SCROLLBARS = {
  L: [20, 2, 10, 45],
  W: [2, 2, 0, 20],
  H: [50, 2, 10, 110],
  A: [50, 10, -90, 90],
  B: [5, 10, 1, 40],
};

for (const k of "LWHAB") {
  const [value, visible, min, max] = SCROLLBARS[k];
  equal(`range of ${k}`, C.RANGES[k], { def: value, min, max: max - visible });
}

{
  const s = C.start();
  equal("start values are the scroll bars' values", [s.L, s.W, s.H, s.A, s.B], [20, 2, 50, 50, 5]);
  check("a new page has not been touched", s.moved === false);
  const t = C.start({ L: 999, W: -5, H: 3, A: -999, B: 0 });
  equal("start clamps", [t.L, t.W, t.H, t.A, t.B], [43, 0, 10, -90, 1]);
  const before = JSON.stringify(s);
  const u = C.setOption(s, "A", -20);
  check("setOption does not change its argument", JSON.stringify(s) === before);
  check("setOption moves", u.A === -20 && u.moved === true);
  check("setOption to the same value is the same position", C.setOption(u, "A", -20) === u);
  check("setOption clamps", C.setOption(s, "H", 1000).H === 108 && C.setOption(s, "B", 31).B === 30);
  check("setOption refuses an unknown option", C.setOption(s, "Q", 1) === null);
}

/* ---------------------------- 2. the applet's own method, transcribed literally */

const jdiv = (a, b) => Math.trunc(a / b);

/* MullerIllusionCanvas.Draw and Arrow on a mock Graphics. Field names as in the class. */
function appletDraw(F, width, height) {
  const out = [];
  const fillRect = (x, y, w, h) => out.push(["fillRect", x, y, w, h]);
  const drawLine = (a, b, c, d) => out.push(["drawLine", a, b, c, d]);
  const Arrow = (x, y, len, dx) => {
    const v6 = jdiv(len, Math.abs(len));
    const v7 = x;
    const v8 = y - F.W * v6;
    const v9 = v7 + dx;
    const v10 = v8 - len;
    for (let v11 = 0; v11 < F.B; v11++) drawLine(v7 + v11, v8, v9 + v11, v10);
  };
  const v3 = jdiv(height, 2);
  const v4 = Math.round(((width * (100 - 2 * F.L)) / 100) / 2);
  fillRect(v4, jdiv(v3 * 2, 3) - F.W, width - 2 * v4, 2 * F.W + 1);
  fillRect(v4, jdiv(v3 * 4, 3) - F.W, width - 2 * v4, 2 * F.W + 1);
  Arrow(v4, jdiv(v3 * 2, 3), F.H, F.A);
  Arrow(v4, jdiv(v3 * 2, 3), -F.H, F.A);
  Arrow(width - v4 - F.B, jdiv(v3 * 2, 3), F.H, -F.A);
  Arrow(width - v4 - F.B, jdiv(v3 * 2, 3), -F.H, -F.A);
  Arrow(v4, jdiv(v3 * 4, 3), F.H, -F.A);
  Arrow(v4, jdiv(v3 * 4, 3), -F.H, -F.A);
  Arrow(width - v4 - F.B, jdiv(v3 * 4, 3), F.H, F.A);
  Arrow(width - v4 - F.B, jdiv(v3 * 4, 3), -F.H, F.A);
  return out;
}

const asList = (ops) => ops.map((o) => (o.op === "rect" ? ["fillRect", o.x, o.y, o.w, o.h] : ["drawLine", o.x1, o.y1, o.x2, o.y2]));
const same = (F, w = C.WIDTH, h = C.HEIGHT) =>
  JSON.stringify(asList(C.drawing(F, w, h))) === JSON.stringify(appletDraw(F, w, h));

{
  const base = C.start();
  let bad = 0, n = 0;
  for (const k of C.KEYS) {
    const r = C.RANGES[k];
    for (let v = r.min; v <= r.max; v++) {
      for (const other of [C.start(), C.start({ L: 43, W: 18, H: 108, A: -90, B: 30 }), C.start({ L: 10, W: 0, H: 10, A: 80, B: 1 })]) {
        const F = Object.assign({}, other, { [k]: v });
        n++;
        if (!same(F)) bad++;
      }
    }
  }
  check(`drawing equals the applet's, every value of every option (${n} cases)`, bad === 0, `${bad} differ`);

  const rand = rng(7);
  const pick = (k) => {
    const r = C.RANGES[k];
    return r.min + Math.floor(rand() * (r.max - r.min + 1));
  };
  bad = 0;
  for (let i = 0; i < 20000; i++) {
    const F = { L: pick("L"), W: pick("W"), H: pick("H"), A: pick("A"), B: pick("B") };
    if (!same(F)) bad++;
  }
  check("drawing equals the applet's, 20000 random option sets", bad === 0, `${bad} differ`);

  bad = 0;
  for (const [w, h] of [[400, 210], [400, 300], [301, 151], [640, 480]]) if (!same(base, w, h)) bad++;
  check("drawing equals the applet's on other canvas sizes", bad === 0);

  const ops = C.drawing(base);
  equal("operation count is 2 bars plus 8 stroke groups of B lines", ops.length, 2 + 8 * base.B);
}

/* ----------------------------------------- 3. the bars are the same length */

{
  let bad = 0, n = 0;
  for (let L = 10; L <= 43; L++) {
    for (let W = 0; W <= 18; W++) {
      const b = C.bars(C.start({ L, W }));
      n++;
      if (!(b.top.x === b.bottom.x && b.top.w === b.bottom.w && b.top.h === b.bottom.h && b.top.h === 2 * W + 1)) bad++;
    }
  }
  check(`the two bars have the same x, length and thickness for every L and W (${n})`, bad === 0);

  // Bar length is 2L percent of the width, up to rounding to a pixel.
  let off = 0;
  for (let L = 10; L <= 43; L++) {
    const len = C.bars(C.start({ L })).length;
    if (Math.abs(len - (C.WIDTH * 2 * L) / 100) > 1) off++;
  }
  check("bar length is 2L percent of the width (to a pixel)", off === 0);
}

/* The strokes: each starts on the edge of its own bar (top edge for len > 0, bottom edge for len < 0),
 * and the first and last stroke columns sit exactly on the bar's ends. */
{
  let bad = 0, n = 0;
  const rand = rng(11);
  for (let i = 0; i < 6000; i++) {
    const r = (k) => C.RANGES[k].min + Math.floor(rand() * (C.RANGES[k].max - C.RANGES[k].min + 1));
    const F = { L: r("L"), W: r("W"), H: r("H"), A: r("A"), B: r("B") };
    const ops = C.drawing(F);
    const [top, bottom] = ops.filter((o) => o.op === "rect");
    const lines = ops.filter((o) => o.op === "line");
    n++;
    let ok = lines.length === 8 * F.B;
    for (let g = 0; g < 8 && ok; g++) {
      const grp = lines.slice(g * F.B, (g + 1) * F.B);
      const bar = g < 4 ? top : bottom;
      const up = g % 2 === 0;
      const edge = up ? bar.y : bar.y + bar.h - 1;
      // y1 is the bar's centre row +/- W, i.e. its top row (-W) or bottom row (+W)
      const wantY1 = up ? bar.y : bar.y + bar.h - 1;
      for (const l of grp) if (l.y1 !== wantY1) ok = false;
      for (const l of grp) if (l.y2 !== l.y1 - (up ? F.H : -F.H)) ok = false;
      // the group's first column is a bar end
      const left = g % 4 < 2;
      const first = grp[0].x1, last = grp[F.B - 1].x1;
      if (left && first !== bar.x) ok = false;
      if (!left && last !== bar.x + bar.w - 1) ok = false;
      void edge;
    }
    if (!ok) bad++;
  }
  check(`strokes start on their bar's edge and the groups sit on the bar's ends (${n} option sets)`, bad === 0);
}

/* ----------------------------------------- 4. only the orientation differs */

{
  let bad = 0, n = 0;
  for (let A = -90; A <= 80; A++) {
    const ops = C.drawing(C.start({ A }));
    const lines = ops.filter((o) => o.op === "line");
    const B = 5;
    const dx = (g) => lines[g * B].x2 - lines[g * B].x1;
    n++;
    // top bar: left slants +A, right slants -A; bottom bar: the reverse.
    if (!(dx(0) === A && dx(1) === A && dx(2) === -A && dx(3) === -A && dx(4) === -A && dx(5) === -A && dx(6) === A && dx(7) === A)) bad++;
  }
  check(`bottom bar's strokes slant opposite to the top bar's, for every A (${n})`, bad === 0);

  // A = 0: strokes are upright, and the picture is mirror-symmetric between the bars.
  const ops = C.drawing(C.start({ A: 0 }));
  check("A = 0 draws only vertical strokes", ops.filter((o) => o.op === "line").every((l) => l.x1 === l.x2));

  equal("looks longer, A > 0", C.looksLonger({ A: 1 }), "bottom");
  equal("looks longer, A < 0", C.looksLonger({ A: -1 }), "top");
  equal("looks longer, A = 0", C.looksLonger({ A: 0 }), "none");

  // Swapping the sign of A swaps which bar has arrowheads: the drawing of the bottom bar at -A equals that of the top at A.
  let swap = 0;
  for (let A = 1; A <= 80; A++) {
    const p = C.drawing(C.start({ A })).filter((o) => o.op === "line");
    const q = C.drawing(C.start({ A: -A })).filter((o) => o.op === "line");
    const B = 5;
    for (let i = 0; i < 4 * B; i++) {
      const a = p[i], b = q[4 * B + i];
      // the top bar's strokes at A match the bottom's at -A, shifted down by the bars' spacing
      if (a.x1 !== b.x1 || a.x2 !== b.x2) swap++;
    }
  }
  check("the strokes of the top bar at A equal those of the bottom bar at -A in x", swap === 0);
}

/* The total width of each bar with its strokes: the arrowheads stay inside the bar's ends,
 * the tails stick out by A on each side, so the bottom figure is 2A wider (A > 0). */
{
  let bad = 0, n = 0;
  for (const B of [1, 5, 30]) {
    for (let A = 0; A <= 80; A++) {
      const F = C.start({ L: 43, A, B });
      const ops = C.drawing(F);
      const bars = C.bars(F);
      const lines = ops.filter((o) => o.op === "line");
      const xs = (g0, g1) => {
        const v = [];
        for (const l of lines.slice(g0 * B, g1 * B)) v.push(l.x1, l.x2);
        return [Math.min(...v, bars.top.x), Math.max(...v, bars.top.x + bars.length - 1)];
      };
      const [t0, t1] = xs(0, 4);
      const [b0, b1] = xs(4, 8);
      n++;
      if (t1 - t0 + 1 !== bars.length || b1 - b0 + 1 !== bars.length + 2 * A) bad++;
    }
  }
  check(`with strokes, the top figure is as wide as its bar and the bottom 2A wider (${n})`, bad === 0);
}

done("muller");
