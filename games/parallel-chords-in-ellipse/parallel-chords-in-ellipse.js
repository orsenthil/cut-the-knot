"use strict";

/*
 * The page for Parallel Chords in Ellipse. Drawing and input only: the
 * construction, the chord intersections, the two midpoints and the red line
 * through the centre all come from parallel-chords-in-ellipse-core.js.
 *
 * Four corner handles resize the ellipse's bounding rectangle; the three
 * handles on each blue line move that line (an end rotates it, the middle
 * slides it) and the other line is kept parallel by the core, as in the
 * applet. There is no win or loss: the picture counts as explored after the
 * first change.
 */

(function () {
  const Core = ParallelChordsInEllipseCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    frame: board.layer("frame"),
    shapes: board.layer("shapes"),
    midpoints: board.layer("midpoints"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line and the record's "done" marker, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  // The ellipse is the one SVG primitive Geom has no helper for.
  const ellipseNode = board.el("ellipse", {}, "ellipse", layers.shapes);
  const frameEdges = [0, 1, 2, 3].map(() => board.segment(state.V[0], state.V[1], "frame-edge", layers.frame));
  const chords = [0, 1].map(() => board.line(state.L1.p1, state.L1.p2, "chord", layers.shapes));
  const chordDots = [0, 1, 2, 3].map(() => board.point(state.V[0], "chord-dot", 5, layers.shapes));
  const midDots = [0, 1].map(() => board.point(state.V[0], "mid-dot", 6, layers.midpoints));
  const centreDot = board.point(state.center, "centre-dot", 5, layers.midpoints);
  const midline = board.line(state.V[0], state.V[1], "midline", layers.shapes);

  const labelOffsets = {
    A: [-16, -10], B: [6, -10], C: [6, -10], D: [-16, 20],
    M: [-18, -12], N: [8, -12], O: [8, 20],
  };
  const labels = {};
  for (const name of ["A", "B", "C", "D", "M", "N", "O"]) {
    labels[name] = board.label(state.center, name, "point-label",
      labelOffsets[name][0], labelOffsets[name][1], layers.labels);
  }

  const cornerLabel = ["bottom-left", "bottom-right", "top-right", "top-left"];
  const lineLabel = {
    P1: "Blue line AB, end P1", P2: "Blue line AB, end P2", M1: "Blue line AB, middle",
    Q1: "Blue line CD, end Q1", Q2: "Blue line CD, end Q2", M2: "Blue line CD, middle",
  };
  const handles = {};
  Core.CORNERS.forEach((name, i) => {
    handles[name] = board.handle(name, state.V[i], {
      r: 10, step: 4, shift: 5, cls: "geom-handle frame-handle",
      layer: layers.handles, label: "Ellipse frame, " + cornerLabel[i] + " corner. Drag it, or use arrow keys.",
      describe: (p) => "at " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => Core.clampPoint(q),
      onMove: (p, which) => apply({ type: "corner", name: which, point: p }),
    });
  });
  Core.LINE_HANDLES.forEach((name) => {
    handles[name] = board.handle(name, Core.handlePoint(state, name), {
      r: 11, step: 4, shift: 5, cls: "geom-handle line-handle",
      layer: layers.handles, label: lineLabel[name] + ". Drag it, or use arrow keys.",
      describe: (p) => "at " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => Core.clampPoint(q),
      onMove: (p, which) => apply({ type: "line", name: which, point: p }),
    });
  });

  const visible = (p) => Core.finite(p) && p.x >= -2 && p.x <= Core.WIDTH + 2 &&
    p.y >= -2 && p.y <= Core.HEIGHT + 2;
  const endpointNames = ["A", "B", "C", "D"];

  function draw() {
    const g = Core.geometry(state);
    ellipseNode.setAttribute("cx", g.ellipse.center.x);
    ellipseNode.setAttribute("cy", g.ellipse.center.y);
    ellipseNode.setAttribute("rx", Math.abs(g.ellipse.a));
    ellipseNode.setAttribute("ry", Math.abs(g.ellipse.b));
    for (let i = 0; i < 4; i++) frameEdges[i].set(g.V[i], g.V[(i + 1) % 4]);

    chords[0].set(g.L1.p1, g.L1.p2);
    chords[1].set(g.L2.p1, g.L2.p2);
    const endpoints = [g.A ? g.A[1] : null, g.A ? g.A[0] : null,
      g.B ? g.B[1] : null, g.B ? g.B[0] : null];
    endpoints.forEach((p, i) => {
      chordDots[i].set(p || g.ellipse.center).show(visible(p));
      labels[endpointNames[i]].set(p || g.ellipse.center).show(state.showNames && visible(p));
    });

    midline.set(g.midline ? g.midline.a : state.center, g.midline ? g.midline.b : state.center)
      .show(!!g.midline);
    [0, 1].forEach((i) => {
      const p = g.M[i];
      midDots[i].set(p || state.center).show(visible(p));
      labels[i === 0 ? "M" : "N"].set(p || state.center).show(state.showNames && visible(p));
    });
    centreDot.set(g.ellipse.center);
    labels.O.set(g.ellipse.center).show(state.showNames);

    Core.HANDLES.forEach((name) => handles[name].set(Core.handlePoint(state, name) || state.center));
  }

  function statusText() {
    const g = Core.geometry(state);
    if (!g.A || !g.B) {
      return "A blue line misses the ellipse. Drag it back across the oval so both chords have two ends.";
    }
    if (g.midline && !g.freshMidline) {
      return "M and N are almost on top of each other, so the old red line stays until you separate them.";
    }
    if (g.midline) {
      return "M and N sit on the red line, which passes through O, the centre. Move a blue line to try a new direction.";
    }
    return "Drag a blue line across the ellipse to make two chords.";
  }

  function render(note) {
    draw();
    const namesBtn = document.getElementById("namesBtn");
    namesBtn.setAttribute("aria-pressed", String(state.showNames));
    namesBtn.textContent = state.showNames ? "Hide names" : "Show names";
    say(note || statusText(), Core.result(state));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That spot is too close to the centre for a corner drag. Try a little further out.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  document.getElementById("namesBtn").addEventListener("click", () =>
    apply({ type: "showNames" }, state.showNames
      ? "Names hidden. The red line still passes through the centre."
      : "Names A, B, C, D, M, N and O are back on the picture."));
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the opening ellipse and its two parallel blue lines."));

  render();
})();
