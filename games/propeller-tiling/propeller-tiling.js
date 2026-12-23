"use strict";

/*
 * The page for Propeller Tiling: drawing and input only; the geometry is in
 * propeller-tiling-core.js. The stage holds a 3x3 patch of unit cells, each
 * with the original triangle and its three similar copies, the two guide
 * triangles and the blue cross-cell segments. Six focusable handles move the
 * A and P points; dragging the hexagon inside them moves all six at once.
 * There is no win or loss: the picture counts as explored after one change.
 */

(function () {
  const Core = PropellerTilingCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    tiles: board.layer("tiles"),
    guides: board.layer("guides"),
    theorem: board.layer("theorem"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    hit: board.layer("hit"),
    handles: board.layer("handles"),
  };

  // Elements are created once and updated through .set() so a handle keeps
  // keyboard focus across a redraw.
  const tiles = [];
  for (let cell = 0; cell < 9; cell++) for (let shape = 0; shape < 2; shape++) {
    for (let t = 0; t < 4; t++) {
      const cls = "tile " + (cell === 0
        ? (shape === 0 ? "tile-original" : "tile-inverted")
        : "tile-copy");
      tiles.push({ cell, shape, t, node: board.polygon([{ x: 0, y: 0 }], cls, layers.tiles) });
    }
  }
  // Each of the 9 cells x 2 shapes draws three spokes and three midlines.
  const guides = [];
  for (let i = 0; i < 9 * 2 * 3; i++) {
    guides.push(board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "guide-spoke", layers.guides));
    guides.push(board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "guide-mid", layers.guides));
  }
  const theoremLines = Core.THEOREM_INDEX.map(() =>
    board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "theorem-line", layers.theorem));
  const centreDots = [0, 1, 2].map(() => board.point({ x: 0, y: 0 }, "centre-dot", 4.5, layers.dots));
  const hexDots = [0, 1, 2].map(() => board.point({ x: 0, y: 0 }, "hex-dot", 4.5, layers.dots));
  const midDots = [0, 1, 2].map(() => board.circle({ x: 0, y: 0 }, 4, "mid-dot", layers.dots));
  const shapeHit = board.polygon([{ x: 0, y: 0 }], "shape-hit", layers.hit);
  const labels = {};
  for (const name of Core.HANDLES) {
    labels[name] = board.label({ x: 0, y: 0 }, name, "point-label", 8, -8, layers.labels);
  }

  let state = Core.start({
    randoms: [0.12, 0.41, 0.77, 0.33, 0.58, 0.88],
  });

  /** Status line and the finished marker for the player's record. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name[0] === "A" ? "A" : "P"][Number(name[1])], {
      r: 14,
      step: 3,
      shift: 5,
      cls: "geom-handle " + (name[0] === "A" ? "handle-a" : "handle-p"),
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys; hold Shift for bigger steps.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => Core.clampPoint(q, state.width, state.height),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  function draw() {
    const g = Core.compute(state);
    if (!g) return;

    tiles.forEach((tile) => {
      const pts = g.triangles[tile.cell][tile.shape][tile.t];
      tile.node.set(pts);
      // The eight translated cells are a presentation switch; the home cell
      // always stays so the original and its three copies remain visible.
      tile.node.show(state.showTiling || tile.cell === 0);
    });
    guides.forEach((node, i) => {
      const line = g.guides[i];
      node.set(line.a, line.b).show(state.showTiling);
    });
    theoremLines.forEach((node, i) => {
      node.set(g.theoremLines[i].a, g.theoremLines[i].b).show(state.showTiling);
    });
    centreDots.forEach((dot, i) => dot.set(g.centres[i]));
    hexDots.forEach((dot, i) => dot.set(g.redCentres[i]));
    midDots.forEach((dot, i) => dot.set(g.M[i]));

    const hexagon = [
      state.A[0], state.P[0], state.A[1], state.P[1], state.A[2], state.P[2],
    ];
    shapeHit.set(hexagon);
    for (const name of Core.HANDLES) {
      const p = state[name[0] === "A" ? "A" : "P"][Number(name[1])];
      handles[name].set(p);
      labels[name].set(p).show(state.showNames);
    }
  }

  function statusText() {
    const g = Core.compute(state);
    if (!g) return "Move the triangle's corners apart so the tiling can be drawn.";
    return state.showTiling
      ? "The yellow triangle and its three similar copies form one unit cell. " +
        "Eight translated cells fill the patch; the small blue triangle joins three midpoints " +
        "and the red dots mark the hexagon centres."
      : "Only the home cell is shown. The yellow triangle and its three similar copies " +
        "still form the unit cell; switch Tiling back on to see the lattice.";
  }

  /** Redraw, speak the result and save the plain-data position for the tutor. */
  function render(note) {
    draw();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function describeMove(m) {
    if (!m) return "";
    if (m.type === "point") {
      return "Moved " + m.name + " to (" + Math.round(m.point.x) + ", " +
        Math.round(m.point.y) + "); the unit cell and its translated copies were rebuilt.";
    }
    if (m.type === "figure") {
      return "Dragged the whole six-point figure by (" + Math.round(m.dx) + ", " +
        Math.round(m.dy) + "); every cell moved with it.";
    }
    if (m.type === "toggle") {
      return m.name === "names"
        ? (state.showNames ? "Point names are now shown." : "Point names are now hidden.")
        : (state.showTiling ? "The eight translated cells are back." : "Only the home cell is shown now.");
    }
    if (m.type === "reset") return "Back to the opening triangle and its three reflected points.";
    if (m.type === "random") return "A fresh random triangle and three reflected points.";
    return "";
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That move would collapse a side of the original triangle. Move the point somewhere else.");
      return false;
    }
    state = next;
    render(note || describeMove(m));
    return true;
  }

  document.getElementById("resetBtn").addEventListener("click", () => apply({ type: "reset" }));
  document.getElementById("randomBtn").addEventListener("click", () => apply({ type: "random" }));
  document.getElementById("namesBtn").addEventListener("click", () => apply({ type: "toggle", name: "names" }));
  document.getElementById("tilingBtn").addEventListener("click", () => apply({ type: "toggle", name: "tiling" }));

  // Dragging the hexagon moves all six handles, as the applet's MoveablePoly
  // does. Pointer coordinates go through Geom.toLocal so phone clicks land
  // on the right board point even when the SVG has been scaled down.
  let shapeDrag = null;
  shapeHit.node.addEventListener("pointerdown", (e) => {
    const p = board.toLocal(e.clientX, e.clientY);
    shapeDrag = {
      from: p,
      A: state.A.map((q) => ({ x: q.x, y: q.y })),
      P: state.P.map((q) => ({ x: q.x, y: q.y })),
    };
    if (board.root.setPointerCapture) board.root.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  board.root.addEventListener("pointermove", (e) => {
    if (!shapeDrag) return;
    const p = board.toLocal(e.clientX, e.clientY);
    apply({ type: "figure", dx: p.x - shapeDrag.from.x, dy: p.y - shapeDrag.from.y });
    e.preventDefault();
  });
  const endShapeDrag = () => { shapeDrag = null; };
  board.root.addEventListener("pointerup", endShapeDrag);
  board.root.addEventListener("pointercancel", endShapeDrag);
  board.root.addEventListener("lostpointercapture", endShapeDrag);

  // SVG colours are CSS classes, so a theme flip only needs a redraw to keep
  // the saved position and the current focus in sync.
  board.onTheme(() => draw());
  render();
})();
