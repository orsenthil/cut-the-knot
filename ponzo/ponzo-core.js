"use strict";

/*
 * Ponzo, from Alexander Bogomolny's Java applet Ponzo. A fan of straight
 * guide lines crosses the board; two red blocks of exactly the same size sit
 * between them. The lines crowd together towards a vanishing point, so the
 * block nearer that point looks longer even though both rectangles are equal.
 *
 * This is a line-by-line port of PonzoCanvas.reset(), PonzoCanvas.Draw() and
 * PonzoPanel's five java.awt.Scrollbars. The canvas is the applet tag's
 * 400x400 minus the 72px control strip, i.e. 400x328; every drawing value is
 * an int in Java, so division here uses Math.trunc (truncation towards zero).
 * The page still embeds the applet (checked November 2026), so its opening
 * values, ranges and integer arithmetic are kept exactly. The original has
 * no draggable points and no Reset; this port adds two block handles and a
 * Reset purely as ways to explore, without changing either block's size.
 *
 * No document, no window, no storage: one global for the page and the Node
 * logic test to share. Positions are plain data.
 */
const PonzoCore = (() => {
  const WIDTH = 400;    // applet tag WIDTH=400
  const HEIGHT = 328;   // applet tag HEIGHT=400 minus the panel's 72px
  const PANEL_HEIGHT = 72;
  const OPTIONS = {
    N:    { min: 5, max: 30,  initial: 25,  label: "Guide lines" },
    Diff: { min: 0, max: 400, initial: 400, label: "Line spread" },
    W:    { min: 0, max: 100, initial: 2,   label: "Block width %" },
    H:    { min: 0, max: 100, initial: 60,  label: "Block height %" },
    Gap:  { min: 0, max: 100, initial: 30,  label: "Block gap %" },
  };
  const OPTION_NAMES = ["N", "Diff", "W", "H", "Gap"];
  const BLOCKS = ["left", "right"];

  /* Java int division: trunc towards zero, never floor. */
  const idiv = (a, b) => Math.trunc(a / b);
  const finitePoint = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  /** The integer value a java.awt.Scrollbar would report after a drag. */
  function clampOption(name, value) {
    const r = OPTIONS[name];
    if (!r || value === null || value === undefined || value === "") return null;
    const n = Number(value);
    if (!Number.isFinite(n)) return null;
    return Math.max(r.min, Math.min(r.max, Math.round(n)));
  }

  /** The opening picture: the five scrollbar constructors' initial values. */
  function start(options) {
    const o = options || {};
    const s = { moves: 0, explored: false };
    for (const name of OPTION_NAMES) {
      const given = o[name] === undefined ? OPTIONS[name].initial : o[name];
      const v = clampOption(name, given);
      s[name] = v === null ? OPTIONS[name].initial : v;
    }
    s.left = { dx: 0, dy: 0 };
    s.right = { dx: 0, dy: 0 };
    for (const name of BLOCKS) {
      const p = o[name];
      if (p && Number.isFinite(p.dx) && Number.isFinite(p.dy)) {
        s[name] = { dx: Math.round(p.dx), dy: Math.round(p.dy) };
      }
    }
    if (typeof o.explored === "boolean") s.explored = o.explored;
    return s;
  }

  /** PonzoCanvas.reset(): the four rail quantities, straight from bytecode. */
  function railsFor(s, size) {
    const w = size && size.width ? size.width : WIDTH;
    const h = size && size.height ? size.height : HEIGHT;
    const n = s.N;
    const LSide = idiv(idiv(3 * h, 2), n - 1);
    const YL0 = idiv(h - LSide * (n - 1), 2);
    const RSide = idiv(idiv(3 * h, 2) - s.Diff, n - 1);
    const YR0 = idiv(h - RSide * (n - 1), 2);
    const rails = [];
    for (let i = 0; i < n; i++) {
      rails.push({
        a: { x: 0, y: YL0 + LSide * i },
        b: { x: w, y: YR0 + RSide * i },
      });
    }
    return { N: n, LSide, YL0, RSide, YR0, rails, w, h };
  }

  /** Draw(): barW, Gap, barH, x and y as the applet's int locals. */
  function baseRects(s, size) {
    const w = size && size.width ? size.width : WIDTH;
    const h = size && size.height ? size.height : HEIGHT;
    const barW = idiv(w * s.W, 100);
    const gap = idiv(w * s.Gap, 100);
    const barH = idiv(h * s.H, 100);
    const x = idiv(w - 2 * barW - gap, 2);
    const y = idiv(h - barH, 2);
    return {
      barW, gap, barH, x, y, w, h,
      left: { x, y, w: barW, h: barH },
      right: { x: x + barW + gap, y, w: barW, h: barH },
    };
  }

  /** The whole drawing as plain data: guide lines and two red rectangles. */
  function compute(s, size) {
    const r = railsFor(s, size);
    const b = baseRects(s, size);
    const dxL = s.left.dx, dyL = s.left.dy;
    const dxR = s.right.dx, dyR = s.right.dy;
    const left = { x: b.left.x + dxL, y: b.left.y + dyL, w: b.left.w, h: b.left.h, dx: dxL, dy: dyL };
    const right = { x: b.right.x + dxR, y: b.right.y + dyR, w: b.right.w, h: b.right.h, dx: dxR, dy: dyR };
    const center = (rect) => ({ x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 });

    /* Where the outer guide lines meet; null when the fan is parallel. */
    const vanish = r.LSide === r.RSide ? null : {
      x: r.w * r.LSide / (r.LSide - r.RSide),
      y: r.YL0 + (r.YR0 - r.YL0) * r.LSide / (r.LSide - r.RSide),
    };

    /* Vertical spacing between neighbouring lines at board column x. */
    const spacing = (x) => r.LSide + (x * (r.RSide - r.LSide)) / r.w;
    const lc = center(left), rc = center(right);
    const spacingLeft = spacing(lc.x), spacingRight = spacing(rc.x);

    return {
      ...r, ...b, left, right,
      leftCenter: lc, rightCenter: rc,
      vanish, spacingLeft, spacingRight,
      /* Both fillRect calls in Draw use the same barW and barH. */
      sameSize: left.w === right.w && left.h === right.h,
      /* A simple depth-cue model: an equal block looks bigger where the
       * guide lines are closer together. Qualitative, not a page formula. */
      apparentLeft: spacingLeft === 0 ? Infinity : left.w / Math.abs(spacingLeft),
      apparentRight: spacingRight === 0 ? Infinity : right.w / Math.abs(spacingRight),
    };
  }

  /** Keep a dragged block's centre on the board at the current bar size. */
  function clampCenter(s, name, point) {
    if (!BLOCKS.includes(name) || !finitePoint(point)) return null;
    const b = baseRects(s);
    const rect = b[name];
    const halfW = rect.w / 2, halfH = rect.h / 2;
    const cx = Math.max(halfW, Math.min(WIDTH - halfW, point.x));
    const cy = Math.max(halfH, Math.min(HEIGHT - halfH, point.y));
    return { x: Math.round(cx), y: Math.round(cy) };
  }

  /** Convert a wanted centre to an offset from the applet's own position. */
  function offsetFor(s, name, point) {
    const p = clampCenter(s, name, point);
    if (!p) return null;
    const b = baseRects(s)[name];
    return {
      dx: Math.round(p.x - (b.x + b.w / 2)),
      dy: Math.round(p.y - (b.y + b.h / 2)),
    };
  }

  /** After an option changes, keep any dragged block on the board. */
  function fitOffsets(s) {
    const b = baseRects(s);
    const next = { ...s };
    for (const name of BLOCKS) {
      const rect = b[name];
      const baseCx = rect.x + rect.w / 2, baseCy = rect.y + rect.h / 2;
      const old = s[name];
      const p = clampCenter(s, name, { x: baseCx + old.dx, y: baseCy + old.dy });
      next[name] = {
        dx: Math.round(p.x - baseCx),
        dy: Math.round(p.y - baseCy),
      };
    }
    return next;
  }

  /** The moves this illustration offers: five sliders, two blocks, Reset. */
  function legalMoves(state) {
    if (!state) return [];
    return [
      ...OPTION_NAMES.map((name) => ({ type: "option", name })),
      ...BLOCKS.map((name) => ({ type: "block", name })),
      { type: "reset" },
    ];
  }

  /** One move returns a fresh position, or null for a refused move. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "option") {
      const value = clampOption(m.name, m.value);
      if (value === null) return null;
      next = { ...state, [m.name]: value };
      // The panel re-reads every scrollbar and calls reset() on each change.
      next = fitOffsets(next);
    } else if (m.type === "block") {
      const off = offsetFor(state, m.name, m.point);
      if (!off) return null;
      next = { ...state, [m.name]: off };
    } else if (m.type === "reset") {
      next = start({});
    } else {
      return null;
    }
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** Reset restores the five opening values and both block positions. */
  function reset(state) {
    return start({});
  }

  /** There is no win or loss: exploring the picture finishes the play. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /** The status line: report what is on the board, never a win. */
  function describe(state) {
    const g = compute(state);
    const text =
      `${g.N} guide lines; each red block is ${g.barW} by ${g.barH} board units — the same size. ` +
      `Centres: left (${g.leftCenter.x}, ${g.leftCenter.y}), right (${g.rightCenter.x}, ${g.rightCenter.y}).`;
    if (g.vanish) {
      const off = g.vanish.x < 0 || g.vanish.x > g.w || g.vanish.y < 0 || g.vanish.y > g.h;
      return text + ` The lines meet at (${Math.round(g.vanish.x)}, ${Math.round(g.vanish.y)})${off ? " off the board" : ""}.`;
    }
    return text + " The guide lines are parallel here, so the blocks sit in the same surroundings.";
  }

  return {
    WIDTH, HEIGHT, PANEL_HEIGHT, OPTIONS, OPTION_NAMES, BLOCKS,
    idiv, clampOption, start, reset, railsFor, baseRects, compute,
    clampCenter, offsetFor, legalMoves, move, result, describe,
  };
})();
