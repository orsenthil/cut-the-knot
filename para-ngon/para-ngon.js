"use strict";

/*
 * The page for Para Ngon: drawing and input only; the mathematics is in
 * para-ngon-core.js. An SVG holds the N corners of a polygon as draggable
 * handles, the polygon itself, the blue polygon of balance points, the half
 * that Cycle highlights, and (with Hint) the chords between opposite corners.
 * Everything is styled by classes, so nothing has to be redrawn when the
 * theme changes.
 */

(function () {
  const Core = ParaNgonCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const nValue = document.getElementById("nValue");
  const nMinus = document.getElementById("nMinus");
  const nPlus = document.getElementById("nPlus");
  const cycleBtn = document.getElementById("cycleBtn");
  const hintBox = document.getElementById("hintBox");
  const shuffleBtn = document.getElementById("shuffleBtn");

  const view = board.viewBox;
  const MARGIN = 12;
  const inside = (p) => ({
    x: Geom.clamp(p.x, view.x + MARGIN, view.x + view.width - MARGIN),
    y: Geom.clamp(p.y, view.y + MARGIN, view.y + view.height - MARGIN),
  });

  let state = Core.start({ width: view.width, height: view.height });

  const shapes = board.layer("shapes");
  const marks = board.layer("marks");
  const handlesLayer = board.layer("handles");

  const hintLines = [];
  for (let i = 0; i < Core.LIMITS.max / 2; i++) {
    hintLines.push(board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "hint-line", shapes));
  }
  const halfPoly = board.polygon([], "half-poly", shapes);
  const qPoly = board.polygon([], "q-poly", shapes);
  const pPoly = board.polygon([], "p-poly", shapes);
  const qDot = board.point({ x: 0, y: 0 }, "q-dot", 6, marks);
  const qLabel = board.label({ x: 0, y: 0 }, "Q", "glabel q-label", 12, -10, marks);

  /* One handle per possible corner, made once; N only shows the first N. */
  const handles = [];
  for (let i = 0; i < Core.LIMITS.max; i++) {
    handles.push(board.handle("P" + i, { x: view.width / 2, y: view.height / 2 }, {
      r: 9, step: 3, shift: 12, layer: handlesLayer, clamp: inside,
      label: `Corner ${i + 1}: drag it, or focus it and use the arrow keys`,
      describe: (p) => `Now at ${Math.round(p.x)}, ${Math.round(p.y)}`,
      onMove: (p, name) => moveCorner(Number(name.slice(1)), p),
    }));
  }

  /**
   * Shows a line under the picture. `kind` is "win", "lose", "done" or
   * nothing; the player's record reads those classes, and an illustration
   * never wins or loses, so this page only ever passes none.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function moveCorner(i, p) {
    state = Core.withPoint(state, i, inside(p));
    render();
  }

  function describe() {
    const n = state.n;
    const k = Core.halfCount(n);
    const even = n % 2 === 0;
    if (state.cycle === 0) {
      return even
        ? `${n}-gon: the blue polygon joins the balance points of ${k} corners at a time, and its opposite sides stay parallel and equal. Drag a corner, or press Cycle to see one balance point.`
        : `${n}-gon: N is odd, so no corner has one exactly half a turn away. The blue polygon has no opposite sides and is generally not a paragon; the theorem needs N even.`;
    }
    const dot = `Q${state.cycle}`;
    if (even) {
      return `Step ${state.cycle} of ${n}: the orange dot is ${dot}, the balance point of the ${k} highlighted corners. Its opposite side of the blue polygon is parallel and the same length.`;
    }
    return `Step ${state.cycle} of ${n}: the orange dot is ${dot}, the balance point of the ${k} highlighted corners. With N odd there is no exact opposite, so the matching fails.`;
  }

  function render() {
    const n = state.n;
    const Q = Core.barycenters(state.points);

    pPoly.set(state.points);
    qPoly.set(Q);

    const pairs = Core.hintPairs(n);
    for (let i = 0; i < hintLines.length; i++) {
      const on = state.hint && i < pairs.length;
      hintLines[i].show(on);
      if (on) hintLines[i].set(state.points[pairs[i][0]], state.points[pairs[i][1]]);
    }

    const win = Core.cycleWindow(n, state.cycle);
    halfPoly.show(win.length > 0);
    if (win.length) halfPoly.set(win.map((j) => state.points[j]));

    const hasDot = state.cycle > 0;
    qDot.show(hasDot);
    qLabel.show(hasDot);
    if (hasDot) {
      const q = Q[state.cycle - 1];
      qDot.set(q);
      qLabel.set(q);
    }

    for (let i = 0; i < handles.length; i++) {
      const on = i < n;
      handles[i].show(on);
      if (on) handles[i].set(state.points[i]);
    }

    nValue.textContent = `${n}-gon`;
    say(describe() + (state.hint
      ? ` The dashed lines join each corner to the one ${Core.halfCount(n)} places further round.`
      : ""));

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state({ n, points: state.points, cycle: state.cycle, hint: state.hint });
  }

  function changeN(up) {
    state = Core.withN(state, Core.stepN(state.n, up), {
      width: view.width,
      height: view.height,
    });
    render();
  }

  nMinus.addEventListener("click", () => changeN(false));
  nPlus.addEventListener("click", () => changeN(true));
  cycleBtn.addEventListener("click", () => {
    state = { ...state, cycle: Core.nextCycle(state.n, state.cycle) };
    render();
  });
  hintBox.addEventListener("change", () => {
    state = { ...state, hint: hintBox.checked };
    render();
  });
  shuffleBtn.addEventListener("click", () => {
    state = Core.shuffle(state, { width: view.width, height: view.height });
    render();
  });

  render();
})();
