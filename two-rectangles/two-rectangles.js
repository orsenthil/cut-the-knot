"use strict";

/*
 * Two Rectangles — drawing and input only; the geometry is in
 * two-rectangles-core.js. Four dots on the bottom row slide sideways
 * (never up or down) and set the widths of two rectangles of one common
 * area. Each rectangle is cut by two slanted segments into two corner
 * triangles and a middle parallelogram. "Colorful" shades those pieces,
 * and "Show hint" marks the matching triangle sides with ticks and drops
 * perpendiculars between the slanted cuts. Every SVG object is created
 * once and only updated on a redraw (the fills and hint marks are rebuilt
 * in their own layers), so a dot keeps keyboard focus while its neighbours
 * move.
 */

(function () {
  const Core = TwoRectanglesCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const areaSlider = document.getElementById("areaSlider");
  const areaOut = document.getElementById("areaOut");
  const colorBox = document.getElementById("colorBox");
  const hintBox = document.getElementById("hintBox");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();

  const pointOf = (s, name) => (name[0] === "M" ? s.M : s.N)[Number(name[1])];
  const safePt = (p) => (Core.finitePt(p) ? { x: p.x, y: p.y } : null);

  /* Layers, back to front. */
  const fillsLayer = board.layer("fills");
  const shapes = board.layer("shapes");
  const cutsLayer = board.layer("cuts");
  const hintsLayer = board.layer("hints");
  const labels = board.layer("labels");
  const top = board.layer("handles");

  const rectPolys = [];
  const centralPolys = [];
  const cutSegs = [];
  const cornerLabels = [];
  const CORNER_NAMES = [["A", "B", "C", "D"], ["E", "F", "G", "H"]];
  const CORNER_OFFSETS = [[-16, 20], [10, 20], [10, -8], [-16, -8]];

  for (let i = 0; i < 2; i++) {
    const g0 = Core.compute(state).rects[i];
    rectPolys.push(board.polygon([g0.A, g0.B, g0.C, g0.D], `rect rect-${i}`, shapes));
    centralPolys.push(board.polygon(g0.central.points, `central central-${i}`, shapes));
    cutSegs.push([
      board.segment(g0.A, g0.B, "cut", cutsLayer),
      board.segment(g0.A, g0.B, "cut", cutsLayer),
    ]);
    cornerLabels.push(CORNER_NAMES[i].map((word) =>
      board.label(g0.A, word, "point-label", -16, 20, labels)));
  }

  function renderFills(g) {
    board.clear(fillsLayer);
    if (!state.colorful) return;
    for (const r of g.rects) {
      for (const t of r.triangles) board.polygon(t.points, "fill-tri", fillsLayer);
      if (r.central) board.polygon(r.central.points, "fill-central", fillsLayer);
    }
  }

  function tickMarks(layer, from, to, ticks) {
    const dx = to.x - from.x, dy = to.y - from.y;
    const len = Math.hypot(dx, dy);
    if (!(len > 0)) return;
    const ux = dx / len, uy = dy / len;
    const px = -uy, py = ux;
    const half = Math.min(4.5, len / 4);
    const spots = ticks === 1 ? [0.5] : ticks === 2 ? [0.4, 0.6] : [0.34, 0.5, 0.66];
    for (const f of spots) {
      const cx = from.x + dx * f, cy = from.y + dy * f;
      board.segment(
        { x: cx - px * half, y: cy - py * half },
        { x: cx + px * half, y: cy + py * half },
        "hint-tick", layer);
    }
  }

  function renderHints(g) {
    board.clear(hintsLayer);
    if (!state.hint) return;
    for (const r of g.rects) {
      for (const t of r.triangles) {
        for (const mk of t.marks) tickMarks(hintsLayer, mk.from, mk.to, mk.ticks);
      }
      for (const pp of r.perps) {
        // Perp() drops from a corner to the line of the opposite cut; the
        // foot usually falls on that line beyond the cut segment itself,
        // so the extension from the foot back to the cut is drawn too.
        board.segment(pp.from, pp.foot, "hint-perp", hintsLayer);
        board.segment(pp.foot, pp.lineFrom, "hint-ext", hintsLayer);
        board.point(pp.foot, "hint-foot", 2.5, hintsLayer);
        board.rightAngle(pp.foot, pp.from, pp.lineFrom, 9, "hint-right", hintsLayer);
      }
    }
  }

  /** #status is how the player's record sees an explored illustration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const HANDLE_WORDS = {
    M0: "first rectangle, left bottom dot",
    N0: "first rectangle, right bottom dot",
    M1: "second rectangle, left bottom dot",
    N1: "second rectangle, right bottom dot",
  };

  const handles = {};
  for (const name of ["M0", "N0", "M1", "N1"]) {
    handles[name] = board.handle(name, pointOf(state, name), {
      step: 5, shift: 25, r: 9, layer: top,
      clamp: (p, who) => ({
        x: Core.clamp(p.x, Core.MARGIN, Core.WIDTH - Core.MARGIN),
        y: pointOf(state, who).y,
      }),
      label: `Point for the ${HANDLE_WORDS[name]}. Drag it sideways, or focus it and use the left and right arrow keys to change that rectangle's width.`,
      describe: (p) => `Its x is ${Math.round(p.x)}.`,
      onMove: (p, who) => {
        state = Core.movePoint(state, who, p);
        render();
      },
    });
  }

  function render() {
    const g = Core.compute(state);
    for (const name of ["M0", "N0", "M1", "N1"]) handles[name].set(pointOf(state, name));

    renderFills(g);
    renderHints(g);

    for (let i = 0; i < 2; i++) {
      const r = g.rects[i];
      const showRect = !r.degenerate && Core.finitePt(r.C) && Core.finitePt(r.D);
      // A degenerate rectangle has endless corners; never write those into
      // an SVG attribute (the browser logs an error) — park the hidden
      // polygon on its bottom edge instead.
      rectPolys[i].set(showRect ? [r.A, r.B, r.C, r.D] : [r.A, r.B, r.B, r.A]);
      rectPolys[i].show(showRect);

      centralPolys[i].show(!!r.central);
      if (r.central) centralPolys[i].set(r.central.points);

      for (let k = 0; k < 2; k++) {
        const seg = r.cuts[k];
        cutSegs[i][k].show(!!seg);
        if (seg) cutSegs[i][k].set(seg[0], seg[1]);
      }

      const corners = [r.A, r.B, r.C, r.D];
      for (let k = 0; k < 4; k++) {
        const p = corners[k];
        const onBoard = Core.finitePt(p) && !r.degenerate &&
          p.x >= -24 && p.x <= Core.WIDTH + 24 && p.y >= -24 && p.y <= Core.HEIGHT + 24;
        const off = CORNER_OFFSETS[k];
        cornerLabels[i][k].set(Core.finitePt(p) ? p : r.A, CORNER_NAMES[i][k], off[0], off[1]);
        cornerLabels[i][k].show(onBoard);
      }
    }

    areaOut.textContent = String(g.commonArea);
    say(Core.describe(state), state.explored ? "done" : null);

    // The picture, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        M: state.M.map((p) => ({ x: p.x, y: p.y })),
        N: state.N.map((p) => ({ x: p.x, y: p.y })),
        na: state.na,
        colorful: state.colorful,
        hint: state.hint,
        commonArea: g.commonArea,
        degenerate: g.degenerate,
        squarePair: g.squarePair,
        rects: g.rects.map((r) => ({
          A: safePt(r.A), B: safePt(r.B), C: safePt(r.C), D: safePt(r.D),
          width: r.width, height: Number.isFinite(r.height) ? r.height : null,
          shortSide: r.shortSide, otherDist: r.otherDist,
          p: safePt(r.p), q: safePt(r.q),
          centralArea: Number.isFinite(r.centralArea) ? r.centralArea : null,
        })),
      });
    }
  }

  function syncControls() {
    areaSlider.value = String(state.na);
    colorBox.checked = state.colorful;
    hintBox.checked = state.hint;
  }

  areaSlider.addEventListener("input", () => {
    state = Core.setNA(state, Number(areaSlider.value));
    render();
  });
  colorBox.addEventListener("change", () => {
    state = Core.setColorful(state, colorBox.checked);
    render();
  });
  hintBox.addEventListener("change", () => {
    state = Core.setHint(state, hintBox.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    syncControls();
    render();
  });

  // SVG colours are CSS classes, so a theme flip needs no recompute; redraw
  // anyway to keep the hook the shared Geom helper provides.
  board.onTheme(render);
  syncControls();
  render();
})();
