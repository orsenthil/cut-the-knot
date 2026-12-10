"use strict";

/*
 * The page for Viviani in an isosceles triangle: drawing and input only;
 * the geometry is in viviani-isosceles-core.js. An SVG holds the isosceles
 * triangle ABC with a point P that slides along the base BC, the two
 * perpendiculars PS and PT to the equal sides, and — while the hint is on —
 * the construction that splits the altitude BT' into BS' and S'T'.
 */

(function () {
  const Core = VivianiIsoscelesCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const checkBtn = document.getElementById("checkBtn");
  const namesToggle = document.getElementById("namesToggle");
  const hintToggle = document.getElementById("hintToggle");

  const view = board.viewBox;
  const MARGIN = 16;
  const MIN_HALF_BASE = 18;
  const fmt = (v) => (Number.isFinite(v) ? v.toFixed(1) : "—");

  let state = Core.start();
  let checked = false;
  let showNames = true;
  let showHint = true;
  let hA = null, hB = null, hC = null, hP = null;

  const shapes = board.layer("shapes");
  const marks = board.layer("marks");
  const handlesLayer = board.layer("handles");

  /* The objects are made once and only their geometry changes on a redraw. */
  const sideAB = board.segment(state.A, state.B, "tri-side", shapes);
  const sideBC = board.segment(state.B, state.C, "tri-side", shapes);
  const sideCA = board.segment(state.C, state.A, "tri-side", shapes);
  const distPS = board.segment(state.P, state.S || state.P, "distance", marks);
  const distPT = board.segment(state.P, state.P, "distance", marks);
  const hintBS = board.segment(state.B, state.P, "hint-thick", marks);
  const hintSTp = board.segment(state.P, state.P, "hint-thick", marks);
  const hintBTp = board.segment(state.B, state.P, "hint-thin", marks);
  const hintPAp = board.segment(state.P, state.P, "hint-thin", marks);
  const dotS = board.point(state.P, "foot-dot", 4, marks);
  const dotT = board.point(state.P, "foot-dot", 4, marks);
  const dotAp = board.point(state.P, "hint-dot", 4, marks);
  const dotSp = board.point(state.P, "hint-dot", 4.5, marks);
  const dotTp = board.point(state.P, "hint-dot", 4, marks);
  const angleSAS = board.rightAngle(state.P, state.P, state.A, 11, "right-angle", marks);
  const angleSBP = board.rightAngle(state.P, state.B, state.P, 11, "right-angle", marks);
  const angleTPC = board.rightAngle(state.P, state.P, state.C, 11, "right-angle", marks);
  const angleTAP = board.rightAngle(state.P, state.A, state.P, 11, "right-angle", marks);
  const tickAB = board.segment(state.A, state.B, "eq-tick", marks);
  const tickAC = board.segment(state.A, state.C, "eq-tick", marks);
  const labelA = board.label(state.A, "A", "glabel", -7, -12, marks);
  const labelB = board.label(state.B, "B", "glabel", 12, 20, marks);
  const labelC = board.label(state.C, "C", "glabel", -24, 20, marks);
  const labelP = board.label(state.P, "P", "glabel p-label", -7, 26, marks);
  const labelS = board.label(state.P, "S", "glabel", 8, -8, marks);
  const labelT = board.label(state.P, "T", "glabel", 8, -8, marks);
  const labelAp = board.label(state.P, "A′", "glabel hint-label", -34, -8, marks);
  const labelSp = board.label(state.P, "S′", "glabel hint-label", 8, -10, marks);
  const labelTp = board.label(state.P, "T′", "glabel hint-label", 10, 18, marks);

  /**
   * Shows the status line. `kind` is "done" when the claims have been
   * checked, or nothing while the player is exploring; the shared record
   * reads the class.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function tickEnds(p, q) {
    const mid = Geom.midpoint(p, q);
    const dx = q.x - p.x, dy = q.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = (-dy / len) * 7, uy = (dx / len) * 7;
    return [
      { x: mid.x - ux, y: mid.y - uy },
      { x: mid.x + ux, y: mid.y + uy },
    ];
  }

  function render() {
    const m = Core.measurements(state);
    const A = state.A, B = state.B, Cc = state.C, P = state.P;
    const L = m.lengths;

    if (hA) hA.set(A);
    if (hB) hB.set(B);
    if (hC) hC.set(Cc);
    if (hP) hP.set(P);

    sideAB.set(A, B);
    sideBC.set(B, Cc);
    sideCA.set(Cc, A);
    distPS.set(P, m.S);
    distPT.set(P, m.T);
    dotS.set(m.S);
    dotT.set(m.T);

    const hasHint = showHint && m.Ap && m.Sp && !m.degenerate;
    hintBS.show(Boolean(hasHint));
    hintSTp.show(Boolean(hasHint));
    hintBTp.show(Boolean(hasHint));
    hintPAp.show(Boolean(hasHint));
    dotAp.show(Boolean(hasHint));
    dotSp.show(Boolean(hasHint));
    dotTp.show(Boolean(hasHint));
    if (hasHint) {
      hintBS.set(B, m.Sp);
      hintSTp.set(m.Sp, m.Tp);
      hintBTp.set(B, m.Tp);
      hintPAp.set(P, m.Ap);
      dotAp.set(m.Ap);
      dotSp.set(m.Sp);
      dotTp.set(m.Tp);
    }

    const showSAngle = m.params.SOnAB > 0.08 && m.params.SOnAB < 0.92 && L.PS > 16;
    const showTAngle = m.params.TOnAC > 0.08 && m.params.TOnAC < 0.92 && L.PT > 16;
    angleSAS.show(showSAngle);
    angleSBP.show(showSAngle);
    angleTPC.show(showTAngle);
    angleTAP.show(showTAngle);
    if (showSAngle) {
      angleSAS.set(m.S, P, A, 11);
      angleSBP.set(m.S, B, P, 11);
    }
    if (showTAngle) {
      angleTPC.set(m.T, P, Cc, 11);
      angleTAP.set(m.T, A, P, 11);
    }

    const tick1 = tickEnds(A, B);
    const tick2 = tickEnds(A, Cc);
    tickAB.set(tick1[0], tick1[1]);
    tickAC.set(tick2[0], tick2[1]);

    labelA.set(A);
    labelB.set(B, undefined, B.x > 368 ? -26 : 12, 20);
    labelC.set(Cc, undefined, Cc.x < 32 ? 8 : -24, 20);
    labelP.set(P);
    labelS.set(m.S); labelT.set(m.T);
    labelAp.set(m.Ap || P); labelSp.set(m.Sp || P); labelTp.set(m.Tp);
    labelA.show(showNames); labelB.show(showNames);
    labelC.show(showNames); labelP.show(showNames);
    labelS.show(showNames); labelT.show(showNames);
    const showHintNames = showNames && hasHint;
    labelAp.show(showHintNames);
    labelSp.show(showHintNames);
    labelTp.show(showHintNames && showHint);

    if (m.degenerate) {
      say("Move the corners apart to make a triangle.", null);
    } else if (checked) {
      say(`PS + PT = ${fmt(L.sum)} = BT′, the altitude from B to AC — wherever P sits on the base.`, "done");
    } else if (!m.isosceles) {
      say(`This triangle is not isosceles, so PS + PT can change as P moves. Now it is ${fmt(L.sum)}.`, null);
    } else if (!m.Ap) {
      say(`PS + PT = ${fmt(L.sum)}. Move P a little away from B to see the hint lines.`, null);
    } else {
      say(`PS ${fmt(L.PS)} + PT ${fmt(L.PT)} = ${fmt(L.sum)}; BT′ is ${fmt(L.BTp)}. Slide P along the base.`, null);
    }
    if (window.Track) window.Track.state(state);
  }

  function movePoint(name, p) {
    state = Core.withPoint(state, name, p);
    checked = false;
    render();
  }

  const clampNum = (v, lo, hi) => Geom.clamp(v, lo, hi);

  function clampA(p) {
    const lo = Math.max(
      state.A.x + (MARGIN - state.B.x),
      state.A.x + (MARGIN - state.C.x),
    );
    const hi = Math.min(
      state.A.x + (view.x + view.width - MARGIN - state.B.x),
      state.A.x + (view.x + view.width - MARGIN - state.C.x),
    );
    return { x: clampNum(p.x, lo, hi), y: state.A.y };
  }

  function clampB(p) {
    const lo = Math.max(view.x + MARGIN, 2 * state.A.x - (view.x + view.width - MARGIN), state.A.x + MIN_HALF_BASE);
    const hi = Math.min(view.x + view.width - MARGIN, 2 * state.A.x - (view.x + MARGIN));
    return { x: clampNum(p.x, lo, hi), y: state.B.y };
  }

  function clampC(p) {
    const lo = Math.max(view.x + MARGIN, 2 * state.A.x - (view.x + view.width - MARGIN));
    const hi = Math.min(view.x + view.width - MARGIN, 2 * state.A.x - (view.x + MARGIN), state.A.x - MIN_HALF_BASE);
    return { x: clampNum(p.x, lo, hi), y: state.C.y };
  }

  function clampP(p) {
    return Core.projectOnSegment(
      Core.footOnLine(p, state.B, state.C), state.B, state.C,
    );
  }

  const describe = (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`;

  hA = board.handle("A", state.A, {
    r: 9, step: 4, shift: 16, layer: handlesLayer, clamp: clampA,
    label: "Top corner A. Drag it sideways along its line, or focus it and use the left and right arrow keys.",
    describe,
    onMove: (p) => movePoint("A", p),
  });
  hB = board.handle("B", state.B, {
    r: 9, step: 4, shift: 16, layer: handlesLayer, clamp: clampB,
    label: "Corner B at the right end of the base. Drag it along the base, or focus it and use the arrow keys.",
    describe,
    onMove: (p) => movePoint("B", p),
  });
  hC = board.handle("C", state.C, {
    r: 9, step: 4, shift: 16, layer: handlesLayer, clamp: clampC,
    label: "Corner C at the left end of the base. Drag it along the base, or focus it and use the arrow keys.",
    describe,
    onMove: (p) => movePoint("C", p),
  });
  hP = board.handle("P", state.P, {
    r: 10, step: 3, shift: 12, cls: "geom-handle p-handle", layer: handlesLayer, clamp: clampP,
    label: "Point P on the base BC. Drag it along the base, or focus it and use the arrow keys.",
    describe: (p) => `on the base at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p) => movePoint("P", p),
  });

  function newGame() {
    state = Core.start();
    checked = false;
    render();
    if (hP) hP.node.focus();
  }

  function checkClaims() {
    const cl = Core.claims(state);
    const pass = Object.values(cl).every(Boolean);
    checked = pass;
    render();
    if (!pass) say("Move P a little away from B, then check again.", null);
  }

  newBtn.addEventListener("click", newGame);
  checkBtn.addEventListener("click", checkClaims);
  namesToggle.addEventListener("change", () => {
    showNames = namesToggle.checked;
    render();
  });
  hintToggle.addEventListener("change", () => {
    showHint = hintToggle.checked;
    render();
  });
  document.addEventListener("keydown", (e) => {
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
    if (e.key === "r" || e.key === "R") newGame();
    if (e.key === "c" || e.key === "C") checkClaims();
  });

  board.onTheme(render);
  render();
})();
