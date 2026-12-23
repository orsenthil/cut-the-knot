"use strict";

/*
 * The page for Problem With Reflections: drawing and input only; the geometry
 * is in problem-with-reflections-core.js. Seven focusable handles (A, the two
 * riders B and C, and the two ends of each side) sit on an SVG board. The two
 * long sides can also be dragged bodily with a pointer. A blue triangle is the
 * trip A-B-C-A; the pink mirror lines show the same trip unfolded into a
 * straight path from A_B to A_C. There is no win or loss: a picture counts as
 * explored after the first change, and putting B and C on the straight path
 * announces the shortest trip.
 */

(function () {
  const Core = ProblemWithReflectionsCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    sides: board.layer("sides"),
    mirrors: board.layer("mirrors"),
    triangle: board.layer("triangle"),
    optimal: board.layer("optimal"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line and the "done" marker the player's record watches. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const sideShapes = [0, 1].map((i) => board.line(state.P1a, state.P2a, "side-line", layers.sides));
  const vertexDot = board.point(state.A, "vertex-dot", 4, layers.optimal);
  const mirrorShapes = Array.from({ length: 5 }, (_, i) =>
    board.segment(state.A, state.A, i === 2 ? "straight-path" : i < 2 ? "mirror-ray" : "mirror-leg", layers.mirrors));
  const triShapes = [0, 1, 2].map(() => board.segment(state.A, state.B, "tri-edge", layers.triangle));
  const optDots = [0, 1].map(() => board.point(state.B, "optimal-dot", 5, layers.optimal));

  const labels = {};
  const labelSpots = {
    A: [-18, -14], B: [8, -12], C: [8, 20],
    A0: [-24, 22], A1: [10, -10], O: [8, 18],
  };
  for (const name of Object.keys(labelSpots)) {
    const words = name === "A0" ? "A_B" : name === "A1" ? "A_C" : name;
    const [dx, dy] = labelSpots[name];
    labels[name] = board.label(state.A, words, name === "A0" || name === "A1" ? "mirror-label" : "point-label",
      dx, dy, layers.labels);
  }

  const handleDescriptions = {
    A: "Point A, the starting point. Drag it, or focus it and use the arrow keys.",
    B: "Point B on the first side. It slides along that side; arrow keys move it, Shift makes bigger steps.",
    C: "Point C on the second side. It slides along that side; arrow keys move it, Shift makes bigger steps.",
    P1a: "Point P1a, left end of the first side. Drag it, or use the arrow keys to tilt the side.",
    P2a: "Point P2a, right end of the first side. Drag it, or use the arrow keys to tilt the side.",
    P1b: "Point P1b, top end of the second side. Drag it, or use the arrow keys to tilt the side.",
    P2b: "Point P2b, bottom end of the second side. Drag it, or use the arrow keys to tilt the side.",
  };
  const classes = {
    A: "geom-handle handle-a", B: "geom-handle handle-rider", C: "geom-handle handle-rider",
  };

  /** Keep a rider on its side while it is being dragged with a pointer. */
  function clampHandle(q, name) {
    const p = Core.clampPoint(q) || q;
    if (name === "B" || name === "C") {
      const def = Core.SIDES[name === "B" ? 0 : 1];
      const t = Core.parameter(p, state[def.first], state[def.second]);
      if (t === null) return state[name];
      return Core.along(state[def.first], state[def.second], t);
    }
    return p;
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: name === "A" || name === "B" || name === "C" ? 16 : 12,
      step: 4,
      shift: 6,
      cls: classes[name] || "geom-handle handle-end",
      layer: layers.handles,
      label: handleDescriptions[name],
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y),
      clamp: clampHandle,
      onMove: (p, which) => apply({ type: "handle", name: which, point: p }),
    });
  }

  function fmt(v) {
    return Number.isFinite(v) ? v.toFixed(1) : "—";
  }

  function statusText() {
    const g = Core.compute(state);
    if (g.onShortestPath) {
      return `B and C lie on the straight mirror path. The trip is ${fmt(g.perimeter)} units, the shortest possible.`;
    }
    if (Number.isFinite(g.angle) && g.angle > Math.PI / 2) {
      return `This angle is wider than a right angle: the shortest path on the drawn sides runs through the corner. The current trip is ${fmt(g.perimeter)} units.`;
    }
    if (!state.explored) {
      return "Drag A, B or C, or an end of a side. The pink line shows the shortest trip.";
    }
    return `The trip is ${fmt(g.perimeter)} units; the straight mirror path is ${fmt(g.target)}. Slide B and C until they sit on that pink line.`;
  }

  function draw() {
    const g = Core.compute(state);
    g.sides.forEach((l, i) => sideShapes[i].set(l.a, l.b));
    vertexDot.set(g.vertex || state.A).show(!!g.vertex);
    g.mirrorLines.forEach((l, i) => mirrorShapes[i].set(l.a, l.b).show(state.showMirrors));
    triShapes[0].set(state.A, state.B);
    triShapes[1].set(state.B, state.C);
    triShapes[2].set(state.C, state.A);
    optDots[0].set(g.optimal.B || state.B).show(state.showMirrors && !!g.optimal.B);
    optDots[1].set(g.optimal.C || state.C).show(state.showMirrors && !!g.optimal.C);

    const spots = {
      A: state.A, B: state.B, C: state.C,
      A0: g.A0, A1: g.A1, O: g.vertex,
    };
    for (const name of Object.keys(labels)) {
      const p = spots[name];
      const visible = !!p && p.x >= 0 && p.x <= Core.WIDTH && p.y >= 0 && p.y <= Core.HEIGHT &&
        (name !== "A0" && name !== "A1" || state.showMirrors);
      labels[name].set(p || state.A).show(visible);
    }
    for (const name of Core.HANDLES) handles[name].set(state[name]);
    document.getElementById("mirrorToggle").checked = state.showMirrors;
  }

  /** Redraw, speak the result and save the plain-data position for the tutor. */
  function render(note) {
    draw();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render(note || "The straight mirror path misses the drawn sides; drag an end first.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  document.getElementById("shortestBtn").addEventListener("click", () =>
    apply({ type: "shortest" }));
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "A fresh picture: the same two sides and a new random A and B, C."));
  document.getElementById("mirrorToggle").addEventListener("change", (e) =>
    apply({ type: "mirrors", show: e.target.checked }));

  /* The applet also lets you grab a side itself, not just its ends. Geom's
     handles cover points, so the two side lines get their own pointer drag;
     every coordinate still passes through board.toLocal. */
  let dragging = null;
  sideShapes.forEach((shape, i) => {
    shape.node.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      dragging = { index: i, start: board.toLocal(e.clientX, e.clientY) };
      if (board.root.setPointerCapture) board.root.setPointerCapture(e.pointerId);
      shape.node.focus && shape.node.focus();
    });
  });
  board.root.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const here = board.toLocal(e.clientX, e.clientY);
    apply({ type: "line", index: dragging.index,
      point: { x: here.x - dragging.start.x, y: here.y - dragging.start.y } });
    dragging.start = here;
    e.preventDefault();
  });
  const endSideDrag = () => { dragging = null; };
  board.root.addEventListener("pointerup", endSideDrag);
  board.root.addEventListener("pointercancel", endSideDrag);
  board.root.addEventListener("lostpointercapture", endSideDrag);

  // Class-styled SVG needs no repaint on a theme flip; redrawing keeps the
  // saved position and the focus on the same handle nodes.
  board.onTheme(() => draw());
  render();
})();
