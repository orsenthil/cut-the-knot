"use strict";

/*
 * Browser UI for Yiu's theorem. The construction and the numbers live in
 * yiu-core.js; this file only draws them and takes input.
 *
 * Drag A, B or C (or focus one and use the arrow keys). The page redraws the
 * incenter I, the incenters and circumcenters of IBC, ICA, IAB, the three
 * lines joining them and the circumcircle of ABC. The "Show calculations"
 * checkbox is the applet's own option: it prints Dist (always 0: the three
 * circumcenters sit on the circumcircle) and Area (0 exactly when the three
 * lines are concurrent, which is not always).
 */

(() => {
  const C = YiuCore;
  const statusEl = document.getElementById("status");
  const calcCheck = document.getElementById("calcCheck");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  const fill = board.layer("fill");
  const circles = board.layer("circles");
  const guides = board.layer("guides");
  const lines = board.layer("lines");
  const markers = board.layer("markers");
  const labels = board.layer("labels");
  const handles = board.layer("handles");

  let state = C.start();

  /** Write the status line. "win", "lose" and "done" are the record's signals. */
  function say(text) {
    statusEl.textContent = text;
    for (const k of ["win", "lose", "done"]) statusEl.classList.remove(k);
  }

  /* Every object is made once and then moved with .set(), so a handle keeps
     keyboard focus across a redraw. */
  const tri = board.polygon([state.A, state.B, state.C], "tri-fill", fill);
  const circum = board.circle(state.A, 1, "circumcircle", circles);

  const bisectors = [
    board.segment(state.A, state.B, "bisector", guides),
    board.segment(state.A, state.B, "bisector", guides),
    board.segment(state.A, state.B, "bisector", guides),
  ];
  const oiSegments = Array.from({ length: 6 }, () =>
    board.segment(state.A, state.B, "oi-line", lines));

  const iDot = board.point(state.A, "i-dot", 4.5, markers);
  const subIn = ["I", "I", "I"].map(() => board.point(state.A, "sub-in", 3.4, markers));
  const subOut = ["O", "O", "O"].map(() => board.point(state.A, "sub-out", 3.4, markers));
  const pDots = ["P", "P", "P"].map(() => board.point(state.A, "p-dot", 2.6, markers));

  const named = ["A", "B", "C", "I", "I_A", "I_B", "I_C", "O_A", "O_B", "O_C"];
  const text = Object.fromEntries(named.map((n) =>
    [n, board.label(state.A, n, "pt-label", 6, -6, labels)]));
  const offsets = {
    A: [-15, 16], B: [7, 16], C: [-4, -13],
    I: [7, -7], I_A: [7, 12], I_B: [-26, 10], I_C: [7, -8],
    O_A: [7, -8], O_B: [7, -8], O_C: [7, 14],
  };

  const describe = (p) =>
    `at x ${Math.round(p.x)}, y ${Math.round(p.y)} in the drawing`;
  const onMove = (p, name) => {
    state = C.moveVertex(state, name, p);
    render();
  };
  const handleOptions = (label) => ({
    r: 9, step: 4, layer: handles, clamp: C.clampToBoard, describe, onMove,
    label: `${label}. Drag it, or focus it and use the arrow keys to move it.`,
  });
  const handleA = board.handle("A", state.A, handleOptions("Vertex A"));
  const handleB = board.handle("B", state.B, handleOptions("Vertex B"));
  const handleC = board.handle("C", state.C, handleOptions("Vertex C"));
  const handlesById = { A: handleA, B: handleB, C: handleC };

  function place(name, p) {
    const label = text[name];
    label.show(Boolean(p));
    if (p) label.set(p, name, offsets[name][0], offsets[name][1]);
  }

  function render() {
    const g = C.compute(state);
    const showNumbers = state.options.calculations;

    for (const name of ["A", "B", "C"]) {
      handlesById[name].set(state[name]);
      place(name, state[name]);
    }
    for (const name of ["I", "I_A", "I_B", "I_C", "O_A", "O_B", "O_C"]) text[name].show(false);

    tri.show(g.valid);
    circum.show(g.valid);
    for (const b of bisectors) b.show(false);
    for (const l of oiSegments) l.show(false);
    iDot.show(false);
    for (const d of [...subIn, ...subOut, ...pDots]) d.show(false);

    if (!g.valid) {
      say("Move A, B and C so they are not in a straight line; the picture cannot be drawn from a flat triangle.");
    } else {
      tri.set([g.A, g.B, g.C]);
      circum.set(g.O, g.R);

      const bis = [[g.A, g.I], [g.B, g.I], [g.C, g.I]];
      for (let i = 0; i < 3; i++) {
        bisectors[i].set(bis[i][0], bis[i][1]);
        bisectors[i].show(true);
      }

      const inPoints = [g.IA, g.IB, g.IC];
      const outPoints = [g.OA, g.OB, g.OC];
      const pPoints = [g.P1, g.P2, g.P3];
      for (let i = 0; i < 3; i++) {
        oiSegments[2 * i].set(pPoints[i], inPoints[i]);
        oiSegments[2 * i + 1].set(pPoints[i], outPoints[i]);
        oiSegments[2 * i].show(true);
        oiSegments[2 * i + 1].show(true);
        subIn[i].set(inPoints[i]);
        subIn[i].show(true);
        subOut[i].set(outPoints[i]);
        subOut[i].show(true);
        pDots[i].set(pPoints[i]);
        pDots[i].show(true);
      }
      iDot.set(g.I);
      iDot.show(true);

      place("I", g.I);
      place("I_A", g.IA);
      place("I_B", g.IB);
      place("I_C", g.IC);
      place("O_A", g.OA);
      place("O_B", g.OB);
      place("O_C", g.OC);

      const fmt = (v) => (Math.abs(v) < 1e-9 ? "0.000" : v.toExponential(2));
      const numbers = `Dist = ${fmt(g.dist)} (the three O points stay on the circle) · ` +
        `Area = ${fmt(g.area)} (0 exactly when the three lines meet)`;
      say(showNumbers
        ? numbers
        : (g.area < 5e-3
          ? "The three lines seem to meet in one point. Tick Show calculations to see the two numbers."
          : "The three lines do not quite meet: the little triangle in the middle has a real area. Tick Show calculations to see it."));
    }

    // The position, for the player's record and the tutor (board units).
    if (window.Track) {
      window.Track.state({ A: state.A, B: state.B, C: state.C, options: state.options });
    }
  }

  calcCheck.checked = state.options.calculations;
  calcCheck.addEventListener("change", () => {
    state = C.setOption(state, "calculations", calcCheck.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = C.start({ calculations: calcCheck.checked });
    render();
  });

  board.onTheme(render);
  render();
})();
