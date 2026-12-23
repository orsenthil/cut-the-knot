"use strict";

/*
 * The page for Variable Tangent Sangaku: drawing and input only. The
 * geometry is in variable-tangent-sangaku-core.js. Two circles stand on
 * the line AB and touch each other; a small circle Q fits between them
 * and a dashed fixed circle through A and B. All four points A, B and the
 * two centres C, D are focusable handles: drag one with a pointer, or
 * focus it and use the arrow keys. C and D slide only up and down, and
 * moving any point recomputes the other centre so the two big circles
 * stay tangent, exactly as on the original board.
 */

(function () {
  const Core = VariableTangentSangakuCore;
  const Geom = window.Geom;
  const statusEl = document.getElementById("status");
  const extraChk = document.getElementById("extraChk");
  const newBtn = document.getElementById("newBtn");
  const board = Geom.board(document.getElementById("board"));

  const guides = board.layer("guides");
  const circlesLayer = board.layer("circles");
  const extrasLayer = board.layer("extras");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  let state = Core.start({ showExtra: extraChk.checked });

  const baseLine = board.segment({ x: 0, y: state.Ap.y }, { x: state.width, y: state.Ap.y }, "base-line", guides);
  const acLine = board.segment(state.Ap, state.Cp, "centre-line", guides);
  const bdLine = board.segment(state.Bp, state.Dp, "centre-line", guides);
  const bigCircle = board.circle({ x: 0, y: 0 }, 1, "big-circle", circlesLayer);
  const circleA = board.circle(state.Cp, 64, "base-circle", circlesLayer);
  const circleB = board.circle(state.Dp, 100, "base-circle", circlesLayer);
  const circleQ = board.circle({ x: 0, y: 0 }, 1, "small-circle", circlesLayer);
  const pDot = board.point({ x: 0, y: 0 }, "touch-dot", 5, circlesLayer);

  const extraSegOM = board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "extra-line", extrasLayer);
  const extraSegOB = board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "extra-line", extrasLayer);
  const extraDots = [
    board.point({ x: 0, y: 0 }, "extra-dot", 6, extrasLayer),
    board.point({ x: 0, y: 0 }, "extra-dot", 6, extrasLayer),
    board.point({ x: 0, y: 0 }, "extra-dot", 6, extrasLayer),
  ];
  const divisionDots = [];
  for (let i = 0; i < 9; i++) divisionDots.push(board.point({ x: 0, y: 0 }, "division-dot", 4, extrasLayer));

  const labelA = board.label(state.Ap, "A", "point-label", -4, 18, labelsLayer);
  const labelB = board.label(state.Bp, "B", "point-label", -4, 18, labelsLayer);
  const labelC = board.label(state.Cp, "C", "point-label", -20, 4, labelsLayer);
  const labelD = board.label(state.Dp, "D", "point-label", 8, 4, labelsLayer);
  const labelQ = board.label({ x: 0, y: 0 }, "Q", "point-label", 10, 4, labelsLayer);

  /**
   * The shared status line. "done" tells the player's record that a play
   * has been explored; this is a picture with no win or loss, so the text
   * is a report of the radii.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function inside(p) {
    return p.x >= 6 && p.x <= state.width - 6 && p.y >= 6 && p.y <= state.height - 6;
  }

  function validTrial(next) {
    if (!(
      inside(next.Ap) && inside(next.Bp) && inside(next.Cp) && inside(next.Dp) &&
      Core.distance(next.Ap, next.Bp) >= 36 &&
      Math.abs(next.Cp.y - next.Ap.y) >= 14 &&
      Math.abs(next.Dp.y - next.Bp.y) >= 14
    )) return false;
    // Keep the two standing circles mostly on the board.
    const g = Core.geometry(next);
    for (const c of [g.circleA, g.circleB]) {
      if (c.center.y - c.radius < -60 || c.center.y + c.radius > state.height + 60) return false;
      if (c.center.x - c.radius < -80 || c.center.x + c.radius > state.width + 80) return false;
    }
    return true;
  }

  // Keep the whole figure on the board: if the proposed move would push
  // a recomputed centre off the board, take a smaller step toward it.
  function makeClamp(name) {
    return (q) => {
      const orig = state[name];
      for (let t = 1; t >= 0.001; t /= 2) {
        const cand = { x: orig.x + (q.x - orig.x) * t, y: orig.y + (q.y - orig.y) * t };
        if (validTrial(Core.movePoint(state, name, cand))) return cand;
      }
      return { x: orig.x, y: orig.y };
    };
  }

  function moveHandle(name, point) {
    state = Core.movePoint(state, name, point);
    render();
  }

  const handleA = board.handle("A", state.Ap, {
    r: 9, step: 3, shift: 15, layer: handlesLayer,
    label: "Point A on the base line. Drag it, or focus it and use the arrow keys to move it.",
    clamp: makeClamp("Ap"), onMove: (p) => moveHandle("Ap", p),
  });
  const handleB = board.handle("B", state.Bp, {
    r: 9, step: 3, shift: 15, layer: handlesLayer,
    label: "Point B on the base line. Drag it, or focus it and use the arrow keys to move it.",
    clamp: makeClamp("Bp"), onMove: (p) => moveHandle("Bp", p),
  });
  const handleC = board.handle("C", state.Cp, {
    r: 9, step: 3, shift: 15, cls: "geom-handle centre-handle", layer: handlesLayer,
    label: "Centre C of the left circle. Drag it up or down, or focus it and use the arrow keys; it moves only up and down.",
    clamp: makeClamp("Cp"), onMove: (p) => moveHandle("Cp", p),
  });
  const handleD = board.handle("D", state.Dp, {
    r: 9, step: 3, shift: 15, cls: "geom-handle centre-handle", layer: handlesLayer,
    label: "Centre D of the right circle. Drag it up or down, or focus it and use the arrow keys; it moves only up and down.",
    clamp: makeClamp("Dp"), onMove: (p) => moveHandle("Dp", p),
  });

  function render() {
    const g = Core.geometry(state);
    baseLine.set({ x: 0, y: g.A.y }, { x: state.width, y: g.A.y });
    acLine.set(g.A, g.C);
    bdLine.set(g.B, g.D);
    bigCircle.set(g.bigCircle.center, g.bigCircle.radius);
    circleA.set(g.circleA.center, g.circleA.radius);
    circleB.set(g.circleB.center, g.circleB.radius);
    circleQ.set(g.circleQ.center, g.circleQ.radius);
    pDot.set(g.P);

    const show = !!state.showExtra;
    const extras = Core.extraDots(state);
    extraSegOM.set(g.bigCircle.center, g.M);
    extraSegOB.set(g.bigCircle.center, g.B);
    extraSegOM.show(show); extraSegOB.show(show);
    extras.dots.forEach((d, i) => { extraDots[i].set(d.p); extraDots[i].show(show); });
    divisionDots.forEach((dot, i) => {
      if (show && i < extras.divisions.length) { dot.set(extras.divisions[i]); dot.show(true); }
      else dot.show(false);
    });

    labelA.set(g.A, "A", -4, 18);
    labelB.set(g.B, "B", -4, 18);
    labelC.set(g.C, "C", g.C.x > 40 ? -20 : 12, 4);
    labelD.set(g.D, "D", 8, 4);
    labelQ.set(g.circleQ.center, "Q", 10, 4);

    handleA.set(state.Ap); handleB.set(state.Bp);
    handleC.set(state.Cp); handleD.set(state.Dp);
    extraChk.checked = show;

    say(Core.describe(state), Core.result(state));

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(Core.position(state));
  }

  extraChk.addEventListener("change", () => {
    state = { ...state, showExtra: extraChk.checked };
    render();
  });
  newBtn.addEventListener("click", () => {
    state = Core.reset(state);
    render();
  });

  board.onTheme(() => render());
  render();
})();
