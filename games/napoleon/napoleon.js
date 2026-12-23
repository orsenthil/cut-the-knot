"use strict";

/*
 * The page for Napoleon's theorem by plane tessellation: drawing and input
 * only. All geometry, the seven applet checkboxes and the claims live in
 * napoleon-core.js.
 *
 * One SVG holds the repeated coloured triangles, the black hexagonal lattices,
 * the green Napoleon links, the original triangle with its three yellow tips
 * and the three centre dots. Shapes are created once and only moved or hidden
 * on a redraw, so a corner keeps keyboard focus while the pattern changes.
 * Nothing is won or lost: #status reports what has been switched on and the
 * measured sides of the centre triangle.
 */

(function () {
  const Core = NapoleonCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const readout = document.getElementById("readout");
  const resetBtn = document.getElementById("resetBtn");
  const DRAW_LIMIT = 80; // keep the DOM small when a dragged triangle has tiny repeats

  let state = Core.start();

  const tilesLayer = board.layer("tiles");
  const blackLayer = board.layer("black");
  const greenLayer = board.layer("green");
  const baseLayer = board.layer("base");
  const dotsLayer = board.layer("dots");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  const tilePool = [];
  const blackPool = [];
  const greenPool = [];
  const base = board.polygon(state.points, "base-tri", baseLayer);
  const tips = [0, 1, 2].map(() => board.point(state.points[0], "tip-dot", 4, dotsLayer));
  const centres = [0, 1, 2].map(() => board.point(state.points[0], "centre-dot", 5, dotsLayer));
  const names = ["A", "B", "C"].map((s, i) =>
    board.label(state.points[i], s, "point-label", i === 1 ? -18 : 10, i === 2 ? -12 : 22, labelsLayer));

  const handles = {};
  [["A", 0], ["B", 1], ["C", 2]].forEach(([name, i]) => {
    handles[name] = board.handle(name, state.points[i], {
      r: 10, step: 4, shift: 12, layer: handlesLayer,
      clamp: (p) => ({
        x: Math.max(2, Math.min(Core.WIDTH - 2, p.x)),
        y: Math.max(2, Math.min(Core.HEIGHT - 2, p.y)),
      }),
      label: `Corner ${name}. Drag it, or focus it and use the arrow keys to move the triangle.`,
      describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
      onMove: (p, which) => {
        state = Core.movePoint(state, which, p.x, p.y);
        render();
      },
    });
  });

  /** #status is how the player's record sees an explored illustration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function syncControls() {
    for (let k = 0; k < 3; k++) {
      document.getElementById("tri" + k).checked = state.showTriangles[k];
      document.getElementById("lat" + k).checked = state.showLattice[k];
    }
    document.getElementById("nap").checked = state.showNapoleons;
  }

  function render() {
    const g = Core.geometry(state);
    const usedTiles = g.tiles.slice(0, DRAW_LIMIT);

    /* Reuse elements so a dragged handle never loses keyboard focus. */
    ["A", "B", "C"].forEach((name, i) => handles[name].set(g.points[i]));

    usedTiles.forEach((t, index) => {
      g.tris.forEach((tri, k) => {
        let poly = tilePool[index * 3 + k];
        if (!poly) {
          poly = board.polygon(tri.vertices, "tile", tilesLayer);
          tilePool[index * 3 + k] = poly;
        }
        poly.node.setAttribute("class", "tile tile-" + k);
        poly.show(state.showTriangles[k] && !g.degenerate).set([
          { x: tri.vertices[0].x + t.dx, y: tri.vertices[0].y + t.dy },
          { x: tri.vertices[1].x + t.dx, y: tri.vertices[1].y + t.dy },
          { x: tri.tip.x + t.dx, y: tri.tip.y + t.dy },
        ]);
      });
    });
    for (let i = usedTiles.length * 3; i < tilePool.length; i++) tilePool[i].show(false);

    let usedBlack = 0;
    for (let k = 0; k < 3; k++) {
      if (!state.showLattice[k] || g.degenerate) continue;
      for (const [a, b] of Core.latticeEdges({ ...g, tiles: usedTiles }, k)) {
        let seg = blackPool[usedBlack];
        if (!seg) { seg = board.segment(a, b, "lattice-line", blackLayer); blackPool[usedBlack] = seg; }
        seg.show(true).set(a, b);
        usedBlack++;
      }
    }
    for (let i = usedBlack; i < blackPool.length; i++) blackPool[i].show(false);

    let usedGreen = 0;
    if (state.showNapoleons && !g.degenerate) {
      for (const [a, b] of Core.napoleonEdges({ ...g, tiles: usedTiles })) {
        let seg = greenPool[usedGreen];
        if (!seg) { seg = board.segment(a, b, "napoleon-line", greenLayer); greenPool[usedGreen] = seg; }
        seg.show(true).set(a, b);
        usedGreen++;
      }
    }
    for (let i = usedGreen; i < greenPool.length; i++) greenPool[i].show(false);

    base.show(!g.degenerate).set(g.points);
    g.tris.forEach((tri, k) => {
      tips[k].show(!g.degenerate).set({ x: tri.tip.x, y: tri.tip.y });
      centres[k].show(!g.degenerate).set(g.centres[k]);
      names[k].show(true).set(g.points[k]);
    });

    const [v0, v1] = [g.vectors.v0, g.vectors.v1];
    readout.textContent = g.degenerate
      ? "Move the three corners apart to make a triangle."
      : `Repeats: ${usedTiles.length}${g.tiles.length > usedTiles.length ? " of " + g.tiles.length : ""}. ` +
        `Steps (${v0.x}, ${v0.y}) and (${v1.x}, ${v1.y}) are the same length and 60° apart.`;

    say(Core.describe(state, g), state.explored ? "done" : null);
    // Board units, not screen pixels, for the player's record and the tutor.
    if (window.Track) window.Track.state(Core.position(state, g));
  }

  /* The seven checkboxes of the applet. */
  for (let k = 0; k < 3; k++) {
    document.getElementById("tri" + k).addEventListener("change", (e) => {
      state = Core.setFlag(state, "tri" + k, e.target.checked);
      render();
    });
    document.getElementById("lat" + k).addEventListener("change", (e) => {
      state = Core.setFlag(state, "lat" + k, e.target.checked);
      render();
    });
  }
  document.getElementById("nap").addEventListener("change", (e) => {
    state = Core.setFlag(state, "nap", e.target.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    syncControls();
    render();
  });
  document.addEventListener("keydown", (e) => {
    if ((e.key === "r" || e.key === "R") && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) {
      state = Core.reset(state);
      syncControls();
      render();
    }
  });

  board.onTheme(render);
  syncControls();
  render();
})();
