"use strict";

/*
 * Two Circles - the page: the big circle, the two rolling circles, the points
 * they carry with their trails, and the controls, all in SVG. Every rule of
 * the motion is in two-circles-core.js; this file only draws and takes input.
 *
 * The board is the applet's suggested 390x350 canvas. Clicking the board
 * attaches a point to both circles (the applet's mouseReleased); the dot at
 * circle 1's centre is a draggable handle that changes the two radii
 * (mouseDragged), and its blue unit marks appear while it is in use
 * (drawUnits). Rods, Circles and Fast/Slow are the applet panel's controls.
 */

(function () {
  const Core = TwoCirclesCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const runBtn = document.getElementById("runBtn");
  const resetBtn = document.getElementById("resetBtn");
  const rodsBox = document.getElementById("rodsBox");
  const circlesBox = document.getElementById("circlesBox");
  const fastRadio = document.getElementById("fastRadio");
  const slowRadio = document.getElementById("slowRadio");
  const traceBtn = document.getElementById("traceBtn");

  let state = Core.start();
  let timer = null;
  let lastStatus = null;
  let handleActive = false; // focused or dragged: the applet's m_Drag marks

  const back = board.layer("back");
  const trails = board.layer("trails");
  const rods = board.layer("rods");
  const dots = board.layer("dots");
  const ticks = board.layer("ticks");
  const handles = board.layer("handles");

  const bigCircle = board.circle(Core.CENTER, Core.R, "big-circle", back);
  const smallCircles = [0, 1].map(() => board.circle(Core.CENTER, 1, "small-circle", back));

  /* One entry per traced point: a trail polyline, a rod and a dot for each
   * of the two circles. The applet colours each point at random; the port
   * gives it one of the HUES, the same in both themes. */
  const items = [];

  function addItem(hue) {
    items.push({
      verts: [[], []],
      lines: [0, 1].map(() => board.el("polyline", { points: "" }, `trail trail-${hue}`, trails)),
      rods: [0, 1].map(() => board.segment(Core.CENTER, Core.CENTER, "rod", rods)),
      dots: [0, 1].map(() => board.point(Core.CENTER, `trace-dot dot-${hue}`, 2.5, dots)),
    });
  }

  function removeItem(item) {
    for (const line of item.lines) line.remove();
    for (const part of item.rods.concat(item.dots)) part.node.remove();
  }

  /** Keep one item per point the circles carry. */
  function syncItems() {
    const wanted = state.circles[0].points;
    while (items.length < wanted.length) addItem(wanted[items.length].hue);
    while (items.length > wanted.length) removeItem(items.pop());
  }

  /** The applet's persistent trail: each step adds a segment to every point. */
  function appendTrails() {
    state.circles.forEach((cy, i) => {
      cy.points.forEach((p, j) => {
        const verts = items[j].verts[i];
        verts.push([Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10]);
        // The curve closes, so an old stretch of a very long trail can go.
        if (verts.length > 3000) verts.splice(0, verts.length - 3000);
        items[j].lines[i].setAttribute("points", verts.map((v) => v.join(",")).join(" "));
      });
    });
  }

  const tickMarks = [];
  function unitMarks() {
    const step = Core.R / 10;
    for (let i = 0; i < 10; i++) {
      if (!tickMarks[i]) {
        tickMarks[i] = [board.point(Core.CENTER, "unit-tick", 1.5, ticks),
                        board.point(Core.CENTER, "unit-tick", 1.5, ticks)];
      }
      const on = handleActive;
      tickMarks[i][0].set({ x: Core.CENTER.x, y: Core.CENTER.y - i * step }).show(on);
      tickMarks[i][1].set({ x: Core.CENTER.x, y: Core.CENTER.y + i * step }).show(on);
    }
  }

  const handle = board.handle("center", { x: state.circles[0].cx, y: state.circles[0].cy }, {
    r: 9, step: 2, shift: 10, layer: handles,
    label: "Centre of the first circle. Drag it, or use the arrow keys, to change both radii.",
    describe: (p) => `at (${Math.round(p.x)}, ${Math.round(p.y)})`,
    // The applet lets the centre go anywhere; the port keeps the radii at
    // least 3 so the touching point is always far enough to be clicked.
    clamp: (p) => {
      const dx = p.x - Core.CENTER.x, dy = p.y - Core.CENTER.y;
      const d = Math.hypot(dx, dy) || 1;
      const len = Geom.clamp(d, 1, Core.R - 3);
      return { x: Core.CENTER.x + dx / d * len, y: Core.CENTER.y + dy / d * len };
    },
    onMove: (p) => {
      state = Core.dragCenter(state, p);
      render();
    },
  });
  handle.node.addEventListener("focus", () => { handleActive = true; render(); });
  handle.node.addEventListener("blur", () => { handleActive = false; render(); });

  /**
   * Shows a line under the picture. `kind` is "win", "lose", "done" or
   * nothing; the classes are how the player's record learns a play ended.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    state.circles.forEach((cy, i) => {
      smallCircles[i].set({ x: cy.cx, y: cy.cy }, cy.r).show(state.circlesOn || handleActive);
      cy.points.forEach((p, j) => {
        items[j].rods[i].set({ x: cy.cx, y: cy.cy }, p).show(state.rods);
        items[j].dots[i].set(p).show(state.rods);
      });
    });
    bigCircle.show(state.circlesOn || handleActive);
    handle.set({ x: state.circles[0].cx, y: state.circles[0].cy });
    unitMarks();

    runBtn.textContent = state.running ? "Stop" : "Start";
    resetBtn.disabled = state.running;

    const text = Core.describe(state);
    if (text !== lastStatus) {
      lastStatus = text;
      say(text, state.explored ? "done" : null);
    }

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(Core.position(state));
  }

  function syncTimer() {
    if (timer) { clearInterval(timer); timer = null; }
    if (state.running) timer = setInterval(tick, Core.delay(state));
  }

  function tick() {
    state = Core.step(state);
    appendTrails();
    render();
  }

  runBtn.addEventListener("click", () => {
    state = Core.setRunning(state, !state.running);
    syncTimer();
    render();
  });

  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    while (items.length) removeItem(items.pop());
    render();
  });

  rodsBox.addEventListener("change", () => {
    state = Core.setOption(state, "rods", rodsBox.checked);
    render();
  });
  circlesBox.addEventListener("change", () => {
    state = Core.setOption(state, "circlesOn", circlesBox.checked);
    render();
  });
  const setSpeed = () => {
    state = Core.setOption(state, "fast", fastRadio.checked);
    syncTimer();
    render();
  };
  fastRadio.addEventListener("change", setSpeed);
  slowRadio.addEventListener("change", setSpeed);

  // Clicking the board attaches a point to both circles; the touching point
  // is one click too, and this button does it for a keyboard player.
  board.root.addEventListener("click", (e) => {
    if (e.target.closest && e.target.closest(".geom-handle")) return;
    const p = board.toLocal(e.clientX, e.clientY);
    state = Core.addPoint(state, { x: Math.round(p.x), y: Math.round(p.y) });
    syncItems();
    render();
  });
  traceBtn.addEventListener("click", () => {
    const p = Core.touchPoint(state);
    state = Core.addPoint(state, { x: Math.round(p.x), y: Math.round(p.y) });
    syncItems();
    render();
  });

  // SVG colours are CSS classes, so a theme flip needs no recompute; the
  // shared Geom hook keeps the redraw in one place anyway.
  board.onTheme(render);
  render();
})();
