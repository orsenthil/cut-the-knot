"use strict";

/*
 * The page for Viviani's theorem (proof without words): drawing and input
 * only; the geometry is in viviani-pww-core.js. P is a focusable handle
 * that can be dragged anywhere on the board. The three perpendiculars to
 * the sides and the lines through P parallel to the sides are always
 * drawn; the hint adds the vertical through L stacking VL + LT + TS up
 * the altitude, and the statement colours the three equal-length pairs.
 * Every shape is made once and redrawn in place, so focus stays on P.
 */

(function () {
  const Core = VivianiPwwCore;
  const Geom = window.Geom;
  const statusEl = document.getElementById("status");
  const namesChk = document.getElementById("namesChk");
  const hintChk = document.getElementById("hintChk");
  const statementChk = document.getElementById("statementChk");
  const resetBtn = document.getElementById("resetBtn");
  const board = Geom.board(document.getElementById("board"));

  const fills = board.layer("fills");
  const pars = board.layer("parallels");
  const hints = board.layer("hint");
  const perps = board.layer("perpendiculars");
  const stmts = board.layer("statement");
  const outlines = board.layer("outlines");
  const points = board.layer("points");
  const labels = board.layer("labels");
  const handles = board.layer("handles");

  const ZERO = { x: 0, y: 0 };
  const finitePt = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  function setSeg(shape, a, b, on) {
    const show = on !== false && finitePt(a) && finitePt(b);
    if (show) shape.set(a, b);
    shape.show(show);
  }
  function setPoly(shape, pts, on) {
    const show = on !== false && pts.every(finitePt);
    if (show) shape.set(pts);
    shape.show(show);
  }
  function setDot(shape, p, on) {
    const show = on !== false && finitePt(p);
    if (show) shape.set(p);
    shape.show(show);
  }
  function setLabel(shape, p, on) {
    const show = on !== false && finitePt(p);
    if (show) shape.set(p);
    shape.show(show);
  }

  const cornerA = board.polygon([ZERO, ZERO, ZERO], "corner corner-a", fills);
  const cornerB = board.polygon([ZERO, ZERO, ZERO], "corner corner-b", fills);
  const cornerC = board.polygon([ZERO, ZERO, ZERO], "corner corner-c", fills);
  const bigFill = board.polygon([ZERO, ZERO, ZERO], "big-fill", fills);

  const parSegs = [0, 1, 2].map(() => board.segment(ZERO, ZERO, "parallel-line", pars));
  const perpSegs = [0, 1, 2].map(() => board.segment(ZERO, ZERO, "perpendicular", perps));
  const rightAngles = [0, 1, 2].map(() => board.rightAngle(ZERO, ZERO, ZERO, 9, "right-angle", perps));

  const sideSegs = [0, 1, 2].map(() => board.segment(ZERO, ZERO, "side-line", outlines));

  const hintAV = board.segment(ZERO, ZERO, "hint-line", hints);
  const hintVL = board.segment(ZERO, ZERO, "hint-line", hints);
  const hintLS = board.segment(ZERO, ZERO, "hint-line", hints);
  const hintLU = board.segment(ZERO, ZERO, "hint-line", hints);
  const hintDots = {
    L: board.point(ZERO, "hint-dot", 4, hints),
    S: board.point(ZERO, "hint-dot", 4, hints),
    T: board.point(ZERO, "hint-dot", 4, hints),
    U: board.point(ZERO, "hint-dot", 4, hints),
    V: board.point(ZERO, "hint-dot", 4, hints),
  };

  const stmtSegs = Core.geometry(Core.start({})).statement.map((s) =>
    board.segment(ZERO, ZERO, "statement-line stmt-" + s.group, stmts));

  const footDots = [0, 1, 2].map(() => board.point(ZERO, "foot-dot", 4.5, points));
  const vertexDots = [0, 1, 2].map(() => board.point(ZERO, "vertex-dot", 4, points));

  const labelA = board.label(ZERO, "A", "point-label", -5, -9, labels);
  const labelB = board.label(ZERO, "B", "point-label", -18, 21, labels);
  const labelC = board.label(ZERO, "C", "point-label", 7, 21, labels);
  const labelP = board.label(ZERO, "P", "point-label point-label-p", 10, -10, labels);
  const footLabels = [
    board.label(ZERO, "Pa", "foot-label", 7, 16, labels),
    board.label(ZERO, "Pb", "foot-label", -20, -7, labels),
    board.label(ZERO, "Pc", "foot-label", -21, 12, labels),
  ];
  const hintLabels = {
    L: board.label(ZERO, "L", "hint-label", -15, -6, labels),
    S: board.label(ZERO, "S", "hint-label", 7, 15, labels),
    T: board.label(ZERO, "T", "hint-label", 8, -7, labels),
    U: board.label(ZERO, "U", "hint-label", -16, 14, labels),
    V: board.label(ZERO, "V", "hint-label", -15, -7, labels),
  };

  let state = Core.start({});

  const pHandle = board.handle("P", state.P, {
    r: 11, step: 4, shift: 20, layer: handles,
    label: "Point P. Drag it, or focus it and press the arrow keys to move it.",
    describe: (p) => "at " + Math.round(p.x) + ", " + Math.round(p.y) + " on the board",
    clamp: (q) => ({
      x: Geom.clamp(q.x, 14, Core.WIDTH - 14),
      y: Geom.clamp(q.y, 14, Core.HEIGHT - 14),
    }),
    onMove: (p) => {
      const next = Core.move(state, { type: "P", x: p.x, y: p.y });
      if (next) { state = next; render(); }
    },
  });

  /**
   * The shared status line. `kind` is "win", "lose" or "done" and is how a
   * game page tells the player's record a play ended; this is a picture
   * with no win or loss, so it reports the measurements and passes no kind.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const g = Core.geometry(state);
    const showNames = !!state.showNames;
    const showHint = !!state.showHint;
    const showStatement = showHint && !!state.showStatement;

    setPoly(bigFill, [g.A, g.B, g.C], true);
    setPoly(cornerA, [g.A, g.R[0], g.L[0]], true);
    setPoly(cornerB, [g.B, g.L[1], g.R[1]], true);
    setPoly(cornerC, [g.C, g.R[2], g.L[2]], true);

    setSeg(sideSegs[0], g.A, g.B, true);
    setSeg(sideSegs[1], g.B, g.C, true);
    setSeg(sideSegs[2], g.C, g.A, true);

    g.parallels.forEach((seg, i) => setSeg(parSegs[i], seg[0], seg[1], true));
    g.feet.forEach((foot, i) => {
      setSeg(perpSegs[i], g.P, foot, true);
      setDot(footDots[i], foot, true);
      const alongB = i === 0 ? g.B : i === 1 ? g.C : g.A;
      const ok = finitePt(foot) && finitePt(g.P) && Core.dist(g.P, foot) > 1;
      rightAngles[i].show(ok);
      if (ok) rightAngles[i].set(foot, g.P, alongB, 9);
    });
    g.V.forEach((v, i) => setDot(vertexDots[i], v, true));

    setSeg(hintAV, g.A, g.hint.V, showHint);
    setSeg(hintVL, g.hint.V, g.hint.L, showHint);
    setSeg(hintLS, g.hint.L, g.hint.S, showHint);
    setSeg(hintLU, g.hint.L, g.hint.U, showHint);
    ["L", "S", "T", "U", "V"].forEach((k) => setDot(hintDots[k], g.hint[k], showHint));

    g.statement.forEach((s, i) => setSeg(stmtSegs[i], s.a, s.b, showStatement));

    setLabel(labelA, g.A, showNames);
    setLabel(labelB, g.B, showNames);
    setLabel(labelC, g.C, showNames);
    setLabel(labelP, g.P, showNames);
    g.feet.forEach((foot, i) => setLabel(footLabels[i], foot, showNames));
    ["L", "S", "T", "U", "V"].forEach((k) =>
      setLabel(hintLabels[k], g.hint[k], showNames && showHint));

    pHandle.set(g.P);

    namesChk.checked = showNames;
    hintChk.checked = showHint;
    statementChk.checked = !!state.showStatement;
    statementChk.disabled = !showHint;

    let text = Core.describe(state);
    if (showHint && g.inside && finitePt(g.hint.T)) {
      const f = (v) => (Math.round(v * 10) / 10).toFixed(1);
      text += ` Hint: TS ${f(g.hint.TS)} + LU ${f(g.hint.LU)} + LT ${f(g.hint.LT)}; ` +
        `VL is ${f(g.hint.VL)} again, and VL + LT + TS stacks up VS = ${f(g.hint.VS)}.`;
    }
    say(text);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(Core.position(state));
  }

  function toggle(type, checkbox) {
    const next = Core.move(state, { type: type, value: checkbox.checked });
    if (next) { state = next; render(); }
    else render(); // put the box back the way the rules allow
  }

  namesChk.addEventListener("change", () => toggle("showNames", namesChk));
  hintChk.addEventListener("change", () => toggle("showHint", hintChk));
  statementChk.addEventListener("change", () => toggle("showStatement", statementChk));
  resetBtn.addEventListener("click", () => {
    const next = Core.move(state, { type: "reset" });
    if (next) { state = next; render(); }
  });

  board.onTheme(() => render());
  render();
})();
