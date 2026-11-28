"use strict";

/*
 * Page script for Parallelogram Law In 4. All the geometry is in
 * parallelogram-law-in-4-core.js; this file only draws it and takes input.
 * Four focusable handles A, B, C and J move the blue parallelogram. The core
 * rebuilds the octagon, its four coloured decompositions and the translated
 * copies from those points; the SVG pools are updated in place so keyboard
 * focus survives every redraw. There is no win or loss: the first change marks
 * the demonstration explored on the shared #status line.
 */

(function () {
  const Core = ParallelogramLawIn4Core;
  const board = Geom.board("board");
  const statusEl = document.getElementById("status");
  const viewBtn = document.getElementById("viewBtn");
  const labelsBtn = document.getElementById("labelsBtn");
  const resetBtn = document.getElementById("newBtn");

  let state = Core.start();

  const layers = {
    fills: board.layer("fills"),
    edges: board.layer("edges"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  const keys = ["base", "right", "down", "diagonal"];
  const MAX_FILLS = 9;
  const MAX_EDGES = 20;
  const fillPools = {};
  const edgePools = {};
  for (const key of keys) {
    fillPools[key] = Array.from({ length: MAX_FILLS }, () =>
      board.polygon([state.A, state.B, state.C], "piece", layers.fills));
    edgePools[key] = Array.from({ length: MAX_EDGES }, () =>
      board.segment(state.A, state.B, "edge", layers.edges));
  }

  const labelOffsets = { A: [-15, -9], B: [6, -9], C: [6, 16], J: [-15, 18] };
  const labels = {};
  for (const name of Core.HANDLES) {
    const [dx, dy] = labelOffsets[name];
    labels[name] = board.label(state[name], name, "point-label", dx, dy, layers.labels);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 11,
      step: 4,
      shift: 5,
      cls: "geom-handle " + (name === "J" ? "handle-j" : "handle-corner"),
      layer: layers.handles,
      label: "Point " + name + " of the blue parallelogram. Drag it, or focus it and use the arrow keys (Shift for bigger steps).",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (p) => Core.clampPoint(p),
      onMove: (p, which) => moved(which, p),
    });
    handles[name].node.id = "handle-" + name;
  }

  /** One place for every word the player hears and for the record's result. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function statusText(g) {
    const law = Core.law(state);
    const view = state.view === "one"
      ? "One picture: the octagon is cut into coloured pieces."
      : "Four pictures: the same octagon is cut four ways, one in each corner.";
    return view + " The two diagonal squares total " + Math.round(law.diagonalSum) +
      ", the four side squares total " + Math.round(law.sideSum) +
      ", and they stay equal as you drag.";
  }

  function draw(g) {
    for (const key of keys) {
      const copy = g.copies.find((c) => c.key === key);
      const shown = state.view === "all" || key === "base";
      const fillPool = fillPools[key];
      const edgePool = edgePools[key];
      copy.fills.forEach((piece, i) => {
        fillPool[i].set(piece.names.map((n) => copy.points[n]));
        fillPool[i].node.setAttribute("class", "piece tone-" + Core.TONES[piece.tone]);
        fillPool[i].show(shown);
      });
      for (let i = copy.fills.length; i < MAX_FILLS; i++) fillPool[i].show(false);
      copy.edges.forEach((edge, i) => {
        edgePool[i].set(copy.points[edge[0]], copy.points[edge[1]]);
        edgePool[i].show(shown);
      });
      for (let i = copy.edges.length; i < MAX_EDGES; i++) edgePool[i].show(false);
    }
    for (const name of Core.HANDLES) {
      handles[name].set(state[name]);
      labels[name].set(state[name]).show(state.labels);
    }
    viewBtn.setAttribute("aria-pressed", String(state.view === "all"));
    labelsBtn.setAttribute("aria-pressed", String(state.labels));
  }

  /** Redraw, speak, and save the plain-data position for the tutor. */
  function render(note) {
    const g = Core.compute(state);
    draw(g);
    say(note || statusText(g), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That move is outside the board; the picture stayed where it was.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  function moved(name, p) {
    const law = Core.law(Core.move(state, { type: "point", name, point: p }) || state);
    apply({ type: "point", name, point: p },
      name + " moved to " + Math.round(p.x) + ", " + Math.round(p.y) +
      ". Diagonal squares " + Math.round(law.diagonalSum) +
      " and side squares " + Math.round(law.sideSum) + " are still equal.");
  }

  viewBtn.addEventListener("click", () => apply(
    { type: "view", view: state.view === "all" ? "one" : "all" },
    state.view === "all"
      ? "Only the upper-left picture is shown now; its coloured pieces still cover the same octagon."
      : "All four pictures are back: right, down and diagonally shifted copies of the same octagon."));
  labelsBtn.addEventListener("click", () => apply(
    { type: "labels", on: !state.labels },
    state.labels ? "Point names hidden; drag the four blue corners as before."
      : "Point names A, B, C and J are showing again."));
  resetBtn.addEventListener("click", () => apply(
    { type: "reset" },
    "The starting parallelogram is back; the coloured pieces fit the octagon again."));

  // The SVG uses class names, so a theme flip needs no new colours; redrawing
  // keeps the saved position and the focused handle in step.
  board.onTheme(() => draw(Core.compute(state)));
  render();
})();
