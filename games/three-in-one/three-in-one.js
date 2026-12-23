"use strict";

/*
 * The page for Three in One: drawing and input only; the geometry is in
 * three-in-one-core.js. An SVG holds the triangle ABC, the point K, the three
 * cevians and their feet D, E, F. The radio buttons pick the applet's Plain,
 * Proof #1 (the parallel through A) and Proof #2 (the parallel through C)
 * diagrams. Four handles are draggable and movable with the arrow keys.
 */

(function () {
  const Core = ThreeInOneCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const proofInputs = Array.from(document.querySelectorAll('input[name="proof"]'));

  const view = board.viewBox;
  const inside = (p) => ({
    x: Geom.clamp(p.x, view.x + 8, view.x + view.width - 8),
    y: Geom.clamp(p.y, view.y + 8, view.y + view.height - 8),
  });
  const fmt = (v) => (Number.isFinite(v) ? v.toFixed(3) : "–");

  let state = Core.start({ width: view.width, height: view.height });
  let mode = 0; // the applet's Proof: 0 plain, 1 the parallel through A, 2 the parallel through C

  const shapes = board.layer("shapes");
  const cevians = board.layer("cevians");
  const proof = board.layer("proof");
  const marks = board.layer("marks");
  const handlesLayer = board.layer("handles");

  /* Everything is made once; a redraw only calls .set(...) / .show(...). */
  const sides = [
    board.segment(state.A, state.B, "tri-side", shapes),
    board.segment(state.B, state.C, "tri-side", shapes),
    board.segment(state.C, state.A, "tri-side", shapes),
  ];
  const cevianLines = [
    board.segment(state.A, state.A, "cevian", cevians),
    board.segment(state.B, state.B, "cevian", cevians),
    board.segment(state.C, state.C, "cevian", cevians),
  ];
  const footDots = [
    board.point(state.A, "foot-dot", 3.5, marks),
    board.point(state.A, "foot-dot", 3.5, marks),
    board.point(state.A, "foot-dot", 3.5, marks),
  ];
  const footLabels = ["D", "E", "F"].map((t) => board.label(state.A, t, "glabel small", 6, -8, marks));

  // Proof #1: the parallel GH through A, and the blue segments that carry the ratios.
  const proof1Segs = [
    board.line(state.A, state.B, "aux-line", proof),   // A-P : the parallel to BC
    board.segment(state.A, state.A, "aux-line", proof), // A-G
    board.segment(state.A, state.A, "aux-line", proof), // A-H
    board.segment(state.A, state.A, "proof-line", proof), // G-H
    board.segment(state.A, state.A, "proof-line", proof), // H-F
    board.segment(state.A, state.A, "proof-line", proof), // E-G
  ];
  const proof1Labels = ["G", "H"].map((t) => board.label(state.A, t, "glabel", 6, -8, marks));

  // Proof #2: D-D' along AK and the parallel D'-C.
  const proof2Segs = [
    board.segment(state.A, state.A, "aux-line", proof),   // D-D'
    board.segment(state.A, state.A, "proof-line", proof), // D'-C
  ];
  const proof2Label = board.label(state.A, "D′", "glabel", 6, -8, marks);

  const labelSpec = [["A", -16, -8], ["B", 10, -8], ["C", -16, 18], ["K", 10, -8]];
  const labels = labelSpec.map(([t, dx, dy]) => board.label(state.A, t, "glabel", dx, dy, marks));

  /**
   * Shows the status line. `kind` is "done" once a proof picture is shown:
   * an illustration has no winner or loser, and progress.js reads the class.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function ratioText() {
    const r = Core.ratios(state);
    if (!r.finite) return "The lines are parallel here: move a dot so the cevians cross the sides.";
    return `Ceva's product = ${fmt(r.ceva)}; AK/KD = ${fmt(r.vanObelLeft)} = ` +
      `AE/EC + AF/FB = ${fmt(r.vanObelRight)}.`;
  }

  function render() {
    const p = Core.feet(state);
    const q1 = Core.proof1(state);
    const q2 = Core.proof2(state);
    for (const name of Object.keys(handles)) handles[name].set(state[name]);

    sides[0].set(state.A, state.B);
    sides[1].set(state.B, state.C);
    sides[2].set(state.C, state.A);

    const feet = [p.D, p.E, p.F];
    const from = [state.A, state.B, state.C];
    cevianLines.forEach((seg, i) => {
      seg.show(Boolean(feet[i]));
      if (feet[i]) seg.set(from[i], feet[i]);
    });
    feet.forEach((foot, i) => {
      footDots[i].show(Boolean(foot));
      footLabels[i].show(Boolean(foot));
      if (foot) {
        footDots[i].set(foot);
        footLabels[i].set(foot);
      }
    });

    const show1 = mode === 1 && q1.G && q1.H;
    proof1Segs.forEach((seg) => seg.show(Boolean(show1)));
    if (show1) {
      proof1Segs[0].set(state.A, q1.P);
      proof1Segs[1].set(state.A, q1.G);
      proof1Segs[2].set(state.A, q1.H);
      proof1Segs[3].set(q1.G, q1.H);
      proof1Segs[4].set(q1.H, p.F || q1.H);
      proof1Segs[5].set(p.E || q1.G, q1.G);
    }
    proof1Labels[0].show(Boolean(show1));
    proof1Labels[1].show(Boolean(show1));
    if (show1) {
      proof1Labels[0].set(q1.G);
      proof1Labels[1].set(q1.H);
    }

    const show2 = mode === 2 && Boolean(q2.Dp);
    proof2Segs.forEach((seg) => seg.show(show2));
    proof2Label.show(show2);
    if (show2) {
      proof2Segs[0].set(p.D || q2.Dp, q2.Dp);
      proof2Segs[1].set(q2.Dp, state.C);
      proof2Label.set(q2.Dp);
    }

    const at = [state.A, state.B, state.C, state.K];
    labels.forEach((label, i) => label.set(at[i]));

    if (mode === 1 && show1) {
      say("Proof #1: GH runs through A parallel to BC, so AF/FB = AH/BC and " +
        "CE/EA = BC/AG. Multiplying with BD/DC = AG/AH gives 1.", "done");
    } else if (mode === 2 && show2) {
      say("Proof #2: CD′ is parallel to BK, so AE/EC = AK/KD′. Adding AF/FB " +
        "gives van Obel: AK/KD = AE/EC + AF/FB.", "done");
    } else if (mode !== 0 && (!show1 && mode === 1 || !show2 && mode === 2)) {
      say("The lines are parallel here: move a dot so the proof's points appear.");
    } else {
      say(ratioText());
    }

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function move(name, point) {
    state = Core.movePoint(state, name, point);
    render();
  }

  const dragOpts = (name, text) => ({
    r: 9, step: 3, shift: 12, layer: handlesLayer,
    clamp: inside,
    label: text + ". Drag, or focus and use the arrow keys.",
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p, n) => move(n, p),
  });

  const handles = {
    A: board.handle("A", state.A, dragOpts("A", "Corner A")),
    B: board.handle("B", state.B, dragOpts("B", "Corner B")),
    C: board.handle("C", state.C, dragOpts("C", "Corner C")),
    K: board.handle("K", state.K, { ...dragOpts("K", "Ceva point K"), cls: "geom-handle ceva-handle" }),
  };

  function reset() {
    state = Core.start({ width: view.width, height: view.height });
    render();
  }

  newBtn.addEventListener("click", reset);
  proofInputs.forEach((input) => input.addEventListener("change", () => {
    if (!input.checked) return;
    mode = Number(input.value);
    render();
  }));

  render();
})();
