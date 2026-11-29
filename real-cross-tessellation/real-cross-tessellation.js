"use strict";

/*
 * The page for Real Cross Tessellation: drawing and input only; the geometry is
 * in real-cross-tessellation-core.js. The stage holds a patch of Greek crosses,
 * the hinged quadrilateral A-B-C-D and two focusable handles. The layer spinner
 * and rotation scrollbar rebuild the patch; the colour radios repaint it. There
 * is no win or loss: the picture counts as explored after one change.
 */

(function () {
  const Core = RealCrossTessellationCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    tiles: board.layer("tiles"),
    hinge: board.layer("hinge"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  // The hinge ABCD and the two base crosses' first corners.
  const hingeEdges = [0, 1, 2, 3].map(() =>
    board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "hinge-edge", layers.hinge));
  const dots = ["A", "B", "C", "D"].map(() =>
    board.point({ x: 0, y: 0 }, "hinge-dot", 4.5, layers.dots));
  const labels = {};
  for (const name of ["A", "B", "C", "D"]) {
    labels[name] = board.label({ x: 0, y: 0 }, name, "point-label", 9, -9, layers.labels);
  }

  // A pool of polygons: elements are reused through .set() so a handle keeps
  // keyboard focus across a redraw and large layer counts stay cheap.
  const tiles = [];
  function ensureTiles(count) {
    while (tiles.length < count) {
      tiles.push(board.polygon([{ x: 0, y: 0 }], "tile", layers.tiles));
    }
  }
  function inView(pts) {
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    return x1 >= -4 && x0 <= state.width + 4 && y1 >= -4 && y0 <= state.height + 4;
  }

  let state = Core.start({});
  const handles = {};
  for (const name of ["A", "B"]) {
    handles[name] = board.handle(name, state[name], {
      r: 13,
      step: 3,
      shift: 5,
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys; hold Shift for bigger steps.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => Core.clampPoint(q, state.width, state.height),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  /** Status line and the finished marker for the player's record. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function draw() {
    const g = Core.compute(state);
    if (!g) return;
    const corners = [g.A, g.B, g.C, g.D];
    const named = { A: g.A, B: g.B, C: g.C, D: g.D };
    hingeEdges.forEach((edge, i) => edge.set(corners[i], corners[(i + 1) % 4]));
    dots.forEach((dot, i) => dot.set(corners[i]));
    for (const name of ["A", "B", "C", "D"]) {
      labels[name].set(named[name]);
    }
    for (const name of ["A", "B"]) handles[name].set(state[name]);

    const shown = g.visible.filter((cross) => inView(cross.pts));
    ensureTiles(shown.length);
    tiles.forEach((tile, i) => {
      if (i < shown.length) {
        tile.set(shown[i].pts);
        tile.node.setAttribute("class", "tile cross-" + shown[i].color);
        tile.show(true);
      } else {
        tile.show(false);
      }
    });
  }

  function statusText() {
    const g = Core.compute(state);
    if (!g) return "Move the two points apart so the crosses can be drawn.";
    return "The two points set the size and turn of the crosses. " + state.nLayers +
      " layers are shown; the hinge is open " + state.rotation +
      " degrees. " + (state.colorMode === "one" ? "All crosses share one colour."
        : "Each layer has the next colour.");
  }

  /** Redraw, speak the result and save the plain-data position for the tutor. */
  function render(note) {
    draw();
    say(note || statusText(), Core.result(state));
    document.getElementById("layersRange").value = String(state.nLayers);
    document.getElementById("layersValue").textContent = String(state.nLayers);
    document.getElementById("rotationRange").value = String(state.rotation);
    document.getElementById("rotationValue").textContent = String(state.rotation) + "\u00b0";
    const one = state.colorMode === "one";
    document.getElementById("oneBtn").setAttribute("aria-pressed", String(one));
    document.getElementById("layersBtn").setAttribute("aria-pressed", String(!one));
    if (window.Track) window.Track.state(state);
  }

  function describeMove(m) {
    if (!m) return "";
    if (m.type === "point") {
      return "Moved " + m.name + " to (" + Math.round(m.point.x) + ", " +
        Math.round(m.point.y) + "); every cross was rebuilt around the hinge.";
    }
    if (m.type === "rotation") {
      return "Opened the hinge to " + state.rotation + " degrees: the second cross " +
        "turned while the first stayed put.";
    }
    if (m.type === "layers") {
      return "Showing " + state.nLayers + " layers of translated crosses.";
    }
    if (m.type === "color") {
      return state.colorMode === "one"
        ? "All crosses now share one colour."
        : "Each layer now takes the next colour, repeating after ten.";
    }
    if (m.type === "reset") return "Back to the square hinge with four layers and one colour.";
    return "";
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That move cannot be drawn. Try a different point or value.");
      return false;
    }
    state = next;
    render(note || describeMove(m));
    return true;
  }

  document.getElementById("oneBtn").addEventListener("click", () => apply({ type: "color", name: "one" }));
  document.getElementById("layersBtn").addEventListener("click", () => apply({ type: "color", name: "layers" }));
  document.getElementById("resetBtn").addEventListener("click", () => apply({ type: "reset" }));
  document.getElementById("layersRange").addEventListener("input", (e) =>
    apply({ type: "layers", value: e.target.value }));
  document.getElementById("rotationRange").addEventListener("input", (e) =>
    apply({ type: "rotation", value: e.target.value }));

  // SVG colours are CSS classes, so a theme flip only needs a redraw to keep
  // the saved position and the current focus in sync.
  board.onTheme(() => draw());
  render();
})();
