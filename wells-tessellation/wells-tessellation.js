"use strict";

/*
 * The page for Wells Tessellation: drawing and input only. The rhombus,
 * its hexagon and triangles, the copies and the hinge constraints are
 * computed in wells-tessellation-core.js.
 *
 * The SVG holds the copies of one group (rhombus, hexagon, two triangles)
 * that the Layers control asks for. A, B and C are real focusable handles
 * with the applet's drag constraints; D is computed. There is nothing to
 * win or lose: the status line reports the rhombus, and making it a
 * square is the one finished position.
 */

(function () {
  const Core = WellsTessellationCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const view = board.viewBox;

  const layersInput = document.getElementById("layersInput");
  const oneColor = document.getElementById("oneColor");
  const twoColors = document.getElementById("twoColors");
  const colorBands = document.getElementById("colorBands");
  const squareBtn = document.getElementById("squareBtn");
  const newBtn = document.getElementById("newBtn");

  let state = Core.start();
  let shownCells = 0;
  let drawnCells = 0;

  const tilesLayer = board.layer("tiles");
  const rhombusLayer = board.layer("rhombus");
  const guidesLayer = board.layer("guides");
  const handlesLayer = board.layer("handles");

  const filledPool = [];
  const rhombusPool = [];

  const dDot = board.point(state.A, "d-dot", 6, guidesLayer);
  const labels = [
    board.label(state.A, "A", "point-label", -22, -14, guidesLayer),
    board.label(state.B, "B", "point-label", 14, -14, guidesLayer),
    board.label(state.C, "C", "point-label", -22, 26, guidesLayer),
    board.label(state.A, "D", "point-label", -22, 26, guidesLayer),
  ];

  /** Shows a line under the board. "done" is the square rhombus. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function onScreenOf(points) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of points) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    return maxX >= view.x && minX <= view.x + view.width &&
      maxY >= view.y && minY <= view.y + view.height;
  }

  function filledSlot(points, cls) {
    let poly = filledPool[filledSlot.used++];
    if (!poly) {
      poly = board.polygon(points, cls, tilesLayer);
      filledPool.push(poly);
    }
    poly.node.setAttribute("class", cls);
    poly.set(points);
    poly.show(true);
  }
  filledSlot.used = 0;

  function rhombusSlot(points) {
    let poly = rhombusPool[rhombusSlot.used++];
    if (!poly) {
      poly = board.polygon(points, "rhombus", rhombusLayer);
      rhombusPool.push(poly);
    }
    poly.set(points);
    poly.show(true);
  }
  rhombusSlot.used = 0;

  function tileClass(kind, layer) {
    if (state.colorMode === "one") return "tile tile-one";
    return "tile tile-c" + Core.colorIndex(kind, layer, state.colorMode);
  }

  function render() {
    const t = Core.tessellate(state);
    const D = t.D;
    filledSlot.used = 0;
    rhombusSlot.used = 0;
    shownCells = 0;
    drawnCells = t.cells.length;

    if (t.cells.length === 0) {
      rhombusSlot([state.A, state.B, state.C, D]);
    } else {
      for (const cell of t.cells) {
        const anyOn = onScreenOf(cell.hex) || onScreenOf(cell.tri1) ||
          onScreenOf(cell.tri2) || onScreenOf(cell.rhombus);
        if (!anyOn) continue;
        shownCells++;
        if (onScreenOf(cell.hex)) filledSlot(cell.hex, tileClass("hex", cell.layer));
        if (onScreenOf(cell.tri1)) filledSlot(cell.tri1, tileClass("tri", cell.layer));
        if (onScreenOf(cell.tri2)) filledSlot(cell.tri2, tileClass("tri", cell.layer));
        rhombusSlot(cell.rhombus);
      }
    }
    for (let i = filledSlot.used; i < filledPool.length; i++) filledPool[i].show(false);
    for (let i = rhombusSlot.used; i < rhombusPool.length; i++) rhombusPool[i].show(false);

    dDot.set(D);
    labels[0].set(state.A);
    labels[1].set(state.B);
    labels[2].set(state.C);
    labels[3].set(D);
    hA.set(state.A);
    hB.set(state.B);
    hC.set(state.C);

    if (String(layersInput.value) !== String(state.layers)) layersInput.value = String(state.layers);
    oneColor.checked = state.colorMode === "one";
    twoColors.checked = state.colorMode === "two";
    colorBands.checked = state.colorMode === "bands";

    const angle = Math.round(t.angleAtA);
    const side = Math.round(t.side);
    let text;
    if (t.isSquare) {
      text = `The rhombus is a square (side ${side} units). The two gap rhombi are squares too, ` +
        `so triangles, squares and hexagons meet at every corner. Drag A, B or C to flex it again.`;
      say(text, "done");
    } else if (state.layers === 0) {
      text = `0 layers: only the rhombus outline is drawn (side ${side} units, angle at A ${angle}°). ` +
        `Raise Layers to bring back its hexagon and triangles.`;
      say(text);
    } else {
      const unit = state.layers === 1 ? "layer" : "layers";
      text = `${state.layers} ${unit} shown (${drawnCells} copies drawn, ${shownCells} on screen). ` +
        `The rhombus has side ${side} units and angle at A ${angle}°. Drag A, B or C, ` +
        `or press "Make it a square".`;
      say(text);
    }

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function movePoint(name, p) {
    state = Core.withPoint(state, name, p);
    render();
  }

  const clampPoint = (p, name) => Core.constrainPoint(state, name, p);
  const describe = (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`;

  const hA = board.handle("A", state.A, {
    r: 12, step: 4, shift: 16, layer: handlesLayer, clamp: clampPoint,
    label: "Point A. Drag, or focus it and use the arrow keys. A stays the same distance from B as C is",
    describe: describe, onMove: (p) => movePoint("A", p),
  });
  const hB = board.handle("B", state.B, {
    r: 12, step: 4, shift: 16, layer: handlesLayer, clamp: clampPoint,
    label: "Point B. Drag, or focus it and use the arrow keys. B stays equally far from A and C",
    describe: describe, onMove: (p) => movePoint("B", p),
  });
  const hC = board.handle("C", state.C, {
    r: 12, step: 4, shift: 16, layer: handlesLayer, clamp: clampPoint,
    label: "Point C. Drag, or focus it and use the arrow keys. C stays the same distance from B as A is",
    describe: describe, onMove: (p) => movePoint("C", p),
  });

  function reset() {
    const opts = {
      layers: state.layers, colorMode: state.colorMode,
      width: state.width, height: state.height,
    };
    state = Core.start(opts);
    render();
    hA.node.focus();
  }

  function makeSquare() {
    state = Core.makeSquare(state);
    render();
  }

  layersInput.addEventListener("input", () => {
    const v = Number(layersInput.value);
    if (Number.isFinite(v)) {
      state = Core.withOption(state, "layers", v);
      render();
    }
  });
  oneColor.addEventListener("change", () => {
    if (oneColor.checked) { state = Core.withOption(state, "colorMode", "one"); render(); }
  });
  twoColors.addEventListener("change", () => {
    if (twoColors.checked) { state = Core.withOption(state, "colorMode", "two"); render(); }
  });
  colorBands.addEventListener("change", () => {
    if (colorBands.checked) { state = Core.withOption(state, "colorMode", "bands"); render(); }
  });
  squareBtn.addEventListener("click", makeSquare);
  newBtn.addEventListener("click", reset);
  document.addEventListener("keydown", (e) => {
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.key === "r" || e.key === "R") reset();
    if (e.key === "s" || e.key === "S") makeSquare();
  });

  board.onTheme(render);
  render();
})();
