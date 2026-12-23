"use strict";

/*
 * The page for Reflection: drawing and input only. The geometry lives in
 * reflection-core.js. The SVG board has three pools of elements: original
 * polygons (violet), one reflected copy per mirror line (green), and the
 * mirror lines themselves. Focusable Geom handles let a player drag or use
 * the arrow keys on every mirror end and every polygon vertex. There is no
 * win or loss; the picture counts as explored after the first move.
 */

(function () {
  const Core = ReflectionCore;
  const statusEl = document.getElementById("status");
  const axisInput = document.getElementById("axisCount");
  const vertexInput = document.getElementById("vertexCount");
  const addBtn = document.getElementById("addBtn");
  const removeBtn = document.getElementById("removeBtn");
  const squeezeBtn = document.getElementById("squeezeBtn");
  const handlesBtn = document.getElementById("handlesBtn");
  const resetBtn = document.getElementById("resetBtn");
  const board = Geom.board("board");

  const layers = {
    images: board.layer("images"),
    shapes: board.layer("shapes"),
    axes: board.layer("axes"),
    handles: board.layer("handles"),
  };

  let state = Core.start({});

  /** The status line; the three classes are how the record sees the result. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /** Element pools: existing nodes keep their focus and are only shown/hidden. */
  const axisLines = [];
  const axisHandles = [];
  const shapePolys = [];
  const vertexHandles = [];
  const reflectedPolys = [];

  function ensureAxis(i) {
    if (!axisLines[i]) axisLines[i] = board.line({ x: 0, y: 0 }, { x: 400, y: 280 },
      "axis-line", layers.axes);
    if (!axisHandles[i]) {
      const ends = {};
      for (const end of ["a", "mid", "b"]) {
        const name = "axis-" + i + "-" + end;
        const middle = end === "mid";
        ends[end] = board.handle(name, { x: 0, y: 0 }, {
          r: middle ? 6 : 8,
          step: 4,
          shift: 5,
          cls: "geom-handle axis-handle" + (middle ? " axis-mid" : ""),
          layer: layers.handles,
          clamp: Core.inside,
          label: middle
            ? "Axis " + (i + 1) + ", middle. Drag it, or focus it and press the arrow keys, to slide the mirror line"
            : "Axis " + (i + 1) + ", end " + end.toUpperCase() +
              ". Drag it, or focus it and press the arrow keys, to rotate the mirror line",
          describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y),
          onMove: (p) => apply({ type: "axis", axis: i, end: end, point: p }),
        });
      }
      axisHandles[i] = ends;
    }
  }

  function ensureShape(i, count) {
    if (!shapePolys[i]) shapePolys[i] = board.polygon([{ x: 0, y: 0 }], "poly", layers.shapes);
    if (!vertexHandles[i]) vertexHandles[i] = [];
    for (let j = 0; j < count; j++) {
      if (!vertexHandles[i][j]) {
        const name = "vertex-" + i + "-" + j;
        vertexHandles[i][j] = board.handle(name, { x: 0, y: 0 }, {
          r: 7,
          step: 3,
          shift: 5,
          cls: "geom-handle corner-handle",
          layer: layers.handles,
          clamp: Core.inside,
          label: "Polygon " + (i + 1) + ", vertex " + (j + 1) +
            ". Drag it, or focus it and press the arrow keys, to move the shape",
          describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y),
          onMove: (p) => apply({ type: "vertex", shape: i, vertex: j, point: p }),
        });
      }
    }
  }

  function ensureReflected(stage, i) {
    if (!reflectedPolys[stage]) reflectedPolys[stage] = [];
    if (!reflectedPolys[stage][i]) {
      const depth = stage < 3 ? "reflected-" + (stage + 1) : "reflected-deep";
      reflectedPolys[stage][i] = board.polygon([{ x: 0, y: 0 }],
        "reflected " + depth, layers.images);
    }
  }

  /** Repaint everything from the plain-data position. */
  function draw() {
    const stages = Core.images(state);
    for (let i = 0; i < axisLines.length; i++) {
      const on = i < state.axes.length;
      axisLines[i].show(on);
      axisHandles[i].a.show(on && state.showHandles);
      axisHandles[i].mid.show(on && state.showHandles);
      axisHandles[i].b.show(on && state.showHandles);
      if (on) {
        const axis = state.axes[i];
        axisLines[i].set(axis.a, axis.b);
        axisHandles[i].a.set(axis.a);
        axisHandles[i].mid.set({ x: (axis.a.x + axis.b.x) / 2, y: (axis.a.y + axis.b.y) / 2 });
        axisHandles[i].b.set(axis.b);
      }
    }
    for (let i = 0; i < shapePolys.length; i++) {
      const shape = state.shapes[i];
      shapePolys[i].show(!!shape);
      for (let j = 0; j < vertexHandles[i].length; j++) {
        const on = !!shape && state.showHandles && j < shape.vertices.length;
        vertexHandles[i][j].show(on);
        if (on) vertexHandles[i][j].set(shape.vertices[j]);
      }
      if (shape) shapePolys[i].set(shape.vertices);
    }
    for (let s = 0; s < reflectedPolys.length; s++) {
      for (let i = 0; i < reflectedPolys[s].length; i++) {
        const shape = stages[s] && stages[s][i];
        reflectedPolys[s][i].show(!!shape);
        if (shape) reflectedPolys[s][i].set(shape.vertices);
      }
    }
    axisInput.value = String(state.axisCount);
    vertexInput.value = String(state.vertexCount);
    removeBtn.disabled = state.shapes.length === 0;
    handlesBtn.setAttribute("aria-pressed", String(state.showHandles));
  }

  function statusText() {
    const axes = state.axes.length, shapes = state.shapes.length;
    const lines = axes === 1 ? "1 mirror line" : axes + " mirror lines";
    if (!shapes) {
      return lines + " on the board. Press Add polygon to make a shape to reflect.";
    }
    const polygons = shapes === 1 ? "1 polygon" : shapes + " polygons";
    const outlines = axes === 1 ? "green outline is the reflected image"
      : "green outlines are the reflected images";
    const hidden = state.showHandles ? ""
      : " Drag controls are hidden; press Show drag controls to bring the dots back.";
    return lines + " and " + polygons + " on the board. The " + outlines +
      " after each mirror, in order." + hidden;
  }

  // New handles appear the moment a shape or mirror is added, so their nodes
  // exist before the pools are updated below. Existing nodes keep their focus.
  function syncPools() {
    for (let i = 0; i < state.axes.length; i++) ensureAxis(i);
    for (let i = 0; i < state.shapes.length; i++) ensureShape(i, state.shapes[i].vertices.length);
    const stages = Core.images(state);
    for (let s = 0; s < stages.length; s++) {
      for (let i = 0; i < stages[s].length; i++) ensureReflected(s, i);
    }
  }

  /** Apply one move, redraw, speak the result and save the position. */
  function render(note) {
    syncPools();
    draw();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(Core.position(state));
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That move cannot be made: keep the dot on the board.");
      return false;
    }
    state = next;
    render(typeof note === "function" ? note(state) : note);
    return true;
  }

  addBtn.addEventListener("click", () => apply({ type: "add" }, (s) => {
    const last = s.shapes[s.shapes.length - 1];
    return "Added a polygon with " + last.vertices.length + " corners.";
  }));
  removeBtn.addEventListener("click", () => apply({ type: "remove" },
    "Removed the last polygon and its corners."));
  squeezeBtn.addEventListener("click", () => apply({ type: "squeeze" },
    "Mirrors now reach the edges of the board."));
  handlesBtn.addEventListener("click", () => apply({ type: "handles" }, (s) =>
    "Drag controls are " + (s.showHandles ? "shown" : "hidden") + "."));
  resetBtn.addEventListener("click", () => apply({ type: "reset" },
    "Back to the opening picture; your choices stay."));
  axisInput.addEventListener("change", () => apply({ type: "axisCount", value: axisInput.value },
    (s) => "Number of mirror lines: " + s.axisCount + "."));
  vertexInput.addEventListener("change", () => apply({ type: "vertexCount", value: vertexInput.value },
    (s) => "New polygons will have " + s.vertexCount + " corners."));

  // Class-styled SVG needs no colour recomputation after a theme flip, but
  // redrawing keeps the saved position and focus in sync.
  board.onTheme(() => draw());
  render();
})();
