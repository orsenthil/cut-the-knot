"use strict";

/*
 * The scintillating grid, from Alexander Bogomolny's applet ScintillatingGrid.
 *
 * N x N squares in one colour on a background of another, with a light grey
 * disc on every crossing of the bars between them, the crossings on the border
 * included: (N + 1)^2 discs. Nothing in the picture changes while you look at
 * it; the flashing the page describes is something the viewer reports.
 *
 * layout() is ScintillatingGridCanvas.Draw() step by step, in applet pixels:
 * with d = min(width, height) - 20 and s = d * Part / 100 / N, a square is
 * round(s) wide, the spacing is (width - 2 * x0 - s) / (N - 1), the gap is
 * round(spacing - round(s)) + 1 and a disc has radius round(gap / sqrt(2)).
 * The order of painting is kept, because a later square paints over the edge
 * of an earlier disc.
 *
 * This file is the illustration's logic and nothing else: no document, no
 * window, no storage. It defines one global, ScintillatingGridCore.
 */
const ScintillatingGridCore = (() => {
  /* The page's applet is 360 x 440. Under the canvas sit the 72-pixel control
     panel and the 10-pixel copyright strip. */
  const WIDTH = 360;
  const HEIGHT = 358;

  /* The two scrollbars: Scrollbar(HORIZONTAL, value, visible, min, max); the
     largest value a player can reach is max - visible. */
  const N_RANGE = Object.freeze({ initial: 8, min: 2, max: 10 });
  const PART_RANGE = Object.freeze({ initial: 75, min: 0, max: 100 });

  /* The page passes fcolor 000000 and bcolor ffffff; the discs are always
     java.awt.Color.lightGray. These are the picture's own colours, the same in
     the light and the dark theme. */
  const FORE = "#000000";
  const BACK = "#ffffff";
  const DISC = "#c0c0c0";

  function clampInt(value, range, fallback) {
    if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
    return Math.max(range.min, Math.min(range.max, Math.round(value)));
  }

  /** The picture as the applet first shows it, or with the options given. */
  function start(options) {
    const opts = options || {};
    return {
      n: clampInt(opts.n, N_RANGE, N_RANGE.initial),
      part: clampInt(opts.part, PART_RANGE, PART_RANGE.initial),
      switched: opts.switched === true,
    };
  }

  /**
   * The picture after one control is used, as a new object, or null if that is
   * not something a control can do. {type: "n" | "part", value},
   * {type: "switch"} (the "Switch colors" box) or {type: "reset"}.
   */
  function move(state, m) {
    if (!m || typeof m !== "object") return null;
    if (m.type === "n" || m.type === "part") {
      if (typeof m.value !== "number" || !Number.isFinite(m.value)) return null;
      const range = m.type === "n" ? N_RANGE : PART_RANGE;
      const next = { n: state.n, part: state.part, switched: state.switched };
      next[m.type] = clampInt(m.value, range, state[m.type]);
      return next;
    }
    if (m.type === "switch") return { n: state.n, part: state.part, switched: !state.switched };
    if (m.type === "reset") return start();
    return null;
  }

  /** The three colours on screen. Switching swaps the first two only. */
  function colors(state) {
    return {
      figure: state.switched ? BACK : FORE,
      background: state.switched ? FORE : BACK,
      disc: DISC,
    };
  }

  /* Adding 0 turns a rounded -0 into 0. */
  const round = (x) => Math.round(x) + 0;

  /**
   * Everything Draw() paints, in applet pixels and in the applet's order:
   * `ops` is a list of {kind: "square", x, y, size} and
   * {kind: "disc", cx, cy, r}, each with its column i and row j (-1 .. N-1).
   */
  function layout(state) {
    const n = state.n;
    const d = Math.min(WIDTH, HEIGHT) - 20;
    const x0 = Math.trunc((WIDTH - d) / 2);
    const y0 = Math.trunc((HEIGHT - d) / 2);
    const exact = (d * state.part) / 100 / n;
    const side = round(exact);
    const spanX = WIDTH - 2 * x0 - exact;
    const spanY = HEIGHT - 2 * y0 - exact;
    const gapX = round(spanX / (n - 1) - side) + 1;
    const gapY = round(spanY / (n - 1) - side) + 1;
    const radius = round(gapX / Math.sqrt(2));

    const ops = [];
    for (let i = -1; i < n; i++) {
      for (let j = -1; j < n; j++) {
        const x = round(x0 + (spanX * i) / (n - 1));
        const y = round(y0 + (spanY * j) / (n - 1));
        if (i > -1 && j > -1) ops.push({ kind: "square", i, j, x, y, size: side });
        ops.push({
          kind: "disc", i, j,
          cx: x + side + Math.trunc(gapX / 2),
          cy: y + side + Math.trunc(gapY / 2),
          r: radius,
        });
      }
    }
    return { width: WIDTH, height: HEIGHT, x0, y0, side, gapX, gapY, radius, ops };
  }

  /**
   * The numbers behind the status line: how many squares and discs, and the
   * narrowest and widest bar between neighbouring squares (rounding makes them
   * differ by a pixel).
   */
  function measure(state) {
    const g = layout(state);
    const column = g.ops.filter((o) => o.kind === "square" && o.j === 0);
    const bars = [];
    for (let k = 1; k < column.length; k++) bars.push(column[k].x - column[k - 1].x - g.side);
    return {
      squares: state.n * state.n,
      discs: (state.n + 1) * (state.n + 1),
      inner: (state.n - 1) * (state.n - 1),
      side: g.side,
      barMin: Math.min(...bars),
      barMax: Math.max(...bars),
      across: 2 * g.radius,
    };
  }

  /** One or two plain sentences saying what is on the board. */
  function describe(state) {
    const m = measure(state);
    const swapped = state.switched ? " Colors switched." : "";
    if (m.side === 0) {
      return `No squares left, only big grey discs, ${m.across} pixels across.${swapped}`;
    }
    let bar;
    if (m.barMax <= 0) bar = "no bars";
    else if (m.barMin <= 0) bar = `bars 0 to ${m.barMax}`;
    else bar = m.barMin === m.barMax ? `bars ${m.barMin}` : `bars ${m.barMin} to ${m.barMax}`;
    return `${m.squares} squares, ${m.discs} grey discs. Squares ${m.side}, ${bar}, ` +
      `discs ${m.across} pixels across.${swapped}`;
  }

  return {
    WIDTH, HEIGHT, N_RANGE, PART_RANGE, FORE, BACK, DISC,
    start, move, colors, layout, measure, describe,
  };
})();
