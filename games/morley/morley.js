"use strict";

/*
 * The page for Morley: drawing and input only; all geometry lives in
 * morley-core.js.  The board is the applet's 400 by 250 canvas in SVG user
 * units.  Three focusable handles are the triangle's corners; every line and
 * dot is rebuilt by setting the same SVG elements, so a handle keeps focus
 * while the Morley triangle follows a drag or an arrow key.  Nothing here can
 * be won or lost.
 */

(function () {
  const Core = MorleyCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const nInput = document.getElementById("nInput");
  const minusBtn = document.getElementById("nMinus");
  const plusBtn = document.getElementById("nPlus");
  const anglesBox = document.getElementById("anglesBox");
  const extrasBox = document.getElementById("extrasBox");
  const resetBtn = document.getElementById("resetBtn");
  const modeBoxes = Array.from(document.querySelectorAll('input[name="mode"]'));
  const extrasRow = document.getElementById("extrasRow");

  let state = Core.start({});

  /** The line under the picture. There is no win or loss in this illustration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Painted back to front: sector rays, the big triangle, the Morley triangle,
     the extra-line families, text, then the draggable corners. */
  const sectors = board.layer("sectors");
  const triangle = board.layer("triangle");
  const morleyLayer = board.layer("morley");
  const extraLayer = board.layer("extras");
  const textLayer = board.layer("text");
  const tops = board.layer("handles");

  const sectorLines = Array.from({ length: 6 }, () => board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "sector", sectors));
  const triangleEdges = Array.from({ length: 3 }, () => board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "edge", triangle));
  const morleyFace = board.polygon([{ x: 0, y: 0 }], "morley-face", morleyLayer);
  const morleyEdges = Array.from({ length: 3 }, () => board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "morley-edge", morleyLayer));
  const morleyDots = Array.from({ length: 3 }, () => board.point({ x: 0, y: 0 }, "morley-dot", 3.5, morleyLayer));
  const spuriousDots = Array.from({ length: 3 }, () => board.point({ x: 0, y: 0 }, "spurious-dot", 3, extraLayer));
  const extraLines = Array.from({ length: 3 }, () => board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "extra-line", extraLayer));
  const meetingDot = board.point({ x: 0, y: 0 }, "meeting-dot", 5, extraLayer);
  const angleArcs = Array.from({ length: 3 }, () => board.angleArc({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, 14, "angle-arc", textLayer));
  const vertexLabels = ["A", "B", "C"].map((name, i) =>
    board.label(state.vertices[i], name, "pt-label", i === 0 ? -16 : 8, i === 1 ? -14 : 8, textLayer));
  const morleyLabels = ["P", "Q", "R"].map((name) =>
    board.label({ x: 0, y: 0 }, name, "pt-label morley-label", 7, -7, textLayer));

  const inside = (p, handle) => (Core.eligible(p.x, p.y) ? p : handle.point);
  const corner = (index, name, label) => board.handle(name, state.vertices[index], {
    r: 9, step: 3, cls: "geom-handle", layer: tops,
    label,
    describe: (p) => `at ${Math.round(p.x)} across, ${Math.round(p.y)} down`,
    clamp: (p) => inside(p, cornerHandle(index)),
    onMove: (p) => { state = Core.moveVertex(state, index, p); render(); },
  });
  const handles = [0, 1, 2].map((i) => corner(i, "ABC"[i],
    `Point ${"ABC"[i]} of the triangle. Drag it, or focus it and use the arrow keys to reshape the triangle.`));
  function cornerHandle(index) { return handles[index]; }

  const modeText = {
    plain: "Only the Morley triangle is shown.",
    diagonals: "Each Morley point joined to an extra point: the three lines meet at one point.",
    cevians: "The lines P–C, Q–A and R–B meet at one point.",
    funny: "The lines from A, B, C through the extra points meet at one point.",
  };

  function render() {
    const g = Core.derive(state);
    const v = state.vertices;

    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3;
      sectorLines[2 * i].set(v[i], state.extras ? g.spurious[i] : g.morley[i]);
      sectorLines[2 * i + 1].set(v[i], state.extras ? g.spurious[(i + 2) % 3] : g.morley[(i + 2) % 3]);
      triangleEdges[i].set(v[i], v[j]);
      morleyEdges[i].set(g.morley[i], g.morley[j]);
      morleyDots[i].set(g.morley[i]);
      spuriousDots[i].set(g.spurious[i]).show(state.extras);
      vertexLabels[i].set(v[i]);
      morleyLabels[i].set(g.morley[i]);
      handles[i].set(v[i]);
    }
    morleyFace.set(g.morley);

    const mode = state.mode;
    const showExtraLines = state.extras && mode !== "plain";
    const lines = showExtraLines ? Core.families(state)[mode] : null;
    for (let i = 0; i < 3; i++) {
      extraLines[i].show(showExtraLines);
      if (showExtraLines) extraLines[i].set(lines[i][0], lines[i][1]);
    }
    meetingDot.show(showExtraLines);
    if (showExtraLines) meetingDot.set(Core.meetingPoint(state));

    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3;
      angleArcs[i].show(state.showAngles);
      if (state.showAngles) angleArcs[i].set(g.morley[i], g.morley[j], g.morley[(i + 2) % 3], 14);
    }

    nInput.value = String(state.n);
    anglesBox.checked = state.showAngles;
    extrasBox.checked = state.extras;
    extrasRow.hidden = !state.extras;
    modeBoxes.forEach((box) => {
      box.checked = box.value === state.mode;
      box.disabled = !state.extras;
    });

    let message = nInput.value === "3"
      ? `n = 3: adjacent trisectors. ${modeText[mode]}`
      : `n = ${state.n}: adjacent ${state.n}-sectors. ${modeText[mode]}`;
    if (state.showAngles) {
      const a = Core.displayAngles(state);
      message += ` Angles: ${a[0].toFixed(2)}° + ${a[1].toFixed(2)}° + ${a[2].toFixed(2)}° = ${(a[0] + a[1] + a[2]).toFixed(2)}°.`;
    }
    say(message);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function changeN(delta) {
    state = Core.setN(state, state.n + delta);
    render();
  }

  minusBtn.addEventListener("click", () => changeN(-1));
  plusBtn.addEventListener("click", () => changeN(1));
  nInput.addEventListener("change", () => {
    state = Core.setN(state, Number(nInput.value));
    render();
  });
  anglesBox.addEventListener("change", () => {
    state = Core.setOption(state, "showAngles", anglesBox.checked);
    render();
  });
  extrasBox.addEventListener("change", () => {
    state = Core.setOption(state, "extras", extrasBox.checked);
    render();
  });
  modeBoxes.forEach((box) => box.addEventListener("change", () => {
    if (box.checked) state = Core.setMode(state, box.value);
    render();
  }));
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    render();
  });

  board.onTheme(render);
  render();
})();
