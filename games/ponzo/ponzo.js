"use strict";

/*
 * The page for Ponzo: drawing and input only; the construction and the
 * scrollbar arithmetic are in ponzo-core.js. The SVG has the applet's 400x328
 * drawing area: a fan of guide lines and two equal red rectangles. Two
 * focusable handles move the blocks, the five range inputs are the applet's
 * five scrollbars, and Reset restores the opening picture. There is no win or
 * loss: the picture counts as explored after the first change.
 */

(function () {
  const Core = PonzoCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    guides: board.layer("guides"),
    bars: board.layer("bars"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /**
   * Shows a line under the game. `kind` is "win", "lose", "done" or nothing;
   * those three classes are also how the player's record learns that a play
   * has ended (assets/progress.js), so use them for that and nothing else.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  // One line object per possible guide rail; only the first state.N are shown.
  const rails = [];
  for (let i = 0; i < Core.OPTIONS.N.max; i++) {
    rails.push(board.line({ x: 0, y: 0 }, { x: Core.WIDTH, y: 0 }, "rail", layers.guides));
  }
  const blocks = {};
  const labels = {};
  for (const name of Core.BLOCKS) {
    blocks[name] = board.el("rect", null, "block " + name + "-block", layers.bars);
    labels[name] = board.label({ x: 0, y: 0 }, name + " block", "block-label", 0, -19, layers.labels);
  }

  const handles = {};
  for (const name of Core.BLOCKS) {
    handles[name] = board.handle(name, { x: 0, y: 0 }, {
      r: 14,
      step: 3,
      shift: 5,
      cls: "geom-handle block-handle " + name + "-handle",
      layer: layers.handles,
      label: (name === "left" ? "Left" : "Right") + " block. Drag it, or focus it and press arrow keys; Shift makes bigger steps.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q, which) => Core.clampCenter(state, which, q),
      onMove: (p, which) => apply(
        { type: "block", name: which, point: p },
        `You moved the ${which} block to (${Math.round(p.x)}, ${Math.round(p.y)}).`),
    });
  }

  /** Paint rails, rectangles, labels and handles from one computed picture. */
  function draw(g) {
    rails.forEach((line, i) => {
      const rail = g.rails[i];
      if (rail) line.set(rail.a, rail.b).show(true);
      else line.show(false);
    });
    for (const name of Core.BLOCKS) {
      const rect = g[name];
      for (const key of ["x", "y"]) blocks[name].setAttribute(key, rect[key]);
      blocks[name].setAttribute("width", Math.max(0, rect.w));
      blocks[name].setAttribute("height", Math.max(0, rect.h));
      labels[name].set(g[name + "Center"]);
      handles[name].set(g[name + "Center"]);
    }
  }

  /** Each slider shows the applet's own integer value, not a scaled ratio. */
  function syncControls() {
    for (const name of Core.OPTION_NAMES) {
      document.getElementById("opt-" + name).value = state[name];
      document.getElementById("val-" + name).textContent = state[name];
    }
  }

  function statusText(g, note) {
    const report = Core.describe(state);
    if (note) return note + " " + report;
    return state.moves === 0
      ? "Two equal red blocks sit in a fan of guide lines. Move a slider or drag a block to explore."
      : report;
  }

  /** Redraw, speak what is on screen, save the position for the record. */
  function render(note) {
    const g = Core.compute(state);
    draw(g);
    syncControls();
    say(statusText(g, note), Core.result(state));
    // Plain board positions for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        N: state.N, Diff: state.Diff, W: state.W, H: state.H, Gap: state.Gap,
        left: g.leftCenter, right: g.rightCenter, moves: state.moves,
      });
    }
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That setting is outside the applet's range.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  for (const name of Core.OPTION_NAMES) {
    document.getElementById("opt-" + name).addEventListener("input", (e) => {
      apply({ type: "option", name, value: Number(e.target.value) },
        `You set ${Core.OPTIONS[name].label} to ${e.target.value}. Both red blocks still have the same size.`);
    });
  }
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the opening picture: 25 guide lines and two equal red blocks."));

  // SVG classes read the site's tokens, so a theme flip only needs a redraw.
  board.onTheme(() => draw(Core.compute(state)));
  render();
})();
