"use strict";

/*
 * Two Circle Families: drawing and input only. The pairings, families and
 * constants live in two-circle-families-core.js. The board is one SVG: the
 * applet's own 400 by 300 pixel layout, zoomed to fit the drawn circles,
 * with the two foci as draggable handles. Dragging a focus sideways (or
 * moving it with the arrow keys) changes only Dist — the foci stay
 * symmetric about the centre midline, exactly as the applet placed them.
 * Sliders keep the panel's ranges, and the three mode buttons are its
 * Ellipse / Parabola / Hyperbola checkboxes. Nothing can be won or lost:
 * any change marks the demo explored, which the record sees as "done".
 */

(() => {
  const Core = TwoCircleFamiliesCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const unitRange = document.getElementById("unitRange");
  const distRange = document.getElementById("distRange");
  const shiftRange = document.getElementById("shiftRange");
  const unitOut = document.getElementById("unitOut");
  const distOut = document.getElementById("distOut");
  const shiftOut = document.getElementById("shiftOut");
  const resetBtn = document.getElementById("newBtn");
  const modeBtns = Array.from(document.querySelectorAll("[data-which]"));

  const BOARD_W = 640;
  const BOARD_H = 420;
  const MARGIN = 22;
  /* Pool sizes above anything the applet's ranges can draw on 400 by 300:
     at most 71 radii (Unit 5, Dist 50), 80 lines (Unit 5), and crossings
     bounded by the pairs above. */
  const MAX_RADII = 80;
  const MAX_LINES = 84;
  const MAX_DOTS = 200;
  const DOT_R = 4;

  let state = Core.start({});
  let fit = null; // {s, ox, oy, minX, minY} virtual pixels -> board units
  let dragFit = null; // frozen at pointerdown, so a drag keeps one scale

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Paint order: guides, circle families and lines, dots, labels, foci. */
  const guides = board.layer("guides");
  const famLayer = board.layer("families");
  const dotsLayer = board.layer("dots");
  const labels = board.layer("labels");
  const tops = board.layer("handles");

  const axis = board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "axis", guides);
  const directrix = board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "directrix", famLayer);
  const leftCircles = [];
  const rightCircles = [];
  const familyLines = [];
  const dots = [];
  for (let i = 0; i < MAX_RADII; i++) {
    leftCircles.push(board.circle({ x: -1000, y: -1000 }, 0, "fam-circle fam-circle-l", famLayer));
    rightCircles.push(board.circle({ x: -1000, y: -1000 }, 0, "fam-circle fam-circle-r", famLayer));
  }
  for (let i = 0; i < MAX_LINES; i++) {
    familyLines.push(board.segment({ x: -1000, y: 0 }, { x: -1000, y: 0 }, "fam-line", famLayer));
  }
  for (let i = 0; i < MAX_DOTS; i++) {
    dots.push(board.point({ x: -1000, y: -1000 }, "locus-dot", DOT_R, dotsLayer));
  }
  const labelF1 = board.label({ x: 0, y: 0 }, "F1", "pt-label", -8, -20, labels);
  const labelF2 = board.label({ x: 0, y: 0 }, "F2", "pt-label", -8, -20, labels);
  const labelDirectrix = board.label({ x: 0, y: 0 }, "directrix", "small-label", 0, 0, labels);

  function computeFit(lay) {
    const b = lay.bounds;
    const bw = Math.max(1, b.maxX - b.minX);
    const bh = Math.max(1, b.maxY - b.minY);
    const s = Math.min((BOARD_W - 2 * MARGIN) / bw, (BOARD_H - 2 * MARGIN) / bh);
    fit = {
      s: s,
      minX: b.minX, minY: b.minY,
      ox: (BOARD_W - bw * s) / 2,
      oy: (BOARD_H - bh * s) / 2,
    };
  }
  const map = (p) => ({
    x: fit.ox + (p.x - fit.minX) * fit.s,
    y: fit.oy + (p.y - fit.minY) * fit.s,
  });
  const mapX = (x) => fit.ox + (x - fit.minX) * fit.s;
  const unmapX = (x) => fit.minX + (x - fit.ox) / fit.s;

  /* Dragging a focus: only its x matters, along the applet's midline. */
  function distFromFocusX(virtualX, isLeft) {
    const centre = Core.VIRTUAL_WIDTH / 2;
    const d = isLeft
      ? (2 * (centre - virtualX)) / state.unit
      : (2 * (virtualX - centre)) / state.unit;
    return Core.clamp(Math.round(d), Core.MIN_DIST, Core.MAX_DIST);
  }
  function clampFocus(q, isLeft, layY) {
    const centre = Core.VIRTUAL_WIDTH / 2;
    const lo = centre - (Core.MAX_DIST * state.unit) / 2;
    const hi = centre - (Core.MIN_DIST * state.unit) / 2;
    const vx = isLeft
      ? Core.clamp(unmapX(q.x), lo, hi)
      : Core.clamp(unmapX(q.x), Core.VIRTUAL_WIDTH - hi, Core.VIRTUAL_WIDTH - lo);
    return { x: mapX(vx), y: fit.oy + (layY - fit.minY) * fit.s };
  }

  const f1Handle = board.handle("F1", { x: 160, y: 210 }, {
    r: 11, step: 5, shift: 3, cls: "focus-handle", layer: tops,
    label: "Left focus F1. Drag sideways, or focus it and use the left and right arrow keys, to change the distance between the foci",
    describe: () => `left focus, foci ${state.dist} units apart`,
    clamp: (q) => clampFocus(q, true, Math.trunc(Core.VIRTUAL_HEIGHT / 2)),
    onMove: (p) => {
      state = Core.setDist(state, distFromFocusX(unmapX(p.x), true));
      render();
    },
  });
  const f2Handle = board.handle("F2", { x: 480, y: 210 }, {
    r: 11, step: 5, shift: 3, cls: "focus-handle", layer: tops,
    label: "Right focus F2. Drag sideways, or focus it and use the left and right arrow keys, to change the distance between the foci",
    describe: () => `right focus, foci ${state.dist} units apart`,
    clamp: (q) => clampFocus(q, false, Math.trunc(Core.VIRTUAL_HEIGHT / 2)),
    onMove: (p) => {
      state = Core.setDist(state, distFromFocusX(unmapX(p.x), false));
      render();
    },
  });

  function render() {
    const lay = Core.layout(state);
    computeFit(lay);
    if (dragFit) fit = dragFit; // keep the dragged focus under the pointer
    const inParabola = state.which === "parabola";

    const axisA = map({ x: lay.bounds.minX, y: lay.y0 });
    const axisB = map({ x: lay.bounds.maxX, y: lay.y0 });
    axis.set(axisA, axisB);

    for (let i = 0; i < MAX_RADII; i++) {
      const on = i < lay.radiiPx.length;
      leftCircles[i]
        .set(map(lay.leftCentre), on ? lay.radiiPx[i] * fit.s : 0)
        .show(on);
      rightCircles[i]
        .set(map(lay.rightCentre), on ? lay.radiiPx[i] * fit.s : 0)
        .show(on && !inParabola);
    }
    for (let i = 0; i < MAX_LINES; i++) {
      const on = inParabola && i < lay.lineXs.length;
      const x = on ? mapX(lay.lineXs[i]) : -1000;
      familyLines[i].set({ x: x, y: 0 }, { x: x, y: BOARD_H }).show(on);
    }
    const dx = mapX(lay.directrixX);
    directrix.set({ x: dx, y: 0 }, { x: dx, y: BOARD_H }).show(inParabola);
    labelDirectrix
      .set({ x: Core.clamp(dx, 6, BOARD_W - 70), y: 20 }, "directrix")
      .show(inParabola);

    const flat = [];
    for (const pair of lay.pairs) for (const p of pair.points) flat.push(p);
    for (let i = 0; i < MAX_DOTS; i++) {
      if (i < flat.length) dots[i].set(map(flat[i]), DOT_R).show(true);
      else dots[i].show(false);
    }

    f1Handle.set(map(lay.leftCentre));
    f2Handle.set(map(lay.rightCentre));
    f2Handle.show(!inParabola);
    labelF1.set(map(lay.leftCentre), "F1", -8, -20).show(true);
    labelF2.set(map(lay.rightCentre), "F2", -8, -20).show(!inParabola);

    unitRange.value = String(state.unit);
    distRange.value = String(state.dist);
    shiftRange.value = String(state.shift);
    unitOut.textContent = String(state.unit);
    distOut.textContent = String(state.dist);
    shiftOut.textContent = String(state.shift);
    for (const btn of modeBtns) {
      const active = btn.dataset.which === state.which;
      btn.setAttribute("aria-pressed", String(active));
    }

    say(Core.describe(state, lay), Core.result(state));
    // The position, for the player's record and the tutor (applet units).
    if (window.Track) window.Track.state(state);
  }

  unitRange.addEventListener("input", () => {
    state = Core.setUnit(state, Number(unitRange.value));
    render();
  });
  distRange.addEventListener("input", () => {
    state = Core.setDist(state, Number(distRange.value));
    render();
  });
  shiftRange.addEventListener("input", () => {
    state = Core.setShift(state, Number(shiftRange.value));
    render();
  });
  for (const btn of modeBtns) {
    btn.addEventListener("click", () => {
      state = Core.setWhich(state, btn.dataset.which);
      render();
    });
  }
  resetBtn.addEventListener("click", () => {
    state = Core.start({});
    render();
  });

  /* Freeze the zoom while a focus is dragged; refit on release. */
  const svgEl = document.getElementById("board");
  svgEl.addEventListener("pointerdown", (e) => {
    if (e.target === f1Handle.node || e.target === f2Handle.node) dragFit = fit;
  });
  const endDrag = () => {
    if (dragFit) { dragFit = null; render(); }
  };
  svgEl.addEventListener("pointerup", endDrag);
  svgEl.addEventListener("pointercancel", endDrag);

  board.onTheme(render);
  render();
})();
