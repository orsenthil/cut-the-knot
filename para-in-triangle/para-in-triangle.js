"use strict";

/*
 * The page for Para In Triangle: drawing and input only; all geometry is in
 * para-in-triangle-core.js. Four focusable handles A, B, C and O stand on the
 * SVG board. The three parallels through O and the six small triangles are
 * rebuilt from the core on every redraw, so a handle keeps focus after an
 * arrow-key move. The Hint checkbox is disabled until O reaches the target,
 * exactly as in ParaInTrianglePanel.
 */

(function () {
  const Core = ParaInTriangleCore;
  const board = Geom.board("board");
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const hintBox = document.getElementById("hintBox");
  const resetBtn = document.getElementById("resetBtn");

  const layers = {
    fills: board.layer("fills"),
    hintFills: board.layer("hint-fills"),
    guides: board.layer("guides"),
    edges: board.layer("edges"),
    target: board.layer("target"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** The status line; the shared record watches its win/lose/done classes. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const triangle = board.polygon([state.A, state.B, state.C], "tri-area", layers.fills);
  const corners = ["BOL", "COM", "AON"].map(() =>
    board.polygon([state.A, state.C, state.O], "corner", layers.fills));
  const hintTriangles = ["COLp", "AOMp", "BONp"].map(() =>
    board.polygon([state.A, state.C, state.O], "hint-tri", layers.hintFills));

  const sides = [
    board.segment(state.A, state.B, "edge", layers.edges),
    board.segment(state.B, state.C, "edge", layers.edges),
    board.segment(state.C, state.A, "edge", layers.edges),
  ];
  const parallels = ["L", "M", "N"].map(() =>
    board.segment(state.O, state.O, "parallel", layers.edges));
  const hintLines = ["Lp", "Mp", "Np"].map(() =>
    board.segment(state.O, state.O, "hint-line", layers.guides));
  const hintDots = ["Lp", "Mp", "Np"].map(() =>
    board.point(state.O, "hint-dot", 4, layers.guides));

  const targetRing = board.circle(state.T, 8, "target-ring", layers.target);
  const targetDot = board.circle(state.T, 3, "target-dot", layers.target);

  const offsets = {
    A: [-16, -10], B: [8, -10], C: [8, -10], O: [-16, -10],
    L: [-4, 18], M: [-4, 18], N: [-4, 18],
    Lp: [5, -8], Mp: [5, -8], Np: [5, -8],
  };
  const labels = {};
  const shownText = (name) => (name.length > 1 ? name[0] + "'" : name);
  for (const name of ["A", "B", "C", "O", "L", "M", "N", "Lp", "Mp", "Np"]) {
    labels[name] = board.label(state.A, shownText(name), "point-label",
      offsets[name][0], offsets[name][1], layers.labels);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 9,
      step: 1,
      shift: 5,
      cls: "geom-handle " + (name === "O" ? "inner-handle" : "corner-handle"),
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys to move it.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (p) => Core.clampPoint(p),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  function draw() {
    const g = Core.compute(state);
    triangle.set([g.A, g.B, g.C]);
    sides[0].set(g.A, g.B);
    sides[1].set(g.B, g.C);
    sides[2].set(g.C, g.A);

    const cornerNames = ["BOL", "COM", "AON"];
    corners.forEach((shape, i) => {
      const pts = g.triangles[cornerNames[i]];
      const ok = g.inside && pts.every(Core.finite);
      shape.show(ok && g.atTarget).set(ok ? pts : [g.A, g.A, g.A]);
    });
    ["L", "M", "N"].forEach((name, i) => {
      const p = g.points[name];
      parallels[i].show(g.visible[name]).set(g.O, g.visible[name] ? p : g.O);
    });

    const primedNames = ["Lp", "Mp", "Np"];
    primedNames.forEach((name, i) => {
      const p = g.points[name];
      const ok = g.visible[name];
      hintLines[i].show(ok && g.hint).set(g.O, ok ? p : g.O);
      hintDots[i].show(ok && g.hint).set(g.O);
      if (ok && g.hint) hintDots[i].set(p);
    });
    ["COLp", "AOMp", "BONp"].forEach((name, i) => {
      const pts = g.triangles[name];
      const ok = g.hint && g.inside && pts.every(Core.finite);
      hintTriangles[i].show(ok).set(ok ? pts : [g.A, g.A, g.A]);
    });

    targetRing.set(g.T);
    targetDot.set(g.T);

    const nearVertex = (p, q) => Core.dist(p, q) <= 10;
    const labelOn = (name, on) => {
      const p = name.length > 1 ? g.points[name] : g[name];
      labels[name].show(on && Core.finite(p)).set(Core.finite(p) ? p : g.A);
    };
    labelOn("A", g.names);
    labelOn("B", g.names);
    labelOn("C", g.names);
    labelOn("O", g.names);
    labelOn("L", g.names && g.visible.L &&
      !nearVertex(g.points.L, g.A) && !nearVertex(g.points.L, g.B));
    labelOn("M", g.names && g.visible.M &&
      !nearVertex(g.points.M, g.B) && !nearVertex(g.points.M, g.C));
    labelOn("N", g.names && g.visible.N &&
      !nearVertex(g.points.N, g.A) && !nearVertex(g.points.N, g.C));
    labelOn("Lp", g.names && g.hint && g.visible.Lp);
    labelOn("Mp", g.names && g.hint && g.visible.Mp);
    labelOn("Np", g.names && g.hint && g.visible.Np);

    for (const name of Core.HANDLES) handles[name].set(state[name]);
    hintBox.disabled = !g.atTarget;
    namesBox.checked = state.names;
    hintBox.checked = state.hint;
  }

  /** Redraw, speak the result and save the plain-data position for the tutor. */
  function render() {
    draw();
    say(Core.describe(state), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m) {
    const next = Core.move(state, m);
    if (!next) return false; // a refused move leaves the picture exactly as it was
    state = next;
    render();
    return true;
  }

  namesBox.addEventListener("change", () =>
    apply({ type: "option", name: "names", value: namesBox.checked }));
  hintBox.addEventListener("change", () =>
    apply({ type: "option", name: "hint", value: hintBox.checked }));
  resetBtn.addEventListener("click", () =>
    apply({ type: "reset" }));

  board.onTheme(() => draw());
  render();
})();
