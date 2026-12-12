"use strict";

/*
 * Napoleon Generalized: drawing and input only. The rules are in
 * nap-gen-core.js.
 *
 * The stage is one SVG, 400 by 300 like the applet's canvas. Triangle ABC is
 * drawn thin, the three flank triangles A2BC, B2CA and C2AB are drawn heavy,
 * and the segments AA2, BB2, CC2 cross them. All six points are handles: drag
 * one, or focus it and use the arrow keys. Choosing a setting changes nothing
 * until the next drag, exactly as in the applet. When the three lines meet
 * (the applet's own test), the equal angles of the setting are marked, the
 * meeting point is shown and the three little pairs of eyes open wide. Every
 * shape is created once and updated on a redraw, so a dragged point keeps
 * keyboard focus.
 */

(function () {
  const Core = NapGenCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const longBox = document.getElementById("long");
  const modeBoxes = Array.from(document.querySelectorAll('input[name="mode"]'));

  let state = Core.start();
  let touched = false; // has the player dragged anything since the last reset?
  let explored = false; // has a drag made the three lines meet?
  let pending = false; // was a setting changed since the last drag?

  const NAMES = [["A₁", "B₁", "C₁"], ["A₂", "B₂", "C₂"]];
  const SPOKEN = [["A", "B", "C"], ["A two", "B two", "C two"]];
  const KEYS = [["A", "B", "C"], ["A2", "B2", "C2"]];

  /* Back to front. */
  const longLayer = board.layer("long");
  const flankLayer = board.layer("flanks");
  const baseLayer = board.layer("base");
  const lineLayer = board.layer("lines");
  const arcLayer = board.layer("arcs");
  const eyeLayer = board.layer("eyes");
  const dotLayer = board.layer("dots");
  const textLayer = board.layer("texts");
  const top = board.layer("handles");

  const O = { x: 0, y: 0 };
  const longs = [0, 1, 2].map(() => board.line(O, O, "long-line", longLayer));
  const flanks = [0, 1, 2].map(() => board.polygon([O, O, O], "flank", flankLayer));
  const base = board.polygon([O, O, O], "abc", baseLayer);
  const cevians = [0, 1, 2].map(() => board.segment(O, O, "cevian", lineLayer));
  const arcs = [];
  for (let i = 0; i < 6; i++) {
    const group = [];
    for (let n = 0; n < 3; n++) group.push(board.angleArc(O, { x: 1, y: 0 }, { x: 0, y: 1 }, 14 + 4 * n, "mark", arcLayer));
    arcs.push(group);
  }
  const meet = board.point(O, "meet-dot", 5, dotLayer);
  const labels = [0, 1].map((r) => [0, 1, 2].map((c) => board.label(O, NAMES[r][c], "point-label", 8, -8, textLayer)));

  /* The applet's three mouseTrackers: a pair of eyes at a fixed place. */
  const EYES = [
    { x: 30, y: 20, w: 40, h: 20 },
    { x: Core.W - 100, y: 80, w: 40, h: 20 },
    { x: 200, y: 10, w: 60, h: 30 },
  ];
  const eyes = EYES.map((box) => {
    const parts = [];
    for (const side of [0.25, 0.75]) {
      const c = { x: box.x + box.w * side, y: box.y + box.h / 2 };
      const rx = box.w / 4 - 1, ry = box.h / 2 - 1;
      const white = board.el("ellipse", { cx: c.x, cy: c.y, rx: rx, ry: ry }, "eye", eyeLayer);
      const iris = board.el("circle", { cx: c.x, cy: c.y, r: Math.min(rx, ry) / 2 }, "iris", eyeLayer);
      parts.push({ c: c, rx: rx, ry: ry, white: white, iris: iris, reach: Math.min(rx, ry) / 2 });
    }
    return parts;
  });
  let looking = { x: Core.W / 2, y: Core.H / 2 };
  function drawEyes(open) {
    for (const pair of eyes) {
      for (const e of pair) {
        const ry = open ? e.ry : e.ry / 4;
        e.white.setAttribute("ry", ry);
        const dx = looking.x - e.c.x, dy = looking.y - e.c.y, d = Math.hypot(dx, dy) || 1;
        const k = Math.min(1, d / 60);
        e.iris.setAttribute("cx", e.c.x + (dx / d) * e.reach * k);
        e.iris.setAttribute("cy", e.c.y + (dy / d) * Math.min(e.reach, ry * 0.6) * k);
        e.iris.style.display = open ? "" : "none";
      }
    }
  }
  board.root.addEventListener("pointermove", (e) => {
    looking = board.toLocal(e.clientX, e.clientY);
    drawEyes(state.arcs);
  });

  const clamp = (p) => ({ x: Geom.clamp(p.x, 6, Core.W - 6), y: Geom.clamp(p.y, 6, Core.H - 6) });
  const handles = KEYS.map((row, r) => row.map((key, c) => board.handle(key, state.V[r][c], {
    step: 5, shift: 15, r: 13, layer: top,
    clamp: clamp,
    label: `Point ${SPOKEN[r][c]}. Drag it, or focus it and use the arrow keys.`,
    onMove: (p) => {
      state = Core.move(state, r, c, p.x, p.y);
      touched = true;
      pending = false;
      if (state.arcs) explored = true;
      render();
    },
  })));

  /** #status is how the player's record sees an explored illustration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const finite = (p) => Number.isFinite(p.x) && Number.isFinite(p.y);

  function render() {
    const V = state.V;
    const ok = V.every((row) => row.every(finite));
    handles.forEach((row, r) => row.forEach((h, c) => {
      h.show(ok || finite(V[r][c]));
      if (finite(V[r][c])) h.set(V[r][c]);
    }));
    base.show(ok);
    for (let i = 0; i < 3; i++) {
      flanks[i].show(ok);
      cevians[i].show(ok);
      longs[i].show(ok && state.long);
    }
    meet.show(false);
    for (const g of arcs) for (const a of g) a.show(false);
    for (const r of [0, 1]) for (let c = 0; c < 3; c++) labels[r][c].show(ok);
    if (!ok) {
      drawEyes(false);
      say(Core.describe(state));
      if (window.Track) window.Track.state({ mode: Core.MODES[state.mode], broken: true });
      return;
    }

    base.set(V[0]);
    flanks[0].set([V[1][0], V[0][1], V[0][2]]);
    flanks[1].set([V[1][1], V[0][0], V[0][2]]);
    flanks[2].set([V[1][2], V[0][0], V[0][1]]);
    for (let i = 0; i < 3; i++) {
      cevians[i].set(V[0][i], V[1][i]);
      longs[i].set(V[0][i], V[1][i]);
    }

    /* Names sit away from the middle of the triangle. */
    const mid = { x: (V[0][0].x + V[0][1].x + V[0][2].x) / 3, y: (V[0][0].y + V[0][1].y + V[0][2].y) / 3 };
    for (const r of [0, 1]) for (let c = 0; c < 3; c++) {
      const dx = V[r][c].x - mid.x, dy = V[r][c].y - mid.y, d = Math.hypot(dx, dy) || 1;
      labels[r][c].set(V[r][c], NAMES[r][c], (dx / d) * 15 - 6, (dy / d) * 15 + 4);
    }

    if (state.arcs) {
      const m = Core.measures(state);
      if (m.point) meet.show(true).set(m.point);
      Core.arcList(state.mode).forEach(([v, p, q, count], i) => {
        for (let n = 0; n < 3; n++) {
          if (n < count) arcs[i][n].show(true).set(V[v[0]][v[1]], V[p[0]][p[1]], V[q[0]][q[1]], 14 + 4 * n);
        }
      });
    }
    drawEyes(state.arcs);

    let words = Core.describe(state);
    if (pending) words += " You changed the setting: drag a point to apply it.";
    say(words, explored ? "done" : null);

    // Board units, not screen pixels, for the player's record and the tutor.
    if (window.Track) {
      const m = Core.measures(state);
      window.Track.state({
        mode: m.mode, extendLines: state.long, meet: m.meet, meetingPoint: m.point,
        A: V[0][0], B: V[0][1], C: V[0][2], A2: V[1][0], B2: V[1][1], C2: V[1][2],
      });
    }
  }

  modeBoxes.forEach((box, i) => box.addEventListener("change", () => {
    if (!box.checked) return;
    state = Core.setMode(state, i);
    pending = true;
    render();
  }));
  longBox.addEventListener("change", () => {
    state = Core.setLong(state, longBox.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    const mode = state.mode, long = state.long;
    state = Core.setLong(Core.setMode(Core.start(), mode), long);
    touched = false;
    pending = false;
    render();
  });

  board.onTheme(render);
  modeBoxes[state.mode].checked = true;
  longBox.checked = state.long;
  render();
})();
