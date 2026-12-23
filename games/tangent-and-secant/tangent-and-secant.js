"use strict";

/*
 * The page for Tangent and Secant: drawing and input only; the geometry is in
 * tangent-and-secant-core.js. A 400 by 400 SVG board (starting 60 units above
 * zero, so the tangent meeting T is visible) holds the circle through A, B, C,
 * the tangent at A, the secant BC meeting it at T, and the bisector from T
 * crossing AB at X and AC at Y. Drag A, B or C, or focus a handle and use the
 * arrow keys (Shift for larger steps). The four checkboxes show the names,
 * the premise angles, the equal cuts AX and AY, and the proof angles. This is
 * an illustration: there is nothing to win, so the status line only describes
 * the figure.
 */

(function () {
  const Core = TangentAndSecantCore;
  const statusEl = document.getElementById("status");
  const nameBox = document.getElementById("namesBox");
  const premiseBox = document.getElementById("premiseBox");
  const conclusionBox = document.getElementById("conclusionBox");
  const proofBox = document.getElementById("proofBox");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  const guides = board.layer("guides");
  const shapes = board.layer("shapes");
  const marks = board.layer("marks");
  const dots = board.layer("dots");
  const labels = board.layer("labels");
  const handlesLayer = board.layer("handles");

  let state = Core.start();

  /**
   * Shows a line under the figure. `kind` is "win", "lose", "done" or nothing;
   * those classes tell the player's record that a play ended. This is a demo,
   * so no kind is ever used here.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const f0 = Core.compute(state);
  const nowhere = f0.A;
  const circle = board.circle(f0.O || nowhere, 1, "circ", shapes);
  const secant = board.line(nowhere, nowhere, "secant", guides);
  const tangent = board.line(nowhere, nowhere, "tangent", guides);
  const triangleA = board.segment(nowhere, nowhere, "tri-edge", shapes);
  const triangleB = board.segment(nowhere, nowhere, "tri-edge", shapes);
  const bisector = board.line(nowhere, nowhere, "bisector", guides);
  const cutX = board.segment(nowhere, nowhere, "conclusion", marks);
  const cutY = board.segment(nowhere, nowhere, "conclusion", marks);
  const tickX = board.segment(nowhere, nowhere, "conclusion-tick", marks);
  const tickY = board.segment(nowhere, nowhere, "conclusion-tick", marks);

  // Premise: the equal angles at T; proof: the six angles used in the page's
  // argument. Arcs are rebuilt from their current points on each render.
  const premiseArcs = [
    board.angleArc(nowhere, nowhere, nowhere, 12, "premise-arc", marks),
    board.angleArc(nowhere, nowhere, nowhere, 12, "premise-arc", marks),
  ];
  const proofArcs = [];
  for (let i = 0; i < 6; i++) {
    proofArcs.push(board.angleArc(nowhere, nowhere, nowhere, 9, "proof-arc", marks));
  }

  const dotT = board.point(nowhere, "aux-dot", 4, dots);
  const dotX = board.point(nowhere, "cross-dot", 5, dots);
  const dotY = board.point(nowhere, "cross-dot", 5, dots);
  const text = {};
  for (const name of ["A", "B", "C", "T", "X", "Y"]) {
    text[name] = board.label(nowhere, name, "point-label", 8, -8, labels);
  }

  const onMove = (name) => (p) => {
    state = Core.move(state, name, p);
    render();
  };
  const handles = {};
  for (const name of ["A", "B", "C"]) {
    handles[name] = board.handle(name, state[name], {
      r: 8,
      step: 2,
      shift: 10,
      cls: "geom-handle vertex-handle",
      label: "Point " + name + " of the triangle. Drag it, or focus it and use the arrow keys.",
      clamp: (q) => Core.move(state, name, q)[name],
      onMove: onMove(name),
      layer: handlesLayer,
    });
  }

  /** A short tick across the middle of a cut, like the applet's LineID. */
  function placeTick(tick, p, q) {
    const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
    const dx = q.x - p.x, dy = q.y - p.y;
    const r = Math.hypot(dx, dy) || 1;
    tick.set({ x: mx - (dy / r) * 4, y: my + (dx / r) * 4 },
      { x: mx + (dy / r) * 4, y: my - (dx / r) * 4 });
  }

  function render() {
    const f = Core.compute(state);
    const hasCircle = !!f.O, hasT = !!f.T && !!f.X && !!f.Y && !f.far;
    const { A, B, C } = f;

    circle.show(hasCircle);
    if (hasCircle) circle.set(f.O, f.R);
    secant.show(hasCircle).set(B, C);
    tangent.show(hasCircle).set(A, { x: A.x + 10 * (f.O ? f.O.y - A.y : 0), y: A.y - 10 * (f.O ? f.O.x - A.x : 0) });
    triangleA.set(A, B);
    triangleB.set(A, C);
    bisector.show(hasT);
    if (hasT) bisector.set(f.T, f.X);
    dotT.show(hasT); dotX.show(hasT); dotY.show(hasT);
    if (hasT) { dotT.set(f.T); dotX.set(f.X); dotY.set(f.Y); }

    const cuts = hasT && state.showConclusion;
    cutX.show(cuts); cutY.show(cuts); tickX.show(cuts); tickY.show(cuts);
    if (cuts) {
      cutX.set(A, f.X); cutY.set(A, f.Y);
      placeTick(tickX, A, f.X); placeTick(tickY, A, f.Y);
    }

    // The premise marks the equal angles at T between the tangent and the
    // secant, and at X between the bisector and AB.
    const premise = hasT && state.showPremise;
    for (const arc of premiseArcs) arc.show(premise);
    if (premise) {
      premiseArcs[0].set(f.T, A, f.K, 12);
      premiseArcs[1].set(f.X, f.T, f.K, 12);
    }

    // The page's angle chase, in the order it is written.
    const proof = hasT && state.showProof;
    for (const arc of proofArcs) arc.show(proof);
    if (proof) {
      proofArcs[0].set(A, f.X, f.T, 9);
      proofArcs[1].set(C, A, B, 9);
      proofArcs[2].set(f.X, A, f.T, 9);
      proofArcs[3].set(f.Y, C, f.T, 9);
      proofArcs[4].set(f.X, A, f.Y, 9);
      proofArcs[5].set(f.Y, A, f.X, 9);
    }

    const spots = {
      A: [A, -15, -9], B: [B, 9, -8], C: [C, 9, 16],
      T: [f.T || A, 9, -9], X: [f.X || A, 9, -9], Y: [f.Y || A, 9, 16],
    };
    for (const name in spots) {
      const [p, dx, dy] = spots[name];
      const exists = name === "A" || name === "B" || name === "C" ? true : hasT;
      text[name].show(state.showNames && exists).set(p, name, dx, dy);
    }

    for (const name of ["A", "B", "C"]) handles[name].set(state[name]);
    nameBox.checked = state.showNames;
    premiseBox.checked = state.showPremise;
    conclusionBox.checked = state.showConclusion;
    proofBox.checked = state.showProof;

    say(Core.describe(f));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  for (const [box, key] of [[nameBox, "showNames"], [premiseBox, "showPremise"],
    [conclusionBox, "showConclusion"], [proofBox, "showProof"]]) {
    box.addEventListener("change", () => {
      state = Core.option(state, key, box.checked);
      render();
    });
  }

  resetBtn.addEventListener("click", () => {
    state = Core.start();
    render();
  });

  board.onTheme(render);
  render();
})();
