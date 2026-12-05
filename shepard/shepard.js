"use strict";

/*
 * The page for Shepard's Parallelogram Illusion: drawing and input only.
 *
 * The board holds the two parallelograms ABCD and EFGH, optional table legs,
 * and the hint (the segments AE and DH, their midpoints, the centre O and the
 * four circles through A, B, C and D). A and E are real focusable handles;
 * every other corner follows from shepard-core.js. Nothing is won or lost:
 * the status line says what the turn does, and exploration ends the play.
 */

(function () {
  const Core = ShepardCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");

  const sliders = {
    alpha: document.getElementById("alphaInput"),
    beta: document.getElementById("betaInput"),
    width: document.getElementById("widthInput"),
    length: document.getElementById("lengthInput"),
    legs: document.getElementById("legsInput"),
  };
  const outputs = {
    alpha: document.getElementById("alphaOut"),
    beta: document.getElementById("betaOut"),
    width: document.getElementById("widthOut"),
    length: document.getElementById("lengthOut"),
    legs: document.getElementById("legsOut"),
  };
  const hintCheck = document.getElementById("hintCheck");
  const paintCheck = document.getElementById("paintCheck");
  const newBtn = document.getElementById("newBtn");

  let state = Core.start();

  const legsLayer = board.layer("legs");
  const hintLayer = board.layer("hint");
  const shapesLayer = board.layer("shapes");
  const orbitsLayer = board.layer("orbits");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  /* Every SVG object is made once. render() only calls .set(...) and .show(...) */
  const paras = [
    board.polygon([state.A, state.A, state.A, state.A], "para", shapesLayer),
    board.polygon([state.E, state.E, state.E, state.E], "para", shapesLayer),
  ];
  const legShapes = [];
  for (let i = 0; i < 8; i++) {
    legShapes.push(board.polygon([state.A, state.A, state.A, state.A], "leg", legsLayer));
  }

  const pairLines = [
    board.line(state.A, state.E, "guide-pair", hintLayer),
    board.line(state.A, state.E, "guide-pair", hintLayer),
  ];
  const spokes = [];
  for (let i = 0; i < 6; i++) {
    spokes.push(board.segment(state.A, state.A, "guide-spoke", hintLayer));
  }
  const orbits = [];
  for (let i = 0; i < 4; i++) {
    orbits.push(board.circle(state.A, 1, "orbit", orbitsLayer));
  }
  const centerDot = board.point(state.A, "center-dot", 6, orbitsLayer);

  const labelOffsets = [
    ["A", -19, -12], ["B", -18, -12], ["C", 10, -12], ["D", 10, 20],
    ["E", -19, -12], ["F", 10, -12], ["G", 10, 20], ["H", -18, 20], ["O", 10, 20],
  ];
  const labels = labelOffsets.map(([name, dx, dy]) =>
    board.label(state.A, name, "point-label", dx, dy, labelsLayer));

  /** A status line: "done" marks an illustration as explored, never a win. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /** The four sloping sides of a table leg, in board units. */
  function legQuad(p, q, length) {
    const dx = q.x - p.x, dy = q.y - p.y;
    const size = Math.hypot(dx, dy) || 1;
    const inset = (0.2 * length * dx) / size;
    const drop = (0.2 * length * dy) / size;
    return [p, Core.P(p.x + inset, p.y + drop),
      Core.P(p.x + inset, p.y + drop + length), Core.P(p.x, p.y + length)];
  }

  function render() {
    const g = Core.compute(state);
    const first = [g.A, g.B, g.C, g.D];
    const second = [g.E, g.F, g.G, g.H];

    paras[0].set(first);
    paras[1].set(second);
    paras[0].node.setAttribute("class", state.paint ? "para para-filled" : "para");
    paras[1].node.setAttribute("class", state.paint ? "para para-filled second" : "para second");

    let used = 0;
    if (state.legs > 0) {
      for (const corners of [first, second]) {
        for (let i = 0; i < 4; i++) {
          const shape = legShapes[used++];
          shape.set(legQuad(corners[i], corners[(i + 1) % 4], state.legs));
          shape.node.setAttribute("class", i % 2 ? "leg leg-dark" : "leg");
          shape.show(true);
        }
      }
    }
    for (let i = used; i < legShapes.length; i++) legShapes[i].show(false);

    const fine = Number.isFinite(g.O.x) && Number.isFinite(g.O.y);
    const origin = fine ? g.O : g.A;
    pairLines[0].set(g.A, g.E);
    pairLines[1].set(g.D, g.H);
    const connected = [g.A, g.E, g.D, g.H, g.midAE, g.midDH];
    for (let i = 0; i < spokes.length; i++) {
      spokes[i].set(origin, connected[i]);
      spokes[i].show(fine);
    }
    for (const shape of pairLines) shape.show(state.hint);

    for (let i = 0; i < orbits.length; i++) {
      orbits[i].set(origin, Core.dist(origin, first[i]));
      orbits[i].show(state.hint && fine);
    }
    centerDot.set(origin);
    centerDot.show(state.hint && fine);

    const all = [g.A, g.B, g.C, g.D, g.E, g.F, g.G, g.H, origin];
    for (let i = 0; i < labels.length; i++) {
      labels[i].set(all[i]);
      labels[i].show(state.hint);
    }

    handleA.set(g.A);
    handleE.set(g.E);

    for (const key of Object.keys(sliders)) {
      if (String(sliders[key].value) !== String(state[key])) sliders[key].value = String(state[key]);
      outputs[key].textContent = key === "width" || key === "length"
        ? (state[key] / 100).toFixed(2) : String(state[key]);
    }
    if (hintCheck.checked !== state.hint) hintCheck.checked = state.hint;
    if (paintCheck.checked !== state.paint) paintCheck.checked = state.paint;

    say(Core.describe(state), Core.result(state));

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  const clampPoint = (p, name) => Core.withPoint(state, name, p)[name];
  const describe = (p, name) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`;

  const handleA = board.handle("A", state.A, {
    r: 20, step: 4, shift: 16, layer: handlesLayer, clamp: clampPoint,
    label: "Point A of the first parallelogram. Drag it, or focus it and use the arrow keys.",
    describe: describe, onMove: (p) => { state = Core.withPoint(state, "A", p); render(); },
  });
  const handleE = board.handle("E", state.E, {
    r: 20, step: 4, shift: 16, layer: handlesLayer, clamp: clampPoint,
    label: "Point E of the second parallelogram. Drag it, or focus it and use the arrow keys.",
    describe: describe, onMove: (p) => { state = Core.withPoint(state, "E", p); render(); },
  });

  for (const key of Object.keys(sliders)) {
    sliders[key].addEventListener("input", () => {
      state = Core.withOption(state, key, Number(sliders[key].value));
      render();
    });
  }
  hintCheck.addEventListener("change", () => {
    state = Core.withOption(state, "hint", hintCheck.checked);
    render();
  });
  paintCheck.addEventListener("change", () => {
    state = Core.withOption(state, "paint", paintCheck.checked);
    render();
  });
  newBtn.addEventListener("click", () => {
    state = Core.start({ view: state.view });
    render();
  });
  document.addEventListener("keydown", (e) => {
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.key === "r" || e.key === "R") {
      state = Core.start({ view: state.view });
      render();
    }
  });

  board.onTheme(render);
  render();
})();
