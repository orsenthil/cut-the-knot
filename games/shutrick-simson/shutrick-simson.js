"use strict";

/*
 * The page for Shutrick Simson: drawing and input only; the geometry is in
 * shutrick-simson-core.js. Five draggable points A, B, C, P, Q all sit on one
 * circle (the applet's RestrictToCircle). From P and Q the perpendicular feet
 * give two Simson lines that cross at M; the Hint draws the circle through
 * V, T, S that also carries M, the cyclic quadrilateral Shutrick found.
 */

(function () {
  const Core = ShutrickSimsonCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const perpsBox = document.getElementById("perpsBox");
  const hintBox = document.getElementById("hintBox");
  const resetBtn = document.getElementById("resetBtn");

  const ok = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  let state = Core.start();

  /* Layers in paint order: handles last, so a redraw keeps their focus. */
  const auxLayer = board.layer("aux");
  const sidesLayer = board.layer("sides");
  const perpsLayer = board.layer("perps");
  const simsonsLayer = board.layer("simsons");
  const marksLayer = board.layer("marks");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  const circumCircle = board.circle(state.circle, state.circle.r, "circum-circle", auxLayer);
  const hintCircle = board.circle(state.circle, 1, "hint-circle", auxLayer);
  const hintChords = [0, 1].map(() => board.segment(state.A, state.B, "hint-chord", auxLayer));
  const sides = [0, 1, 2].map(() => board.segment(state.A, state.B, "tri-side", sidesLayer));
  const perpP = [0, 1, 2].map(() => board.segment(state.P, state.A, "perp p", perpsLayer));
  const perpQ = [0, 1, 2].map(() => board.segment(state.Q, state.A, "perp q", perpsLayer));
  const footP = [0, 1, 2].map(() => board.point(state.A, "foot p", 4, marksLayer));
  const footQ = [0, 1, 2].map(() => board.point(state.A, "foot q", 4, marksLayer));
  const rightP = [0, 1, 2].map(() => board.rightAngle(state.A, state.B, state.C, 7, "right-mark", marksLayer));
  const rightQ = [0, 1, 2].map(() => board.rightAngle(state.A, state.B, state.C, 7, "right-mark", marksLayer));
  const simsonLines = [
    board.line(state.A, state.B, "simson p", simsonsLayer),
    board.line(state.A, state.B, "simson q", simsonsLayer),
  ];
  const mDot = board.point(state.A, "m-dot", 5, marksLayer);
  const sDot = board.point(state.A, "st-dot", 4, marksLayer);
  const tDot = board.point(state.A, "st-dot", 4, marksLayer);
  const vRing = board.circle(state.A, 11, "v-ring", marksLayer);

  const nameLabels = {
    A: board.label(state.A, "A", "glabel", -18, -9, labelsLayer),
    B: board.label(state.B, "B", "glabel", -18, 18, labelsLayer),
    C: board.label(state.C, "C", "glabel", 8, 8, labelsLayer),
    P: board.label(state.P, "P", "glabel p-label", 9, -10, labelsLayer),
    Q: board.label(state.Q, "Q", "glabel q-label", 9, -10, labelsLayer),
    M: board.label(state.A, "M", "glabel m-label", 8, -9, labelsLayer),
  };
  const footLabelsP = ["Pa", "Pb", "Pc"].map((t) => board.label(state.A, t, "glabel foot-label", 5, -7, labelsLayer));
  const footLabelsQ = ["Qa", "Qb", "Qc"].map((t) => board.label(state.A, t, "glabel foot-label", 5, 14, labelsLayer));
  const sLabel = board.label(state.A, "S", "glabel m-label", 8, -9, labelsLayer);
  const tLabel = board.label(state.A, "T", "glabel m-label", 8, -9, labelsLayer);

  /**
   * The line under the picture. An illustration has no win or loss: after the
   * first interaction the state is "done", which is the shared class the
   * player's record (assets/progress.js) reads as a finished explore.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function syncControls() {
    namesBox.checked = state.showNames;
    perpsBox.checked = state.showPerps;
    hintBox.checked = state.showHint;
  }

  function render() {
    const d = Core.compute(state);
    const { A, B, C, P, Q } = state;
    const feetP = [d.Pa, d.Pb, d.Pc];
    const feetQ = [d.Qa, d.Qb, d.Qc];
    const ends = [[B, C], [C, A], [A, B]];
    const crossing = ok(d.M);

    circumCircle.set(state.circle, state.circle.r);
    for (let i = 0; i < 3; i++) sides[i].set([A, B, C][i], [B, C, A][i]);

    /* The two Simson lines and their crossing are always drawn. */
    simsonLines[0].set(d.lineP[0], d.lineP[1]);
    simsonLines[1].set(d.lineQ[0], d.lineQ[1]);
    mDot.show(crossing);
    if (crossing) mDot.set(d.M);

    /* Perpendicular feet, optional. */
    const perps = state.showPerps;
    for (let i = 0; i < 3; i++) {
      const fp = ok(feetP[i]), fq = ok(feetQ[i]);
      perpP[i].show(perps && fp);
      perpQ[i].show(perps && fq);
      footP[i].show(perps && fp);
      footQ[i].show(perps && fq);
      rightP[i].show(perps && fp);
      rightQ[i].show(perps && fq);
      if (perps && fp) {
        perpP[i].set(P, feetP[i]);
        footP[i].set(feetP[i]);
        rightP[i].set(feetP[i], P, ends[i][0], 7);
      }
      if (perps && fq) {
        perpQ[i].set(Q, feetQ[i]);
        footQ[i].set(feetQ[i]);
        rightQ[i].set(feetQ[i], Q, ends[i][0], 7);
      }
    }

    /* Hint: the circle through V, T, S (and M), the two chords, S and T. */
    const hint = state.showHint;
    const hc = d.hintCircle;
    const hintOk = hint && hc && ok(hc) && Number.isFinite(hc.r) && hc.r > 0;
    hintCircle.show(hintOk);
    if (hintOk) hintCircle.set(hc, hc.r);
    const chordOk = hint && ok(d.S) && ok(d.T);
    hintChords[0].show(chordOk);
    hintChords[1].show(chordOk);
    if (chordOk) {
      hintChords[0].set(d.Vpt, Q);
      hintChords[1].set(d.Vpt, P);
    }
    sDot.show(chordOk);
    tDot.show(chordOk);
    vRing.show(hint && ok(d.Vpt));
    if (chordOk) { sDot.set(d.S); tDot.set(d.T); }
    if (hint && ok(d.Vpt)) vRing.set(d.Vpt, 11);

    /* Labels, optional. */
    const names = state.showNames;
    const label = (o, p, on) => { o.show(on && ok(p)); if (on && ok(p)) o.set(p); };
    label(nameLabels.A, A, names);
    label(nameLabels.B, B, names);
    label(nameLabels.C, C, names);
    label(nameLabels.P, P, names);
    label(nameLabels.Q, Q, names);
    label(nameLabels.M, d.M, names && crossing);
    for (let i = 0; i < 3; i++) {
      footLabelsP[i].show(names && perps && ok(feetP[i]));
      footLabelsQ[i].show(names && perps && ok(feetQ[i]));
      if (names && perps && ok(feetP[i])) footLabelsP[i].set(feetP[i]);
      if (names && perps && ok(feetQ[i])) footLabelsQ[i].set(feetQ[i]);
    }
    sLabel.show(names && chordOk);
    tLabel.show(names && chordOk);
    if (names && chordOk) { sLabel.set(d.S); tLabel.set(d.T); }

    /* Handles keep their nodes, so keyboard focus survives the redraw. */
    hA.set(A); hB.set(B); hC.set(C); hP.set(P); hQ.set(Q);

    say(Core.describe(state), Core.result(state));
    syncControls();
    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function movePoint(name, p) {
    const next = Core.move(state, { type: "point", name, point: p });
    if (next) state = next;
    // A refused move (a point dragged onto another) leaves state unchanged;
    // render() sets the handle back to the state's point.
    render();
  }

  const handleOptions = (name) => ({
    r: 9, step: 3, shift: 12, layer: handlesLayer,
    clamp: (p) => Core.projectOnCircle(p, state.circle),
    label: `Point ${name} on the circle. Drag it, or focus it and use the arrow keys to slide it round`,
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p) => movePoint(name, p),
  });
  const hA = board.handle("A", state.A, handleOptions("A"));
  const hB = board.handle("B", state.B, handleOptions("B"));
  const hC = board.handle("C", state.C, handleOptions("C"));
  const hP = board.handle("P", state.P, handleOptions("P"));
  const hQ = board.handle("Q", state.Q, handleOptions("Q"));

  const optionBoxes = { showNames: namesBox, showPerps: perpsBox, showHint: hintBox };
  for (const [key, box] of Object.entries(optionBoxes)) {
    box.addEventListener("change", () => {
      const next = Core.move(state, { type: "option", key, value: box.checked });
      if (next) state = next;
      render();
    });
  }

  function reset() {
    const next = Core.move(state, { type: "reset" });
    if (next) state = next;
    render();
    hP.node.focus();
  }
  resetBtn.addEventListener("click", reset);
  document.addEventListener("keydown", (e) => {
    const tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    if (e.key === "r" || e.key === "R") reset();
  });

  board.onTheme(render);
  render();
})();
