"use strict";

/*
 * The page for Fibonacci Dissection: drawing and input only; the pieces and
 * the way they move are in fibonacci-dissection-core.js. An SVG
 * board holds the cut square on the left, the gridded rectangle on the right
 * and, as in the applet, three pairs of eyes that follow the pointer and open
 * wide when all four pieces are in the rectangle. Drag a piece (anywhere on
 * it, or by its dot), or focus its dot and use the arrow keys.
 */

(function () {
  const Core = FibonacciDissectionCore;
  const statusEl = document.getElementById("status");
  const areasEl = document.getElementById("areas");
  const sizeEl = document.getElementById("size");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  const eyesLayer = board.layer("eyes");
  eyesLayer.setAttribute("aria-hidden", "true");
  const piecesLayer = board.layer("pieces");
  const gridLayer = board.layer("grid");
  const guideLayer = board.layer("guide");
  const handlesLayer = board.layer("handles");

  let state = Core.start();
  let pointer = { x: 0, y: 0 };
  let drag = null; // a piece held by its body: {id, dx, dy}
  let lastPlaced = [false, false, false, false];
  let message = "";

  /** A line under the board; "done" once all four pieces are in the rectangle. */
  function say(text, kind) {
    if (statusEl.textContent !== text) statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* ---------------------------------------------------------------- eyes */

  const eyes = [];
  for (const t of [{ x: 50, y: 20, w: 40, h: 20 }, { x: 416, y: 30, w: 40, h: 20 }, { x: 200, y: 10, w: 60, h: 30 }]) {
    const r = Math.min(t.w, t.h) / 2;
    for (const cx of [t.x + r, t.x + t.w - r]) {
      const centre = { x: cx, y: t.y + r };
      board.circle(centre, r, "eye-white", eyesLayer);
      const iris = board.point(centre, "eye-iris", r / 2, eyesLayer);
      // The half-closed lid: the upper half of the eye.
      const lid = board.el("path", { d: `M ${centre.x - r} ${centre.y} A ${r} ${r} 0 0 1 ${centre.x + r} ${centre.y} Z` }, "eye-lid", eyesLayer);
      eyes.push({ centre, r, iris, lid });
    }
  }

  function updateEyes() {
    const full = Core.result(state) === "done";
    for (const e of eyes) {
      let at = e.centre;
      const dx = pointer.x - e.centre.x, dy = pointer.y - e.centre.y, d = Math.hypot(dx, dy);
      if (!full && d > 0.001) at = { x: e.centre.x + (dx / d) * (e.r / 2), y: e.centre.y + (dy / d) * (e.r / 2) };
      e.iris.set(at);
      e.lid.style.display = full ? "none" : "";
    }
  }

  /* -------------------------------------------------- pieces and handles */

  const polys = Core.KEYS.map((key, id) => {
    const p = board.polygon([{ x: 0, y: 0 }], "piece piece-" + key, piecesLayer);
    p.node.dataset.id = String(id);
    return p;
  });

  const clampToBoard = (q) => ({ x: Geom.clamp(q.x, Core.VIEW_LEFT, Core.VIEW_RIGHT), y: Geom.clamp(q.y, 0, Core.HEIGHT) });

  function dragTo(id, centre) {
    const piece = Core.pieces(state.n)[id];
    apply({ type: "drag", id, dx: centre.x - piece.from.x, dy: centre.y - piece.from.y });
  }

  const handles = Core.KEYS.map((key, id) => board.handle(key, Core.centreOf(state, id), {
    r: 9,
    step: 5,
    shift: 25,
    cls: "geom-handle handle-" + key,
    label: `The ${Core.NAMES[id]}. Drag it, or use the arrow keys (Shift for bigger steps)`,
    describe: () => (Core.placed(state, id) ? "It is in its place in the rectangle." : "It is not in place yet."),
    clamp: clampToBoard,
    layer: handlesLayer,
    onMove: (p) => dragTo(id, p),
  }));

  board.root.addEventListener("pointerdown", (e) => {
    pointer = board.toLocal(e.clientX, e.clientY);
    updateEyes();
    const handle = handles.findIndex((h) => h.node === e.target);
    if (handle >= 0) {
      state = Core.raise(state, handle);
      render();
      return;
    }
    const id = polys.findIndex((p) => p.node === e.target);
    if (id < 0) return;
    e.preventDefault();
    const centre = Core.centreOf(state, id);
    drag = { id, dx: centre.x - pointer.x, dy: centre.y - pointer.y };
    state = Core.raise(state, id);
    board.root.setPointerCapture(e.pointerId);
    render();
  });
  board.root.addEventListener("pointermove", (e) => {
    pointer = board.toLocal(e.clientX, e.clientY);
    if (drag) {
      e.preventDefault();
      dragTo(drag.id, { x: pointer.x + drag.dx, y: pointer.y + drag.dy });
    } else updateEyes();
  });
  const endDrag = () => { drag = null; };
  board.root.addEventListener("pointerup", endDrag);
  board.root.addEventListener("pointercancel", endDrag);
  board.root.addEventListener("lostpointercapture", endDrag);

  /* ------------------------------------------------------ the two grids */

  let gridN = null;
  function drawGrids() {
    if (gridN === state.n) return;
    gridN = state.n;
    board.clear(gridLayer);
    board.clear(guideLayer);
    const L = Core.layout(state.n);
    const lines = (x, y, cols, rows) => {
      const cls = "grid" + (L.cell < 4 ? " fine" : "");
      for (let j = 0; j <= rows; j++) board.segment({ x, y: y + L.cell * j }, { x: x + L.cell * cols, y: y + L.cell * j }, cls, gridLayer);
      for (let i = 0; i <= cols; i++) board.segment({ x: x + L.cell * i, y }, { x: x + L.cell * i, y: y + L.cell * rows }, cls, gridLayer);
    };
    lines(L.x, L.y, L.a, L.a);
    lines(L.rectX, L.rectY, L.b, L.d);
    // The applet outlines, in the rectangle, where the two four-sided pieces go.
    for (const p of Core.pieces(state.n).slice(2)) board.polygon(p.target, "guide", guideLayer);
  }

  /* -------------------------------------------------------------- render */

  function describeResult(F) {
    const sizes = `${F.a} × ${F.a} = ${F.square} cells have become ${F.b} × ${F.d} = ${F.rectangle}`;
    return F.kind === "gap"
      ? `All four are in: ${sizes}. Look along the slanted line: a thin gap of exactly 1 cell is hiding there.`
      : `All four are in: ${sizes}. Look along the slanted line: the pieces overlap there by exactly 1 cell.`;
  }

  let shownOrder = "";
  function render() {
    const F = Core.facts(state.n);
    drawGrids();
    for (let id = 0; id < 4; id++) {
      polys[id].set(Core.shape(state, id));
      handles[id].set(Core.centreOf(state, id));
    }
    // The piece picked up last is drawn on top; the dots keep their Tab order.
    if (shownOrder !== state.order.join()) {
      shownOrder = state.order.join();
      for (const id of state.order) piecesLayer.appendChild(polys[id].node);
    }
    updateEyes();
    areasEl.textContent = `Square: ${F.a} × ${F.a} = ${F.square} cells. Rectangle: ${F.b} × ${F.d} = ${F.rectangle} cells.`;
    const result = Core.result(state);
    say(result ? describeResult(F) : message, result);
    if (window.Track) window.Track.state(state);
  }

  /** Makes a move and says what changed. */
  function apply(m) {
    const next = Core.move(state, m);
    if (!next) return;
    state = next;
    const now = [0, 1, 2, 3].map((id) => Core.placed(state, id));
    const changed = now.findIndex((v, id) => v !== lastPlaced[id]);
    if (changed >= 0) {
      const count = now.filter(Boolean).length;
      message = `The ${Core.NAMES[changed]} ${now[changed] ? "clicked into place" : "left its place"}: ${count} of 4 pieces in the rectangle.`;
    }
    lastPlaced = now;
    render();
  }

  function fresh(n, text) {
    state = Core.start({ n });
    lastPlaced = [false, false, false, false];
    pointer = { x: 0, y: 0 };
    message = text;
    render();
  }

  for (let n = Core.N_MIN; n <= Core.N_MAX; n++) {
    const side = Core.facts(n).a;
    const option = document.createElement("option");
    option.value = String(n);
    option.textContent = `${n}: square ${side} × ${side}`;
    sizeEl.appendChild(option);
  }
  sizeEl.value = String(state.n);
  sizeEl.addEventListener("change", () => fresh(Number(sizeEl.value), "A new square, cut the same way. Drag the pieces into the rectangle."));
  resetBtn.addEventListener("click", () => fresh(state.n, "All four pieces are back in the square."));

  fresh(state.n, "Drag the four pieces from the square into the rectangle.");
})();
