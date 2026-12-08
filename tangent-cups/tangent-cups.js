"use strict";

/*
 * The page for Tangent Cups: drawing and input only; the geometry is in
 * tangent-cups-core.js. A 400 by 300 SVG board holds the two circles, their
 * four common tangents, the four cups where an outer and an inner tangent
 * cross, and the four handles Om, P, Qm and R. Drag a handle with a pointer or
 * focus it and use the arrow keys; as in the applet, moving it up or down moves
 * all four handles together. "Show statement" marks the eight equal pieces.
 * This is an illustration, so say() never marks a win or a loss.
 */

(function () {
  const Core = TangentCupsCore;
  const statusEl = document.getElementById("status");
  const statementBox = document.getElementById("statementBox");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  const guides = board.layer("guides");
  const circles = board.layer("circles");
  const lines = board.layer("lines");
  const marks = board.layer("marks");
  const labels = board.layer("labels");
  const handlesLayer = board.layer("handles");

  let state = Core.start();

  /**
   * Shows a line under the board. `kind` is "win", "lose" or "done", which is
   * also how the player's record learns that a play has ended. This is a demo,
   * so no kind is ever used here.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const f0 = Core.compute(state);
  const at0 = f0.O;
  const circleO = board.circle(f0.O, f0.r1, "circ", circles);
  const circleQ = board.circle(f0.Q, f0.r2, "circ", circles);
  const tangentLines = {};
  for (const name of ["line1", "line2", "line3", "line4"]) {
    tangentLines[name] = board.line(at0, at0, name.startsWith("line3") || name === "line4" ? "inner-line" : "outer-line", lines);
  }
  const marked = f0.segments.map(() => board.segment(at0, at0, "marked", marks));
  const cupDots = ["C13", "C14", "C23", "C24"].map(() => board.point(at0, "cup", 4, marks));
  const tangencyDots = ["U1", "U2", "V1", "V2", "S1", "S2", "T1", "T2"]
    .map(() => board.point(at0, "tangency", 3, marks));

  const text = {};
  for (const name of ["Om", "P", "Qm", "R", "C13", "C14", "C23", "C24",
    "U1", "U2", "V1", "V2", "S1", "S2", "T1", "T2"]) {
    const cls = name.startsWith("C") ? "cup-label" : "point-label";
    text[name] = board.label(at0, name, cls, 7, -7, labels);
  }
  const labelOffsets = {
    Om: [-22, -8], P: [7, -9], Qm: [7, -9], R: [7, 16],
    C13: [-22, -10], C14: [7, -10], C23: [-22, 16], C24: [7, 16],
    U1: [-20, -10], U2: [-20, 16], V1: [7, -10], V2: [7, 16],
    S1: [-20, -10], S2: [-20, 16], T1: [7, -10], T2: [7, 16],
  };

  const labelsFor = {
    Om: "Left circle centre. Drag it, or focus it and use the arrow keys; up and down move all four dots.",
    P: "Dot that sets the left circle's size. Drag it, or focus it and use the arrow keys.",
    Qm: "Right circle centre. Drag it, or focus it and use the arrow keys; up and down move all four dots.",
    R: "Dot that sets the right circle's size. Drag it, or focus it and use the arrow keys.",
  };
  const handles = {};
  for (const name of ["Om", "P", "Qm", "R"]) {
    handles[name] = board.handle(name, state[name], {
      r: 8,
      step: 2,
      shift: 8,
      cls: "geom-handle vertex-handle",
      label: labelsFor[name],
      clamp: (q) => Core.clampPoint(q),
      onMove: (q) => {
        state = Core.move(state, name, q);
        render();
      },
      layer: handlesLayer,
    });
  }

  function render() {
    const f = Core.compute(state);
    const has = !f.noDraw;
    const showMarks = has && f.fourCups && state.showStatement;

    circleO.show(has); circleQ.show(has);
    if (has) {
      circleO.set(f.O, f.r1);
      circleQ.set(f.Q, f.r2);
    }
    for (const name of ["line1", "line2", "line3", "line4"]) {
      tangentLines[name].show(has && !!f[name]);
      if (f[name]) tangentLines[name].set(f[name].a, f[name].b);
    }

    const segments = f.segments;
    for (let i = 0; i < marked.length; i++) {
      const seg = segments[i];
      marked[i].show(showMarks && !!seg);
      if (showMarks && seg) marked[i].set(seg.from, seg.to);
    }
    const cupPoints = [f.C13, f.C14, f.C23, f.C24];
    const allPoints = [f.U1, f.U2, f.V1, f.V2, f.S1, f.S2, f.T1, f.T2];
    for (let i = 0; i < cupDots.length; i++) {
      cupDots[i].show(has && !!cupPoints[i]);
      if (cupPoints[i]) cupDots[i].set(cupPoints[i]);
    }
    for (let i = 0; i < tangencyDots.length; i++) {
      tangencyDots[i].show(showMarks && !!allPoints[i]);
      if (allPoints[i]) tangencyDots[i].set(allPoints[i]);
    }

    const spots = {
      Om: f.O, P: state.P, Qm: f.Q, R: state.R,
      C13: f.C13, C14: f.C14, C23: f.C23, C24: f.C24,
      U1: f.U1, U2: f.U2, V1: f.V1, V2: f.V2,
      S1: f.S1, S2: f.S2, T1: f.T1, T2: f.T2,
    };
    for (const name in text) {
      const p = spots[name];
      const isHandle = ["Om", "P", "Qm", "R"].includes(name);
      const [dx, dy] = labelOffsets[name];
      text[name].show(!!p && (isHandle || showMarks)).set(p || at0, name, dx, dy);
    }

    for (const name of ["Om", "P", "Qm", "R"]) handles[name].set(state[name]);
    statementBox.checked = state.showStatement;

    say(Core.describe(f, state));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  statementBox.addEventListener("change", () => {
    state = Core.option(state, "showStatement", statementBox.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.start();
    render();
  });

  board.onTheme(render);
  render();
})();
