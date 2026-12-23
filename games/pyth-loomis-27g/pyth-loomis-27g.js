"use strict";

/*
 * The page for Adams' dissection proof (Loomis #27): drawing and input only;
 * all geometry lives in pyth-loomis-27g-core.js. Three focusable handles A, B
 * and C keep a right angle at C. Twenty coloured pieces and 28 segments are
 * redrawn from the core's plain-data position. The two buttons mirror the
 * applet's Show colors / Show hint checkboxes; Reset restores the start.
 * There is no win or loss: the picture counts as explored after one change.
 */

(function () {
  const Core = PythLoomis27GCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    fills: board.layer("fills"),
    lines: board.layer("lines"),
    hint: board.layer("hint"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();
  let figure = Core.compute(state);

  /** Status line and the "done" marker the player's record watches. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const pieces = Core.POLYGONS.map((p) =>
    board.polygon([], `piece piece-${p.color}`, layers.fills));
  const sides = Core.LINES.map((_, i) =>
    board.segment(state.A, state.B,
      i < 3 ? "side-line" : i < 12 ? "square-line" : "cut-line", layers.lines));
  const bisector = board.line(state.C, state.C, "hint-line", layers.hint);
  const angleArcs = [
    board.angleArc(state.C, state.A, state.C, 17, "hint-arc", layers.hint),
    board.angleArc(state.C, state.C, state.B, 20, "hint-arc", layers.hint),
  ];

  const offsets = { A: [-20, -14], B: [8, -14], C: [8, -10] };
  const labels = {};
  for (const name of Core.HANDLES) {
    const [dx, dy] = offsets[name];
    labels[name] = board.label(state[name], name, "point-label", dx, dy, layers.labels);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 11,
      step: 3,
      shift: 5,
      layer: layers.handles,
      cls: "geom-handle triangle-handle",
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys to move it.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => Core.clampPoint(q),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  function draw() {
    const g = Core.compute(state);
    if (g) figure = g;
    const f = figure;
    Core.POLYGONS.forEach((p, i) => {
      const pts = p.points.map((n) => f[n]);
      const ok = state.colors && pts.every(Core.finite);
      pieces[i].set(pts).show(ok);
    });
    Core.LINES.forEach((pair, i) => {
      const a = f[pair[0]], b = f[pair[1]];
      sides[i].set(a, b).show(Core.finite(a) && Core.finite(b));
    });
    const hintOn = state.hint && Core.finite(f.C) && Core.finite(f.L);
    bisector.set(f.C, f.L).show(hintOn);
    angleArcs[0].set(f.C, f.A, f.L, 17).show(hintOn);
    angleArcs[1].set(f.C, f.L, f.B, 20).show(hintOn);
    for (const name of Core.HANDLES) {
      handles[name].set(state[name]);
      labels[name].set(state[name]).show(true);
    }
  }

  function statusText() {
    const bits = ["Right triangle ABC with a square on every side."];
    bits.push(state.colors
      ? "Colours show the matching pieces in the two arrangements."
      : "Show colors paints the matching pieces.");
    bits.push(state.hint
      ? "The dashed bisector splits the right angle into two equal parts."
      : "Show hint draws the bisector and its two equal angles.");
    return bits.join(" ");
  }

  /** Redraw, speak the state and save the position for the record and tutor. */
  function render(note) {
    draw();
    document.getElementById("colorsBtn").setAttribute("aria-pressed", String(state.colors));
    document.getElementById("hintBtn").setAttribute("aria-pressed", String(state.hint));
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      say("That move would collapse the triangle. Try a different spot.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  document.getElementById("colorsBtn").addEventListener("click", () =>
    apply({ type: "toggle", option: "colors" },
      state.colors
        ? "Colors off: the same 28 lines, without the piece colours."
        : "Colors on: blue and red squares with orange pieces repeated in both arrangements."));
  document.getElementById("hintBtn").addEventListener("click", () =>
    apply({ type: "toggle", option: "hint" },
      state.hint
        ? "Hint off: the bisector and its equal angles are hidden."
        : "Hint on: the dashed bisector cuts the right angle at C into two equal angles."));
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the starting right triangle; your checkbox choices stay."));

  // SVG classes use the site's tokens, so a theme flip only needs a redraw.
  board.onTheme(() => draw());
  render();
})();
