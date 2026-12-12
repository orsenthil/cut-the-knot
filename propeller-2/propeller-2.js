"use strict";

/*
 * The page for Propeller 2 (the Asymmetric Propeller gizmo): drawing and
 * input only. The geometry lives in propeller-2-core.js.
 *
 * The stage holds the central triangle A0 A1 A2, the three similar triangles
 * A_i P_i L_i attached to its corners, and the blue triangle through the
 * midpoints M_i. All six A and P points are focusable handles: drag them, or
 * press the arrow keys. There is no win or loss -- moving anything counts the
 * picture as explored.
 */

(function () {
  const Core = Propeller2Core;
  const board = Geom.board("board");
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const newBtn = document.getElementById("newBtn");

  // A pleasant opening shape; New shape draws six fresh random numbers.
  const OPENING = [0.2, 0.6, 0.55, 0.5, 0.35, 0.7];

  let state = Core.start({ randoms: OPENING });

  /** The line under the picture. No win or loss: "done" means explored. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Layers in paint order: filled blades, outlines, the blue triangle, text,
     then the handles on top so they can always be grabbed. */
  const layers = {
    blades: board.layer("blades"),
    edges: board.layer("edges"),
    mid: board.layer("mid"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  const originalFill = board.polygon(state.A, "blade blade-original", layers.blades);
  const bladeFills = [0, 1, 2].map(() =>
    board.polygon(state.A, "blade blade-attached", layers.blades));
  const originalEdge = board.polygon(state.A, "edge", layers.edges);
  const bladeEdges = [0, 1, 2].map(() => board.polygon(state.A, "edge", layers.edges));
  const midLines = [0, 1, 2].map(() =>
    board.segment(state.A[0], state.A[1], "mid-line", layers.mid));

  const labels = {};
  for (const name of Core.HANDLES) {
    labels[name] = board.label(state.A[0], name, "point-label", 12, -10, layers.labels);
  }

  /** The six handles: A points in the accent colour, P points in green. */
  const handles = {};
  for (const name of Core.HANDLES) {
    const isA = name[0] === "A";
    const index = Number(name[1]);
    handles[name] = board.handle(name, isA ? state.A[index] : state.P[index], {
      r: 18,
      step: 5,
      shift: 25,
      cls: "geom-handle " + (isA ? "handle-a" : "handle-p"),
      layer: layers.handles,
      label: "Point " + name + (isA ? ", a corner of triangle ABC" : ", a propeller point") +
        ". Drag it, or focus it and use the arrow keys; hold Shift for bigger steps.",
      describe: (p) => `at ${Math.round(p.x)} across and ${Math.round(p.y)} down.`,
      clamp: (q) => Core.clampPoint(q, state.width, state.height),
      onMove: (p, which) => applyPoint(which, p),
    });
  }

  function applyPoint(name, point) {
    const next = Core.move(state, { type: "point", name, point });
    if (next) state = next;
    render();
    if (!next) {
      say("Two corners of ABC cannot sit on the same spot. Try another place.", null);
    }
  }

  function render() {
    const g = Core.compute(state);
    if (!g) return;
    originalFill.set(g.original);
    originalEdge.set(g.original);
    for (let i = 0; i < 3; i++) {
      bladeFills[i].set(g.blades[i]);
      bladeEdges[i].set(g.blades[i]);
      midLines[i].set(g.blue[i][0], g.blue[i][1]);
    }
    for (const name of Core.HANDLES) {
      const index = Number(name[1]);
      const p = name[0] === "A" ? state.A[index] : state.P[index];
      handles[name].set(p);
      labels[name].set(p, name);
    }

    const finished = Core.result(state);
    say(finished
      ? "Moved. The blue triangle still has the same shape as ABC."
      : "Drag a round point, or focus it and press the arrow keys. The blue triangle joins three midpoints.",
    finished ? "done" : null);

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  resetBtn.addEventListener("click", () => {
    state = Core.start({ width: state.width, height: state.height, randoms: state.randoms });
    render();
  });
  newBtn.addEventListener("click", () => {
    state = Core.start({ width: state.width, height: state.height });
    render();
  });

  render();
})();
