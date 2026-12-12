"use strict";

/*
 * represent.js -- the page for Represent: drawing and input only. The rules
 * and the geometry are in represent-core.js.
 *
 * The board shows Alexander Bogomolny's two pictures side by side: on the
 * left the star {N/Q}, whose dot k sits at angle k*Q*360/N, and on the right
 * (behind the Hint checkbox, as in the applet) the same dots stretched into a
 * plain loop, in thread order. A drag from an empty dot to one of its
 * neighbours puts a coin on the far end; a tap-then-tap and the keyboard do
 * the same thing. N and Q are changed with steppers, with the applet's ranges
 * and its rule that one pulls the other: Q never exceeds N-1.
 */

(() => {
  const C = RepresentCore;
  const W = 400;
  const H = 270;
  const THRESHOLD = C.DEFAULT_THRESHOLD;

  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const symbolEl = document.getElementById("symbol");
  const nVal = document.getElementById("nVal");
  const qVal = document.getElementById("qVal");
  const hintBox = document.getElementById("hintBox");

  const edgeLayer = board.layer("edges");
  const loopLayer = board.layer("loop");
  const dotLayer = board.layer("dots");
  const labelLayer = board.layer("labels");
  const dragLayer = board.layer("drag");

  let state = C.start();
  let selection = -1;
  let drag = null;

  let starEdges = [];
  let loopEdges = [];
  let dotNodes = [];
  let dotLabels = [];
  let loopDots = [];
  let loopLabels = [];
  let dragLine = null;
  let captionLeft = null;
  let captionRight = null;

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const outward = (p, c, by) => {
    const dx = p.x - c.x;
    const dy = p.y - c.y;
    const d = Math.hypot(dx, dy);
    if (!d) return { x: p.x, y: p.y - by };
    return { x: p.x + (dx / d) * by, y: p.y + (dy / d) * by };
  };

  /* Build every SVG element for the current N. Only the parameters rebuild
     the board, so a focused dot survives every coin and every drag. */
  function build() {
    for (const l of [edgeLayer, loopLayer, dotLayer, labelLayer, dragLayer]) board.clear(l);
    starEdges = [];
    loopEdges = [];
    dotNodes = [];
    dotLabels = [];
    loopDots = [];
    loopLabels = [];

    const g = C.layout(state.n, state.q, W, H);
    for (let k = 0; k < state.n; k++) {
      const next = (k + 1) % state.n;
      starEdges.push(board.segment(g.leftDots[k], g.leftDots[next], "star-edge", edgeLayer));
      loopEdges.push(board.segment(g.rightDots[k], g.rightDots[next], "loop-edge", loopLayer));

      const node = board.el("circle", { cx: g.leftDots[k].x, cy: g.leftDots[k].y, r: 7 }, "dot", dotLayer);
      node.setAttribute("tabindex", "0");
      node.setAttribute("role", "button");
      node.addEventListener("pointerdown", (e) => onDotDown(k, e));
      node.addEventListener("keydown", (e) => onDotKey(k, e));
      dotNodes.push(node);

      const lp = outward(g.leftDots[k], g.leftCenter, 13);
      dotLabels.push(board.label(lp, String(k + 1), "dot-label", 0, 0, labelLayer));

      loopDots.push(board.el("circle", { cx: g.rightDots[k].x, cy: g.rightDots[k].y, r: 6 }, "loop-dot", loopLayer));
      const rp = outward(g.rightDots[k], g.rightCenter, 12);
      loopLabels.push(board.label(rp, String(k + 1), "dot-label", 0, 0, loopLayer));
    }

    captionLeft = board.label({ x: g.leftCenter.x, y: H - 8 }, "", "caption", 0, 0, labelLayer);
    captionRight = board.label({ x: g.rightCenter.x, y: H - 8 }, "", "caption", 0, 0, loopLayer);
    dragLine = board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "drag-line", dragLayer);
  }

  function render() {
    const g = C.layout(state.n, state.q, W, H);
    const flags = C.flags(state);
    const blank = C.blank(state.n, state.q);

    symbolEl.textContent = C.symbol(state);
    nVal.textContent = String(state.n);
    qVal.textContent = String(state.q);
    hintBox.checked = state.hint;

    for (let k = 0; k < state.n; k++) {
      const node = dotNodes[k];
      let cls = "dot";
      if (flags[k]) cls += " coin";
      if (k === selection) cls += " selected";
      if (drag && drag.end === k) cls += " target";
      if (blank) cls += " blank";
      node.setAttribute("class", cls);
      node.setAttribute("aria-label",
        "Dot " + (k + 1) + ": " + (flags[k] ? "coin" : "empty") +
        (k === selection ? ", picked" : "") +
        (drag && drag.end === k ? ", the dot a coin would go to" : ""));

      dotLabels[k].set(outward(g.leftDots[k], g.leftCenter, 13), String(k + 1));
      loopDots[k].setAttribute("class", "loop-dot" + (flags[k] ? " image" : ""));
      loopLabels[k].set(outward(g.rightDots[k], g.rightCenter, 12), String(k + 1));
    }

    for (const e of starEdges) e.node.setAttribute("class", blank ? "star-edge faint" : "star-edge");
    loopLayer.style.display = state.hint ? "" : "none";
    captionLeft.set({ x: g.leftCenter.x, y: H - 8 }, "star " + C.symbol(state));
    captionRight.set({ x: g.rightCenter.x, y: H - 8 }, "the same " + state.n + " dots as one loop");

    if (drag && drag.moving && selection >= 0) {
      dragLine.set(g.leftDots[selection], drag.moving);
      dragLine.show(true);
    } else {
      dragLine.show(false);
    }

    let tip = "";
    if (drag && drag.end >= 0) tip = " Release near dot " + (drag.end + 1) + " to put a coin there.";
    else if (selection >= 0) tip = " Now pick dot " + C.neighbours(state.n, selection).map((i) => i + 1).join(" or ") + ", or drag to one.";
    say(C.describe(state) + tip, C.result(state) ? "done" : state.explored ? "done" : null);

    if (window.Track) {
      window.Track.state({
        n: state.n,
        q: state.q,
        reached: state.reached.slice(),
        hint: state.hint,
        moves: state.moves,
        goal: C.goal(state),
      });
    }
  }

  function commit(from, to) {
    const next = C.place(state, from, to);
    if (!next) return;
    state = next;
    selection = -1;
    drag = null;
    render();
  }

  /* ------------------------------------------------------------- pointer */

  function onDotDown(k, e) {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    if (e.currentTarget.focus) e.currentTarget.focus();
    if (C.blank(state.n, state.q) || C.isReached(state, k)) {
      selection = -1;
      render();
      return;
    }
    if (selection >= 0 && selection !== k && C.canPlace(state, selection, k)) {
      commit(selection, k);
      return;
    }
    selection = k;
    drag = C.press(state, k);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp, { once: true });
    render();
  }

  function onPointerMove(e) {
    if (!drag) return;
    const p = board.toLocal(e.clientX, e.clientY);
    drag = C.drag(state, drag, p, W, H, THRESHOLD);
    render();
  }

  function onPointerUp() {
    window.removeEventListener("pointermove", onPointerMove);
    if (drag) {
      const r = C.release(state, drag, THRESHOLD);
      if (r.placed >= 0) {
        state = r.state;
        selection = -1;
      } else if (drag.end >= 0) {
        selection = -1;
      }
      drag = null;
    }
    render();
  }

  /* ------------------------------------------------------------ keyboard */

  function onDotKey(k, e) {
    if (e.key === "Escape") {
      selection = -1;
      drag = null;
      render();
      return;
    }
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    if (C.blank(state.n, state.q) || C.isReached(state, k)) return;
    if (selection >= 0 && selection !== k && C.canPlace(state, selection, k)) {
      commit(selection, k);
      return;
    }
    selection = selection === k ? -1 : k;
    render();
  }

  /* ------------------------------------------------------------- controls */

  function change(next) {
    state = next;
    selection = -1;
    drag = null;
    build();
    render();
  }

  document.getElementById("nDown").addEventListener("click", () => change(C.setN(state, state.n - 1)));
  document.getElementById("nUp").addEventListener("click", () => change(C.setN(state, state.n + 1)));
  document.getElementById("qDown").addEventListener("click", () => change(C.setQ(state, state.q - 1)));
  document.getElementById("qUp").addEventListener("click", () => change(C.setQ(state, state.q + 1)));
  document.getElementById("resetBtn").addEventListener("click", () => change(C.reset(state)));
  hintBox.addEventListener("change", () => {
    state = C.setHint(state, hintBox.checked);
    render();
  });

  build();
  render();
})();
