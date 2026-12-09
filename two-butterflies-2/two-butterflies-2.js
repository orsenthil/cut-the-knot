"use strict";

/*
 * The page for Two Butterflies 2: drawing and input only; the theorem is in
 * two-butterflies-2-core.js. An SVG holds the blue and red circles through A
 * and B, the black line AB, the four sides of each butterfly and the dots
 * where those sides meet AB. All twelve points (A, B, the two circle-making
 * points BP and BQ, and the eight butterfly corners) are draggable handles,
 * by pointer or by arrow keys. Dragging a corner slides it along its circle;
 * dragging BP or BQ rebuilds its circle through A, B and that point;
 * dragging A or B rebuilds both circles.
 */

(function () {
  const Core = TwoButterflies2Core;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const matchBtn = document.getElementById("matchBtn");
  const newBtn = document.getElementById("newBtn");

  const view = board.viewBox;
  const inside = (p) => ({
    x: Geom.clamp(p.x, view.x + 8, view.x + view.width - 8),
    y: Geom.clamp(p.y, view.y + 8, view.y + view.height - 8),
  });

  let state = Core.start({});

  const circlesLayer = board.layer("circles");
  const guidesLayer = board.layer("guides");
  const sidesLayer = board.layer("sides");
  const marksLayer = board.layer("marks");
  const handlesLayer = board.layer("handles");

  const circleP = board.circle(state.circleP, state.circleP.r, "tb-circle tb-blue", circlesLayer);
  const circleQ = board.circle(state.circleQ, state.circleQ.r, "tb-circle tb-red", circlesLayer);
  const axis = board.line(state.A, state.B, "tb-axis", guidesLayer);
  const axisMain = board.segment(state.A, state.B, "tb-axis-main", guidesLayer);
  const sidesP = Core.SIDES.map(() => board.segment(state.P[0], state.P[1], "tb-side tb-blue", sidesLayer));
  const sidesQ = Core.SIDES.map(() => board.segment(state.Q[0], state.Q[1], "tb-side tb-red", sidesLayer));
  const dotsP = Core.SIDES.map(() => board.point(state.A, "tb-dot tb-blue", 5, marksLayer));
  const dotsQ = Core.SIDES.map(() => board.point(state.A, "tb-dot tb-red", 5, marksLayer));
  const labelA = board.label(state.A, "A", "glabel", -16, -8, marksLayer);
  const labelB = board.label(state.B, "B", "glabel", 10, -8, marksLayer);

  /**
   * The status line also tells the player's record that a play has ended:
   * "done" is the result the applet shows with its full eyes and orange dots.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const handlePoints = () => ({
    A: state.A, B: state.B, BP: state.BP, BQ: state.BQ,
    P0: state.P[0], P1: state.P[1], P2: state.P[2], P3: state.P[3],
    Q0: state.Q[0], Q1: state.Q[1], Q2: state.Q[2], Q3: state.Q[3],
  });

  function render() {
    const m = Core.measurements(state);
    const cl = Core.claims(state);

    circleP.set(state.circleP, state.circleP.r);
    circleQ.set(state.circleQ, state.circleQ.r);
    axis.set(state.A, state.B);
    axisMain.set(state.A, state.B);
    Core.SIDES.forEach(([i, j], k) => {
      sidesP[k].set(state.P[i], state.P[j]);
      sidesQ[k].set(state.Q[i], state.Q[j]);
    });
    [[dotsP, m.dotsP], [dotsQ, m.dotsQ]].forEach(([dots, pts]) => {
      dots.forEach((dot, i) => {
        dot.show(Boolean(pts[i]));
        if (pts[i]) dot.set(pts[i]);
        dot.node.classList.toggle("is-finished", m.finished);
      });
    });
    labelA.set(state.A);
    labelB.set(state.B);
    const pts = handlePoints();
    Object.keys(handles).forEach((name) => handles[name].set(pts[name]));

    if (m.finished) {
      say("The blue and red dots line up on the black line. When three pairs match in order, the fourth does too.", "done");
    } else if (!m.defined) {
      say("One side is almost parallel to the black line. Move a blue or red point a little.", null);
    } else if (!cl.throughAB) {
      say("A circle has slipped off A and B, so the dots may not match. Press Reset for a fresh start.", null);
    } else {
      say(`Try to overlay the blue and red dots on the black line: ${cl.matched} of the 4 pairs line up.`, null);
    }
    if (window.Track) window.Track.state(state);
  }

  function movePoint(name, p) {
    state = Core.withPoint(state, name, p);
    render();
  }

  const describe = (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`;
  const handles = {};
  function addHandle(name, point, cls, label, clamp) {
    handles[name] = board.handle(name, point, {
      r: 7, step: 2, shift: 10, layer: handlesLayer, cls,
      label, describe, clamp, onMove: (p) => movePoint(name, p),
    });
  }

  addHandle("A", state.A, "geom-handle tb-handle-black",
    "A, where the two circles meet. Drag it, or focus it and use the arrow keys to move it.",
    inside);
  addHandle("B", state.B, "geom-handle tb-handle-black",
    "B, where the two circles meet. Drag it, or focus it and use the arrow keys to move it.",
    inside);
  addHandle("BP", state.BP, "geom-handle tb-handle-blue",
    "Blue circle point BP. Drag it to change the blue circle, or focus it and use the arrow keys to move it.",
    inside);
  addHandle("BQ", state.BQ, "geom-handle tb-handle-red",
    "Red circle point BQ. Drag it to change the red circle, or focus it and use the arrow keys to move it.",
    inside);
  for (let i = 0; i < 4; i++) {
    addHandle("P" + i, state.P[i], "geom-handle tb-handle-blue",
      `Blue butterfly point ${i + 1}. Drag it along the blue circle, or focus it and use the arrow keys.`,
      (p) => Core.onCircle(state.circleP, inside(p)));
  }
  for (let i = 0; i < 4; i++) {
    addHandle("Q" + i, state.Q[i], "geom-handle tb-handle-red",
      `Red butterfly point ${i + 1}. Drag it along the red circle, or focus it and use the arrow keys.`,
      (p) => Core.onCircle(state.circleQ, inside(p)));
  }

  function matchButterfly() {
    const next = Core.withPartner(state);
    if (next === state && !Core.result(state)) {
      say("That butterfly cannot be matched from here. Move a point and try again.", null);
      return;
    }
    state = next;
    render();
  }

  function newGame() {
    state = Core.start({ seed: state.seed + 1 });
    render();
    handles.A.node.focus();
  }

  matchBtn.addEventListener("click", matchButterfly);
  newBtn.addEventListener("click", newGame);
  document.addEventListener("keydown", (e) => {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.key === "r" || e.key === "R") newGame();
    if (e.key === "m" || e.key === "M") matchButterfly();
  });

  board.onTheme(render);
  render();
})();
