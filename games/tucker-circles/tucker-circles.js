"use strict";

/*
 * The page for Tucker Circles: drawing and input only; all the geometry is
 * in tucker-circles-core.js. A 400 by 300 SVG board holds the triangle ABC,
 * the draggable point P on AB, the orthic triangle and the six-cornered
 * Tucker hexagon. Drag A, B, C or P with a pointer, or focus a handle and
 * move it with the arrow keys (Shift for a bigger step). The two checkboxes
 * are the applet's "Show orthic triangle" and "Show Tucker circle".
 */

(function () {
  const Core = TuckerCirclesCore;
  const statusEl = document.getElementById("status");
  const pedalBox = document.getElementById("pedalBox");
  const circleBox = document.getElementById("circleBox");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  const spokes = board.layer("spokes");
  const shapes = board.layer("shapes");
  const ring = board.layer("ring");
  const dots = board.layer("dots");
  const labels = board.layer("labels");
  const handlesLayer = board.layer("handles");

  let state = Core.start();

  /**
   * Shows a line under the picture. `kind` is "win", "lose", "done" or
   * nothing; those three classes are how the player's record learns that a
   * play has ended. This is an illustration, so no kind is ever used here.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* All the objects are made once and only their attributes change, so a
     focused handle keeps its focus across a redraw. */
  const edgeAB = board.segment(state.A, state.B, "tri-edge", shapes);
  const edgeBC = board.segment(state.B, state.C, "tri-edge", shapes);
  const edgeCA = board.segment(state.C, state.A, "tri-edge", shapes);

  const orthicDE = board.segment(state.A, state.A, "orthic-edge", shapes);
  const orthicEF = board.segment(state.A, state.A, "orthic-edge", shapes);
  const orthicFD = board.segment(state.A, state.A, "orthic-edge", shapes);

  // The applet draws, for every new corner of the hexagon, the two pieces
  // from it to the ends of the side it landed on (its light grey lines).
  const sideSpokes = [];
  const hexSides = [];
  for (let i = 0; i < 6; i++) {
    sideSpokes.push(board.segment(state.A, state.A, "spoke", spokes));
    sideSpokes.push(board.segment(state.A, state.A, "spoke", spokes));
    hexSides.push(board.segment(state.A, state.A, "hex-side", shapes));
  }

  const tuckerCircle = board.circle(state.A, 1, "tucker-circle", ring);

  const footDots = [0, 1, 2].map(() => board.point(state.A, "foot-dot", 3, dots));
  const hexDots = [0, 1, 2, 3, 4, 5].map(() => board.point(state.A, "hex-dot", 3.5, dots));

  const text = {};
  for (const name of ["A", "B", "C", "P", "D", "E", "F"]) {
    text[name] = board.label(state.A, name, "point-label", 7, -7, labels);
  }

  const onMove = (name) => (p) => {
    state = Core.move(state, name, p);
    render();
  };
  const handles = {
    A: board.handle("A", state.A, {
      r: 10, step: 2, shift: 10, label: "Corner A of the triangle",
      describe: (p) => `at (${Math.round(p.x)}, ${Math.round(p.y)})`,
      onMove: onMove("A"), layer: handlesLayer,
    }),
    B: board.handle("B", state.B, {
      r: 10, step: 2, shift: 10, label: "Corner B of the triangle",
      describe: (p) => `at (${Math.round(p.x)}, ${Math.round(p.y)})`,
      onMove: onMove("B"), layer: handlesLayer,
    }),
    C: board.handle("C", state.C, {
      r: 10, step: 2, shift: 10, label: "Corner C of the triangle",
      describe: (p) => `at (${Math.round(p.x)}, ${Math.round(p.y)})`,
      onMove: onMove("C"), layer: handlesLayer,
    }),
    P: board.handle("P", state.P, {
      r: 9, step: 1, shift: 5, cls: "geom-handle point-handle",
      label: "Point P on the side AB",
      describe: () => `${Math.round(Core.tOf(state) * 100)}% of the way from B to A`,
      clamp: (q) => Core.move(state, "P", q).P,
      onMove: onMove("P"), layer: handlesLayer,
    }),
  };

  function render() {
    const f = Core.solve(state);
    const { A, B, C } = state;

    edgeAB.set(A, B);
    edgeBC.set(B, C);
    edgeCA.set(C, A);

    const orthic = state.showPedal && f.D && f.E && f.F;
    orthicDE.show(orthic).set(f.D || A, f.E || A);
    orthicEF.show(orthic).set(f.E || A, f.F || A);
    orthicFD.show(orthic).set(f.F || A, f.D || A);
    footDots[0].show(orthic).set(f.D || A);
    footDots[1].show(orthic).set(f.E || A);
    footDots[2].show(orthic).set(f.F || A);

    // One corner of the hexagon per step, on the side the step met.
    const meets = [[B, C], [A, C], [A, B], [B, C], [A, C], [A, B]];
    let previous = state.P;
    for (let i = 0; i < 6; i++) {
      const q = f.Q[i];
      const [m, n] = meets[i];
      sideSpokes[2 * i].show(!!q).set(q || previous, m);
      sideSpokes[2 * i + 1].show(!!q).set(q || previous, n);
      hexSides[i].show(!!q).set(previous, q || previous);
      hexDots[i].show(!!q).set(q || previous);
      if (q) previous = q;
    }

    const ringOn = state.showCircle && !!f.circle;
    tuckerCircle.show(ringOn).set(f.circle || { x: A.x, y: A.y }, f.circle ? f.circle.r : 1);

    const at = {
      A: [A, 8, -8], B: [B, 8, 16], C: [C, -6, -10], P: [state.P, 8, 16],
      D: [f.D || A, 6, 14], E: [f.E || A, 6, 14], F: [f.F || A, 6, 14],
    };
    for (const name in at) {
      const [p, dx, dy] = at[name];
      const used = name === "D" || name === "E" || name === "F" ? orthic : true;
      text[name].show(used).set(p, name, dx, dy);
    }

    for (const name in handles) handles[name].set(state[name]);

    pedalBox.checked = state.showPedal;
    circleBox.checked = state.showCircle;

    say(Core.describe(f));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  pedalBox.addEventListener("change", () => {
    state = Core.option(state, "showPedal", pedalBox.checked);
    render();
  });
  circleBox.addEventListener("change", () => {
    state = Core.option(state, "showCircle", circleBox.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.start();
    render();
  });

  board.onTheme(render);
  render();
})();
