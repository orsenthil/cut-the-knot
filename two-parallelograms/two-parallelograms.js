"use strict";

/*
 * Two Parallelograms — drawing and input only; the geometry is in
 * two-parallelograms-core.js. The points A, B, D and E slide sideways
 * along their rows (never up or down), and the two parallelograms
 * A-B-C-D and A-B-E-F follow them, with the two staircases drawn across
 * the slanted strips. "Colorful" fills the pieces the staircases cut
 * off, in matching colours on the two sides. Every SVG object is created
 * once and only updated on a redraw (the fills are rebuilt in their own
 * layer), so a handle keeps keyboard focus while its neighbours move.
 */

(function () {
  const Core = TwoParallelogramsCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const colorBox = document.getElementById("colorBox");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();

  /* Layers, back to front. */
  const fillsLayer = board.layer("fills");
  const shapes = board.layer("shapes");
  const stairs = board.layer("stairs");
  const labels = board.layer("labels");
  const top = board.layer("handles");

  const outerPoly = board.polygon([state.A, state.B, state.D, state.D], "outer-para", shapes);
  const innerPoly = board.polygon([state.A, state.B, state.E, state.A], "inner-para", shapes);
  const stair1 = board.el("polyline", null, "stair", stairs);
  const stair2 = board.el("polyline", null, "stair", stairs);

  const labelPos = {};
  for (const key of ["A", "B", "C", "D", "E", "F"]) {
    labelPos[key] = board.label(state.A, key, "point-label", 8, 18, labels);
  }

  /* Points A, B, D and E slide along their own row only. */
  const handles = {};
  for (const key of ["A", "B", "D", "E"]) {
    const row = key === "A" || key === "B" ? "bottom" : "top";
    handles[key] = board.handle(key, state[key], {
      step: 5, shift: 25, r: 9, layer: top,
      clamp: (p, name) => ({ x: Core.clamp(p.x, Core.MARGIN, Core.WIDTH - Core.MARGIN), y: state[name].y }),
      label: `Point ${key} on the ${row} row. Drag it sideways, or focus it and use the left and right arrow keys to slide the parallelogram.`,
      describe: (p) => `Its x is ${Math.round(p.x)}.`,
      onMove: (p, name) => {
        state = Core.movePoint(state, name, p);
        render();
      },
    });
  }

  /** #status is how the player's record sees an explored illustration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function setStair(node, pts) {
    const good = [];
    for (const p of pts) {
      if (!Core.finitePt(p)) break;
      good.push(p);
    }
    node.setAttribute("points", good.map((p) => `${p.x},${p.y}`).join(" "));
    node.style.display = good.length >= 2 ? "" : "none";
  }

  function renderFills(g) {
    board.clear(fillsLayer);
    if (!state.colorful) return;
    for (const f of g.fills) {
      board.polygon(f.points, `piece piece-${f.color % 9}`, fillsLayer);
    }
  }

  function render() {
    const g = Core.compute(state);
    for (const key of ["A", "B", "D", "E"]) handles[key].set(state[key]);

    renderFills(g);
    outerPoly.set(g.outer);
    innerPoly.set(g.inner);

    /* The drawn segments are the rungs P1[i]-P2[i] with the connectors
       P1[i]-P2[i+1] between them (and the same for P4/P3). */
    const path1 = [];
    for (let i = 0; i < g.P1.length; i++) { path1.push(g.P2[i], g.P1[i]); }
    if (g.P2.length > g.P1.length) path1.push(g.P2[g.P1.length]);
    setStair(stair1, path1);
    const path2 = [];
    for (let i = 0; i < g.P4.length; i++) { path2.push(g.P3[i], g.P4[i]); }
    if (g.P3.length > g.P4.length) path2.push(g.P3[g.P4.length]);
    setStair(stair2, path2);

    for (const key of ["A", "B", "C", "D", "E", "F"]) {
      const p = g[key];
      const dx = p.x > 340 ? -18 : (p.x < 40 ? 10 : 10);
      const dy = p.y < 80 ? -10 : 20;
      labelPos[key].set(p, key, dx, dy);
      labelPos[key].show(Core.finitePt(p));
    }

    say(Core.describe(state), state.explored ? "done" : null);

    // The picture, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: g.A, B: g.B, C: g.C, D: g.D, E: g.E, F: g.F,
        base: g.base, height: g.height,
        outerArea: g.outerArea, innerArea: g.innerArea,
        steps1: g.P1.length, steps2: g.P4.length,
        colorful: state.colorful,
      });
    }
  }

  colorBox.checked = state.colorful;
  colorBox.addEventListener("change", () => {
    state = Core.setColorful(state, colorBox.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    colorBox.checked = state.colorful;
    render();
  });

  // SVG colours are CSS classes, so a theme flip needs no recompute; redraw
  // anyway to keep the hook the shared Geom helper provides.
  board.onTheme(render);
  render();
})();
