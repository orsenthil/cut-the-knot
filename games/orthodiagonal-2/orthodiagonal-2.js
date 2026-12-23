"use strict";

/*
 * The page for Orthodiagonal 2: drawing and input only. The geometry is in
 * orthodiagonal-2-core.js. Three round handles P, Mc and Q set the two shared
 * squares; the other four corners and all six squares follow from them.
 * Nothing is won or lost here: the illustration is a demo.
 */

(function () {
  const Core = Orthodiagonal2Core;
  const statusEl = document.getElementById("status");
  const readoutEl = document.getElementById("readout");
  const resetBtn = document.getElementById("resetBtn");
  const namesBtn = document.getElementById("namesBtn");

  let state = Core.start();

  const board = Geom.board(document.getElementById("board"));
  const fills = board.layer("fills");
  const guides = board.layer("guides");
  const squares = board.layer("squares");
  const dots = board.layer("dots");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  // Every shape is built once and then re-set, so a focused handle survives.
  const triA = board.polygon([], "yellow-fill", fills);
  const triB = board.polygon([], "yellow-fill", fills);

  const guideShapes = [];
  for (let i = 0; i < 10; i++) guideShapes.push(board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "guide", guides));
  const squareAB = board.polygon([], "square square-blue", squares);
  const squareBC2 = board.polygon([], "square square-red", squares);
  const squareC2C1 = board.polygon([], "square square-blue", squares);
  const squareC1A = board.polygon([], "square square-red", squares);
  const original1 = board.polygon([], "square square-original", squares);
  const original2 = board.polygon([], "square square-original", squares);
  const cornerMark = board.rightAngle({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 },
    10, "corner-mark", guides);

  const cornerDots = [];
  for (let i = 0; i < 4; i++) cornerDots.push(board.point({ x: 0, y: 0 }, "corner-dot", 4, dots));

  const labelSpecs = [
    ["A", "A", 10, -10, ""], ["B", "B", 10, -10, ""],
    ["C1", "C₁", 10, -10, ""], ["C2", "C₂", 10, -10, ""],
    ["M", "M", 10, 22, "c"], ["P", "P", 10, 20, ""],
    ["Q", "Q", 10, -10, ""],
  ];
  const pointLabels = labelSpecs.map((spec) =>
    board.label({ x: 0, y: 0 }, spec[1], "point-label", spec[2], spec[3], labelsLayer));
  const smallC = board.label({ x: 0, y: 0 }, "c", "point-label sub-label", 18, 31, labelsLayer);

  /**
   * Shows a line below the game. `kind` is "win", "lose", "done" or nothing;
   * those classes tell the record that a play ended. This illustration has no
   * end, so it never passes one.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function setSegment(shape, p, q, on) {
    shape.set(p, q).show(on);
  }

  function render() {
    const g = Core.config(state);
    const a = Core.areas(state);
    const showNames = state.showNames;

    triA.set([g.A, g.C1, g.M]);
    triB.set([g.B, g.C2, g.M]);

    const blue1 = Core.squareOnSide(g.A, g.B).vertices;
    const red1 = Core.squareOnSide(g.B, g.C2).vertices;
    const blue2 = Core.squareOnSide(g.C2, g.C1).vertices;
    const red2 = Core.squareOnSide(g.C1, g.A).vertices;
    squareAB.set(blue1).show(!g.gotIt);
    squareBC2.set(red1);
    squareC2C1.set(blue2).show(!g.gotIt);
    squareC1A.set(red2);
    original1.set([g.A, g.P, g.B, g.M]).show(g.gotIt);
    original2.set([g.C1, g.Q, g.C2, g.M]).show(g.gotIt);

    const rays = [
      [g.M, g.A], [g.M, g.B], [g.M, g.C1], [g.M, g.C2],
      [g.P, g.A], [g.P, g.B], [g.Q, g.C1], [g.Q, g.C2],
      [g.A, g.C2], [g.B, g.C1],
    ];
    rays.forEach((ray, i) => setSegment(guideShapes[i], ray[0], ray[1], !g.gotIt));

    const finite = Number.isFinite(g.crossing.x) && Number.isFinite(g.crossing.y);
    cornerMark.set(g.crossing, g.A, g.C2, 10).show(!g.gotIt && finite);

    [g.A, g.B, g.C1, g.C2].forEach((p, i) => cornerDots[i].set(p));
    const named = { A: g.A, B: g.B, C1: g.C1, C2: g.C2, M: g.M, P: g.P, Q: g.Q };
    labelSpecs.forEach((spec, i) => {
      pointLabels[i].set(named[spec[0]]).show(showNames);
    });
    smallC.set(g.M).show(showNames);

    pHandle.set(state.P);
    mHandle.set(state.M);
    qHandle.set(state.Q);

    const fmt = (n) => Math.round(n).toLocaleString("en-US");
    readoutEl.textContent = `red squares ${fmt(a.red)}  ·  blue squares ${fmt(a.blue)}  ·  two original squares ${fmt(a.original)}`;

    if (g.gotIt) {
      say("Mc is at the crossing of the diagonals. The two red squares are equal, and the two original squares make one red square.");
    } else if (finite) {
      const gap = Math.round(Core.dist(g.crossing, g.M));
      say(`The diagonals cross ${gap} units from Mc. Drag Mc onto the line from P to Q to make them meet there.`);
    } else {
      say("The diagonals are parallel here. Move a corner to see the area identity again.");
    }

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  const clampPoint = (p) => ({
    x: Math.max(45, Math.min(455, p.x)),
    y: Math.max(45, Math.min(455, p.y)),
  });

  const pHandle = board.handle("P", state.P, {
    r: 10, step: 5, shift: 4, layer: handlesLayer, cls: "geom-handle",
    label: "Point P. Drag it, or focus it and use the arrow keys, to change the first square.",
    describe: (p) => `x ${Math.round(p.x)}, y ${Math.round(p.y)}`,
    clamp: clampPoint,
    onMove: (p) => { state = Core.withPoint(state, "P", p); render(); },
  });
  const mHandle = board.handle("Mc", state.M, {
    r: 11, step: 5, shift: 4, layer: handlesLayer, cls: "geom-handle shared-handle",
    label: "Point Mc, shared by both squares. Drag it, or focus it and use the arrow keys, to move it onto the line from P to Q.",
    describe: (p) => `x ${Math.round(p.x)}, y ${Math.round(p.y)}`,
    clamp: clampPoint,
    onMove: (p) => { state = Core.withPoint(state, "M", p); render(); },
  });
  const qHandle = board.handle("Q", state.Q, {
    r: 10, step: 5, shift: 4, layer: handlesLayer, cls: "geom-handle",
    label: "Point Q. Drag it, or focus it and use the arrow keys, to change the second square.",
    describe: (p) => `x ${Math.round(p.x)}, y ${Math.round(p.y)}`,
    clamp: clampPoint,
    onMove: (p) => { state = Core.withPoint(state, "Q", p); render(); },
  });

  resetBtn.addEventListener("click", () => {
    state = Core.start();
    render();
  });
  namesBtn.addEventListener("click", () => {
    state = Core.withShowNames(state, !state.showNames);
    namesBtn.setAttribute("aria-pressed", String(state.showNames));
    namesBtn.textContent = state.showNames ? "Hide names" : "Show names";
    render();
  });

  board.onTheme(render);
  render();
})();
