"use strict";

/*
 * The page for Unexpected Median: drawing and input only; the mathematics
 * is in unexpected-median-core.js. An SVG holds the two tangent circles,
 * the diameter AB, the chord AP meeting the big circle again at C, and
 * the lines BD and OD meeting at D. A and P are draggable handles.
 * Checkboxes toggle the names, the equal-length ticks on BC and CD, the
 * premise ticks along AB, and the hint (segment EP with two right-angle
 * marks), as the picture's own options do.
 */

(function () {
  const Core = UnexpectedMedianCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const checkBtn = document.getElementById("checkBtn");
  const namesChk = document.getElementById("namesChk");
  const statementChk = document.getElementById("statementChk");
  const premiseChk = document.getElementById("premiseChk");
  const hintChk = document.getElementById("hintChk");

  const view = board.viewBox;
  const inside = (p) => ({
    x: Geom.clamp(p.x, view.x + 10, view.x + view.width - 10),
    y: Geom.clamp(p.y, view.y + 10, view.y + view.height - 10),
  });
  const fmt = (v) => (Number.isFinite(v) ? v.toFixed(1) : "—");

  let state = Core.start();
  let checked = false;

  const shapes = board.layer("shapes");
  const marks = board.layer("marks");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  /* Every object is made once; a redraw only moves it, so focus survives. */
  const bigCircle = board.circle(state.A, 1, "big-circle", shapes);
  const smallCircle = board.circle(state.A, 1, "small-circle", shapes);
  const tangent = board.line(state.A, { x: state.A.x - 200, y: state.A.y }, "tangent", shapes);
  const segAB = board.segment(state.A, state.A, "diameter", shapes);
  const segBD = board.segment(state.A, state.A, "bd-line", shapes);
  const segOD = board.segment(state.A, state.A, "od-line", shapes);
  const chord = board.line(state.A, state.P, "chord", shapes);
  const segEP = board.segment(state.A, state.P, "hint-line", marks);
  const rightAtC = board.rightAngle(state.A, state.A, state.A, 16, "hint-mark", marks);
  const rightAtP = board.rightAngle(state.P, state.A, state.A, 16, "hint-mark", marks);

  const dotB = board.point(state.A, "dot", 5, marks);
  const dotC = board.point(state.A, "dot", 5, marks);
  const dotD = board.point(state.A, "dot", 5, marks);
  const dotE = board.point(state.A, "dot", 5, marks);
  const dotO = board.point(state.A, "centre-dot", 5, marks);
  const dotQ = board.point(state.A, "centre-dot", 5, marks);

  function makeTicks(count, cls) {
    const ticks = [];
    for (let i = 0; i < count; i++) ticks.push(board.segment(state.A, state.A, cls, marks));
    return ticks;
  }
  const statementTicksBC = makeTicks(3, "tick tick-statement");
  const statementTicksCD = makeTicks(3, "tick tick-statement");
  const premiseTicksBE = makeTicks(2, "tick tick-premise");
  const premiseTicksEQ = makeTicks(2, "tick tick-premise");
  const premiseTicksQA = makeTicks(2, "tick tick-premise");

  function setTicks(ticks, p, q, on) {
    for (const t of ticks) t.show(on);
    if (!on || !p || !q) return;
    const dx = q.x - p.x, dy = q.y - p.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-9) return;
    const ux = dx / len, uy = dy / len;
    const cx = (p.x + q.x) / 2, cy = (p.y + q.y) / 2;
    ticks.forEach((t, i) => {
      const off = (i - (ticks.length - 1) / 2) * 5;
      const mx = cx + ux * off, my = cy + uy * off;
      t.set({ x: mx - uy * 5, y: my + ux * 5 }, { x: mx + uy * 5, y: my - ux * 5 });
    });
  }

  const labels = {
    A: board.label(state.A, "A", "glabel", 12, -8, labelsLayer),
    B: board.label(state.A, "B", "glabel", -20, 22, labelsLayer),
    C: board.label(state.A, "C", "glabel", -22, -8, labelsLayer),
    D: board.label(state.A, "D", "glabel", 10, -10, labelsLayer),
    P: board.label(state.P, "P", "glabel", 12, -8, labelsLayer),
    E: board.label(state.A, "E", "glabel", -8, 24, labelsLayer),
    O: board.label(state.A, "O", "glabel", -8, 24, labelsLayer),
  };

  /**
   * Shows the status line. `kind` is "done" when a checked claim passes,
   * or nothing while the player is exploring; the shared record reads
   * the class.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const m = Core.compute(state);
    const showNames = namesChk.checked;
    const showStatement = statementChk.checked;
    const showPremise = premiseChk.checked;
    const showHint = hintChk.checked;
    const showE = showPremise || showHint;

    bigCircle.show(Boolean(m.O));
    smallCircle.show(Boolean(m.Q));
    if (m.O) bigCircle.set(m.O, m.bigRadius);
    if (m.Q) smallCircle.set(m.Q, m.smallRadius);
    tangent.set(m.A, { x: m.A.x - 200, y: m.A.y });

    segAB.show(Boolean(m.B));
    if (m.B) segAB.set(m.A, m.B);
    segBD.show(Boolean(m.B && m.D));
    if (m.B && m.D) segBD.set(m.B, m.D);
    segOD.show(Boolean(m.O && m.D));
    if (m.O && m.D) segOD.set(m.O, m.D);
    chord.show(!m.coincident);
    if (!m.coincident) chord.set(m.A, m.P);

    segEP.show(Boolean(showHint && m.E));
    if (m.E) segEP.set(m.E, m.P);
    rightAtC.show(Boolean(showHint && m.C));
    if (m.C) rightAtC.set(m.C, m.A, m.B, 16);
    rightAtP.show(Boolean(showHint && m.E && !m.coincident));
    if (m.E) rightAtP.set(m.P, m.A, m.E, 16);

    dotB.show(Boolean(m.B));
    dotC.show(Boolean(m.C));
    dotD.show(Boolean(m.D));
    dotE.show(Boolean(showE && m.E));
    dotO.show(Boolean(!showE && m.O));
    dotQ.show(Boolean(showPremise && m.Q));
    if (m.B) dotB.set(m.B);
    if (m.C) dotC.set(m.C);
    if (m.D) dotD.set(m.D);
    if (m.E) dotE.set(m.E);
    if (m.O) dotO.set(m.O);
    if (m.Q) dotQ.set(m.Q);

    setTicks(statementTicksBC, m.B, m.C, showStatement && Boolean(m.B && m.C));
    setTicks(statementTicksCD, m.C, m.D, showStatement && Boolean(m.C && m.D));
    setTicks(premiseTicksBE, m.B, m.E, showPremise && Boolean(m.B && m.E));
    setTicks(premiseTicksEQ, m.E, m.Q, showPremise && Boolean(m.E && m.Q));
    setTicks(premiseTicksQA, m.Q, m.A, showPremise && Boolean(m.Q));

    labels.A.show(showNames);
    labels.B.show(showNames && Boolean(m.B));
    labels.C.show(showNames && Boolean(m.C));
    labels.D.show(showNames && Boolean(m.D));
    labels.P.show(showNames);
    labels.E.show(showNames && showE && Boolean(m.E));
    labels.O.show(showNames && !showE && Boolean(m.O));
    labels.A.set(m.A);
    labels.P.set(m.P);
    if (m.B) labels.B.set(m.B);
    if (m.C) labels.C.set(m.C);
    if (m.D) labels.D.set(m.D);
    if (m.E) labels.E.set(m.E);
    if (m.O) labels.O.set(m.O);

    if (m.coincident) {
      say("A and P are together. Drag them apart.", null);
    } else if (m.vertical) {
      say("P is straight above or below A, so no finite small circle fits. Drag P sideways.", null);
    } else if (m.onDiameter) {
      say("P is on the line AB, so C lands on B and D is not defined. Drag P off that line.", null);
    } else if (!m.D) {
      say("Lines BC and OP do not meet here. Drag P to another spot.", null);
    } else if (checked && m.lengths.BC !== null && m.lengths.CD !== null &&
               Math.abs(m.lengths.BC - m.lengths.CD) <= 1e-7 * Math.max(1, m.lengths.BC)) {
      say(`BC and CD are both ${fmt(m.lengths.BC)} long here.`, "done");
    } else if (checked) {
      say(`Here BC is ${fmt(m.lengths.BC)} long and CD is ${fmt(m.lengths.CD)} long, so they are not equal. ` +
          "Move P to the same side of A as B, inside the big circle, and check again.", null);
    } else if (m.dx > 0) {
      say(`BC is ${fmt(m.lengths.BC)} long and CD is ${fmt(m.lengths.CD)} long. ` +
          "P is on the other side of A from B, so the equal-length claim does not apply here — " +
          "drag P across to B's side, or press Check the claim.", null);
    } else {
      say(`BC is ${fmt(m.lengths.BC)} long and CD is ${fmt(m.lengths.CD)} long. ` +
          "Drag A or P, or press Check the claim.", null);
    }
    if (window.Track) window.Track.state(state);
  }

  function moveHandle(name, p) {
    state = Core.withPoint(state, name, inside(p));
    checked = false;
    render();
  }

  const hA = board.handle("A", state.A, {
    r: 9, step: 3, shift: 12, layer: handlesLayer, clamp: inside,
    label: "Point A, where the two circles touch. Drag, or focus and use the arrow keys to move it.",
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p) => moveHandle("A", p),
  });
  const hP = board.handle("P", state.P, {
    r: 9, step: 3, shift: 12, layer: handlesLayer, clamp: inside,
    label: "Point P on the small circle. Drag, or focus and use the arrow keys to move it.",
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p) => moveHandle("P", p),
  });

  function newGame() {
    state = Core.start();
    checked = false;
    hA.set(state.A);
    hP.set(state.P);
    render();
    hA.node.focus();
  }

  function checkClaim() {
    checked = true;
    render();
  }

  newBtn.addEventListener("click", newGame);
  checkBtn.addEventListener("click", checkClaim);
  for (const chk of [namesChk, statementChk, premiseChk, hintChk]) {
    chk.addEventListener("change", render);
  }

  board.onTheme(render);
  render();
})();
