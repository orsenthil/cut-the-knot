"use strict";

/*
 * Napoleon's Theorem by Transformation — drawing and input only. All the
 * geometry, the button meanings, the stack of turns and the page's claims
 * live in napoleon-by-transformation-core.js.
 *
 * The stage is one SVG: triangle ABC, an equilateral triangle on each side,
 * the centroids C', A', B' joined into Napoleon's triangle, and a fourth
 * point P. Each pressed centre button adds one more 120° turn (and a pair of
 * blue spokes showing it); Pop last takes one away. Shapes are made once and
 * only updated on redraw, so a dragged point keeps keyboard focus.
 */

(function () {
  const Core = NapoleonByTransformationCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const turnsOut = document.getElementById("turnsOut");
  const buttons = {
    0: document.getElementById("rotC"),
    1: document.getElementById("rotA"),
    2: document.getElementById("rotB"),
  };
  const popBtn = document.getElementById("popBtn");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();

  /* Back to front: soft fills, lines, dots, names, then the four handles. */
  const fills = board.layer("fills");
  const lines = board.layer("lines");
  const dots = board.layer("dots");
  const texts = board.layer("texts");
  const top = board.layer("handles");

  const napFills = [0, 1, 2].map(() => board.polygon([state.A, state.B, state.C], "nap-fill", fills));
  const abc = board.polygon([state.A, state.B, state.C], "abc", lines);
  const napEdges = [0, 1, 2].map(() => board.polygon([state.A, state.B, state.C], "nap-edge", lines));
  const centreTriangle = board.polygon([state.A, state.B, state.C], "centre-tri", lines);
  const apexDots = [0, 1, 2].map(() => board.point(state.A, "apex-dot", 4.5, dots));
  const centreDots = [0, 1, 2].map(() => board.point(state.A, "centre-dot", 6, dots));
  let spokeLines = [];
  let pathDots = [];

  const labelKeys = ["A", "B", "C", "P", "C′", "A′", "B′", "C″", "A″", "B″"];
  const labels = {};
  for (const key of labelKeys) {
    labels[key] = board.label(state.A, key, "point-label", 8, -8, texts);
  }

  function ensureTurnShapes(n) {
    while (spokeLines.length < n) {
      spokeLines.push(board.segment(state.A, state.B, "spoke", lines));
      spokeLines.push(board.segment(state.A, state.B, "spoke", lines));
      pathDots.push(board.point(state.A, "path-dot", 5.5, dots));
    }
  }

  function handle(name, opts) {
    return board.handle(name, state[name], Object.assign({
      r: name === "P" ? 9 : 11,
      step: 4, shift: 12,
      layer: top,
      cls: name === "P" ? "geom-handle point-p" : "geom-handle",
      clamp: (p) => Core.clamp(p),
      label: name === "P"
        ? "Fourth point P. Drag it, or focus it and use the arrow keys to move where the turns act."
        : `Corner ${name}. Drag it, or focus it and use the arrow keys to change the triangle.`,
      onMove: (p, which) => {
        state = Core.move(state, which, p);
        render();
      },
    }, opts || {}));
  }
  const handles = {
    A: handle("A"), B: handle("B"), C: handle("C"), P: handle("P"),
  };

  /** #status is how the player's record sees an explored illustration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function outward(from, p, size) {
    const dx = p.x - from.x, dy = p.y - from.y;
    const n = Math.hypot(dx, dy) || 1;
    return { dx: (dx / n) * size, dy: (dy / n) * size };
  }

  function setLabel(key, at, size) {
    const v = outward(Core.centroid(state.A, state.B, state.C), at, size);
    labels[key].show(true).set(at, key, v.dx - 4, v.dy - 4);
  }

  function render() {
    for (const name of ["A", "B", "C", "P"]) handles[name].set(state[name]);
    turnsOut.textContent = state.rots.length
      ? state.rots.map((i) => Core.ROT_NAMES[i]).join(" → ")
      : "none";
    popBtn.disabled = state.rots.length === 0;

    const g = Core.geometry(state);
    if (!g) {
      for (const shape of napFills.concat(napEdges, apexDots, centreDots, spokeLines, pathDots)) shape.show(false);
      abc.show(false);
      centreTriangle.show(false);
      for (const key of labelKeys) labels[key].show(false);
      say(Core.describe(state), state.explored ? "done" : null);
      if (window.Track) window.Track.state(state);
      return;
    }

    const corners = g.vertices;
    const outer = [[corners[0], corners[1], g.apexes[0]],
      [corners[1], corners[2], g.apexes[1]],
      [corners[2], corners[0], g.apexes[2]]];
    napFills.forEach((shape, i) => shape.show(true).set(outer[i]));
    napEdges.forEach((shape, i) => shape.show(true).set(outer[i]));
    abc.show(true).set(corners);
    centreTriangle.show(true).set(g.centres);

    g.apexes.forEach((p, i) => apexDots[i].show(true).set(p));
    g.centres.forEach((p, i) => centreDots[i].show(true).set(p));

    ensureTurnShapes(g.segments.length);
    spokeLines.forEach((shape, i) => {
      const triple = g.segments[i >> 1];
      shape.show(!!triple).set(triple ? triple[1] : corners[0], triple ? triple[2] : corners[0]);
    });
    pathDots.forEach((shape, i) => shape.show(!!g.path[i]).set(g.path[i] || corners[0]));

    setLabel("A", g.A, 24);
    setLabel("B", g.B, 24);
    setLabel("C", g.C, 24);
    ["C′", "A′", "B′"].forEach((key, i) => setLabel(key, g.centres[i], 21));
    ["C″", "A″", "B″"].forEach((key, i) => setLabel(key, g.apexes[i], 23));
    labels.P.show(state.pMoved).set(state.P, "P", 9, -9);

    say(Core.describe(state), state.explored ? "done" : null);
    // Board units, not screen pixels, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: g.A, B: g.B, C: g.C, P: g.P,
        apexes: g.apexes, centres: g.centres, rots: g.rots,
        path: g.path, claims: g.claims,
      });
    }
  }

  for (const i of [0, 1, 2]) {
    buttons[i].addEventListener("click", () => {
      state = Core.addRotation(state, i);
      render();
    });
  }
  popBtn.addEventListener("click", () => {
    state = Core.pop(state);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    render();
  });
  document.addEventListener("keydown", (e) => {
    if ((e.key === "r" || e.key === "R") && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) {
      state = Core.reset(state);
      render();
    }
  });

  board.onTheme(render);
  render();
})();
