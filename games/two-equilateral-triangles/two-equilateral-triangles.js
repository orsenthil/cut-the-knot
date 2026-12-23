"use strict";

/*
 * The page for Two Equilateral Triangles: drawing and input only; the
 * geometry is in two-equilateral-triangles-core.js. One SVG holds the fixed
 * equilateral triangle ABC, the sliding point D on BC, and the second
 * equilateral triangle ADE built on AD. Checkboxes reveal the premises
 * (the two shaded triangles and their 60-degree angles), the statement
 * (the lines CE and AB with their matching angles), and the hint (the
 * point C' that D lands on when the whole figure is turned 60 degrees
 * about A, so E is really D').
 */

(function () {
  const Core = TwoEquilateralTrianglesCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const checkBtn = document.getElementById("checkBtn");
  const premisesChk = document.getElementById("premisesChk");
  const statementChk = document.getElementById("statementChk");
  const hintChk = document.getElementById("hintChk");
  const namesChk = document.getElementById("namesChk");

  let state = Core.start();
  let checked = false;

  const fills = board.layer("fills");
  const shapes = board.layer("shapes");
  const lines = board.layer("lines");
  const marks = board.layer("marks");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  /* The objects are made once and only their geometry changes on a redraw,
     so the handle keeps keyboard focus while D is dragged. */
  const fillABC = board.polygon([state.A, state.B, state.C], "fill-abc", fills);
  const fillADE = board.polygon([state.A, state.D, state.E], "fill-ade", fills);
  const sideAB = board.segment(state.A, state.B, "tri-side", shapes);
  const sideBC = board.segment(state.B, state.C, "tri-side base-side", shapes);
  const sideCA = board.segment(state.C, state.A, "tri-side", shapes);
  const sideAD = board.segment(state.A, state.D, "tri2-side", shapes);
  const sideDE = board.segment(state.D, state.E, "tri2-side", shapes);
  const sideEA = board.segment(state.E, state.A, "tri2-side", shapes);

  const ceLine = board.line(state.C, state.E, "ce-line", lines);
  const abLine = board.line(state.A, state.B, "ab-line", lines);
  const hintACp = board.segment(state.A, state.Cp, "hint-seg", lines);
  const hintCCp = board.segment(state.C, state.Cp, "hint-seg", lines);

  const dotA = board.point(state.A, "dot", 4.5, marks);
  const dotB = board.point(state.B, "dot", 4.5, marks);
  const dotC = board.point(state.C, "dot", 4.5, marks);
  const dotE = board.point(state.E, "dot e-dot", 4.5, marks);
  const dotCp = board.point(state.Cp, "dot hint-dot", 4.5, marks);

  const premiseArcs = [
    board.angleArc(state.A, state.B, state.C, 26, "premise-arc", marks),
    board.angleArc(state.B, state.A, state.C, 26, "premise-arc", marks),
    board.angleArc(state.C, state.B, state.A, 26, "premise-arc", marks),
    board.angleArc(state.A, state.D, state.E, 40, "premise-arc tri2-arc", marks),
    board.angleArc(state.D, state.A, state.E, 26, "premise-arc tri2-arc", marks),
    board.angleArc(state.E, state.D, state.A, 26, "premise-arc tri2-arc", marks),
  ];
  const stmtArcA = board.angleArc(state.A, state.B, state.C, 32, "stmt-arc", marks);
  const stmtArcC = board.angleArc(state.C, state.A, state.E, 32, "stmt-arc", marks);
  const hintArc = board.angleArc(state.A, state.C, state.Cp, 54, "hint-arc", marks);

  const labelA = board.label(state.A, "A", "glabel", -20, -10, labelsLayer);
  const labelB = board.label(state.B, "B", "glabel", -20, 28, labelsLayer);
  const labelC = board.label(state.C, "C", "glabel", 10, 28, labelsLayer);
  const labelD = board.label(state.D, "D", "glabel d-label", -7, 30, labelsLayer);
  const labelE = board.label(state.E, "E", "glabel e-label", 12, -8, labelsLayer);
  const labelCp = board.label(state.Cp, "C′", "glabel hint-label", -34, -12, labelsLayer);

  /**
   * Shows the status line. `kind` is "done" once the claim has been checked
   * for the current position, or nothing while exploring; the shared record
   * reads the class.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const m = Core.measurements(state);
    const showPremises = premisesChk.checked;
    const showStatement = statementChk.checked;
    const showHint = hintChk.checked;
    const showNames = namesChk.checked;

    fillABC.set([state.A, state.B, state.C]);
    fillADE.set([state.A, state.D, state.E]);
    fillABC.show(showPremises);
    fillADE.show(showPremises);

    sideAB.set(state.A, state.B);
    sideBC.set(state.B, state.C);
    sideCA.set(state.C, state.A);
    sideAD.set(state.A, state.D);
    sideDE.set(state.D, state.E);
    sideEA.set(state.E, state.A);

    ceLine.set(state.C, state.E);
    ceLine.show(!m.degenerateCE);
    abLine.set(state.A, state.B);
    abLine.show(showStatement);
    hintACp.set(state.A, state.Cp);
    hintCCp.set(state.C, state.Cp);
    hintACp.show(showHint);
    hintCCp.show(showHint);

    dotA.set(state.A);
    dotB.set(state.B);
    dotC.set(state.C);
    dotE.set(state.E);
    dotCp.set(state.Cp);
    dotCp.show(showHint);

    premiseArcs[0].set(state.A, state.B, state.C, 26);
    premiseArcs[1].set(state.B, state.A, state.C, 26);
    premiseArcs[2].set(state.C, state.B, state.A, 26);
    premiseArcs[3].set(state.A, state.D, state.E, 40);
    premiseArcs[4].set(state.D, state.A, state.E, 26);
    premiseArcs[5].set(state.E, state.D, state.A, 26);
    for (const arc of premiseArcs) arc.show(showPremises);

    stmtArcA.set(state.A, state.B, state.C, 32);
    stmtArcC.set(state.C, state.A, state.E, 32);
    stmtArcA.show(showStatement);
    stmtArcC.show(showStatement && !m.degenerateCE);
    hintArc.set(state.A, state.C, state.Cp, 54);
    hintArc.show(showHint);

    labelA.set(state.A);
    labelB.set(state.B);
    labelC.set(state.C, showHint ? "C (B′)" : "C");
    labelD.set(state.D, "D", state.t < 0.06 ? 16 : -7, 30);
    labelE.set(state.E, showHint ? "E (D′)" : "E",
      state.E.x > 360 ? -60 : showHint ? 14 : 12, -8);
    labelCp.set(state.Cp);
    labelA.show(showNames);
    labelB.show(showNames);
    labelC.show(showNames);
    labelD.show(showNames);
    labelE.show(showNames);
    labelCp.show(showNames && showHint);

    const pct = Math.round(state.t * 100);
    if (m.degenerateCE) {
      say("D is at B, so E sits on top of C and there is no line CE yet. Drag D along BC.", null);
    } else if (checked) {
      say("Checked: CE is parallel to AB. The 60° angle at C matches the 60° angle at A.", "done");
    } else if (showStatement) {
      say("The marked angle at C equals the 60° angle at A, so the dashed lines CE and AB are parallel.", null);
    } else {
      say(`D is ${pct}% of the way from B to C. Drag D along BC, or tick “statement” to compare CE with AB.`, null);
    }
    if (window.Track) window.Track.state(state);
  }

  const handleD = board.handle("D", state.D, {
    r: 10, step: 4, shift: 20, layer: handlesLayer,
    label: "Point D on BC. Drag it along BC, or focus it and use the arrow keys to move it.",
    describe: (p) => `${Math.round(((p.x - state.B.x) / (state.C.x - state.B.x)) * 100)} percent of the way from B to C`,
    clamp: (p) => Core.projectOnSegment(p, state.B, state.C),
    onMove: (p) => {
      state = Core.withPoint(state, p);
      checked = false;
      render();
    },
  });

  function resetPicture() {
    state = Core.start();
    checked = false;
    handleD.set(state.D);
    render();
    handleD.node.focus();
  }

  function checkClaim() {
    const cl = Core.claims(state);
    checked = Boolean(cl.ceParallelAB && cl.angleACE60 && cl.adeEquilateral);
    render();
    if (!checked) {
      say("There is no line CE to check here — move D away from B first.", null);
    }
  }

  newBtn.addEventListener("click", resetPicture);
  checkBtn.addEventListener("click", checkClaim);
  for (const chk of [premisesChk, statementChk, hintChk, namesChk]) {
    chk.addEventListener("change", render);
  }

  board.onTheme(render);
  render();
})();
