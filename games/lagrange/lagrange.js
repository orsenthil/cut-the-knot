"use strict";

/*
 * The page for Lagrange: drawing and input only. The rules are in
 * lagrange-core.js. The board is the applet's 600x370 canvas: a centre line,
 * the interpolating curve, and one draggable handle per dot. The two number
 * fields below the board are the applet's "N =" and "Show polynomial #".
 */

(function () {
  const Core = LagrangeCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const nInput = document.getElementById("nInput");
  const lInput = document.getElementById("lInput");
  const nMinus = document.getElementById("nMinus");
  const nPlus = document.getElementById("nPlus");
  const lMinus = document.getElementById("lMinus");
  const lPlus = document.getElementById("lPlus");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start({});

  /** The line under the board. An illustration has no win or loss to report. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Layers in paint order: the centre line, the curve, then the dots. */
  const axisLayer = board.layer("axis");
  const curveLayer = board.layer("curve");
  const handleLayer = board.layer("handles");

  const axis = board.line({ x: 0, y: Core.HEIGHT / 2 }, { x: Core.WIDTH, y: Core.HEIGHT / 2 }, "axis", axisLayer);
  axis.node.setAttribute("aria-hidden", "true");
  const curve = board.el("path", null, "curve", curveLayer);

  /* One handle per possible dot; the ones beyond N are hidden, not removed,
   * so a visible handle keeps its focus across a redraw. */
  const handles = [];
  for (let i = 0; i < Core.N_MAX; i++) {
    handles.push(board.handle(String(i + 1), { x: 0, y: 0 }, {
      r: 8,
      step: 4,
      shift: 20,
      layer: handleLayer,
      label: `Dot ${i + 1}. Drag it, or focus it and use the arrow keys to move it.`,
      describe: (p) => `at ${Math.round(p.x)} across and ${Math.round(p.y)} down`,
      clamp: (p) => ({
        x: Geom.clamp(p.x, 6, Core.WIDTH - 6),
        y: Geom.clamp(p.y, 6, Core.HEIGHT - 6),
      }),
      onMove: (p) => {
        state = Core.movePoint(state, i, p);
        render();
      },
    }));
  }

  function statusText() {
    if (state.drawL === 0) {
      return state.n === 1 ? "The curve through the single dot." : `The curve through all ${state.n} dots.`;
    }
    if (state.drawL > state.n) {
      const few = state.n === 1 ? "there is only 1 dot" : `there are only ${state.n} dots`;
      return `Polynomial #${state.drawL} needs dot ${state.drawL}, but ${few}: every dot sits at 0.`;
    }
    return `Polynomial #${state.drawL}: dot ${state.drawL} sits at 1 and every other dot at 0.`;
  }

  function render() {
    /* The curve, as one path; a gap becomes a new subpath, and a segment the
     * applet would draw with a non-finite coordinate is left out of the SVG. */
    let d = "";
    let px = null, py = null;
    for (const s of Core.curveSegments(state.points)) {
      if (![s.x1, s.y1, s.x2, s.y2].every(Number.isFinite)) continue;
      if (s.x1 !== px || s.y1 !== py) d += `M ${s.x1} ${s.y1} `;
      d += `L ${s.x2} ${s.y2} `;
      px = s.x2;
      py = s.y2;
    }
    curve.setAttribute("d", d);

    for (let i = 0; i < handles.length; i++) {
      if (i < state.n) handles[i].show(true).set(state.points[i]);
      else handles[i].show(false);
    }

    nInput.value = String(state.n);
    lInput.max = String(state.n);
    lInput.value = String(state.l);
    say(statusText());

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function apply(next) {
    state = next;
    render();
  }

  nInput.addEventListener("change", () => {
    if (nInput.value === "") { render(); return; }
    const value = Number(nInput.value);
    if (Number.isFinite(value)) apply(Core.setN(state, value));
    else render();
  });
  lInput.addEventListener("change", () => {
    if (lInput.value === "") { render(); return; }
    const value = Number(lInput.value);
    if (Number.isFinite(value)) apply(Core.setL(state, value));
    else render();
  });
  nMinus.addEventListener("click", () => apply(Core.setN(state, state.n - 1)));
  nPlus.addEventListener("click", () => apply(Core.setN(state, state.n + 1)));
  lMinus.addEventListener("click", () => apply(Core.setL(state, state.l - 1)));
  lPlus.addEventListener("click", () => apply(Core.setL(state, state.l + 1)));
  resetBtn.addEventListener("click", () => apply(Core.reset(state)));

  render();
})();
