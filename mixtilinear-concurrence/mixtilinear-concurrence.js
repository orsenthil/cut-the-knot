"use strict";

/*
 * The page for Mixtilinear Concurrence: drawing and input only. Every rule and
 * every geometric construction lives in mixtilinear-concurrence-core.js.
 *
 * The SVG shows the fixed circle, the draggable triangle ABC, the three circles
 * that touch two sides at a corner and the fixed circle, and the three lines
 * from a corner to its circle's touching point. A, B and C are focusable
 * handles; each can be dragged or nudged with the arrow keys. Shapes are made
 * once and re-set on each redraw, so focus stays on the handle in use.
 */

(function () {
  const Core = MixtilinearConcurrenceCore;
  const Geom = window.Geom;
  const statusEl = document.getElementById("status");
  const namesChk = document.getElementById("namesChk");
  const incircleChk = document.getElementById("incircleChk");
  const lineChk = document.getElementById("lineChk");
  const resetBtn = document.getElementById("resetBtn");
  const board = Geom.board(document.getElementById("board"));
  const { clamp } = Geom;

  const INITIAL = Core.start({});
  let state = { ...INITIAL };

  const layers = ["guides", "circles", "lines", "dots", "labels", "handles"]
    .map((name) => board.layer(name));
  const [guides, circles, lines, dots, labels, handleLayer] = layers;

  const tri = board.polygon([INITIAL.A, INITIAL.B, INITIAL.C], "tri", guides);
  const given = board.circle(INITIAL.circle.center, INITIAL.circle.radius, "given-circle", guides);
  const incircle = board.circle(INITIAL.circle.center, 1, "incircle", guides);
  const mix = [0, 1, 2].map((k) => board.circle(INITIAL.circle.center, 1, "mix-circle m" + k, circles));
  const cevians = [0, 1, 2].map((k) => board.segment(INITIAL.A, INITIAL.circle.center, "cevian c" + k, lines));
  const oiLine = board.line(INITIAL.circle.center, INITIAL.circle.center, "oi-line", lines);
  const touchDots = [0, 1, 2].map((k) => board.point(INITIAL.circle.center, "touch-dot", 3.5, dots));
  const mDot = board.point(INITIAL.circle.center, "m-dot", 5, dots);
  const oDot = board.point(INITIAL.circle.center, "center-dot", 4, dots);
  const iDot = board.point(INITIAL.circle.center, "center-dot i-dot", 4, dots);

  const labelsById = {};
  ["A", "B", "C", "Ap", "Bp", "Cp", "M", "O", "I"].forEach((key) => {
    labelsById[key] = board.label(INITIAL.A, key, "point-label", 6, -7, labels);
  });

  /**
   * The shared status line. This is a theorem illustration: there is no win,
   * no loss, and no finishing move, so `kind` is never used to announce one.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function placeLabel(key, p, text, dx, dy) {
    const label = labelsById[key];
    if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) {
      label.show(true);
      label.set(p, text, dx, dy);
    } else label.show(false);
  }

  function render() {
    const f = Core.figure(state);
    const { A, B, C, circle } = state;

    tri.set([A, B, C]);
    given.set(circle.center, circle.radius);

    mix.forEach((shape, k) => {
      const c = f.circles[k];
      if (c && Number.isFinite(c.radius) && c.radius > 0 && Number.isFinite(c.center.x)) {
        shape.show(true);
        shape.set(c.center, c.radius);
      } else shape.show(false);
    });

    const corners = [A, B, C];
    cevians.forEach((shape, k) => {
      const p = f.touches[k];
      if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) {
        shape.show(true);
        shape.set(corners[k], p);
      } else shape.show(false);
    });

    const showIncircle = !!(state.showIncircle || state.showLine) &&
      Number.isFinite(f.incircle.center.x) && Number.isFinite(f.incircle.radius);
    incircle.show(showIncircle);
    if (showIncircle) incircle.set(f.incircle.center, f.incircle.radius);
    const showLine = !!state.showLine && Number.isFinite(f.M.x) &&
      Number.isFinite(f.incircle.center.x);
    oiLine.show(showLine);
    if (showLine) oiLine.set(circle.center, f.incircle.center);

    touchDots.forEach((dot, k) => {
      const p = f.touches[k];
      if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) {
        dot.show(true);
        dot.set(p);
      } else dot.show(false);
    });
    mDot.show(Number.isFinite(f.M.x));
    if (Number.isFinite(f.M.x)) mDot.set(f.M);
    oDot.show(showLine).set(circle.center);
    iDot.show(showLine).set(f.incircle.center);

    const names = !!state.showNames;
    placeLabel("A", names ? A : null, "A", 7, -7);
    placeLabel("B", names ? B : null, "B", -14, 15);
    placeLabel("C", names ? C : null, "C", 7, 15);
    placeLabel("Ap", names ? f.touches[0] : null, "A'", 5, -8);
    placeLabel("Bp", names ? f.touches[1] : null, "B'", 5, 14);
    placeLabel("Cp", names ? f.touches[2] : null, "C'", 5, 14);
    placeLabel("M", names ? f.M : null, "M", 7, -7);
    placeLabel("O", names && showLine ? circle.center : null, "O", 7, -7);
    placeLabel("I", names && showLine ? f.incircle.center : null, "I", 7, 14);

    handles.forEach((h, k) => h.set(corners[k]));

    if (f.allInside && f.concurrency !== null && f.collinearity !== null &&
        f.concurrency < 0.01 && f.collinearity < 0.01) {
      say(`The three lines meet at M (spread ${f.concurrency.toFixed(3)}) and M lies on the O–I line (${f.collinearity.toFixed(3)} away).`);
    } else if (f.circles.some((c) => !c || !Number.isFinite(c.radius) || c.radius <= 0) ||
               !Number.isFinite(f.concurrency)) {
      say("Those corners are too close together to draw all three circles. Move one a little.");
    } else {
      say("A circle now encloses the fixed one instead of sitting inside it, so the lines need not meet. Drag a corner back to see the theorem.");
    }

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(Core.position(state));
  }

  function update(point, q) {
    const next = Core.move(state, { point, x: q.x, y: q.y });
    if (next) {
      state = next;
      render();
    }
  }

  const clampToBoard = (q) => ({ x: clamp(q.x, 12, 388), y: clamp(q.y, 12, 288) });
  const handles = [];
  ["A", "B", "C"].forEach((name, k) => {
    handles.push(board.handle(name, [state.A, state.B, state.C][k], {
      r: 9, step: 3, shift: 12, layer: handleLayer, cls: "geom-handle corner-handle",
      label: "Point " + name + " of the triangle. Drag it, or focus it and use the arrow keys to move it.",
      clamp: clampToBoard,
      onMove: (q) => update(name, q),
    }));
  });

  namesChk.addEventListener("change", () => {
    state = { ...state, showNames: namesChk.checked };
    render();
  });
  incircleChk.addEventListener("change", () => {
    state = { ...state, showIncircle: incircleChk.checked };
    render();
  });
  lineChk.addEventListener("change", () => {
    state = { ...state, showLine: lineChk.checked };
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.start({ showNames: namesChk.checked, showIncircle: incircleChk.checked,
      showLine: lineChk.checked });
    render();
  });

  board.onTheme(() => render());
  render();
})();
