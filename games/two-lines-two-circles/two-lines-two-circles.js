"use strict";

/*
 * The page for Two Lines Two Circles: drawing and input only. The geometry
 * is in two-lines-two-circles-core.js.
 *
 * The SVG holds the two solid circles through X and Y (centres E and F),
 * the lines PE and RF, and the two dashed circumcircles of PRQ and PRS.
 * Dragging is governed by the applet's radio pair: in "Move points" mode
 * P slides on its solid circle and R on its own (the circles stay put);
 * in "Adjust circles" mode P and R move freely and their circles follow.
 * X and Y always move both circles. The two checkboxes are the applet's
 * "names" and "hint". When the dashed centres come within the finished
 * tolerance the dashed circles coalesce, the status line says so with
 * "done", and the hint can draw triangle EFO with its altitudes.
 *
 * Every shape is created once and moved with .set(), so a handle keeps
 * keyboard focus when the picture is redrawn.
 */

(function () {
  const C = TwoLinesTwoCirclesCore;
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const modeMove = document.getElementById("modeMove");
  const modeAdjust = document.getElementById("modeAdjust");
  const namesCheck = document.getElementById("namesCheck");
  const hintCheck = document.getElementById("hintCheck");

  let state = C.start({});

  /** Write the status line. "done" here means the dashed circles coalesced. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const board = Geom.board(document.getElementById("board"));
  const guides = board.layer("guides");
  const dashed = board.layer("dashed");
  const solids = board.layer("solids");
  const hintLayer = board.layer("hint");
  const dots = board.layer("dots");
  const labels = board.layer("labels");
  const handlesLayer = board.layer("handles");

  const g0 = C.compute(state);
  const linePQ = board.line(g0.P, g0.Q, "guide-line", guides);
  const lineRS = board.line(g0.R, g0.S, "guide-line", guides);
  const lineXY = board.line(g0.X, g0.Y, "line-xy", guides);
  const circlePRQ = board.circle(g0.circlePRQ.c, g0.circlePRQ.r, "circle-prq", dashed);
  const circlePRS = board.circle(g0.circlePRS.c, g0.circlePRS.r, "circle-prs", dashed);
  const circleE = board.circle(g0.circleE.c, g0.circleE.r, "circle-e", solids);
  const circleF = board.circle(g0.circleF.c, g0.circleF.r, "circle-f", solids);

  const hintSegs = {
    EO: board.segment(g0.E, g0.O, "hint-line", hintLayer),
    FO: board.segment(g0.F, g0.O, "hint-line", hintLayer),
    EF: board.segment(g0.E, g0.F, "hint-line", hintLayer),
    OH: board.segment(g0.O, g0.H || g0.O, "hint-line", hintLayer),
  };
  const centreLink = board.segment(g0.circlePRQ.c, g0.circlePRS.c, "centre-link", hintLayer);
  const rightAngles = Array.from({ length: 6 }, () =>
    board.rightAngle(g0.U || g0.X, g0.E, g0.O, 14, "right-angle", hintLayer));

  const dotQ = board.point(g0.Q, "dot-q", 4.5, dots);
  const dotS = board.point(g0.S, "dot-s", 4.5, dots);
  const dotE = board.point(g0.E, "dot-e", 4, dots);
  const dotF = board.point(g0.F, "dot-f", 4, dots);
  const dotO1 = board.point(g0.circlePRQ.c, "dot-o1", 4, dots);
  const dotO2 = board.point(g0.circlePRS.c, "dot-o2", 4, dots);
  const dotO = board.point(g0.O, "dot-o", 5.5, dots);
  const dotH = board.point(g0.H || g0.O, "dot-h", 4, dots);

  const labelNames = ["X", "Y", "P", "R", "Q", "S", "E", "F", "O", "H"];
  const labelOffset = {
    X: [10, -10], Y: [10, 16], P: [-20, 16], R: [10, -10],
    Q: [10, 16], S: [-20, -8], E: [10, -10], F: [-20, 14],
    O: [10, -10], H: [10, 14],
  };
  const pointLabels = {};
  for (const name of labelNames) {
    pointLabels[name] = board.label(g0[name] || g0.X, name, "pt-label",
      labelOffset[name][0], labelOffset[name][1], labels);
  }

  const describe = (p) =>
    `at ${Math.round(p.x)} across, ${Math.round(p.y)} down in the drawing`;
  const handleText = {
    X: "Point X, where the two solid circles cross. Drag it, or focus it and use the arrow keys to move it.",
    Y: "Point Y, where the two solid circles cross. Drag it, or focus it and use the arrow keys to move it.",
    P: "Point P on the circle with centre F. Drag it to slide along its circle, or focus it and use the arrow keys.",
    R: "Point R on the circle with centre E. Drag it to slide along its circle, or focus it and use the arrow keys.",
  };
  const handles = {};
  for (const name of ["X", "Y", "P", "R"]) {
    const h = board.handle(name, state[name], {
      r: 10, step: 5, shift: 5, layer: handlesLayer,
      cls: "geom-handle handle-" + name.toLowerCase(),
      label: handleText[name],
      describe,
      clamp: (q, n) => C.clampForMove(state, n, q) || C.clampToBoard(q),
      onMove: (p, n) => {
        state = C.movePoint(state, n, p);
        render();
      },
    });
    h.node.setAttribute("id", "handle" + name);
    handles[name] = h;
  }

  function placeLabel(name, p, show) {
    pointLabels[name].show(Boolean(p) && show);
    if (p) pointLabels[name].set(p);
  }

  function render() {
    const g = C.compute(state);
    const ok = g.valid;

    linePQ.show(ok); if (ok) linePQ.set(g.P, g.Q);
    lineRS.show(ok); if (ok) lineRS.set(g.R, g.S);
    lineXY.show(ok); if (ok) lineXY.set(g.X, g.Y);
    circleE.show(ok); if (ok) circleE.set(g.circleE.c, g.circleE.r);
    circleF.show(ok); if (ok) circleF.set(g.circleF.c, g.circleF.r);
    circlePRQ.show(ok);
    if (ok) circlePRQ.set(g.circlePRQ.c, g.circlePRQ.r);
    circlePRQ.node.setAttribute("class",
      "circle-prq" + (ok && g.finished ? " finished-circle" : ""));
    // When the dashed circles coalesce only one of them is drawn, as here.
    circlePRS.show(ok && !g.finished);
    if (ok) circlePRS.set(g.circlePRS.c, g.circlePRS.r);

    dotQ.show(ok); if (ok) dotQ.set(g.Q);
    dotS.show(ok); if (ok) dotS.set(g.S);
    dotE.show(ok); if (ok) dotE.set(g.E);
    dotF.show(ok); if (ok) dotF.set(g.F);
    dotO1.show(ok && !g.finished); if (ok) dotO1.set(g.circlePRQ.c);
    dotO2.show(ok && !g.finished); if (ok) dotO2.set(g.circlePRS.c);
    dotO.show(ok && g.finished); if (ok) dotO.set(g.O);
    dotH.show(ok && g.finished && state.showHint && !!g.H);
    if (ok && g.H) dotH.set(g.H);

    const showFinishedHint = ok && state.showHint && g.finished;
    hintSegs.EO.show(showFinishedHint); if (ok) hintSegs.EO.set(g.E, g.O);
    hintSegs.FO.show(showFinishedHint); if (ok) hintSegs.FO.set(g.F, g.O);
    hintSegs.EF.show(showFinishedHint); if (ok) hintSegs.EF.set(g.E, g.F);
    hintSegs.OH.show(showFinishedHint && !!g.H);
    if (ok && g.H) hintSegs.OH.set(g.O, g.H);
    centreLink.show(ok && state.showHint && !g.finished && g.centreDistance > 10);
    if (ok) centreLink.set(g.circlePRQ.c, g.circlePRS.c);

    const markSpecs = ok ? [
      [g.U, g.E, g.O], [g.U, g.E, g.F],
      [g.V, g.F, g.O], [g.V, g.F, g.E],
      [g.W, g.E, g.O], [g.W, g.F, g.O],
    ] : [];
    for (let i = 0; i < rightAngles.length; i++) {
      const [v, p, q] = markSpecs[i] || [null, null, null];
      const mark = showFinishedHint && !!v && !!p && !!q &&
        C.dist(v, p) > 12 && C.dist(v, q) > 12;
      rightAngles[i].show(mark);
      if (mark) rightAngles[i].set(v, p, q, 14);
    }

    for (const name of ["X", "Y", "P", "R"]) {
      handles[name].set(state[name]);
      placeLabel(name, state[name], state.showNames);
    }
    placeLabel("Q", ok ? g.Q : null, state.showNames);
    placeLabel("S", ok ? g.S : null, state.showNames);
    const showCentreNames = state.showNames && state.showHint && ok && g.finished;
    placeLabel("E", ok ? g.E : null, showCentreNames);
    placeLabel("F", ok ? g.F : null, showCentreNames);
    placeLabel("O", ok ? g.O : null, showCentreNames);
    placeLabel("H", ok ? g.H : null, showCentreNames);

    modeMove.checked = state.mode === "movePoints";
    modeAdjust.checked = state.mode === "adjustCircles";
    namesCheck.checked = state.showNames;
    hintCheck.checked = state.showHint;

    say(C.describe(g, state), C.result(state));

    // The position, in board units, for the player's record and the tutor.
    const ptOrNull = (p) => (p && Number.isFinite(p.x) && Number.isFinite(p.y)
      ? { x: p.x, y: p.y } : null);
    if (window.Track) {
      window.Track.state({
        X: state.X, Y: state.Y, P: state.P, R: state.R,
        mode: state.mode, showNames: state.showNames, showHint: state.showHint,
        Q: ok ? ptOrNull(g.Q) : null,
        S: ok ? ptOrNull(g.S) : null,
        E: ok ? ptOrNull(g.E) : null,
        F: ok ? ptOrNull(g.F) : null,
        O: ok ? ptOrNull(g.O) : null,
        centreDistance: ok ? g.centreDistance : null,
        finished: ok ? g.finished : false,
      });
    }
  }

  for (const radio of [modeMove, modeAdjust]) {
    radio.addEventListener("change", () => {
      if (radio.checked) {
        state = C.setMode(state, radio.value);
        render();
      }
    });
  }
  namesCheck.addEventListener("change", () => {
    state = C.setOption(state, "showNames", namesCheck.checked);
    render();
  });
  hintCheck.addEventListener("change", () => {
    state = C.setOption(state, "showHint", hintCheck.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = C.start({});
    render();
  });

  board.onTheme(render);
  render();
})();
