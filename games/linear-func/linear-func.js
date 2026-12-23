"use strict";

/*
 * The page for Linear Func: drawing and input only. The equation formatter
 * and the position live in linear-func-core.js.
 *
 * The board is one SVG in board units. The origin dot and the scale dot set
 * the view (origin and pixels per grid step); every line has two draggable
 * dots and can also be dragged whole, and a "Duplicate" switch makes the next
 * drag start on a copy, as the applet does. The equation of the selected line
 * is written under the board in the form chosen in the controls.
 */

(function () {
  const Core = LinearFuncCore;
  const svg = document.getElementById("board");
  const board = Geom.board(svg);
  const gridLayer = board.layer("grid");
  const linesLayer = board.layer("lines");
  const traceLayer = board.layer("trace");
  const handlesLayer = board.layer("handles");
  gridLayer.setAttribute("aria-hidden", "true");
  traceLayer.setAttribute("aria-hidden", "true");

  const eqType = document.getElementById("eqType");
  const reduceBox = document.getElementById("reduceBox");
  const gridBox = document.getElementById("gridBox");
  const traceBox = document.getElementById("traceBox");
  const dupBox = document.getElementById("dupBox");
  const removeBtn = document.getElementById("removeBtn");
  const statusEl = document.getElementById("status");

  const W = board.viewBox.width;
  const H = board.viewBox.height;
  const MARGIN = 14;
  const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

  let state = Core.start();
  let drag = null;      // the line being dragged
  let active = null;    // the handle being dragged

  /** Shows the equation under the board. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* ------------------------------------------------------------- the grid */

  function drawGrid() {
    board.clear(gridLayer);
    const { originX, originY, tick } = state.axes;
    if (state.showGrid) {
      for (let x = ((originX % tick) + tick) % tick; x <= W; x += tick) {
        board.el("line", { x1: x, y1: 0, x2: x, y2: H }, "grid-line", gridLayer);
      }
      for (let y = ((originY % tick) + tick) % tick; y <= H; y += tick) {
        board.el("line", { x1: 0, y1: y, x2: W, y2: y }, "grid-line", gridLayer);
      }
    }
    board.el("line", { x1: 0, y1: originY, x2: W, y2: originY }, "axis", gridLayer);
    board.el("line", { x1: originX, y1: 0, x2: originX, y2: H }, "axis", gridLayer);
    for (let i = Math.ceil(-originX / tick); i <= Math.floor((W - originX) / tick); i++) {
      if (i === 0) continue;
      const x = originX + i * tick;
      board.el("line", { x1: x, y1: originY - 3, x2: x, y2: originY + 3 }, "tick", gridLayer);
      board.label({ x, y: originY }, String(i), "tick-label", 0, 15, gridLayer);
    }
    for (let i = Math.ceil((originY - H) / tick); i <= Math.floor(originY / tick); i++) {
      if (i === 0) continue;
      const y = originY - i * tick;
      board.el("line", { x1: originX - 3, y1: y, x2: originX + 3, y2: y }, "tick", gridLayer);
      board.label({ x: originX, y }, String(i), "tick-label", -7, 4, gridLayer);
    }
  }

  /* ------------------------------------------------------------ the lines */

  /* One body and one wide invisible hit line per line; kept so focus and
   * pointer capture survive a redraw. */
  const lineObjs = [];

  function ensureLine(i) {
    while (lineObjs.length <= i) {
      const index = lineObjs.length;
      const body = board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "line-body", linesLayer);
      const hit = board.el("line", {
        tabindex: 0,
        role: "button",
        "aria-label": `Line ${index + 1}`,
      }, "line-hit", linesLayer);
      hit.addEventListener("pointerdown", (e) => beginLineDrag(e, index));
      hit.addEventListener("pointermove", moveLineDrag);
      hit.addEventListener("pointerup", endLineDrag);
      hit.addEventListener("pointercancel", endLineDrag);
      hit.addEventListener("keydown", (e) => lineKey(e, index));
      lineObjs.push({ body, hit });
    }
    return lineObjs[i];
  }

  function beginLineDrag(e, index) {
    e.preventDefault();
    state = Core.selectLine(state, index);
    if (state.duplicate) {
      state = Core.duplicateLine(state);
      state = Core.setOption(state, "duplicate", false);
      index = state.selected;
      render();
    }
    drag = {
      index,
      start: board.toLocal(e.clientX, e.clientY),
      from: JSON.parse(JSON.stringify(state.lines[index])),
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.focus();
  }

  function moveLineDrag(e) {
    if (!drag) return;
    const q = board.toLocal(e.clientX, e.clientY);
    const a = Core.toModel(state.axes, drag.start), b = Core.toModel(state.axes, q);
    const dx = Math.round(b.x - a.x), dy = Math.round(b.y - a.y);
    state = Core.setLine(state, drag.index,
      { x: drag.from.p1.x + dx, y: drag.from.p1.y + dy },
      { x: drag.from.p2.x + dx, y: drag.from.p2.y + dy });
    render();
  }

  function endLineDrag() {
    drag = null;
  }

  function lineKey(e, index) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      state = Core.selectLine(state, index);
      if (state.duplicate) {
        state = Core.duplicateLine(state);
        state = Core.setOption(state, "duplicate", false);
        render();
        lineObjs[state.selected].hit.focus();
      } else {
        render();
      }
      return;
    }
    const d = ARROWS[e.key];
    if (!d) return;
    e.preventDefault();
    const s = e.shiftKey ? 5 : 1;
    /* ARROWS is in board units (y down); the model's y points up. */
    state = Core.moveLine(Core.selectLine(state, index), index, d[0] * s, -d[1] * s);
    render();
  }

  /* ----------------------------------------------------------- the handles */

  const pointHandles = [];   // [{ p1, p2 }] per line
  let centerHandle = null;
  let scaleHandle = null;

  /* A focusable, draggable dot. Pointer moves and arrow keys both go through
   * clamp() and onMove(); onMove() redraws, and render() puts the dot back at
   * the position the state implies. */
  function makeHandle(name, opts) {
    const node = board.el("circle", {
      r: opts.r,
      tabindex: 0,
      "aria-label": opts.label,
    }, "geom-handle " + (opts.cls || ""), handlesLayer);
    const api = {
      name,
      node,
      point: { x: 0, y: 0 },
      set(q) {
        api.point = { x: q.x, y: q.y };
        node.setAttribute("cx", q.x);
        node.setAttribute("cy", q.y);
        if (opts.describe) node.setAttribute("aria-label", opts.label + ". " + opts.describe(q));
        return api;
      },
      show(on) { node.style.display = on ? "" : "none"; return api; },
    };
    const where = (q) => (opts.clamp ? opts.clamp(q) : q);
    node.addEventListener("keydown", (e) => {
      const d = ARROWS[e.key];
      if (!d) return;
      e.preventDefault();
      const base = typeof opts.step === "function" ? opts.step() : opts.step;
      const step = e.shiftKey ? base * 5 : base;
      opts.onMove(where({ x: api.point.x + d[0] * step, y: api.point.y + d[1] * step }));
    });
    node.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      node.focus();
      node.setPointerCapture(e.pointerId);
      active = api;
    });
    node.addEventListener("pointermove", (e) => {
      if (active !== api) return;
      opts.onMove(where(board.toLocal(e.clientX, e.clientY)));
    });
    const stop = () => { active = null; };
    node.addEventListener("pointerup", stop);
    node.addEventListener("pointercancel", stop);
    return api;
  }

  const snap = (q) => Core.modelToReal(state.axes, Core.nearest(state.axes, q));

  function ensurePointHandles(i) {
    while (pointHandles.length <= i) {
      const index = pointHandles.length;
      const make = (which) => makeHandle(`${which}${index + 1}`, {
        r: 11,
        cls: "endpoint-handle",
        label: `Point ${which === "p1" ? "A" : "B"} of line ${index + 1}`,
        describe: (q) => {
          const m = Core.nearest(state.axes, q);
          return `At (${m.x}, ${m.y}) on the grid; arrow keys move it one grid step.`;
        },
        step: () => state.axes.tick,
        clamp: snap,
        onMove: (q) => {
          const m = Core.nearest(state.axes, q);
          const p = state.lines[index][which];
          state = Core.selectLine(state, index);
          state = Core.moveEndpoint(state, index, which, m.x - p.x, m.y - p.y);
          render();
        },
      });
      pointHandles.push({ p1: make("p1"), p2: make("p2") });
    }
    return pointHandles[i];
  }

  function ensureCenterHandle() {
    if (centerHandle) return centerHandle;
    centerHandle = makeHandle("origin", {
      r: 8,
      cls: "center-handle",
      label: "The origin",
      describe: (q) => `At (${Math.round(q.x)}, ${Math.round(q.y)}) on the board; arrow keys move the axes.`,
      step: 10,
      clamp: (q) => ({ x: Geom.clamp(q.x, MARGIN, W - MARGIN), y: Geom.clamp(q.y, MARGIN, H - MARGIN) }),
      onMove: (q) => {
        state = Core.setOption(state, "axes", { originX: Math.round(q.x), originY: Math.round(q.y) });
        render();
      },
    });
    return centerHandle;
  }

  function ensureScaleHandle() {
    if (scaleHandle) return scaleHandle;
    scaleHandle = makeHandle("scale", {
      r: 8,
      cls: "scale-handle",
      label: "The scale",
      describe: () => `One grid step is ${state.axes.tick} pixels; arrow keys change it.`,
      step: 5,
      clamp: (q) => ({ x: Geom.clamp(q.x, MARGIN, W - MARGIN), y: state.axes.originY }),
      onMove: (q) => {
        const tick = Math.max(state.axes.minTick, Math.round(Math.abs(q.x - state.axes.originX)));
        state = Core.setOption(state, "axes", { tick });
        render();
      },
    });
    return scaleHandle;
  }

  /* ------------------------------------------------------------- the render */

  function render() {
    drawGrid();

    lineObjs.forEach((o) => {
      o.body.show(false);
      o.hit.style.display = "none";
    });
    state.lines.forEach((line, i) => {
      const o = ensureLine(i);
      const a = Core.modelToReal(state.axes, line.p1), b = Core.modelToReal(state.axes, line.p2);
      o.body.set(a, b).show(true);
      o.body.node.setAttribute("class", "line-body" + (i === state.selected ? " selected" : ""));
      o.hit.style.display = "";
      o.hit.setAttribute("x1", a.x); o.hit.setAttribute("y1", a.y);
      o.hit.setAttribute("x2", b.x); o.hit.setAttribute("y2", b.y);
      o.hit.setAttribute("aria-label",
        `Line ${i + 1}, through (${line.p1.x}, ${line.p1.y}) and (${line.p2.x}, ${line.p2.y})` +
        `${i === state.selected ? ", selected" : ""}. Press Enter to select it; arrow keys move it.`);
    });

    state.lines.forEach((_, i) => ensurePointHandles(i));
    pointHandles.forEach((h, i) => {
      const on = i < state.lines.length;
      h.p1.show(on); h.p2.show(on);
      if (!on) return;
      h.p1.set(Core.modelToReal(state.axes, state.lines[i].p1));
      h.p2.set(Core.modelToReal(state.axes, state.lines[i].p2));
    });

    const axes = state.axes;
    ensureCenterHandle().set({ x: axes.originX, y: axes.originY });
    ensureScaleHandle().set({ x: axes.originX + axes.tick, y: axes.originY });

    const eq = Core.selectedEquation(state);
    say(eq === null ? "This form is undefined for this line: move its points apart." : eq);

    eqType.value = String(state.type);
    reduceBox.checked = state.reduced;
    gridBox.checked = state.showGrid;
    traceBox.checked = state.trace;
    dupBox.checked = state.duplicate;
    removeBtn.disabled = state.lines.length <= 1;

    if (window.Track) window.Track.state(state);
  }

  /* ------------------------------------------------------------ the trace */

  const traceH = board.line({ x: 0, y: 0 }, { x: 0, y: 0 }, "trace", traceLayer);
  const traceV = board.line({ x: 0, y: 0 }, { x: 0, y: 0 }, "trace", traceLayer);
  const showTrace = (on) => { traceH.show(on); traceV.show(on); };
  showTrace(false);

  svg.addEventListener("pointermove", (e) => {
    if (!state.trace) return;
    const q = board.toLocal(e.clientX, e.clientY);
    traceH.set({ x: 0, y: q.y }, { x: state.axes.originX, y: q.y });
    traceV.set({ x: q.x, y: 0 }, { x: q.x, y: state.axes.originY });
    showTrace(true);
  });
  svg.addEventListener("pointerleave", () => showTrace(false));

  /* ----------------------------------------------------------- the controls */

  Core.TYPES.forEach((name, i) => {
    const option = document.createElement("option");
    option.value = String(i);
    option.textContent = name;
    eqType.appendChild(option);
  });
  eqType.addEventListener("change", () => { state = Core.setOption(state, "type", Number(eqType.value)); render(); });
  reduceBox.addEventListener("change", () => { state = Core.setOption(state, "reduced", reduceBox.checked); render(); });
  gridBox.addEventListener("change", () => { state = Core.setOption(state, "showGrid", gridBox.checked); render(); });
  traceBox.addEventListener("change", () => {
    state = Core.setOption(state, "trace", traceBox.checked);
    if (!traceBox.checked) showTrace(false);
    render();
  });
  dupBox.addEventListener("change", () => { state = Core.setOption(state, "duplicate", dupBox.checked); render(); });
  removeBtn.addEventListener("click", () => { state = Core.removeLastLine(state); render(); });

  render();
})();
