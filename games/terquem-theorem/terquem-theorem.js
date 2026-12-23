"use strict";

/*
 * The page for Terquem's Theorem: drawing and input only; the geometry is in
 * terquem-theorem-core.js. A 400 by 300 SVG board holds triangle ABC, the point
 * M, the three cevians through M, the circle through their feet D, E, F, the
 * second crossings D', E', F', and the meeting point M' of the new cevians.
 * Drag A, B, C or M with a pointer, or focus a handle and use the arrow keys
 * (Shift makes a bigger step). The three checkboxes mirror the applet's Show
 * row: names, premise (highlight M) and statement (highlight M'). This is an
 * illustration, with no win or loss; the status line reports the figure.
 */

(function () {
  const Core = TerquemTheoremCore;
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const premiseBox = document.getElementById("premiseBox");
  const statementBox = document.getElementById("statementBox");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  const guides = board.layer("guides");
  const shapes = board.layer("shapes");
  const dots = board.layer("dots");
  const labels = board.layer("labels");
  const handlesLayer = board.layer("handles");

  let state = Core.start();

  /**
   * Shows a line under the figure. `kind` is "win", "lose", "done" or nothing;
   * those classes tell the player's record that a play ended. A demo has no
   * ending, so no kind is ever passed here.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const at = state.M;
  const edgeAB = board.segment(state.A, state.B, "tri-edge", shapes);
  const edgeBC = board.segment(state.B, state.C, "tri-edge", shapes);
  const edgeCA = board.segment(state.C, state.A, "tri-edge", shapes);
  const circle = board.circle(at, 1, "cevian-circle", shapes);

  // The first three cevians (AD, BE, CF) and the second three (AD', BE', CF').
  const premiseLines = [
    board.segment(at, at, "premise-line", shapes),
    board.segment(at, at, "premise-line", shapes),
    board.segment(at, at, "premise-line", shapes),
  ];
  const statementLines = [
    board.segment(at, at, "statement-line", shapes),
    board.segment(at, at, "statement-line", shapes),
    board.segment(at, at, "statement-line", shapes),
  ];

  const premiseHalo = board.circle(at, 11, "premise-halo", guides);
  const statementHalo = board.circle(at, 11, "statement-halo", guides);

  const dotM = board.point(at, "first-dot", 4, dots);
  const dotMp = board.point(at, "second-dot", 5, dots);
  const dotPremise = ["D", "E", "F"].map(() => board.point(at, "first-dot", 3, dots));
  const dotStatement = ["Dp", "Ep", "Fp"].map(() => board.point(at, "second-dot", 3, dots));

  const text = {};
  for (const name of ["A", "B", "C", "M", "D", "E", "F", "Dp", "Ep", "Fp", "Mp"]) {
    text[name] = board.label(at, name === "Dp" || name === "Ep" || name === "Fp" || name === "Mp"
      ? name[0] + "′" : name, "point-label", 8, -8, labels);
  }

  const handles = {};
  for (const name of ["A", "B", "C", "M"]) {
    handles[name] = board.handle(name, state[name], {
      r: 8,
      step: 2,
      shift: 10,
      cls: "geom-handle vertex-handle",
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys.",
      describe: (p) => "now at " + Math.round(p.x) + ", " + Math.round(p.y),
      clamp: (q) => Core.clampPoint(state, name, q),
      onMove: (p) => {
        state = Core.move(state, name, p);
        render();
      },
      layer: handlesLayer,
    });
  }

  function render() {
    const f = Core.compute(state);
    const { A, B, C, M } = f;

    edgeAB.set(A, B);
    edgeBC.set(B, C);
    edgeCA.set(C, A);
    circle.show(f.valid).set(f.O || at, f.R || 1);

    const pairsFirst = [[A, f.D], [B, f.E], [C, f.F]];
    const pairsSecond = [[A, f.Dp], [B, f.Ep], [C, f.Fp]];
    for (let i = 0; i < 3; i++) {
      premiseLines[i].show(f.valid).set(pairsFirst[i][0], pairsFirst[i][1]);
      statementLines[i].show(f.valid).set(pairsSecond[i][0], pairsSecond[i][1]);
      premiseLines[i].node.classList.toggle("on", state.showPremise);
      statementLines[i].node.classList.toggle("on", state.showStatement);
      dotPremise[i].show(f.valid).set(f.D ? [f.D, f.E, f.F][i] : at, state.showPremise ? 5 : 3);
      dotStatement[i].show(f.valid).set(f.Dp ? [f.Dp, f.Ep, f.Fp][i] : at, state.showStatement ? 5 : 3);
    }

    premiseHalo.show(f.valid && state.showPremise).set(M, 11);
    statementHalo.show(f.valid && state.showStatement).set(f.Mp || at, 11);
    dotM.show(f.valid).set(M, 4);
    dotMp.show(f.valid).set(f.Mp || at, 5);

    // The applet hides a name when its point is within ten pixels of another.
    const far = (p, q) => Core.dist(p, q) > 10;
    const spots = {
      A: [A, -15, -10], B: [B, -16, -8], C: [C, 9, 16], M: [M, 9, 17],
      D: [f.D || at, -15, -8], E: [f.E || at, 9, -8], F: [f.F || at, 9, 16],
      Dp: [f.Dp || at, -23, 16], Ep: [f.Ep || at, 9, -8], Fp: [f.Fp || at, 9, 16],
      Mp: [f.Mp || at, 9, -10],
    };
    for (const name in spots) {
      const [p, dx, dy] = spots[name];
      let exists = true;
      if (name === "B") exists = far(B, A);
      if (name === "C") exists = far(C, A) && far(C, B);
      if (name === "M") exists = far(M, A) && far(M, B) && far(M, C);
      if (["D", "E", "F", "Dp", "Ep", "Fp", "Mp"].includes(name)) exists = f.valid;
      text[name].show(state.showNames && exists).set(p, name, dx, dy);
    }

    for (const name of ["A", "B", "C", "M"]) handles[name].set(state[name]);
    namesBox.checked = state.showNames;
    premiseBox.checked = state.showPremise;
    statementBox.checked = state.showStatement;

    say(Core.describe(f, state));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  for (const [box, key] of [
    [namesBox, "showNames"],
    [premiseBox, "showPremise"],
    [statementBox, "showStatement"],
  ]) {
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
