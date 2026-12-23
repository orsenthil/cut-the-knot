"use strict";

/*
 * The page for Squaring a Rectangle: drawing, pointer and keyboard input only.
 * The construction lives in rectangle-to-square-core.js.
 *
 * Three focusable blue dots P, Q and R sit on one horizontal line. Dragging
 * any of them moves the whole line up or down; the core turns the left dot
 * into A, the middle one into B and the right one into C, then builds the
 * rectangle below and the square above. The "Show names" button is the
 * applet's only checkbox. There is no win or loss: the picture is recorded
 * as explored after the first change.
 */

(function () {
  const Core = RectangleToSquareCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    fills: board.layer("fills"),
    guides: board.layer("guides"),
    outlines: board.layer("outlines"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line; the three classes are how the player's record sees an end. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const rectFill = board.polygon([state.P, state.Q, state.P], "rect-fill", layers.fills);
  const squareFill = board.polygon([state.Q, state.P, state.P], "square-fill", layers.fills);
  const semicircle = board.arc(state.P, 1, Math.PI, 2 * Math.PI, "semicircle", layers.guides);
  const guideArc = board.arc(state.Q, 1, 0, Math.PI / 2, "guide-arc", layers.guides);
  const baseline = board.segment(state.P, state.R, "base-line", layers.guides);

  const edges = [];
  for (let i = 0; i < 6; i++) edges.push(board.segment(state.P, state.Q, "shape-line", layers.outlines));

  const dotNames = ["D", "E", "F", "G", "H", "O"];
  const dots = {};
  for (const name of dotNames) dots[name] = board.point(state.P, "construct-dot", 4.5, layers.dots);

  const labelOffsets = {
    A: [-14, -10], B: [-5, -10], C: [7, -10], D: [-13, 17],
    E: [-13, 17], F: [-13, -9], G: [7, -9], H: [7, 16], O: [-13, 16],
  };
  const labels = {};
  for (const name of [...dotNames, "A", "B", "C"]) {
    labels[name] = board.label(state.P, name, "point-label",
      labelOffsets[name][0], labelOffsets[name][1], layers.labels);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 9,
      step: 4,
      shift: 5,
      cls: "geom-handle point-handle",
      layer: layers.handles,
      label: "Point " + name + ". Drag it or use the arrow keys",
      describe: (p) => "Board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => Core.clampPoint(q),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  /** Repaint every object in place, so keyboard focus stays on its handle. */
  function draw() {
    const g = Core.geometry(state);
    rectFill.set([g.A, g.B, g.D, g.E]);
    squareFill.set([g.B, g.F, g.G, g.H]);
    semicircle.set(g.semicircle.center, g.semicircle.radius, Math.PI, 2 * Math.PI);
    guideArc.set(g.guideArc.center, g.guideArc.radius, 0, Math.PI / 2);
    guideArc.show(g.guideArc.radius > 0);
    baseline.set(g.A, g.C);

    const segments = [
      [g.F, g.D], [g.D, g.E], [g.E, g.A],
      [g.B, g.F], [g.F, g.G], [g.G, g.H],
    ];
    for (let i = 0; i < edges.length; i++) edges[i].set(segments[i][0], segments[i][1]);

    for (const name of dotNames) dots[name].set(g[name]);
    // Keep the applet's H/O label rules, then hide any remaining labels whose
    // points have collapsed onto one another so the text stays readable.
    const shownHere = [];
    for (const name of ["A", "B", "C", "F", "G", "H", "O", "D", "E"]) {
      const allowed = name === "H" ? g.Hnamed : name === "O" ? g.Onamed
        : ["A", "B", "C"].includes(name) ? g.named[name] : true;
      const clash = shownHere.some((p) => Core.dist(g[name], p) < 14);
      const shown = state.showNames && allowed && !clash;
      labels[name].set(g[name], name).show(shown);
      if (shown) shownHere.push(g[name]);
    }
    for (const name of Core.HANDLES) handles[name].set(state[name]);

    document.getElementById("namesBtn").setAttribute("aria-pressed", String(state.showNames));
  }

  function statusText() {
    const g = Core.geometry(state);
    const line = state.explored
      ? "AB ≈ " + g.ab.toFixed(1) + ", BC ≈ " + g.bc.toFixed(1) +
        ". Square side BF = " + g.side.toFixed(2) + ", so BF² ≈ " + g.squareArea.toFixed(0) +
        " = AB × BC. The drawn rectangle is about " + g.ab.toFixed(1) + " × " + (g.bc + 1).toFixed(1) +
        " because BD is BC + 1."
      : "Drag a blue point, or focus one and use the arrow keys. The middle point becomes B.";
    return line + (state.showNames ? " Point names are shown." : "");
  }

  /** Redraw, speak the picture and save the position for the tutor. */
  function render() {
    draw();
    say(statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m) {
    const next = Core.move(state, m);
    if (!next) return false;
    state = next;
    render();
    return true;
  }

  document.getElementById("namesBtn").addEventListener("click", () =>
    apply({ type: "toggle", key: "names" }));
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }));

  board.onTheme(() => draw());
  render();
})();
