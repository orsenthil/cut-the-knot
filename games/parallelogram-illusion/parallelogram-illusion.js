"use strict";

/*
 * The page for Parallelogram Illusion: drawing and input only. Every geometric
 * fact and all three scrollbar ranges live in parallelogram-illusion-core.js.
 * Two focusable dots (B and C) are extra shortcuts for the applet's sliders:
 * B changes Shift and Height, C changes Width. All SVG objects are created
 * once and updated through Geom's .set/.show, so keyboard focus survives a
 * redraw, and the board shrinks with the viewport through its viewBox.
 */

(function () {
  const Core = ParallelogramIllusionCore;
  const board = Geom.board("board");
  const statusEl = document.getElementById("status");
  const shiftEl = document.getElementById("shift");
  const widthEl = document.getElementById("width");
  const heightEl = document.getElementById("height");
  const lineEl = document.getElementById("showLine");
  const hintEl = document.getElementById("showHint");
  const resetBtn = document.getElementById("resetBtn");
  const readouts = {
    shift: document.getElementById("shiftVal"),
    width: document.getElementById("widthVal"),
    height: document.getElementById("heightVal"),
  };

  let state = Core.start();
  const g0 = Core.compute(state);

  const frameLayer = board.layer("frame");
  const hintLayer = board.layer("hint");
  const redLayer = board.layer("red");
  const dotLayer = board.layer("dots");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  /* Draw() emits at most five frame lines, one pink hint and two red lines. */
  const frames = [];
  for (let i = 0; i < 5; i++) frames.push(board.segment(g0.A, g0.B, "frame-line", frameLayer));
  const hint = board.segment(g0.E, g0.foot, "hint-line", hintLayer);
  const reds = [
    board.segment(g0.B, g0.E, "red-line", redLayer),
    board.segment(g0.C, g0.E, "red-line", redLayer),
  ];

  const offsets = {
    A: [-13, -9], B: [-13, 19], C: [7, 19], D: [7, -9], E: [-8, -9], F: [7, 19],
  };
  const dots = {};
  const labels = {};
  for (const name of ["A", "D", "E", "F"]) {
    dots[name] = board.point(g0[name], "point-dot", 4, dotLayer);
    labels[name] = board.label(g0[name], name, "point-label",
      offsets[name][0], offsets[name][1], labelLayer);
  }

  /* B carries Shift and Height; C carries Width, exactly the slider values. */
  const handles = {
    B: board.handle("B", g0.B, {
      r: 11, step: 2, shift: 10, layer: handleLayer,
      cls: "geom-handle ctrl-handle",
      label: "Point B. Drag it, or focus it and use the arrow keys, to change the slant and height.",
      onMove: (p) => {
        const g = Core.compute(state);
        state = Core.setOption(state, "shift", Math.round((p.x - g.A.x) / g.maxW * 1000));
        state = Core.setOption(state, "height", Math.round((p.y - g.A.y) / g.maxH * 100));
        render();
      },
    }),
    C: board.handle("C", g0.C, {
      r: 11, step: 2, shift: 10, layer: handleLayer,
      cls: "geom-handle ctrl-handle",
      label: "Point C. Drag it, or focus it and use the arrow keys, to change the width.",
      onMove: (p) => {
        const g = Core.compute(state);
        state = Core.setOption(state, "width", Math.round((p.x - g.B.x) / g.maxW * 500));
        render();
      },
    }),
  };
  for (const name of ["B", "C"]) {
    labels[name] = board.label(g0[name], name, "point-label",
      offsets[name][0], offsets[name][1], labelLayer);
  }

  /** The status line is also how the player's record sees a finished picture. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const g = Core.compute(state);
    const list = Core.drawList(state, g);
    let fi = 0, ri = 0, hi = 0;
    for (const seg of list) {
      if (seg.kind === "frame" && fi < frames.length) frames[fi++].set(seg.from, seg.to).show(true);
      else if (seg.kind === "red" && ri < reds.length) reds[ri++].set(seg.from, seg.to).show(true);
      else if (seg.kind === "hint") { hint.set(seg.from, seg.to).show(true); hi++; }
    }
    for (; fi < frames.length; fi++) frames[fi].show(false);
    for (; ri < reds.length; ri++) reds[ri].show(false);
    if (!hi) hint.show(false);

    for (const name of ["A", "D", "E", "F"]) dots[name].set(g[name]);
    for (const name of ["A", "B", "C", "D", "E", "F"]) labels[name].set(g[name]);
    handles.B.set(g.B);
    handles.C.set(g.C);

    shiftEl.value = String(state.shift);
    widthEl.value = String(state.width);
    heightEl.value = String(state.height);
    lineEl.checked = state.showLine;
    hintEl.checked = state.showHint;
    readouts.shift.textContent = Core.scaled("shift", state.shift).toFixed(3);
    readouts.width.textContent = Core.scaled("width", state.width).toFixed(2);
    readouts.height.textContent = Core.scaled("height", state.height).toFixed(2);

    say(Core.describe(state), Core.result(state));

    // The picture, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        shift: state.shift, width: state.width, height: state.height,
        showLine: state.showLine, showHint: state.showHint,
        A: g.A, B: g.B, C: g.C, D: g.D, E: g.E, F: g.F,
        redBE: g.be, redCE: g.ce, branch: g.branch,
      });
    }
  }

  const sliderChanged = (el, key) => () => {
    state = Core.setOption(state, key, Number(el.value));
    render();
  };
  shiftEl.addEventListener("input", sliderChanged(shiftEl, "shift"));
  widthEl.addEventListener("input", sliderChanged(widthEl, "width"));
  heightEl.addEventListener("input", sliderChanged(heightEl, "height"));
  lineEl.addEventListener("change", () => {
    state = Core.setOption(state, "showLine", lineEl.checked);
    render();
  });
  hintEl.addEventListener("change", () => {
    state = Core.setOption(state, "showHint", hintEl.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    render();
  });

  board.onTheme(render);
  render();
})();
