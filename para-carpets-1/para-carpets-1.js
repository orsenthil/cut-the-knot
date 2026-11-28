"use strict";

/*
 * The page for Para Carpets 1: drawing and input only; all the geometry and
 * the area claims live in para-carpets-1-core.js. Five focusable handles (the
 * four corners and M) can be dragged or moved with the arrow keys; the two
 * checkboxes are the applet's "names" and "hint" checkboxes. There is no win
 * or loss: the picture counts as explored after the first change.
 */

(function () {
  const Core = ParaCarpets1Core;
  const board = Geom.board("board");
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const hintBox = document.getElementById("hintBox");
  const resetBtn = document.getElementById("resetBtn");

  const layers = {
    fills: board.layer("fills"),
    joins: board.layer("joins"),
    edges: board.layer("edges"),
    hint: board.layer("hint"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();
  const initial = Core.compute(state);

  /** The status line and the record's "done" marker, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Draw() paints MDA and MBC blue, then MBA and MDC red, over the outline. */
  const fills = [
    board.polygon([initial.M, initial.D, initial.A], "tri-blue", layers.fills),
    board.polygon([initial.M, initial.B, initial.C], "tri-blue", layers.fills),
    board.polygon([initial.M, initial.B, initial.A], "tri-red", layers.fills),
    board.polygon([initial.M, initial.D, initial.C], "tri-red", layers.fills),
  ];
  const joins = [0, 1, 2, 3].map(() => board.segment(initial.M, initial.A, "join", layers.joins));
  const edges = [0, 1, 2, 3].map(() => board.segment(initial.A, initial.B, "edge", layers.edges));
  const hintLines = [0, 1, 2, 3].map(() => board.segment(initial.M, initial.E, "hint-line", layers.hint));
  const hintDots = [0, 1].map(() => board.point(initial.E, "hint-dot", 4, layers.hint));

  const offsets = { A: [-15, -8], B: [5, -8], C: [5, 14], D: [-15, 14], M: [7, -9], E: [-14, -7], F: [6, -7] };
  const labels = {};
  for (const name of ["A", "B", "C", "D", "M", "E", "F"]) {
    labels[name] = board.label(initial.M, name, "point-label", offsets[name][0], offsets[name][1], layers.labels);
  }

  /* Fix(2): the four corners slide horizontally; M is free. */
  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 11,
      step: 4,
      shift: 5,
      cls: "geom-handle " + (name === "M" ? "m-handle" : "corner-handle"),
      layer: layers.handles,
      label: `Point ${Core.LABELS[name]}. Drag it, or focus it and use the arrow keys to move it.`,
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => name === "M" ? Core.clampPoint(q) : {
        x: Math.max(Core.EDGE, Math.min(Core.WIDTH - Core.EDGE, q.x)),
        y: state[name].y,
      },
      onMove: (p) => apply({ type: "point", name, point: p }),
    });
  }

  function draw() {
    const g = Core.compute(state);
    const corners = [g.A, g.B, g.C, g.D];
    const triangles = [
      [g.M, g.D, g.A], [g.M, g.B, g.C], [g.M, g.B, g.A], [g.M, g.D, g.C],
    ];
    triangles.forEach((pts, i) => {
      fills[i].set(pts).show(!state.noDraw);
    });
    joins.forEach((line, i) => line.set(g.M, corners[i]));
    edges.forEach((line, i) => line.set(corners[i], corners[(i + 1) % 4]));
    g.hint.forEach((seg, i) => hintLines[i].set(seg[0], seg[1]).show(state.showHint));
    hintDots[0].set(g.E).show(state.showHint && Core.finite(g.E));
    hintDots[1].set(g.F).show(state.showHint && Core.finite(g.F));

    const shown = { A: g.A, B: g.B, C: g.C, D: g.D, M: g.M, E: g.E, F: g.F };
    for (const name of Object.keys(labels)) {
      const p = shown[name];
      const visible = state.showNames && Core.finite(p) && p.x >= 0 && p.x <= Core.WIDTH &&
        p.y >= 0 && p.y <= Core.HEIGHT &&
        ((name !== "E" && name !== "F") || state.showHint);
      labels[name].set(p).show(visible);
    }
    for (const name of Core.HANDLES) handles[name].set(state[name]);
  }

  /** Redraw, speak what is on screen and save the position for the record. */
  function render() {
    draw();
    namesBox.checked = state.showNames;
    hintBox.checked = state.showHint;
    say(Core.describe(state), state.explored ? "done" : "");
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture where it was. */
  function apply(m) {
    const next = Core.move(state, m);
    if (!next) return false;
    state = next;
    render();
    return true;
  }

  namesBox.addEventListener("change", () =>
    apply({ type: "option", key: "showNames", value: namesBox.checked }));
  hintBox.addEventListener("change", () =>
    apply({ type: "option", key: "showHint", value: hintBox.checked }));
  resetBtn.addEventListener("click", () => apply({ type: "reset" }));

  // Classes use the site's tokens, so a theme flip needs no new colours.
  board.onTheme(() => draw());
  render();
})();
