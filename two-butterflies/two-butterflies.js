"use strict";

/*
 * The page for Two Butterflies: drawing and input only. The circle, the
 * ten points on it, the two crossed quadrilaterals and the eight dots
 * where their sides meet the line AB all come from
 * two-butterflies-core.js. The SVG holds ten draggable handles (the
 * applet's four blue points, four red points and chord ends A and B),
 * each constrained to the circle; everything else is rebuilt from the
 * core's plain data on every render, so focus stays on the handle being
 * moved.
 */

(function () {
  const Core = TwoButterfliesCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const lineUpBtn = document.getElementById("lineUpBtn");

  const fmt = (v) => (Number.isFinite(v) ? v.toFixed(2) : "—");

  let state = Core.start();

  const guideLayer = board.layer("guides");
  const edgeLayer = board.layer("edges");
  const dotLayer = board.layer("dots");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const circle = board.circle(state.center, state.radius, "tb-circle", guideLayer);
  const chord = board.segment(state.A, state.B, "tb-chord", edgeLayer);
  const blueSides = Core.SIDES.map(([i, j]) =>
    board.segment(state.P[i], state.P[j], "tb-side-blue", edgeLayer));
  const redSides = Core.SIDES.map(([i, j]) =>
    board.segment(state.Q[i], state.Q[j], "tb-side-red", edgeLayer));
  const blueDots = Core.SIDES.map(() => board.point(state.A, "tb-dot-blue", 5, dotLayer));
  const redDots = Core.SIDES.map(() => board.point(state.A, "tb-dot-red", 5, dotLayer));
  const labelA = board.label(state.A, "A", "tb-label", 10, -10, labelLayer);
  const labelB = board.label(state.B, "B", "tb-label", 10, 16, labelLayer);

  /**
   * Shows a line under the game. `kind` is "win", "lose", "done" or nothing;
   * those three classes are also how the player's record learns that a play
   * has ended (assets/progress.js), so use them for that and nothing else.
   * Here "done" is the applet's Finished() test passing.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function labelOffset(p) {
    const dx = p.x - state.center.x, dy = p.y - state.center.y;
    const d = Math.hypot(dx, dy) || 1;
    return { x: (dx / d) * 21, y: (dy / d) * 21 + 6 };
  }

  function render() {
    const m = Core.measurements(state);

    circle.set(state.center, state.radius);
    chord.set(state.A, state.B);
    Core.SIDES.forEach(([i, j], k) => {
      blueSides[k].set(state.P[i], state.P[j]);
      redSides[k].set(state.Q[i], state.Q[j]);
    });

    const dotClass = (colour) => (m.finished ? "tb-dot-done" : "tb-dot-" + colour);
    m.PP.forEach((p, i) => {
      blueDots[i].node.setAttribute("class", dotClass("blue"));
      blueDots[i].show(Boolean(p));
      if (p) blueDots[i].set(p);
    });
    m.QQ.forEach((p, i) => {
      redDots[i].node.setAttribute("class", dotClass("red"));
      redDots[i].show(Boolean(p));
      if (p) redDots[i].set(p);
    });

    const offA = labelOffset(state.A), offB = labelOffset(state.B);
    labelA.set(state.A, "A", offA.x, offA.y);
    labelB.set(state.B, "B", offB.x, offB.y);

    for (const name of Core.POINT_NAMES) handles[name].set(Core.getPoint(state, name));

    if (m.finished) {
      const fourth = m.corresponding[3];
      if (m.allFourCorresponding) {
        say(`The first three blue dots are covered by red dots, and the fourth pair lines up too (${fmt(fourth)} apart). That is the Two Butterflies theorem.`, "done");
      } else if (Number.isFinite(fourth)) {
        say(`The first three blue dots are covered by red dots. The fourth corresponding pair is ${fmt(fourth)} apart.`, "done");
      } else {
        say("The first three blue dots are covered by red dots.", "done");
      }
    } else {
      say(`Try to overlay blue and red dots on black line. ${m.matchedFirstThree} of the first three blue dots have a red dot covering them.`, null);
    }

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function move(name, p) {
    state = Core.withPoint(state, name, p);
    render();
  }

  const clampToCircle = (p) => Core.onCircle(state.circle, p);
  function handleOpts(name, label, cls, r) {
    return {
      r, step: 2, shift: 10, layer: handleLayer, cls,
      label: label + ". Drag it, or focus it and use the arrow keys to move it around the circle",
      describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
      clamp: clampToCircle,
      onMove: (p) => move(name, p),
    };
  }

  const handles = {};
  for (let i = 0; i < 4; i++) {
    handles["P" + i] = board.handle("P" + i, state.P[i],
      handleOpts("P" + i, `Blue point ${i + 1} on the circle`, "tb-handle tb-handle-blue", 13));
  }
  for (let i = 0; i < 4; i++) {
    handles["Q" + i] = board.handle("Q" + i, state.Q[i],
      handleOpts("Q" + i, `Red point ${i + 1} on the circle`, "tb-handle tb-handle-red", 13));
  }
  handles.A = board.handle("A", state.A,
    handleOpts("A", "End A of the thick chord line, on the circle", "tb-handle tb-handle-end", 14));
  handles.B = board.handle("B", state.B,
    handleOpts("B", "End B of the thick chord line, on the circle", "tb-handle tb-handle-end", 14));

  function newGame() {
    state = Core.reset(state);
    render();
    handles.A.node.focus();
  }

  function lineUp() {
    state = Core.lineUp(state);
    render();
  }

  newBtn.addEventListener("click", newGame);
  lineUpBtn.addEventListener("click", lineUp);
  document.addEventListener("keydown", (e) => {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.key === "n" || e.key === "N") newGame();
    if (e.key === "l" || e.key === "L") lineUp();
  });

  board.onTheme(render);
  render();
})();
