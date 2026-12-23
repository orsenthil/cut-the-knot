"use strict";

/*
 * The page for Poggendorff Illusion II: drawing and input only. Every rule,
 * scrollbar range and geometric fact lives in poggendorff-core.js.
 *
 * The five bars and the dotted continuation line are created once and updated
 * through Geom's .set/.show, so the three draggable dots keep keyboard focus
 * across a redraw. The dots are added shortcuts for the applet's three
 * scrollbars: the white bar's end sets Length, its lower corner sets
 * Thickness, and the dot above it sets Gap. The four numbered buttons replace
 * the applet's checkbox group, and Show guide draws the straight path that
 * the illusion hides. The SVG viewBox is the live applet tag's 500 x 450.
 */

(function () {
  const Core = PoggendorffCore;
  const board = Geom.board("board");
  const statusEl = document.getElementById("status");
  const lengthEl = document.getElementById("length");
  const heightEl = document.getElementById("height");
  const gapEl = document.getElementById("gap");
  const lengthVal = document.getElementById("lengthVal");
  const heightVal = document.getElementById("heightVal");
  const gapVal = document.getElementById("gapVal");
  const guideBtn = document.getElementById("guideBtn");
  const resetBtn = document.getElementById("resetBtn");
  const nButtons = [1, 2, 3, 4].map((n) => document.getElementById("n" + n));

  let state = Core.start();
  const g0 = Core.compute(state);

  const guideLayer = board.layer("guide");
  const barLayer = board.layer("bars");
  const handleLayer = board.layer("handles");

  /* Five DrawPara polygons, always present, in the applet's colour order. */
  const bars = g0.bars.map((b) => board.polygon(b.points, "bar bar-" + b.name, barLayer));
  /* The dotted straight path: white top-left to the chosen bar's lower-left. */
  const guide = board.segment({ x: Core.PAD, y: g0.gp }, g0.chosenBar.points[2],
    "guide-line", guideLayer);

  /* Shortcut dots. Each maps a dragged coordinate back to a scrollbar value. */
  const handles = {
    length: board.handle("length", g0.bars[0].points[3], {
      r: 11, step: 4, shift: 20, layer: handleLayer,
      cls: "geom-handle length-handle",
      label: "White bar end. Drag it left or right, or focus it and use the arrow keys (Shift for bigger steps), to change the bar's length.",
      onMove: (p) => {
        state = Core.setOption(state, "length", Math.round(((p.x - Core.PAD) * 200) / g0.w));
        render();
      },
    }),
    height: board.handle("height", g0.bars[0].points[1], {
      r: 11, step: 4, shift: 20, layer: handleLayer,
      cls: "geom-handle height-handle",
      label: "White bar lower corner. Drag it up or down, or focus it and use the arrow keys (Shift for bigger steps), to change the bar's thickness.",
      onMove: (p) => {
        const g = Core.compute(state);
        state = Core.setOption(state, "height", Math.round(((p.y - g.gp) * 1000) / g.w));
        render();
      },
    }),
    gap: board.handle("gap", { x: Core.PAD + g0.len / 2, y: g0.gp / 2 }, {
      r: 11, step: 2, shift: 10, layer: handleLayer,
      cls: "geom-handle gap-handle",
      label: "Gap above the white bar. Drag it up or down, or focus it and use the arrow keys (Shift for bigger steps), to change the space between the bars.",
      onMove: (p) => {
        const g = Core.compute(state);
        state = Core.setOption(state, "gap", Math.round((2 * p.y * 1000) / g.w));
        render();
      },
    }),
  };

  /** The status line is also how the player's record sees a finished picture. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const g = Core.compute(state);
    for (let i = 0; i < bars.length; i++) bars[i].set(g.bars[i].points);
    guide.set({ x: Core.PAD, y: g.gp }, g.chosenBar.points[2]).show(state.showGuide);

    handles.length.set(g.bars[0].points[3]);
    handles.height.set(g.bars[0].points[1]);
    handles.gap.set({ x: Core.PAD + g.len / 2, y: g.gp / 2 });

    lengthEl.value = String(state.length);
    heightEl.value = String(state.height);
    gapEl.value = String(state.gap);
    lengthVal.textContent = String(state.length);
    heightVal.textContent = String(state.height);
    gapVal.textContent = String(state.gap);
    nButtons.forEach((btn, i) => btn.setAttribute("aria-pressed", String(state.n === i + 1)));
    guideBtn.setAttribute("aria-pressed", String(state.showGuide));

    say(Core.describe(state), Core.result(state));

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        length: state.length, height: state.height, gap: state.gap,
        n: state.n, showGuide: state.showGuide,
        len: g.len, hgt: g.hgt, gp: g.gp, slope: g.slope,
        bars: g.bars.map((b) => b.points),
        chosen: g.chosen, alignedIndex: g.alignedIndex, drawnDrift: g.drawnDrift,
      });
    }
  }

  const sliderChanged = (el, key) => () => {
    state = Core.setOption(state, key, Number(el.value));
    render();
  };
  lengthEl.addEventListener("input", sliderChanged(lengthEl, "length"));
  heightEl.addEventListener("input", sliderChanged(heightEl, "height"));
  gapEl.addEventListener("input", sliderChanged(gapEl, "gap"));
  nButtons.forEach((btn, i) => btn.addEventListener("click", () => {
    state = Core.setOption(state, "n", i + 1);
    render();
  }));
  guideBtn.addEventListener("click", () => {
    state = Core.setOption(state, "showGuide", !state.showGuide);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.reset();
    render();
  });

  board.onTheme(render);
  render();
})();
