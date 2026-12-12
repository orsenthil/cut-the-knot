#!/usr/bin/env node
"use strict";

/*
 * Logic test for odd-sum/odd-sum-core.js.
 *
 *   node porting/check-odd-sum.mjs
 *
 * Part 1 transcribes the applet's own SetCircles, LocateCursor and DrawCircles
 * a second time, straight from javap, and compares them with the core over the
 * whole parameter space: grid sizes 1..12, canvas sizes from tiny to large, dot
 * gaps and margins, every pointer position on a coarse grid, every dot, every
 * corner and both mouse states.
 *
 * Part 2 checks the page's one claim, 1 + 3 + ... + (2N-1) = N^2, exhaustively:
 * the L-shaped layers really have 1, 3, ..., 2N-1 dots and partition the N by N
 * square, the highlighted L has 2k+1 dots for every corner, and the dot counts
 * in both pictures agree with N^2. The applet's info string calls itself
 * "Triangular numbers"; that is a leftover label, not a second claim, and the
 * test checks the identity the page actually prints.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("odd-sum/odd-sum-core.js", "OddSumCore");

/* ------------------------------------------- the rules and the state machine */
{
  equal("a new picture is the applet's 8 by 8 grid with no corner held", C.start(), { n: 8, corner: -1, dragging: false });
  equal("side length is clamped to 1..12", [C.setN(C.start(), 0).n, C.setN(C.start(), 1).n, C.setN(C.start(), 12).n, C.setN(C.start(), 99).n, C.setN(C.start(), -7).n], [1, 1, 12, 12, 1]);
  equal("a fractional side is rounded, an invalid one leaves the picture alone", [C.setN(C.start(), 5.6).n, C.setN(C.start(), 5.4).n, C.setN(C.start(), NaN), C.setN(C.start(), "x")], [6, 5, C.start(), C.start()]);
  equal("clamping a corner", [-9, -1, 0, 4, 7, 99, NaN].map((k) => C.clampCorner(C.start(), k)), [-1, -1, 0, 4, 7, 7, -1]);
  const s = C.start();
  const p = C.press(s, 95 + 3 * 40 + 15, 20 + 5 * 40 + 15);
  check("pressing sets dragging and the smaller cell index as the corner", p.dragging && p.corner === 3);
  equal("dragging changes only the corner", C.drag(p, 95 + 1 * 40 + 15, 20 + 1 * 40 + 15), { ...p, corner: 1 });
  equal("moving without a held mouse does nothing", C.drag(s, 999, 999), s);
  equal("releasing clears both the hold and the corner", C.release(p), s);
  equal("the old position is never changed", [s, p.corner], [{ n: 8, corner: -1, dragging: false }, 3]);
  equal("changing the side length while a corner is held keeps a legal corner", (() => { const q = { ...C.start({ n: 12 }), corner: 9, dragging: true }; return C.setN(q, 2); })(), { n: 2, corner: 1, dragging: true });
  check("the status explains both pictures", /8 by 8: 64 dots/.test(C.describe(s)) && /red block holds 9 dots/.test(C.describe(p)) && /gold dot and blue L hold 7 dots/.test(C.describe(p)));
  check("the status explains a press outside the grid instead of crashing", /Drag on the dots/.test(C.describe({ n: 8, corner: -1, dragging: true })) && /Drag on the dots/.test(C.describe({ n: 8, corner: 12, dragging: true })));
}

/* ------------------------- 1. a second transcription of the applet's methods */

/** javap: loc2 = a*(N-1); R = (int)(Math.min(...) + .5) / 2, all int division. */
function appletSetCircles(W, H, n, a, margin) {
  const loc2 = a * (n - 1);
  const loc3 = loc2;
  const R = javaDiv(Math.trunc(Math.min(
    (W - loc2 - 2 * margin) / n,
    (H - 2 * margin - loc3) / n,
  ) + 0.5), 2);
  const loc4 = 2 * R * n;
  const loc5 = 2 * R * n;
  return {
    r: R,
    pitch: 2 * R + a,
    span: loc2,
    total: loc4,
    marginX: javaDiv(W - loc4 - loc2, 2),
    marginY: javaDiv(H - loc5 - loc3, 2),
  };
}

/** Java idiv: truncate toward zero, unlike Math.floor on negative dividends. */
function javaDiv(a, b) { return Math.trunc(a / b); }

/** javap: i = (Point.x-marginX)/(2*R+a), j = (Point.y-marginY)/(2*R+a), min(i,j). */
function appletLocateCursor(px, py, W, H, n, a, margin) {
  const L = appletSetCircles(W, H, n, a, margin);
  const i = javaDiv(px - L.marginX, 2 * L.r + a);
  const j = javaDiv(py - L.marginY, 2 * L.r + a);
  return { i: i, j: j, corner: Math.min(i, j) };
}

/** javap: DrawCircles's colour tests, in the bytecode's own order and direction. */
function appletDrawColor(i, j, n, corner, mouseDown) {
  let color;
  if (mouseDown) {
    if (i < corner && j < corner) color = "inner";
    else if (i === corner && j === corner) color = "corner";
    else if ((i === corner && j < corner) || (i < corner && j === corner)) color = "shell";
    else color = "bright";
  } else if ((j <= i && i % 2 === 0) || (i <= j && j % 2 === 0)) color = "even";
  else color = "base";
  return color;
}

{
  const Ws = [1, 7, 20, 43, 60, 100, 199, 320, 375, 500, 700, 1000];
  const Hs = [1, 9, 30, 43, 80, 150, 280, 350, 430, 700];
  const as = [1, 10, 17];
  const margins = [0, 20, 33];
  let same = true, detail = "";
  for (const W of Ws) for (const H of Hs) for (const a of as) for (const margin of margins) {
    for (let n = C.MIN_N; n <= C.MAX_N; n++) {
      const s = C.start({ n: n });
      const got = C.layout(s, { width: W, height: H, a: a, margin: margin });
      const want = appletSetCircles(W, H, n, a, margin);
      for (const key of ["r", "pitch", "span", "total", "marginX", "marginY"]) {
        if (got[key] !== want[key]) { same = false; detail = `W=${W} H=${H} a=${a} m=${margin} n=${n} ${key}: ${got[key]} vs ${want[key]}`; }
      }
    }
  }
  check("SetCircles agrees with the core for every canvas size, gap, margin and N = 1..12", same, detail);
}

{
  // Tiny canvases make R negative; Java's two truncations must both be kept.
  let same = true, detail = "";
  for (let W = 0; W <= 90; W++) for (let H = 0; H <= 90; H++) {
    for (let n = C.MIN_N; n <= C.MAX_N; n++) {
      const got = C.layout(C.start({ n: n }), { width: W, height: H });
      const want = appletSetCircles(W, H, n, C.VIEW.gap, C.VIEW.margin);
      if (got.r !== want.r) { same = false; detail = `W=${W} H=${H} n=${n}: ${got.r} vs ${want.r}`; }
    }
  }
  check("the radius keeps Java's truncation toward zero even on tiny canvases", same, detail);
}

{
  const L = C.layout(C.start(), {});
  equal("the applet's default canvas gives radius 15, pitch 40, margins 95 and 20", [L.r, L.pitch, L.total, L.marginX, L.marginY], [15, 40, 240, 95, 20]);
}

{
  let same = true, detail = "";
  for (const W of [60, 320, 500, 1000]) for (const H of [40, 280, 350]) {
    for (let n = C.MIN_N; n <= C.MAX_N; n++) {
      for (let x = -120; x <= W + 120; x += 11) for (let y = -120; y <= H + 120; y += 13) {
        const s = C.start({ n: n });
        const got = C.locate(s, x, y, { width: W, height: H });
        const want = appletLocateCursor(x, y, W, H, n, C.VIEW.gap, C.VIEW.margin);
        if (got.i !== want.i || got.j !== want.j || got.corner !== want.corner) {
          same = false; detail = `(${x},${y}) W=${W} H=${H} n=${n}`;
        }
      }
    }
  }
  check("LocateCursor agrees with the core at every pointer position tried, including outside the board", same, detail);
}

{
  // mousePressed and mouseDragged are LocateCursor and nothing else: no clamp.
  let same = true, detail = "";
  for (const W of [320, 500]) for (const H of [280, 350]) {
    for (let n = 1; n <= 6; n++) {
      for (let x = -40; x <= W + 40; x += 23) for (let y = -40; y <= H + 40; y += 29) {
        const s = C.start({ n: n });
        const got = C.press(s, x, y, { width: W, height: H });
        const want = appletLocateCursor(x, y, W, H, n, C.VIEW.gap, C.VIEW.margin);
        if (!got.dragging || got.corner !== want.corner) { same = false; detail = `press (${x},${y}) n=${n}`; }
        const moved = C.drag(got, y, x, { width: W, height: H });
        const want2 = appletLocateCursor(y, x, W, H, n, C.VIEW.gap, C.VIEW.margin);
        if (moved.corner !== want2.corner) { same = false; detail = `drag (${y},${x}) n=${n}`; }
      }
    }
  }
  check("press and drag follow LocateCursor exactly, even outside the dots", same, detail);
}

{
  let same = true, detail = "";
  for (let n = C.MIN_N; n <= C.MAX_N; n++) {
    for (const down of [false, true]) {
      for (let corner = down ? -2 : -1; corner < n + 1; corner++) {
        const s = { n: n, corner: corner, dragging: down };
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
          const got = C.cellColor(s, i, j);
          const want = appletDrawColor(i, j, n, corner, down);
          if (got !== want) { same = false; detail = `n=${n} corner=${corner} down=${down} (${i},${j}): ${got} vs ${want}`; }
        }
      }
    }
  }
  check("DrawCircles's colour test agrees with the core for every dot, corner, mouse state and N = 1..12", same, detail);
}

/* -------------------------------------- 2. the page's claims, exhaustively */

{
  let identity = true, sizes = true;
  for (let n = 1; n <= 4000; n++) {
    if (C.oddSum(n) !== n * n) identity = false;
    if (C.shellSizes(n).length !== n) sizes = false;
    if (C.shellSizes(n)[n - 1] !== 2 * n - 1) sizes = false;
  }
  check("1 + 3 + ... + (2N-1) = N^2 for every N from 1 to 4000", identity);
  check("layer k has 2k+1 dots and there are N layers up to 2N-1 for N = 1..4000", sizes);
}

{
  let partition = true, detail = "";
  for (let n = 1; n <= 120; n++) {
    const counts = new Array(n).fill(0);
    let total = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { counts[Math.max(i, j)]++; total++; }
    for (let k = 0; k < n; k++) {
      if (counts[k] !== 2 * k + 1) { partition = false; detail = `n=${n} k=${k}: ${counts[k]}`; }
      total -= counts[k];
    }
    if (total !== 0) partition = false; // every dot lies in exactly one layer
  }
  check("the odd layers partition the square: 1 + 3 + ... + (2N-1) dots fill N by N dots, N = 1..120", partition, detail);
}

{
  let counts = true, odd = true, add = true, detail = "";
  for (let n = 1; n <= C.MAX_N; n++) {
    let sumOfLayers = 0;
    for (let k = 0; k < n; k++) {
      const s = { n: n, corner: k, dragging: true };
      const h = C.highlightCounts(s);
      const rows = C.grid(s);
      const tally = { inner: 0, corner: 0, shell: 0, bright: 0 };
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) tally[rows[i][j]]++;
      if (tally.inner !== h.inner || tally.corner !== h.corner || tally.shell !== h.shell || tally.bright !== h.bright) {
        counts = false; detail = `n=${n} k=${k}: ${JSON.stringify(tally)} vs ${JSON.stringify(h)}`;
      }
      const layer = 2 * k + 1;
      if (h.layer !== layer || layer % 2 !== 1 || layer !== C.shellSizes(n)[k]) odd = false;
      if (h.inner + h.layer + h.bright !== n * n) add = false;
      if (h.inner !== k * k || h.inner + h.layer !== (k + 1) * (k + 1)) add = false;
      sumOfLayers += layer;
    }
    if (sumOfLayers !== n * n) add = false;
  }
  check("the held corner's red block and L have exactly the applet's dot counts for every N and corner", counts, detail);
  check("the corner k highlights the odd layer 2k+1: dragging out walks 1, 3, ..., 2N-1", odd);
  check("the red block, the L and the brighter dots always add to N by N; the layers add to N squared", add);
}

{
  let shape = true, detail = "";
  for (let n = 2; n <= C.MAX_N; n++) {
    for (let k = 0; k < n; k++) {
      const rows = C.grid({ n: n, corner: k, dragging: true });
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const blue = i === k && j < k || i < k && j === k;
        if ((rows[i][j] === "shell") !== blue) { shape = false; detail = `n=${n} k=${k} (${i},${j})`; }
      }
    }
  }
  check("the blue L is the corner's row and column on the far side, not the near side", shape, detail);
}

{
  let formula = true, complement = true, detail = "";
  for (let n = 1; n <= 80; n++) {
    const m = Math.floor(n / 2);
    const want = n % 2 === 0 ? m * (2 * m - 1) : (m + 1) * (2 * m + 1);
    const got = C.evenShellCount(n);
    if (got !== want) { formula = false; detail = `n=${n}: ${got} vs ${want}`; }
    if (got + (n * n - got) !== n * n) complement = false;
    const s = { n: n, corner: -1, dragging: false };
    let tally = 0;
    for (const row of C.grid(s)) for (const colour of row) if (colour === "even") tally++;
    if (tally !== got) complement = false;
  }
  check("with the mouse up the even layers hold m(2m-1) dots for N=2m and (m+1)(2m+1) for N=2m+1", formula, detail);
  check("the even and odd layers together hold exactly N by N dots", complement);
}

{
  let pattern = true, detail = "";
  for (let n = 1; n <= C.MAX_N; n++) {
    const rows = C.grid({ n: n, corner: -1, dragging: false });
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const want = Math.max(i, j) % 2 === 0 ? "even" : "base";
      if (rows[i][j] !== want) { pattern = false; detail = `n=${n} (${i},${j}): ${rows[i][j]}`; }
    }
  }
  check("with the mouse up the special colour is exactly the even-numbered layers", pattern, detail);
}

{
  let centres = true, geometry = true, detail = "";
  for (let n = C.MIN_N; n <= C.MAX_N; n++) {
    const s = C.start({ n: n });
    const L = C.layout(s);
    if (!(L.r >= 1 && L.pitch > 0 && L.marginX >= 0 && L.marginY >= 0 &&
          L.marginX + L.total + L.span <= L.width && L.marginY + L.total + L.span <= L.height)) {
      geometry = false; detail = `n=${n}: ${JSON.stringify(L)}`;
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const p = C.centre(L, i, j);
      const where = C.locate(s, p.x, p.y);
      if (where.i !== i || where.j !== j || where.corner !== Math.min(i, j)) {
        centres = false; detail = `n=${n} dot (${i},${j}) -> ${JSON.stringify(where)}`;
      }
    }
  }
  check("every dot fits inside the viewBox and its centre locates back to that dot, N = 1..12", centres && geometry, detail);
}

{
  const s = C.start();
  equal("the mouse-up picture starts with the even layers special and no highlighted L", C.highlightCounts(s), null);
  check("the status never claims a win or a loss: this is an illustration", !/win|lose|won|lost/i.test(C.describe(s) + C.describe(C.press(s, 95 + 3 * 40 + 15, 20 + 3 * 40 + 15))));
  equal("the applet's own N is 8 and its grid gap and margin are 10 and 20", [C.DEFAULT_N, C.VIEW.gap, C.VIEW.margin], [8, 10, 20]);
}

done("odd-sum");
