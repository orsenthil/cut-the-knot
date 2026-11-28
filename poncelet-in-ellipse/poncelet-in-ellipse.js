"use strict";

/*
 * The page for Poncelet in Ellipse: drawing and input only. Every construction
 * lives in poncelet-in-ellipse-core.js — the two ellipses, the chosen tangents,
 * the chain of vertices and the closure test.
 *
 * Five focusable Geom handles stand on the four corners of Γ's box and on the
 * solid start point T. Pointer drags go through the viewBox transform; arrow
 * keys move a focused handle (Shift for bigger steps) and keep focus after the
 * redraw. The gap slider and the four buttons match the applet's controls.
 * There is no win or loss: any exploration marks the picture done.
 */

(function () {
  const Core = PonceletInEllipseCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const slider = document.getElementById("gap");
  const lambdaValue = document.getElementById("lambdaValue");
  const view = board.viewBox;
  const MAX_SIDES = 24;

  let state = Core.start({ width: view.width, height: view.height });

  /* Back to front: guides, the two ellipses, the traverse, labels, handles. */
  const guides = board.layer("guides");
  const ellipses = board.layer("ellipses");
  const chainLayer = board.layer("chain");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  const outerRect = board.polygon(state.V, "frame-guide", guides);
  const innerRect = board.polygon(state.V, "inner-guide", guides);
  const outerEllipse = board.el("ellipse", {}, "ellipse-outer", ellipses);
  const innerEllipse = board.el("ellipse", {}, "ellipse-inner", ellipses);
  const focusDots = [board.point(state.T, "focus-dot", 3, guides),
    board.point(state.T, "focus-dot", 3, guides)];
  const sideLines = Array.from({ length: MAX_SIDES }, () =>
    board.segment(state.T, state.T, "side", chainLayer));
  const touchDots = Array.from({ length: MAX_SIDES }, () =>
    board.point(state.T, "touch-dot", 3.5, chainLayer));
  const vertices = Array.from({ length: MAX_SIDES + 1 }, () =>
    board.point(state.T, "vertex-dot", 3, chainLayer));
  const outerLabel = board.label(state.T, "Γ", "curve-label", -18, -8, labelsLayer);
  const innerLabel = board.label(state.T, "γ", "curve-label inner-label", 8, -8, labelsLayer);

  /** Keep a dragged point on the board, and a box corner outside the 10px guard. */
  const inside = (p) => ({
    x: Geom.clamp(p.x, view.x + 5, view.x + view.width - 5),
    y: Geom.clamp(p.y, view.y + 5, view.y + view.height - 5),
  });
  const cornerClamp = (p) => {
    const q = inside(p);
    const c = Core.ellipseFrom(state.V).center;
    const dx = q.x - c.x, dy = q.y - c.y;
    const sx = dx < 0 ? -1 : 1, sy = dy < 0 ? -1 : 1;
    return { x: c.x + sx * Math.max(11, Math.abs(dx)),
      y: c.y + sy * Math.max(11, Math.abs(dy)) };
  };
  const onMove = (p, who) => { state = Core.move(state, who, p) || state; render(); };

  const handles = { V: [], T: null };
  Core.CORNER_NAMES.forEach((name, i) => {
    handles.V.push(board.handle(name, state.V[i], {
      r: 8, step: 3, shift: 9, cls: "geom-handle frame-handle", layer: handlesLayer,
      clamp: cornerClamp, onMove,
      label: `Box corner ${i + 1}. Drag, or focus and use the arrow keys, to reshape the outer ellipse`,
      describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    }));
  });
  handles.T = board.handle("T", state.T, {
    r: 9, step: 3, shift: 9, cls: "geom-handle start-handle", layer: handlesLayer,
    clamp: inside, onMove,
    label: "Solid starting point. Drag along the outer ellipse, or focus and use the arrow keys",
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
  });

  /** #status is how the player's record sees an explored illustration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function draw() {
    const g = Core.geometry(state);
    outerRect.set(state.V);
    innerRect.set(g.innerV).show(g.nested);
    const setEllipse = (node, e) => {
      node.setAttribute("cx", e.center.x);
      node.setAttribute("cy", e.center.y);
      node.setAttribute("rx", Math.abs(e.A));
      node.setAttribute("ry", Math.abs(e.B));
    };
    setEllipse(outerEllipse, g.B);
    setEllipse(innerEllipse, g.S);
    (g.foci || []).forEach((f, i) => focusDots[i].set(f).show(Boolean(g.foci)));
    if (!g.foci) focusDots.forEach((d) => d.show(false));

    for (let i = 0; i < MAX_SIDES; i++) {
      const live = i < g.sides && Core.finite(g.vertices[i]) && Core.finite(g.vertices[i + 1]);
      sideLines[i].set(live ? g.vertices[i] : state.T,
        live ? g.vertices[i + 1] : state.T).show(live);
      const touching = i < g.touch.length && Core.finite(g.touch[i]);
      touchDots[i].set(touching ? g.touch[i] : state.T).show(touching);
    }
    vertices.forEach((dot, i) => {
      const live = i < g.vertices.length && Core.finite(g.vertices[i]);
      dot.set(live ? g.vertices[i] : state.T).show(live);
    });
    outerLabel.set({ x: g.B.center.x + Math.abs(g.B.A) - 8,
      y: g.B.center.y - Math.abs(g.B.B) + 18 });
    innerLabel.set({ x: g.S.center.x - Math.abs(g.S.A) + 6,
      y: g.S.center.y + Math.abs(g.S.B) - 6 }).show(g.nested);
    handles.V.forEach((h, i) => h.set(state.V[i]));
    handles.T.set(state.T);
    slider.value = String(state.lambda);
    lambdaValue.textContent = state.lambda.toFixed(2);
  }

  /** Redraw, speak the picture, and save the plain board-unit position. */
  function render(note) {
    draw();
    say(note || Core.describe(state), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function press(action, note) {
    const next = Core.move(state, action);
    if (!next) return;
    state = next;
    render(note);
  }

  function changeGap() {
    const next = Core.move(state, "lambda", Number(slider.value));
    if (!next) return;
    state = next;
    render();
  }

  function reset() {
    state = Core.start({ width: view.width, height: view.height,
      lambda: state.lambda });
    render("Back to the opening ellipses with just the solid starting point.");
    handles.T.node.focus();
  }

  document.getElementById("addBtn").addEventListener("click", () => press("add"));
  document.getElementById("add5Btn").addEventListener("click", () => press("add5"));
  document.getElementById("removeBtn").addEventListener("click", () => press("remove"));
  document.getElementById("removeAllBtn").addEventListener("click", () => press("removeAll"));
  document.getElementById("resetBtn").addEventListener("click", reset);
  slider.addEventListener("input", changeGap);
  document.addEventListener("keydown", (e) => {
    if (e.target.closest && e.target.closest("#board")) return;
    if (e.target instanceof HTMLButtonElement || e.target instanceof HTMLInputElement) return;
    if (e.key === "a" || e.key === "A") press("add");
    if (e.key === "5") press("add5");
    if (e.key === "z" || e.key === "Z") press("remove");
    if (e.key === "x" || e.key === "X") press("removeAll");
    if (e.key === "r" || e.key === "R") reset();
  });

  board.onTheme(() => render());
  render();
})();
