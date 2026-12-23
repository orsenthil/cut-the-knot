"use strict";

/*
 * The page for Two To Three: drawing and input only; the mathematics is in
 * two-to-three-core.js. An SVG holds triangle ABC with draggable corners
 * A, B and C and a fourth draggable point P that slides along AC. The two
 * medians AK and CL (K midpoint of BC, L midpoint of AB), the parallels
 * through P to those medians meeting BC at E and AB at F, and the segment
 * EF that they trisect are redrawn on every move. Three toggles mirror the
 * applet's checkboxes: names, statement (the three equal pieces of EF) and
 * hint (the full medians, their crossing O, and Q and R where the parallels
 * cross the medians again).
 */

(function () {
  const Core = TwoToThreeCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const checkBtn = document.getElementById("checkBtn");
  const namesChk = document.getElementById("namesChk");
  const statementChk = document.getElementById("statementChk");
  const hintChk = document.getElementById("hintChk");

  const view = board.viewBox;
  const inside = (p) => ({
    x: Geom.clamp(p.x, view.x + 10, view.x + view.width - 10),
    y: Geom.clamp(p.y, view.y + 10, view.y + view.height - 10),
  });
  const fmt = (v) => (Number.isFinite(v) ? v.toFixed(2) : "—");

  let state = Core.start({});
  let checked = false;

  const shapes = board.layer("shapes");
  const marks = board.layer("marks");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  /* The objects are made once and only their geometry changes on a redraw. */
  const sides = [
    board.segment(state.A, state.B, "tri-side", shapes),
    board.segment(state.B, state.C, "tri-side", shapes),
    board.segment(state.C, state.A, "tri-side", shapes),
  ];
  const medianAK = board.segment(state.A, state.B, "median", shapes);
  const medianCL = board.segment(state.C, state.B, "median", shapes);
  const parallelPE = board.segment(state.P, state.B, "parallel", shapes);
  const parallelPF = board.segment(state.P, state.B, "parallel", shapes);
  const efSeg = board.segment(state.A, state.B, "ef", shapes);
  const thirdPieces = [
    board.segment(state.A, state.B, "third-piece", marks),
    board.segment(state.A, state.B, "third-piece", marks),
    board.segment(state.A, state.B, "third-piece", marks),
  ];
  const thirdTicks = [
    board.segment(state.A, state.B, "third-tick", marks),
    board.segment(state.A, state.B, "third-tick", marks),
    board.segment(state.A, state.B, "third-tick", marks),
  ];
  const hintOK = board.segment(state.A, state.B, "hint-dash", shapes);
  const hintMK = board.segment(state.A, state.B, "hint-dash", shapes);

  const dots = {
    K: board.point(state.B, "mid-dot", 4, marks),
    L: board.point(state.B, "mid-dot", 4, marks),
    E: board.point(state.B, "side-dot", 5, marks),
    F: board.point(state.B, "side-dot", 5, marks),
    M: board.point(state.B, "divider-dot", 5.5, marks),
    N: board.point(state.B, "divider-dot", 5.5, marks),
    O: board.point(state.B, "hint-dot", 5, marks),
    Q: board.point(state.B, "hint-dot", 4.5, marks),
    R: board.point(state.B, "hint-dot", 4.5, marks),
  };

  const labelDefs = [
    ["A", -18, 24], ["B", 10, -10], ["C", 12, 24], ["P", -8, 26],
    ["K", 10, -10], ["L", -20, -8], ["E", 12, 14], ["F", -22, -8],
    ["M", -20, -10], ["N", 12, -10], ["O", 10, -12], ["Q", -16, 24], ["R", 12, 18],
  ];
  const labels = {};
  for (const [name, dx, dy] of labelDefs) {
    labels[name] = board.label(state.A, name, "glabel", dx, dy, labelsLayer);
  }

  /**
   * Shows a line under the game. `kind` is "done" when the trisection has
   * been checked for the current position, or nothing while exploring; the
   * shared record reads the class.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function setTick(obj, p, q) {
    const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
    const dx = q.x - p.x, dy = q.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * 8, ny = (dx / len) * 8;
    obj.set({ x: mx + nx, y: my + ny }, { x: mx - nx, y: my - ny });
  }

  function render() {
    const m = Core.measurements(state);
    const { A, B, Cc } = { A: state.A, B: state.B, Cc: state.C };
    const Cpt = state.C;

    if (hA) hA.set(A);
    if (hB) hB.set(B);
    if (hC) hC.set(Cpt);
    if (hP) hP.set(state.P);

    sides[0].set(A, B);
    sides[1].set(B, Cpt);
    sides[2].set(Cpt, A);

    const hint = state.showHint;
    const akEnd = hint ? m.K : (m.M || m.N);
    const clEnd = hint ? m.L : (m.N || m.M);
    medianAK.show(Boolean(akEnd));
    if (akEnd) medianAK.set(A, akEnd);
    medianCL.show(Boolean(clEnd));
    if (clEnd) medianCL.set(Cpt, clEnd);

    parallelPE.show(Boolean(m.E));
    if (m.E) parallelPE.set(state.P, m.E);
    parallelPF.show(Boolean(m.F));
    if (m.F) parallelPF.set(state.P, m.F);
    efSeg.show(Boolean(m.E && m.F));
    if (m.E && m.F) efSeg.set(m.F, m.E);

    const pieces = [
      [m.F, m.M], [m.M, m.N], [m.N, m.E],
    ];
    for (let i = 0; i < 3; i++) {
      const on = state.showStatement && pieces[i][0] && pieces[i][1];
      thirdPieces[i].show(Boolean(on));
      thirdTicks[i].show(Boolean(on));
      if (on) {
        thirdPieces[i].set(pieces[i][0], pieces[i][1]);
        setTick(thirdTicks[i], pieces[i][0], pieces[i][1]);
      }
    }

    hintOK.show(Boolean(hint && m.O && m.K));
    if (hint && m.O && m.K) hintOK.set(m.O, m.K);
    hintMK.show(Boolean(hint && m.M && m.K));
    if (hint && m.M && m.K) hintMK.set(m.M, m.K);

    const dotPoints = {
      K: m.K, L: m.L, E: m.E, F: m.F, M: m.M, N: m.N,
      O: hint ? m.O : null, Q: hint ? m.Q : null, R: hint ? m.R : null,
    };
    for (const name of Object.keys(dots)) {
      const p = dotPoints[name];
      dots[name].show(Boolean(p));
      if (p) dots[name].set(p);
    }

    const labelPoints = {
      A, B, C: Cpt, P: state.P,
      K: m.K, L: m.L, E: m.E, F: m.F, M: m.M, N: m.N,
      O: hint ? m.O : null, Q: hint ? m.Q : null, R: hint ? m.R : null,
    };
    for (const name of Object.keys(labels)) {
      const p = labelPoints[name];
      labels[name].show(state.showNames && Boolean(p));
      if (p) labels[name].set(p);
    }

    if (m.degenerate || !m.E || !m.F) {
      say("Move the corners apart to make a real triangle.", null);
    } else if (Math.abs(state.coef - 1) < 1e-9) {
      say("P is at A, so EF is the median AK itself and there is no M to trisect it. Slide P along AC, between A and C.", null);
    } else if (Math.abs(state.coef) < 1e-9) {
      say("P is at C, so EF is the median CL itself and there is no N to trisect it. Slide P along AC, between A and C.", null);
    } else if (checked) {
      say(`FM = ${fmt(m.lengths.FM)}, MN = ${fmt(m.lengths.MN)} and NE = ${fmt(m.lengths.NE)}: each is EF/3 (${fmt(m.lengths.EF / 3)}). The medians trisect EF.`, "done");
    } else {
      say(`EF = ${fmt(m.lengths.EF)} long, so each third is ${fmt(m.lengths.EF / 3)}. FM = ${fmt(m.lengths.FM)}, MN = ${fmt(m.lengths.MN)}, NE = ${fmt(m.lengths.NE)}. Drag P along AC, or press "Check the thirds".`, null);
    }
    if (window.Track) window.Track.state(state);
  }

  function movePoint(name, p) {
    state = Core.withPoint(state, name, inside(p));
    checked = false;
    render();
  }

  let hA, hB, hC, hP;
  hA = board.handle("A", state.A, {
    r: 9, step: 3, shift: 12, layer: handlesLayer, clamp: inside,
    label: "Corner A. Drag, or focus and use the arrow keys to move it.",
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p) => movePoint("A", p),
  });
  hB = board.handle("B", state.B, {
    r: 9, step: 3, shift: 12, layer: handlesLayer, clamp: inside,
    label: "Corner B. Drag, or focus and use the arrow keys to move it.",
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p) => movePoint("B", p),
  });
  hC = board.handle("C", state.C, {
    r: 9, step: 3, shift: 12, layer: handlesLayer, clamp: inside,
    label: "Corner C. Drag, or focus and use the arrow keys to move it.",
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p) => movePoint("C", p),
  });
  hP = board.handle("P", state.P, {
    r: 8, step: 3, shift: 12, cls: "geom-handle p-handle", layer: handlesLayer,
    label: "Point P on side AC. Drag it along AC, or focus it and use the arrow keys to slide it along AC.",
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    clamp: (p) => Core.clampToSegment(p, state.A, state.C),
    onMove: (p) => movePoint("P", p),
  });

  function syncToggles() {
    namesChk.checked = state.showNames;
    statementChk.checked = state.showStatement;
    hintChk.checked = state.showHint;
  }

  function newGame() {
    state = Core.start({});
    checked = false;
    syncToggles();
    render();
    hA.node.focus();
  }

  function checkClaims() {
    const cl = Core.claims(state);
    if (cl.trisection && cl.pointsOnSides && cl.dividersBetween) {
      checked = true;
      state = Core.withOptions(state, { showStatement: true });
      syncToggles();
    } else {
      checked = false;
    }
    render();
    if (!checked) {
      say("Those thirds are not all equal yet. Keep P between A and C (not at a corner) and the corners apart, then check again.", null);
    }
  }

  newBtn.addEventListener("click", newGame);
  checkBtn.addEventListener("click", checkClaims);
  const onToggle = () => {
    state = Core.withOptions(state, {
      showNames: namesChk.checked,
      showStatement: statementChk.checked,
      showHint: hintChk.checked,
    });
    render();
  };
  namesChk.addEventListener("change", onToggle);
  statementChk.addEventListener("change", onToggle);
  hintChk.addEventListener("change", onToggle);
  document.addEventListener("keydown", (e) => {
    if (e.target && e.target.closest && e.target.closest("input, textarea, select")) return;
    if (e.key === "r" || e.key === "R") newGame();
    if (e.key === "c" || e.key === "C") checkClaims();
  });

  board.onTheme(render);
  syncToggles();
  render();
})();
