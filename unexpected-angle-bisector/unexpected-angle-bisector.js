"use strict";

/*
 * The page for Unexpected Angle Bisector: drawing and input only; the
 * mathematics is in unexpected-angle-bisector-core.js. An SVG holds two
 * tangent circles, the chord of the outer circle that touches the inner one
 * at P, and the lines TP, TA, TB. Three points can be dragged: the touching
 * point T and one point defining each circle. Toggles show the point names,
 * the statement (the two halves of angle ATB), and the proof's angle labels.
 */

(function () {
  const Core = UnexpectedAngleBisectorCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const namesBtn = document.getElementById("namesBtn");
  const statementBtn = document.getElementById("statementBtn");
  const hintBtn = document.getElementById("hintBtn");
  const checkBtn = document.getElementById("checkBtn");

  const view = board.viewBox;
  const inside = (p) => ({
    x: Geom.clamp(p.x, view.x + 8, view.x + view.width - 8),
    y: Geom.clamp(p.y, view.y + 8, view.y + view.height - 8),
  });
  const deg = (r) => (r * 180) / Math.PI;
  const fmt = (r) => (r === null || r === undefined ? "—" : deg(r).toFixed(1) + "°");

  let state = Core.start();
  let checked = false;
  let showNames = true;
  let showStatement = false;
  let showHint = false;

  const shapes = board.layer("shapes");
  const marks = board.layer("marks");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  /* The objects are made once and only their geometry changes on a redraw. */
  const bigCircle = board.circle(state.T, 1, "outer-circle", shapes);
  const smallCircle = board.circle(state.T, 1, "inner-circle", shapes);
  const tangentLine = board.line(state.T, { x: state.T.x + 10, y: state.T.y }, "tangent-line", shapes);
  const chordLine = board.line(state.T, { x: state.T.x, y: state.T.y + 10 }, "chord-line", shapes);
  const segTA = board.segment(state.T, state.T, "side-line", shapes);
  const segTB = board.segment(state.T, state.T, "side-line", shapes);
  const segTP = board.segment(state.T, state.T, "bisector-line", shapes);
  const segPQ = board.segment(state.T, state.T, "guide-line", shapes);
  const segTQ = board.segment(state.T, state.T, "guide-line", shapes);

  const arcX = board.angleArc(state.T, state.T, state.T, 24, "half-arc", marks);
  const arcY = board.angleArc(state.T, state.T, state.T, 24, "half-arc alt", marks);
  const arcZ = board.angleArc(state.T, state.T, state.T, 20, "z-arc", marks);
  const dotA = board.point(state.T, "point-dot", 4, marks);
  const dotB = board.point(state.T, "point-dot", 4, marks);
  const dotP = board.point(state.T, "point-dot p-dot", 4.5, marks);
  const dotQ = board.point(state.T, "point-dot q-dot", 4, marks);

  const labelA = board.label(state.T, "A", "glabel", 10, -8, labelsLayer);
  const labelB = board.label(state.T, "B", "glabel", 10, 16, labelsLayer);
  const labelT = board.label(state.T, "T", "glabel", -20, -8, labelsLayer);
  const labelP = board.label(state.T, "P", "glabel", 10, 16, labelsLayer);
  const labelQ = board.label(state.T, "Q", "glabel", 8, -8, labelsLayer);
  const labelX = board.label(state.T, "x", "glabel angle-label", 0, 0, labelsLayer);
  const labelY = board.label(state.T, "y", "glabel angle-label", 0, 0, labelsLayer);
  const labelZ = board.label(state.T, "z", "glabel angle-label", 0, 0, labelsLayer);

  /**
   * Shows the status line. `kind` is "done" when the bisector claim has been
   * checked at this position, or nothing while exploring; the shared record
   * reads the class.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /** Point at distance r from c along the bisector of the angle to p and q. */
  function alongBisector(c, p, q, r) {
    const ux = p.x - c.x, uy = p.y - c.y, lu = Math.hypot(ux, uy) || 1;
    const vx = q.x - c.x, vy = q.y - c.y, lv = Math.hypot(vx, vy) || 1;
    let bx = ux / lu + vx / lv, by = uy / lu + vy / lv;
    const lb = Math.hypot(bx, by) || 1;
    return { x: c.x + (bx / lb) * r, y: c.y + (by / lb) * r };
  }

  function render() {
    const m = Core.compute(state);
    const T = state.T;

    labelT.set(T);
    const named = showNames && !m.degenerate;
    const hintOn = showHint && !m.degenerate;
    const statementOn = showStatement && !m.degenerate;

    bigCircle.show(!m.degenerate);
    smallCircle.show(!m.degenerate);
    tangentLine.show(!m.degenerate);
    chordLine.show(!m.degenerate);
    segTA.show(!m.degenerate); segTB.show(!m.degenerate); segTP.show(!m.degenerate);
    dotA.show(!m.degenerate); dotB.show(!m.degenerate); dotP.show(!m.degenerate);
    labelA.show(named); labelB.show(named); labelP.show(named);
    labelQ.show(named && m.Q !== null);
    dotQ.show(m.Q !== null);
    segPQ.show(m.Q !== null); segTQ.show(m.Q !== null);
    arcX.show(statementOn || hintOn);
    arcY.show(statementOn || hintOn);
    arcZ.show(hintOn);
    labelX.show(hintOn); labelY.show(hintOn); labelZ.show(hintOn);

    if (!m.degenerate) {
      bigCircle.set(m.big.center, m.big.radius);
      smallCircle.set(m.small.center, m.small.radius);
      tangentLine.set(T, { x: T.x + 100, y: T.y });
      chordLine.set(m.A, m.B);
      segTA.set(T, m.A);
      segTB.set(T, m.B);
      segTP.set(T, m.P);
      segPQ.set(m.P, m.Q || m.P);
      segTQ.set(T, m.Q || T);
      dotA.set(m.A); dotB.set(m.B); dotP.set(m.P);
      dotQ.set(m.Q || m.P);
      labelA.set(m.A); labelB.set(m.B); labelP.set(m.P);
      labelQ.set(m.Q || m.P);
      arcX.set(T, m.A, m.P, 24);
      arcY.set(T, m.P, m.B, 24);
      arcZ.set(m.A, T, m.B, 20);
      labelX.set(alongBisector(T, m.A, m.P, 40));
      labelY.set(alongBisector(T, m.P, m.B, 40));
      labelZ.set(alongBisector(m.A, T, m.B, 34));
    }

    if (m.degenerate) {
      say("That point is level with T, so no circle through T has it. Move it up or down.", null);
    } else {
      const cl = Core.claims(state);
      if (checked && cl.bisects) {
        say(`x = ${fmt(m.angles.x)} and y = ${fmt(m.angles.y)} — TP bisects angle ATB.`, "done");
      } else if (checked) {
        say("Here TP does not halve the angle. Keep both circle points on the same side of T, so one circle sits inside the other.", null);
      } else {
        say(`x = ${fmt(m.angles.x)} and y = ${fmt(m.angles.y)}. Drag a point, then press Check the bisector.`, null);
      }
    }
    if (window.Track) window.Track.state(state);
  }

  function movePoint(name, p) {
    state = Core.withPoint(state, name, inside(p));
    checked = false;
    render();
  }

  const clampInside = (p) => inside(p);
  const describe = (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`;

  const hT = board.handle("T", state.T, {
    r: 9, step: 3, shift: 12, layer: handlesLayer, clamp: clampInside,
    label: "Touching point T. Drag, or focus and use the arrow keys to move it.",
    describe, onMove: (p) => movePoint("T", p),
  });
  const hRBp = board.handle("RBp", state.RBp, {
    r: 8.5, step: 3, shift: 12, layer: handlesLayer, clamp: clampInside,
    label: "Point on one circle. Drag, or focus and use the arrow keys to move it.",
    describe, onMove: (p) => movePoint("RBp", p),
  });
  const hRSp = board.handle("RSp", state.RSp, {
    r: 8.5, step: 3, shift: 12, layer: handlesLayer, clamp: clampInside, cls: "geom-handle p-handle",
    label: "Point on the other circle, where the chord touches it. Drag, or focus and use the arrow keys to move it.",
    describe, onMove: (p) => movePoint("RSp", p),
  });

  function newGame() {
    state = Core.start();
    checked = false;
    hT.set(state.T); hRBp.set(state.RBp); hRSp.set(state.RSp);
    render();
    hT.node.focus();
  }

  function checkClaims() {
    checked = true;
    render();
  }

  function toggle(btn, get, set) {
    return () => {
      set(!get());
      btn.setAttribute("aria-pressed", String(get()));
      render();
    };
  }

  newBtn.addEventListener("click", newGame);
  namesBtn.addEventListener("click", toggle(namesBtn, () => showNames, (v) => { showNames = v; }));
  statementBtn.addEventListener("click", toggle(statementBtn, () => showStatement, (v) => { showStatement = v; }));
  hintBtn.addEventListener("click", toggle(hintBtn, () => showHint, (v) => { showHint = v; }));
  checkBtn.addEventListener("click", checkClaims);
  document.addEventListener("keydown", (e) => {
    if (e.key === "r" || e.key === "R") newGame();
    if (e.key === "c" || e.key === "C") checkClaims();
  });

  board.onTheme(render);
  render();
})();
