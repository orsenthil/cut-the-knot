"use strict";

/*
 * Two Intersecting Circles — the drawing and input, with all the geometry
 * in two-intersecting-circles-core.js. A, B, C and D are draggable; the
 * two circles through C and D, the dashed circle centred at O, the line
 * AB, the midpoint T and the centres P, Q, O are redrawn from the core on
 * every move. The two checkboxes reproduce the applet's "show" options
 * (names, and the hint feet X, Y, Z with their perpendiculars), and Reset
 * restores the starting picture.
 */

(function () {
  const Core = TwoIntersectingCirclesCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("names");
  const hintBox = document.getElementById("hint");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start({});

  /* Layers, back to front: circles, lines, dots, names, then the handles
   * that stay on top and keep keyboard focus. */
  const back = board.layer("back");
  const guides = board.layer("guides");
  const dots = board.layer("dots");
  const names = board.layer("names");
  const top = board.layer("handles");

  const circleA = board.circle(state.A, 10, "circle-orig", back);
  const circleB = board.circle(state.B, 10, "circle-orig", back);
  const circleO = board.circle(state.C, 10, "circle-third", back);
  const centreLine = board.segment(state.A, state.B, "centre-line", guides);
  const mainLine = board.segment(state.A, state.B, "main-line", guides);
  const chordCT = board.segment(state.C, state.B, "chord", guides);
  const hintLines = [
    board.segment(state.A, state.B, "hint-line", guides), // O-X
    board.segment(state.A, state.B, "hint-line", guides), // P-Y
    board.segment(state.A, state.B, "hint-line", guides), // Q-Z
  ];
  const dotT = board.point(state.A, "t-dot", 5, dots);
  const dotO = board.point(state.A, "centre-dot", 3.5, dots);
  const dotP = board.point(state.A, "centre-dot", 3.5, dots);
  const dotQ = board.point(state.A, "centre-dot", 3.5, dots);
  const hintDots = [
    board.point(state.A, "hint-dot", 3.5, dots), // X
    board.point(state.A, "hint-dot", 3.5, dots), // Y
    board.point(state.A, "hint-dot", 3.5, dots), // Z
  ];

  const OFFSETS = {
    A: [-16, -10], B: [10, -10], C: [-18, 18], D: [-18, -10],
    T: [8, 20], P: [-16, -12], Q: [10, -12], O: [-18, -12],
    X: [-7, 22], Y: [-7, 22], Z: [-7, 22],
  };
  const labels = {};
  for (const key of Object.keys(OFFSETS)) {
    labels[key] = board.label(state.A, key, "point-label", OFFSETS[key][0], OFFSETS[key][1], names);
  }

  function labelOffset(key, p) {
    let [dx, dy] = OFFSETS[key];
    if (p.x > 350 && dx > 0) dx = -20;
    if (p.x < 34 && dx < 0) dx = 10;
    if (p.y > 270 && dy > 0) dy = -12;
    if (p.y < 30 && dy < 0) dy = 18;
    return [dx, dy];
  }

  const handleOpts = (extra) => Object.assign({
    step: 4, shift: 12, r: 9, layer: top,
    clamp: (p) => Core.clamp(p),
  }, extra);
  const handles = {};
  for (const name of ["A", "B", "C", "D"]) {
    const talk = {
      A: "Point A. Drag it, or focus it and use the arrow keys; B slides along its circle to keep up.",
      B: "Point B. Drag it, or focus it and use the arrow keys; A slides along its circle to keep up.",
      C: "Point C. Drag it, or focus it and use the arrow keys; C slides along line AB.",
      D: "Point D. Drag it, or focus it and use the arrow keys to move it freely.",
    }[name];
    handles[name] = board.handle(name, state[name], handleOpts({
      label: talk,
      onMove: (p, n) => { state = Core.move(state, n, p); render(); },
    }));
  }

  /** `#status` is how the player's record sees a finished exploration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const g = Core.geometry(state);
    handles.A.set(state.A);
    handles.B.set(state.B);
    handles.C.set(state.C);
    handles.D.set(state.D);

    const shapes = [circleA, circleB, circleO, centreLine, mainLine, chordCT,
      dotT, dotO, dotP, dotQ, ...hintLines, ...hintDots];
    if (!g) {
      for (const s of shapes) s.show(false);
      for (const key of Object.keys(labels)) labels[key].show(false);
      say(Core.describe(state), state.explored ? "done" : null);
      if (window.Track) window.Track.state(state);
      return;
    }

    circleA.set(g.circleA.c, g.circleA.r);
    circleB.set(g.circleB.c, g.circleB.r);
    circleO.set(g.circle.c, g.circle.r);
    centreLine.set(g.P, g.Q);

    // The full span of the line through A, B and C, wherever C sits on it.
    const dir = { x: g.B.x - g.A.x, y: g.B.y - g.A.y };
    const along = [g.A, g.B, g.C].sort((p, q) =>
      (p.x - g.A.x) * dir.x + (p.y - g.A.y) * dir.y -
      ((q.x - g.A.x) * dir.x + (q.y - g.A.y) * dir.y));
    mainLine.set(along[0], along[2]);
    chordCT.set(g.C, g.T);

    hintLines[0].set(g.O, g.X);
    hintLines[1].set(g.P, g.Y);
    hintLines[2].set(g.Q, g.Z);
    for (const s of hintLines) s.show(state.options.hint);
    hintDots[0].set(g.X);
    hintDots[1].set(g.Y);
    hintDots[2].set(g.Z);
    for (const s of hintDots) s.show(state.options.hint);

    dotT.set(g.T);
    dotO.set(g.O);
    dotP.set(g.P);
    dotQ.set(g.Q);

    for (const key of Object.keys(labels)) {
      const [dx, dy] = labelOffset(key, g[key]);
      labels[key].set(g[key], key, dx, dy);
      const isHintLabel = key === "X" || key === "Y" || key === "Z";
      labels[key].show(state.options.names && (!isHintLabel || state.options.hint));
    }

    say(Core.describe(state), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: g.A, B: g.B, C: g.C, D: g.D, P: g.P, Q: g.Q, O: g.O,
        T: g.T, X: g.X, Y: g.Y, Z: g.Z,
        circleA: g.circleA, circleB: g.circleB, circle: g.circle,
        options: state.options,
      });
    }
  }

  function toggle(name, box) {
    box.addEventListener("change", () => {
      state = Core.setOption(state, name, box.checked);
      render();
    });
  }
  toggle("names", namesBox);
  toggle("hint", hintBox);
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    render();
  });

  // SVG colours are CSS classes, so a theme flip needs no recompute; redraw
  // anyway to keep the hook the shared Geom helper provides.
  board.onTheme(render);
  render();
})();
