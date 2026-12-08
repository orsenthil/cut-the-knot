"use strict";

/*
 * The page for Tangent and the Geometric Mean: drawing and input only; all
 * the geometry is in tangent-geo-mean-core.js. A 400 by 300 SVG board holds
 * the circle through A, B and P, the tangents at A and B, the chord AB and
 * the three perpendiculars from P to those lines. Drag A, B or P with a
 * pointer, or focus a handle and use the arrow keys (Shift for a bigger
 * step). The four boxes are the applet's four "Show" boxes; the extra Reset
 * button puts the opening figure back. This is an illustration: there is no
 * win or loss, so the status line only describes the figure.
 */

(function () {
  const Core = TangentGeoMeanCore;
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const premiseBox = document.getElementById("premiseBox");
  const statementBox = document.getElementById("statementBox");
  const hintBox = document.getElementById("hintBox");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  const guides = board.layer("guides");
  const fills = board.layer("fills");
  const shapes = board.layer("shapes");
  const dots = board.layer("dots");
  const angles = board.layer("angles");
  const labels = board.layer("labels");
  const handlesLayer = board.layer("handles");

  let state = Core.start();
  let figure = Core.compute(state); // kept when a dragged figure degenerates, as in the applet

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

  const seed = Core.compute(Core.start());
  const at = seed.Q;
  const circleMain = board.circle(seed.O, seed.radius, "main-circle", shapes);
  const circleA = board.circle(seed.O, seed.radius, "aux-circle", guides);
  const circleB = board.circle(seed.O, seed.radius, "aux-circle", guides);
  const fillPQR = board.polygon([seed.P, seed.Q, seed.R], "mean-triangle", fills);
  const fillPQS = board.polygon([seed.P, seed.Q, seed.S], "mean-triangle", fills);
  const tanA = board.line(seed.A, seed.At, "tangent", shapes);
  const tanB = board.line(seed.B, seed.Bt, "tangent", shapes);
  const chord = board.segment(seed.A, seed.B, "chord", shapes);
  const chordExt = board.segment(seed.Q, seed.A, "chord-extension", guides);
  const edgeBP = board.segment(seed.B, seed.P, "triangle-edge", shapes);
  const edgePA = board.segment(seed.P, seed.A, "triangle-edge", shapes);
  const perpPQ = board.segment(seed.P, seed.Q, "mean-segment", shapes);
  const perpPR = board.segment(seed.P, seed.R, "mean-segment", shapes);
  const perpPS = board.segment(seed.P, seed.S, "mean-segment", shapes);
  const auxQR = board.segment(seed.Q, seed.R, "aux-segment", guides);
  const auxQS = board.segment(seed.Q, seed.S, "aux-segment", guides);

  const rightAngles = [];
  for (let i = 0; i < 4; i++) rightAngles.push(board.rightAngle(seed.Q, seed.P, seed.A, 10, "right-angle", angles));
  const arcTypes = ["angle-one", "angle-one", "angle-two", "angle-two"];
  const arcs = arcTypes.map((cls) => board.angleArc(seed.P, seed.Q, seed.R, 18, cls, angles));

  const dotQ = board.point(seed.Q, "foot-dot", 3.5, dots);
  const dotR = board.point(seed.R, "foot-dot", 3.5, dots);
  const dotS = board.point(seed.S, "foot-dot", 3.5, dots);

  const text = {};
  const labelSpots = { A: [-14, -8], B: [8, -8], P: [8, -10], Q: [-16, 16], R: [-15, -8], S: [8, -8] };
  for (const name of ["A", "B", "P", "Q", "R", "S"]) {
    text[name] = board.label(at, name, "point-label", labelSpots[name][0], labelSpots[name][1], labels);
  }

  const handles = {};
  for (const name of ["A", "B", "P"]) {
    handles[name] = board.handle(name, state[name], {
      r: 8,
      step: 2,
      shift: 10,
      cls: "geom-handle vertex-handle",
      label: "Point " + name + " on the circle. Drag it, or focus it and use the arrow keys.",
      describe: (p) => "At " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      layer: handlesLayer,
      onMove: (p) => {
        state = Core.move(state, name, p);
        render();
      },
    });
  }

  function render() {
    const computed = Core.compute(state);
    if (!computed.noDraw) figure = computed;
    const f = figure;
    const { A, B, P, Q, R, S } = f;

    circleMain.set(f.O, f.radius);
    tanA.set(A, f.At);
    tanB.set(B, f.Bt);
    chord.set(A, B);
    edgeBP.set(B, P);
    edgePA.set(P, A);
    fillPQR.set([P, Q, R]);
    fillPQS.set([P, Q, S]);
    perpPQ.set(P, Q);
    perpPR.set(P, R);
    perpPS.set(P, S);
    auxQR.set(Q, R);
    auxQS.set(Q, S);
    dotQ.set(Q);
    dotR.set(R);
    dotS.set(S);

    // The applet extends AB to Q when the foot falls outside the chord.
    const outside = f.tQ < 0 || f.tQ > 1;
    chordExt.show(outside).set(Q, f.tQ < 0 ? A : B);

    const hint = state.showHint && !!f.circleA && !!f.circleB;
    circleA.show(hint);
    circleB.show(hint);
    if (hint) {
      circleA.set(f.circleA.o, f.circleA.r);
      circleB.set(f.circleB.o, f.circleB.r);
    }
    auxQR.show(hint);
    auxQS.show(hint);

    // Right-angle marks: PQ⊥QA, PQ⊥QB, PR⊥RA, PS⊥SB.
    const corners = [[Q, P, A], [Q, P, B], [R, P, A], [S, P, B]];
    rightAngles.forEach((mark, i) => {
      mark.show(state.showPremise);
      if (state.showPremise) mark.set(corners[i][0], corners[i][1], corners[i][2], 10);
    });

    // The statement marks the equal angle pairs of the similar triangles.
    const angleCorners = [[Q, P, R], [S, P, Q], [R, P, Q], [Q, P, S]];
    arcs.forEach((arc, i) => {
      arc.show(state.showStatement);
      if (state.showStatement) arc.set(angleCorners[i][0], angleCorners[i][1], angleCorners[i][2], 18);
    });

    for (const name of ["A", "B", "P", "Q", "R", "S"]) {
      const p = { A, B, P, Q, R, S }[name];
      text[name].show(state.showNames).set(p, name, labelSpots[name][0], labelSpots[name][1]);
      handles[name] && handles[name].set(state[name]);
    }

    namesBox.checked = state.showNames;
    premiseBox.checked = state.showPremise;
    statementBox.checked = state.showStatement;
    hintBox.checked = state.showHint;

    say(Core.describe(computed.noDraw ? computed : f, state));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  for (const [box, key] of [
    [namesBox, "showNames"], [premiseBox, "showPremise"],
    [statementBox, "showStatement"], [hintBox, "showHint"],
  ]) {
    box.addEventListener("change", () => {
      state = Core.option(state, key, box.checked);
      render();
    });
  }

  resetBtn.addEventListener("click", () => {
    state = Core.start();
    figure = Core.compute(state);
    render();
  });

  board.onTheme(render);
  render();
})();
