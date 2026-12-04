#!/usr/bin/env node
"use strict";

/*
 * Logic test for scintillating-grid/scintillating-grid-core.js.
 *
 *   node porting/check-scintillating-grid.mjs
 *
 * The applet's whole option space is small (9 values of N, 101 of Part, 2 of
 * "Switch colors" = 1818 pictures), so every one is compared, paint call by
 * paint call, with a second transcription of Draw() and update() written as a
 * little stack machine over the bytecode. The default picture is also compared
 * with pixel runs measured on the still image the original page shows instead
 * of the applet (ScintillatingGrid.jpg). The geometric statements in the
 * page's math section are checked over every setting. That the discs seem to
 * flash is a report about viewers: nothing here can test it.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("scintillating-grid/scintillating-grid-core.js", "ScintillatingGridCore");

const ALL = [];
for (let n = 2; n <= 10; n++) {
  for (let part = 0; part <= 100; part++) {
    for (const switched of [false, true]) ALL.push({ n, part, switched });
  }
}
/** Runs a predicate over every picture; one check, naming the first failure. */
function every(label, pred, list = ALL) {
  const bad = list.find((s) => !pred(s));
  check(label, bad === undefined, bad === undefined ? "" : JSON.stringify(bad));
}

/* --------------------------------------------------------------- controls */

{
  // java.awt.Scrollbar(orientation, value, visible, minimum, maximum): the
  // value can run from minimum to maximum - visible.
  const bar = (value, visible, min, max) => ({ initial: value, min, max: max - visible });
  equal("N scrollbar", { ...C.N_RANGE }, bar(8, 2, 2, 12));
  equal("Part scrollbar", { ...C.PART_RANGE }, bar(75, 5, 0, 105));
  equal("opening picture", C.start(), { n: 8, part: 75, switched: false });
  equal("canvas: 360 wide, 440 less panel and imprint", [C.WIDTH, C.HEIGHT], [360, 440 - 72 - 10]);
  equal("options are clamped", C.start({ n: 99, part: -4 }), { n: 10, part: 0, switched: false });
  equal("bad options fall back", C.start({ n: NaN, part: "5", switched: "yes" }), C.start());

  const s = C.start();
  const copy = JSON.stringify(s);
  equal("N moves", C.move(s, { type: "n", value: 1 }), { n: 2, part: 75, switched: false });
  equal("Part moves", C.move(s, { type: "part", value: 101 }), { n: 8, part: 100, switched: false });
  equal("switch", C.move(s, { type: "switch" }), { n: 8, part: 75, switched: true });
  equal("switch twice", C.move(C.move(s, { type: "switch" }), { type: "switch" }), s);
  equal("reset", C.move({ n: 3, part: 9, switched: true }, { type: "reset" }), s);
  check("refused moves", [null, {}, { type: "x" }, { type: "n" }, { type: "part", value: "3" },
    { type: "n", value: Infinity }].every((m) => C.move(s, m) === null));
  check("moves do not change the input", JSON.stringify(s) === copy);
  every("every setting is reachable and survives JSON", (t) => {
    let u = C.move(C.start(), { type: "n", value: t.n });
    u = C.move(u, { type: "part", value: t.part });
    if (t.switched) u = C.move(u, { type: "switch" });
    return JSON.stringify(u) === JSON.stringify(t) &&
      JSON.stringify(C.start(JSON.parse(JSON.stringify(u)))) === JSON.stringify(t);
  });
}

/* -------------------------------------- the applet's methods, a second time */

/* Draw() with the bytecode's local numbers, javac's evaluation order, Java's
   truncating idiv and Math.round, recording the calls made on Graphics. */
function applet(N, Part, switched) {
  const jround = (v) => Math.floor(v + 0.5) + 0;
  const idiv = (a, b) => (a / b) | 0;
  let background = 0xffffff, foreground = 0x000000;   // the page's bcolor, fcolor
  if (switched) [background, foreground] = [foreground, background]; // SwitchColors
  const L2 = { width: 360, height: 358 };
  const calls = [];
  let color = background;
  const hex = () => "#" + color.toString(16).padStart(6, "0");
  const g = {
    setColor: (c) => { color = c; },
    fillRect: (x, y, w, h) => calls.push(["rect", hex(), x, y, w, h]),
    fillOval: (x, y, w, h) => calls.push(["oval", hex(), x, y, w, h]),
    drawRect: (x, y, w, h) => calls.push(["frame", hex(), x, y, w, h]),
  };
  g.fillRect(0, 0, L2.width, L2.height);              // update()
  const L3 = Math.min(L2.width, L2.height) - 20;
  const L4 = idiv(L2.width - L3, 2);
  const L5 = idiv(L2.height - L3, 2);
  const L6 = L3 * Part / 100 / N;
  const L8 = jround(L6);
  const L9 = (L2.width - 2 * L4) - L6;
  const L11 = (L2.height - 2 * L5) - L6;
  const L13 = jround(L9 / (N - 1) - L8) + 1;
  const L14 = jround(L11 / (N - 1) - L8) + 1;
  const L15 = jround(L13 / Math.sqrt(2));
  for (let L16 = -1; L16 < N; L16++) {
    for (let L17 = -1; L17 < N; L17++) {
      g.setColor(foreground);
      const L18 = jround(L4 + L9 * L16 / (N - 1));
      const L19 = jround(L5 + L11 * L17 / (N - 1));
      if (!(L16 <= -1) && !(L17 <= -1)) g.fillRect(L18, L19, L8, L8);
      const L20 = L18 + L8 + idiv(L13, 2);
      const L21 = L19 + L8 + idiv(L14, 2);
      g.setColor(0xc0c0c0);                           // Color.lightGray
      g.fillOval(L20 - L15, L21 - L15, 2 * L15, 2 * L15);
    }
  }
  g.setColor(foreground);                             // update()
  g.drawRect(0, 0, L2.width - 1, L2.height - 1);
  return calls;
}

/** The same list of calls, as the core and the page would make them. */
function ported(state) {
  const g = C.layout(state);
  const c = C.colors(state);
  const calls = [["rect", c.background, 0, 0, g.width, g.height]];
  for (const o of g.ops) {
    calls.push(o.kind === "square"
      ? ["rect", c.figure, o.x, o.y, o.size, o.size]
      : ["oval", c.disc, o.cx - o.r, o.cy - o.r, 2 * o.r, 2 * o.r]);
  }
  calls.push(["frame", c.figure, 0, 0, g.width - 1, g.height - 1]);
  return calls;
}

every("all 1818 pictures: the same paint calls, in the same order",
  (s) => JSON.stringify(ported(s)) === JSON.stringify(applet(s.n, s.part, s.switched)));

/* ------------------------------------------------------- painted pixels */

/** What was painted last over the centre of pixel (px, py), frame aside. */
function pixel(ops, px, py) {
  for (let k = ops.length - 1; k >= 0; k--) {
    const o = ops[k];
    if (o.kind === "square") {
      if (px >= o.x && px < o.x + o.size && py >= o.y && py < o.y + o.size) return "K";
    } else if ((px + 0.5 - o.cx) ** 2 + (py + 0.5 - o.cy) ** 2 <= o.r ** 2) return "G";
  }
  return "W";
}
/** The unbroken stretches of one kind along a line, inside the frame. */
function runs(kind, at, end) {
  const out = [];
  for (let k = 1; k < end; k++) {
    if (at(k) !== kind) continue;
    const first = k;
    while (k + 1 < end && at(k + 1) === kind) k++;
    out.push([first, k]);
  }
  return out;
}

{
  // Measured on the page's still picture (canvas origin at image pixel 4, 5).
  const { ops } = C.layout(C.start());
  const lefts = [11, 55, 99, 142, 186, 230, 274, 317];
  equal("still picture: squares along a row", runs("K", (x) => pixel(ops, x, 20), 359),
    lefts.map((x) => [x, x + 31]));
  equal("still picture: squares down a column",
    runs("K", (y) => pixel(ops, 26, y), 357),
    [10, 54, 98, 141, 185, 229, 273, 316].map((y) => [y, y + 31]));
  equal("still picture: discs along a row of crossings", runs("G", (x) => pixel(ops, x, 48), 359),
    [[1, 13], [40, 57], [84, 101], [128, 145], [171, 188], [215, 232], [259, 276], [303, 320],
      [346, 358]]);
}

/* ------------------------------------ what the page's math section states */

const discs = (s) => C.layout(s).ops.filter((o) => o.kind === "disc");
const squares = (s) => C.layout(s).ops.filter((o) => o.kind === "square");

every("N^2 squares and (N+1)^2 discs, (N-1)^2 inner and 4N on the border", (s) => {
  const d = discs(s);
  const inner = d.filter((o) => o.i >= 0 && o.j >= 0 && o.i < s.n - 1 && o.j < s.n - 1);
  const m = C.measure(s);
  return squares(s).length === s.n ** 2 && d.length === (s.n + 1) ** 2 &&
    inner.length === (s.n - 1) ** 2 && d.length - inner.length === 4 * s.n &&
    m.squares === s.n ** 2 && m.discs === d.length && m.inner === inner.length;
});

const onBorder = (s, o) => o.i < 0 || o.j < 0 || o.i === s.n - 1 || o.j === s.n - 1;
const cut = (o) => o.cx - o.r <= 0 || o.cy - o.r <= 0 || o.cx + o.r >= 360 || o.cy + o.r >= 358;

every("every disc shows on the board", (s) => discs(s).every((o) => {
  const dx = Math.max(0, -o.cx, o.cx - 360), dy = Math.max(0, -o.cy, o.cy - 358);
  return o.r > 0 && dx * dx + dy * dy < o.r * o.r;
}));
every("up to Part 78 the edge cuts every border disc",
  (s) => discs(s).filter((o) => onBorder(s, o)).every(cut), ALL.filter((s) => s.part <= 78));
check("above that, some border discs fit inside",
  !discs({ n: 10, part: 79 }).filter((o) => onBorder({ n: 10 }, o)).every(cut));

every("first and last squares keep to the margins, to within a pixel", (s) => {
  const q = squares(s), a = q[0], z = q[q.length - 1];
  return a.x === 11 && a.y === 10 && Math.abs(360 - (z.x + z.size) - 11) <= 1 &&
    Math.abs(358 - (z.y + z.size) - 10) <= 1;
});

every("radius = round(gap / sqrt 2), the same both ways", (s) => {
  const g = C.layout(s);
  return g.gapX === g.gapY && g.radius === Math.round(g.gapX / Math.SQRT2);
});

every("gap is the bar width plus one pixel, to within a pixel", (s) => {
  const g = C.layout(s), m = C.measure(s);
  return m.barMax - m.barMin <= 1 && g.gapX - m.barMin >= 0 && g.gapX - m.barMin <= 2 &&
    g.gapX - m.barMax >= 0 && g.gapX - m.barMax <= 1;
});

{
  let worst = 0;
  for (const s of ALL.filter((t) => !t.switched && t.part >= 1 && t.part <= 99)) {
    const q = squares(s);
    for (const o of discs(s)) {
      if (o.i < 0 || o.j < 0 || o.i > s.n - 2 || o.j > s.n - 2) continue;
      for (const [di, dj] of [[0, 0], [0, 1], [1, 0], [1, 1]]) {
        const sq = q.find((p) => p.i === o.i + di && p.j === o.j + dj);
        const x = di ? sq.x : sq.x + sq.size, y = dj ? sq.y : sq.y + sq.size;
        worst = Math.max(worst, Math.abs(o.r - Math.hypot(x - o.cx, y - o.cy)));
      }
    }
  }
  check("Part 1..99: the rim passes within 3.5 px of the four corners", worst <= 3.5 && worst > 3,
    String(worst));
}

{
  const m = C.measure(C.start()), g = C.layout(C.start());
  equal("opening sizes: square, bars, disc", [m.side, m.barMin, m.barMax, m.across, g.gapX],
    [32, 11, 12, 18, 13]);
}

{
  const overlap = (s) => {
    const d = discs(s);
    const a = d.find((o) => o.i === 0 && o.j === 0), b = d.find((o) => o.i === 0 && o.j === 1);
    return 2 * a.r > b.cy - a.cy;
  };
  const last = {};
  let monotone = true;
  for (let n = 2; n <= 10; n++) {
    const hits = [];
    for (let part = 0; part <= 100; part++) if (overlap({ n, part })) hits.push(part);
    last[n] = hits[hits.length - 1];
    if (hits.length !== last[n] + 1) monotone = false;
  }
  check("neighbouring discs overlap exactly up to one Part for each N", monotone);
  equal("that Part for N = 2, 8, 10", [last[2], last[8], last[10]], [45, 31, 31]);
}

{
  // Pixel centres inside the frame that no disc reaches.
  const bare = [];
  for (let n = 2; n <= 10; n++) {
    const { ops } = C.layout({ n, part: 0 });
    let count = 0;
    for (let y = 1; y < 357; y++) {
      for (let x = 1; x < 359; x++) if (pixel(ops, x, y) !== "G") count++;
    }
    bare.push(count);
  }
  equal("Part 0: grey everywhere, but for four specks at N = 7 and 9 (N = 2..10)", bare,
    [0, 0, 0, 0, 0, 4, 0, 4, 0]);
}

every("Part 0: no square has any size", (s) => C.layout(s).side === 0,
  ALL.filter((s) => s.part === 0));
every("Part 100: bars -1 to 1 pixel, discs 2 across", (s) => {
  const m = C.measure(s);
  return m.barMin >= -1 && m.barMax <= 1 && m.across === 2;
}, ALL.filter((s) => s.part === 100));

every("colours: switching swaps black and white, the disc stays light grey", (s) => {
  const c = C.colors(s);
  return c.disc === "#c0c0c0" && c.figure === (s.switched ? "#ffffff" : "#000000") &&
    c.background === (s.switched ? "#000000" : "#ffffff");
});

every("the status line is a sensible sentence everywhere", (s) => {
  const t = C.describe(s);
  return !/NaN|undefined|Infinity|-\d/.test(t) && t.endsWith(".") &&
    t.includes("Colors switched.") === s.switched &&
    t.startsWith(C.layout(s).side === 0 ? "No squares left" : `${s.n * s.n} squares`);
});

done("scintillating-grid");
