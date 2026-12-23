"use strict";

/*
 * Octagon By Overlap — drawing and input only; the geometry is in
 * octagon-by-overlap-core.js. Four draggable corners keep ABCD a parallelogram
 * with horizontal top and bottom sides, exactly as the applet's mouseDragged
 * does. The SVG has one layer for the overlay regions, one for the applet's
 * grid families, one for the medians, then the outline, dots, names and
 * handles. Every object is created once and only updated on a redraw, so the
 * corner a player has focused keeps the focus when its neighbours move.
 */

(function () {
  const Core = OctagonByOverlapCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");

  let state = Core.start();

  /* Layers, back to front. */
  const fills = board.layer("fills");
  const grids = board.layer("grids");
  const medians = board.layer("medians");
  const edges = board.layer("edges");
  const dots = board.layer("dots");
  const labels = board.layer("labels");
  const top = board.layer("handles");

  /* The twelve covering pieces and the octagon they overlap on. */
  const triFills = [];
  for (let i = 0; i < 8; i++) {
    triFills.push(board.polygon([{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }],
      i < 4 ? "tri-quarter" : "tri-half", fills));
  }
  const regionFills = {};
  for (const key of ["I", "J", "K", "L"]) {
    regionFills[key] = board.polygon([{ x: 0, y: 0 }, { x: 0, y: 0 },
      { x: 0, y: 0 }, { x: 0, y: 0 }],
    key === "I" || key === "J" ? "region-ij" : "region-kl", fills);
  }
  const octagon = board.polygon([{ x: 0, y: 0 }], "octagon", fills);

  /* The eight segments joining side midpoints to non-adjacent vertices. */
  const medianLines = [];
  for (let i = 0; i < 8; i++) {
    medianLines.push(board.segment({ x: 0, y: 0 }, { x: 1, y: 0 }, "median", medians));
  }

  /* A fixed pool for LineGrid's six possible families, 41 lines each. */
  const gridLines = [];
  for (let i = 0; i < 6; i++) {
    const family = [];
    for (let k = 0; k < 41; k++) family.push(board.el("line", null, "gridline", grids));
    gridLines.push(family);
  }

  const outline = board.polygon([{ x: 0, y: 0 }], "para", edges);
  const midDots = {};
  for (const key of ["M", "N", "P", "Q"]) midDots[key] = board.point({ x: 0, y: 0 }, "mid-dot", 3.2, dots);
  const xDots = [];
  for (let i = 0; i < 8; i++) xDots.push(board.point({ x: 0, y: 0 }, "x-dot", 2.8, dots));

  /* Names in the applet's ShowNames order: A..D, M..Q, then X1..X8. */
  const labelsFor = {};
  const nameOffsets = {
    A: [-16, -9], B: [8, -9], C: [8, 16], D: [-16, 16],
    M: [-5, -9], N: [7, -2], P: [-5, 17], Q: [-14, -2],
  };
  for (const key of ["A", "B", "C", "D", "M", "N", "P", "Q"]) {
    labelsFor[key] = board.label({ x: 0, y: 0 }, key, "point-label",
      nameOffsets[key][0], nameOffsets[key][1], labels);
  }
  const xLabels = [];
  for (let i = 0; i < 8; i++) {
    xLabels.push(board.label({ x: 0, y: 0 }, String(i + 1), "point-label x-label",
      i % 2 === 0 ? -12 : 7, i % 4 < 2 ? -7 : 9, labels));
  }

  const handles = {};
  for (const key of ["A", "B", "C", "D"]) {
    handles[key] = board.handle(key, state[key], {
      step: 5, shift: 25, r: 9, layer: top,
      clamp: (p) => Core.clampPoint(p),
      label: `Corner ${key}. Drag it, or focus it and use the arrow keys to reshape the parallelogram.`,
      onMove: (p, name) => {
        state = Core.moveVertex(state, name, p);
        render();
      },
    });
  }

  /* Liang-Barsky clip of one LineGrid segment to the board rectangle. */
  function clipSegment(p, q) {
    let lo = 0, hi = 1;
    const dx = q.x - p.x, dy = q.y - p.y;
    const slab = (start, delta, min, max) => {
      if (delta === 0) return start >= min && start <= max;
      let a = (min - start) / delta, b = (max - start) / delta;
      if (a > b) { const t = a; a = b; b = t; }
      lo = Math.max(lo, a); hi = Math.min(hi, b);
      return lo <= hi;
    };
    if (!slab(p.x, dx, 0, Core.WIDTH) || !slab(p.y, dy, 0, Core.HEIGHT)) return null;
    return [{ x: p.x + dx * lo, y: p.y + dy * lo },
      { x: p.x + dx * hi, y: p.y + dy * hi }];
  }

  const vec = (p, q) => ({ x: q.x - p.x, y: q.y - p.y });
  const shift = (p, v, k) => ({ x: p.x + v.x * k, y: p.y + v.y * k });

  /** Grid.Draw(): the A,B,D lattice when any grid is on, then LineGrid pairs. */
  function drawGrids(g) {
    const families = [];
    const any = state.grid0 || state.grid1 || state.grid2 || state.grid3;
    if (any) {
      families.push({ P: g.A, V: vec(g.A, g.B), L1: g.A, L2: g.D });
      families.push({ P: g.A, V: vec(g.A, g.D), L1: g.A, L2: g.B });
    }
    if (state.grid0 || state.grid3) families.push({ P: g.A, V: vec(g.A, g.M), L1: g.A, L2: g.P });
    if (state.grid0 || state.grid2) families.push({ P: g.B, V: vec(g.B, g.M), L1: g.B, L2: g.P });
    if (state.grid1 || state.grid2) families.push({ P: g.B, V: vec(g.B, g.N), L1: g.B, L2: g.Q });
    if (state.grid1 || state.grid3) families.push({ P: g.C, V: vec(g.C, g.N), L1: g.C, L2: g.Q });

    for (let f = 0; f < gridLines.length; f++) {
      const spec = families[f];
      for (let k = 0; k < 41; k++) {
        const node = gridLines[f][k];
        /* LineGrid.Draw() stops when its starting point leaves the board. */
        if (!spec) { node.style.display = "none"; continue; }
        const ends = clipSegment(shift(spec.L1, spec.V, k - 20), shift(spec.L2, spec.V, k - 20));
        if (!ends || spec.P.x < 0 || spec.P.x > Core.WIDTH || spec.P.y < 0 || spec.P.y > Core.HEIGHT) {
          node.style.display = "none";
          continue;
        }
        node.style.display = "";
        node.setAttribute("x1", ends[0].x);
        node.setAttribute("y1", ends[0].y);
        node.setAttribute("x2", ends[1].x);
        node.setAttribute("y2", ends[1].y);
      }
    }
  }

  /** #status is how the record sees an explored illustration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const g = Core.compute(state);
    for (const key of ["A", "B", "C", "D"]) handles[key].set(state[key]);

    /* TriangleFill(), checkbox order T1..T8 (the applet labels them 1..8). */
    for (let i = 0; i < 8; i++) {
      triFills[i].show(state["tri" + i]).set(g.triangles[i]);
    }
    for (const key of ["I", "J", "K", "L"]) {
      regionFills[key].show(state["fill" + ({ I: 0, J: 1, K: 2, L: 3 })[key]]).set(g.regions[key]);
    }
    octagon.set(g.octagon);
    drawGrids(g);

    const medianPairs = [
      [g.M, g.D], [g.M, g.C], [g.N, g.A], [g.N, g.D],
      [g.P, g.A], [g.P, g.B], [g.Q, g.B], [g.Q, g.C],
    ];
    medianPairs.forEach((pair, i) => medianLines[i].set(pair[0], pair[1]));
    outline.set([g.A, g.B, g.C, g.D]);

    for (const key of ["M", "N", "P", "Q"]) midDots[key].set(g[key]);
    g.X.forEach((p, i) => xDots[i].set(p));
    for (const key of ["A", "B", "C", "D", "M", "N", "P", "Q"]) {
      labelsFor[key].show(state.names).set(g[key]);
    }
    g.X.forEach((p, i) => xLabels[i].show(state.names).set(p));

    say(Core.describe(state), state.explored ? "done" : null);

    // The picture, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state(Object.assign({}, state, {
        M: g.M, N: g.N, P: g.P, Q: g.Q, X: g.X,
        area: g.area, octagonArea: g.octagonArea, ratio: g.ratio,
      }));
    }
  }

  /* Real inputs for all 17 checkboxes of OctagonByOverlapPanel. */
  const keys = ["names"].concat(Core.FILL_KEYS, Core.GRID_KEYS, Core.TRI_KEYS);
  const boxes = {};
  for (const key of keys) {
    const el = document.getElementById(key);
    boxes[key] = el;
    el.checked = !!state[key];
    el.addEventListener("change", () => {
      state = Core.setOption(state, key, el.checked);
      render();
    });
  }
  function syncControls() {
    for (const key of keys) boxes[key].checked = !!state[key];
  }

  document.getElementById("allBtn").addEventListener("click", () => {
    state = Core.setAll(state, true);
    syncControls();
    render();
  });
  document.getElementById("clearBtn").addEventListener("click", () => {
    state = Core.setAll(state, false);
    syncControls();
    render();
  });
  document.getElementById("resetBtn").addEventListener("click", () => {
    state = Core.reset(state);
    syncControls();
    render();
  });

  // SVG colours are CSS classes, so a theme flip needs no recompute; redraw
  // anyway to keep the hook the shared Geom helper provides.
  board.onTheme(render);
  render();
})();
