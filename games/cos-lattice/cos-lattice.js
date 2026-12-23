"use strict";

/*
 * The page for Cos Lattice: drawing and input only. cos-lattice-core.js
 * holds the geometry. In Triangle mode only ABC is shown; in Demonstration
 * mode the straight lattice (the square on AC, the parallelogram between
 * the squares, and the square on BC, repeated by steps along AB and its
 * perpendicular) is drawn together with the skewed square grid, the
 * highlighted square on AB, and the four centres of the squares on the
 * completed parallelogram. Dragging A, B or C in either mode recomputes
 * both pictures from the current triangle.
 */

(function () {
  const Core = CosLatticeCore;
  const statusEl = document.getElementById("status");
  const readoutEl = document.getElementById("readout");
  const triangleRadio = document.getElementById("modeTriangle");
  const demoRadio = document.getElementById("modeDemo");
  const resetBtn = document.getElementById("resetBtn");

  const BOARD = { width: 560, height: 420 };
  const BOUNDS = { minX: 16, maxX: 544, minY: 16, maxY: 404, minApart: 24 };
  const pt = Core.pt;
  const clamp = Core.clamp;

  let state = Core.start(BOARD);

  const board = Geom.board(document.getElementById("board"));
  const latticeLayer = board.layer("lattice");
  const skewedLayer = board.layer("skewed");
  const shapesLayer = board.layer("shapes");
  const centresLayer = board.layer("centres");
  const handlesLayer = board.layer("handles");
  const labelsLayer = board.layer("labels");

  // Preallocated lattice pieces: at most (2*STRAIGHT_CAP)^2 cells are shown.
  const MAX_CELLS = (2 * Core.STRAIGHT_CAP) ** 2;
  const cellPieces = [];
  for (let s = 0; s < MAX_CELLS; s++) {
    cellPieces.push({
      squareAC: board.polygon([], "lattice-piece lattice-ac", latticeLayer),
      parallelogram: board.polygon([], "lattice-piece lattice-par", latticeLayer),
      squareBC: board.polygon([], "lattice-piece lattice-bc", latticeLayer),
    });
  }
  const centralClasses = {
    squareAC: "lattice-piece central-ac",
    parallelogram: "lattice-piece central-par",
    squareBC: "lattice-piece central-bc",
  };
  const latticeClasses = {
    squareAC: "lattice-piece lattice-ac",
    parallelogram: "lattice-piece lattice-par",
    squareBC: "lattice-piece lattice-bc",
  };

  const squareABPoly = board.polygon([], "square-ab", skewedLayer);
  const MAX_LINES = 2 * (2 * 3 * Core.SKEWED_CAP + 1);
  const gridLines = [];
  for (let s = 0; s < MAX_LINES; s++) {
    gridLines.push(board.segment(pt(0, 0), pt(0, 0), "grid-line", skewedLayer));
  }

  const segAB = board.segment(pt(0, 0), pt(0, 0), "side", shapesLayer);
  const segBC = board.segment(pt(0, 0), pt(0, 0), "side", shapesLayer);
  const segCA = board.segment(pt(0, 0), pt(0, 0), "side", shapesLayer);

  const centrePoly = board.polygon([], "centre-square", centresLayer);
  const centreDots = [];
  for (let s = 0; s < 4; s++) centreDots.push(board.circle(pt(0, 0), 6, "centre-dot", centresLayer));

  const labelA = board.label(pt(0, 0), "A", "point-name", 19, -13, labelsLayer);
  const labelB = board.label(pt(0, 0), "B", "point-name", 19, -13, labelsLayer);
  const labelC = board.label(pt(0, 0), "C", "point-name", 19, -13, labelsLayer);
  const labelD = board.label(pt(0, 0), "D", "point-name", 19, 20, labelsLayer);

  /**
   * Shows a line under the board. This is a demonstration with no win or
   * loss, so no "win", "lose" or "done" class is ever set.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function fmt(n) {
    return Number.isFinite(n) ? n.toFixed(1) : "—";
  }
  function fmtArea(n) {
    return Number.isFinite(n) ? String(Math.round(n)) : "—";
  }

  function render() {
    const demo = state.mode === "demo";
    const m = Core.measure(state);
    const { A, B, C: Cp } = state;

    // Straight lattice pieces (outlines), central cell filled.
    const cells = demo ? Core.straightPieces(state) : [];
    cellPieces.forEach((slot, idx) => {
      const cell = cells[idx];
      if (!cell) {
        slot.squareAC.show(false); slot.parallelogram.show(false); slot.squareBC.show(false);
        return;
      }
      const central = cell.i === 0 && cell.j === 0;
      const classes = central ? centralClasses : latticeClasses;
      slot.squareAC.node.setAttribute("class", classes.squareAC);
      slot.parallelogram.node.setAttribute("class", classes.parallelogram);
      slot.squareBC.node.setAttribute("class", classes.squareBC);
      slot.squareAC.set(cell.squareAC).show(true);
      slot.parallelogram.set(cell.parallelogram).show(true);
      slot.squareBC.set(cell.squareBC).show(true);
    });

    // Skewed lattice: highlighted square on AB and its grid lines.
    const skewed = Core.skewedFigure(state);
    squareABPoly.set(skewed.squareAB).show(demo);
    gridLines.forEach((line, idx) => {
      const l = demo ? skewed.lines[idx] : null;
      if (!l) { line.show(false); return; }
      line.set(l.p, l.q).show(true);
    });

    segAB.set(A, B);
    segBC.set(B, Cp);
    segCA.set(Cp, A);

    // Centres of the outward squares on the completed parallelogram.
    const completed = Core.squareCentres(state);
    centrePoly.set(completed.centres).show(demo);
    centreDots.forEach((dotEl, idx) => dotEl.set(completed.centres[idx]).show(demo));

    labelA.set(A, "A");
    labelB.set(B, "B");
    labelC.set(Cp, "C");
    labelD.set(completed.D, "D").show(demo);

    aHandle.set(state.A);
    bHandle.set(state.B);
    cHandle.set(state.C);

    const deg = Math.round((m.angleC * 180) / Math.PI);
    readoutEl.textContent = demo
      ? `a = ${fmt(m.a)}   b = ${fmt(m.b)}   c = ${fmt(m.c)}   ·   ` +
        `c² = a² + b² − 2ab·cos C = ${fmtArea(m.left)}   ·   ` +
        `squares b² = ${fmtArea(m.squareACArea)}, a² = ${fmtArea(m.squareBCArea)}, ` +
        `parallelogram = ${fmtArea(m.parallelogramArea)}`
      : `a = ${fmt(m.a)}   b = ${fmt(m.b)}   c = ${fmt(m.c)}   ·   angle at C = ${deg}°`;
    if (!demo) {
      say(`Angle at C is ${deg}°. Drag A, B or C, then switch to Demonstration to see both lattices.`);
    } else {
      say("Both lattices step along AB and along its perpendicular. " +
        "The highlighted square on AB has area c², and the four dots are the centres of the squares on the completed parallelogram A-B-D-C.");
    }

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function movePoint(name, point) {
    const q = pt(clamp(point.x, BOUNDS.minX, BOUNDS.maxX),
      clamp(point.y, BOUNDS.minY, BOUNDS.maxY));
    const others = ["A", "B", "C"].filter((n) => n !== name).map((n) => state[n]);
    if (others.some((p) => Core.distance(q, p) < BOUNDS.minApart)) return;
    state = Core.withPoint(state, name, q);
    render();
  }

  const handleOptions = (name) => ({
    r: 16, step: 4, shift: 4, cls: "geom-handle vertex-handle",
    label: `Point ${name}. Drag it, or focus it and use the arrow keys, to reshape the triangle.`,
    describe: (p) => `x ${Math.round(p.x)}, y ${Math.round(p.y)}`,
    clamp: (p) => pt(clamp(p.x, BOUNDS.minX, BOUNDS.maxX),
      clamp(p.y, BOUNDS.minY, BOUNDS.maxY)),
    layer: handlesLayer,
    onMove: (p, which) => movePoint(which, p),
  });
  const aHandle = board.handle("A", state.A, handleOptions("A"));
  const bHandle = board.handle("B", state.B, handleOptions("B"));
  const cHandle = board.handle("C", state.C, handleOptions("C"));

  function modeFromRadios() {
    state = Core.withMode(state, demoRadio.checked ? "demo" : "triangle");
    render();
  }
  triangleRadio.addEventListener("change", modeFromRadios);
  demoRadio.addEventListener("change", modeFromRadios);

  resetBtn.addEventListener("click", () => {
    state = Core.start(BOARD);
    triangleRadio.checked = true;
    demoRadio.checked = false;
    render();
  });

  board.onTheme(render);
  render();
})();
