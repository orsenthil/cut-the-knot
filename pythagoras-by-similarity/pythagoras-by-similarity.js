"use strict";

/*
 * The page for Pythagoras By Similarity: drawing and input only; all of the
 * construction is in pythagoras-by-similarity-core.js. A, B and C are
 * focusable handles (A slides sideways, B vertically, C is free), and a
 * fourth handle at the triangle's centre drags the whole shape, as the
 * applet's MoveablePoly does. The Show hint checkbox reveals the altitude
 * and the matching split of the big attic. Nothing is won or lost: the
 * picture counts as explored after the first change.
 */

(function () {
  const Core = PythagorasBySimilarityCore;
  const statusEl = document.getElementById("status");
  const hintBtn = document.getElementById("hintBtn");
  const resetBtn = document.getElementById("resetBtn");
  const board = Geom.board("board");

  // Paint order: hint fills, the squares on the sides, the houses, the
  // roof split drawn over the big house, then outlines, labels and handles.
  const layers = {
    hintUnder: board.layer("hint-under"),
    sideSquares: board.layer("side-squares"),
    houses: board.layer("houses"),
    hintOver: board.layer("hint-over"),
    outline: board.layer("outline"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();
  let note = null;

  /** Status line and the record's result class, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const hintAC = board.polygon([state.A, state.C, state.C], "hint-yellow", layers.hintUnder);
  const hintBC = board.polygon([state.B, state.C, state.C], "hint-red", layers.hintUnder);
  const altitude = board.segment(state.C, state.C, "altitude", layers.outline);

  // Squares on the triangle's own sides, in the order in which Draw() makes
  // them: AB uses (Ba, Ab, B, A), BC uses (Bc, Cb, B, C), CA uses (Ca, Ac, C, A).
  const sideSquares = [
    board.polygon([state.A, state.A, state.A, state.A], "side-square", layers.sideSquares),
    board.polygon([state.A, state.A, state.A, state.A], "side-square", layers.sideSquares),
    board.polygon([state.A, state.A, state.A, state.A], "side-square", layers.sideSquares),
  ];

  const living = [0, 1, 2].map((i) =>
    board.polygon([state.A, state.A, state.A, state.A], "living living-" + ["a", "b", "c"][i], layers.houses));
  const attics = [0, 1, 2].map((i) =>
    board.polygon([state.A, state.A, state.A], "attic attic-" + ["a", "b", "c"][i], layers.houses));
  const roofEdges = [0, 1, 2].map(() => [
    board.segment(state.A, state.A, "roof-edge", layers.houses),
    board.segment(state.A, state.A, "roof-edge", layers.houses),
  ]);

  const roofLeft = board.polygon([state.A, state.A, state.A], "hint-red", layers.hintOver);
  const roofRight = board.polygon([state.A, state.A, state.A], "hint-yellow", layers.hintOver);
  const roofSplit = board.segment(state.A, state.A, "roof-split", layers.hintOver);

  const triangle = board.polygon([state.A, state.B, state.C], "main-triangle", layers.outline);
  const rightAngle = board.rightAngle(state.C, state.A, state.B, 13, "right-angle", layers.outline);

  const pointLabels = {};
  for (const name of ["A", "B", "C"]) {
    const offset = name === "A" ? [-19, -10] : name === "B" ? [-18, -13] : [-19, 22];
    pointLabels[name] = board.label(state[name], name, "point-label", offset[0], offset[1], layers.labels);
  }
  const houseLabels = ["a²", "b²", "c²"].map((text, i) =>
    board.label(state.A, text, "house-label", 0, 0, layers.labels));

  function centre(s) {
    return { x: (s.A.x + s.B.x + s.C.x) / 3, y: (s.A.y + s.B.y + s.C.y) / 3 };
  }
  const inside = (p) => ({
    x: Core.clamp(p.x, Core.EDGE, Core.WIDTH - Core.EDGE),
    y: Core.clamp(p.y, Core.EDGE, Core.HEIGHT - Core.EDGE),
  });

  const handles = {};
  for (const name of ["A", "B", "C"]) {
    handles[name] = board.handle(name, state[name], {
      r: 11, step: 3, shift: 5, cls: "geom-handle vertex-handle",
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys to move it.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => {
        const p = inside(q);
        if (name === "A") return { x: p.x, y: state.C.y };
        if (name === "B") return { x: state.C.x, y: p.y };
        return p;
      },
      onMove: (p, which) => {
        const m = { type: "point", name: which, point: p };
        apply(m, describeMove(m));
      },
    });
  }
  handles.triangle = board.handle("triangle", centre(state), {
    r: 9, step: 4, shift: 5, cls: "geom-handle shape-handle",
    layer: layers.handles,
    label: "Triangle centre. Drag it, or focus it and use the arrow keys, to move the whole triangle.",
    describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
    clamp: (q) => inside(q),
    onMove: (p) => {
      const mid = centre(state);
      const m = { type: "shape", by: { x: p.x - mid.x, y: p.y - mid.y } };
      apply(m, describeMove(m));
    },
  });

  const fmt = (v) => (Math.round(v * 10) / 10).toFixed(1);

  function statusText(g) {
    if (g.noDraw) return "The two short sides are less than two squares wide, so the applet stopped drawing the houses. Move the points apart to see them again.";
    if (state.hint) return "Show hint is on: the altitude cuts the starting triangle into two smaller copies, and the line in the big roof cuts it into the same two attic shapes.";
    return "Side lengths BC = " + fmt(g.a) + ", CA = " + fmt(g.b) + ", AB = " + fmt(g.c) +
      ". Drag a point: the three houses change, but the two smaller living rooms always fill the big one.";
  }

  /** Redraw everything from `state`, speak, and save the position. */
  function render() {
    const g = Core.compute(state);
    const show = !g.noDraw;

    const h = show ? Core.hintPieces(state) : null;
    hintAC.set(h ? h.ACD : [state.A, state.C, state.C]).show(!!h && state.hint);
    hintBC.set(h ? h.BCD : [state.B, state.C, state.C]).show(!!h && state.hint);
    altitude.set(g.A || state.A, g.D || state.C).show(!!h && state.hint);

    const sidePolys = show ? [
      [g.Ba, g.Ab, g.B, g.A], [g.Bc, g.Cb, g.B, g.C], [g.Ca, g.Ac, g.C, g.A],
    ] : [];
    sideSquares.forEach((p, i) => p.set(sidePolys[i] || [state.A, state.A, state.A, state.A]).show(show));

    living.forEach((p, i) => {
      const house = g.houses[i];
      p.set(house ? house.square : [state.A, state.A, state.A, state.A]).show(show);
    });
    attics.forEach((p, i) => {
      const house = g.houses[i];
      p.set(house ? house.attic : [state.A, state.A, state.A]).show(show);
    });
    roofEdges.forEach((pair, i) => {
      const house = g.houses[i];
      pair[0].set(house ? house.square[2] : state.A, house ? house.apex : state.A).show(show);
      pair[1].set(house ? house.square[3] : state.A, house ? house.apex : state.A).show(show);
    });

    roofLeft.set(h ? h.roofLeft : [state.A, state.A, state.A]).show(!!h && state.hint);
    roofRight.set(h ? h.roofRight : [state.A, state.A, state.A]).show(!!h && state.hint);
    roofSplit.set(h ? h.roofSplit[0] : state.A, h ? h.roofSplit[1] : state.A).show(!!h && state.hint);

    triangle.set([state.A, state.B, state.C]);
    rightAngle.set(state.C, state.A, state.B, 13);
    for (const name of ["A", "B", "C"]) {
      handles[name].set(state[name]);
      pointLabels[name].set(state[name]);
    }
    handles.triangle.set(centre(state));
    houseLabels.forEach((label, i) => {
      const house = g.houses[i];
      const spot = house && Core.finite(house.apex)
        ? { x: (house.square[0].x + house.square[1].x) / 2,
            y: (house.square[0].y + house.square[2].y) / 2 }
        : state.A;
      label.set(spot, ["a²", "b²", "c²"][i], 0, 5).show(show);
    });

    hintBtn.setAttribute("aria-pressed", String(state.hint));
    hintBtn.textContent = state.hint ? "Hide hint" : "Show hint";
    say(note && !g.noDraw ? note : statusText(g), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, message) {
    const next = Core.move(state, m);
    if (!next) {
      note = "That move cannot be made. Try a point inside the board.";
      render();
      return;
    }
    state = next;
    note = message || null;
    render();
  }

  function describeMove(m) {
    if (m.type === "point") {
      if (m.name === "A") return "A slid sideways along C's row; the three houses were rebuilt from the new triangle.";
      if (m.name === "B") return "B slid up or down in C's column; the three houses were rebuilt from the new triangle.";
      return "C moved and carried A's row and B's column with it, so the right angle stayed at C.";
    }
    if (m.type === "shape") return "The whole triangle moved, and the three houses followed it.";
    if (m.type === "hint") return m.on
      ? "Show hint is on: the altitude and the roof line pick out the two smaller copies inside the big ones."
      : "Show hint is off: the three complete houses are showing again.";
    return "Reset: the triangle is back at its starting points; the hint setting stayed the same.";
  }

  hintBtn.addEventListener("click", () => {
    const m = { type: "hint", on: !state.hint };
    apply(m, describeMove(m));
  });
  resetBtn.addEventListener("click", () => apply({ type: "reset" }, describeMove({ type: "reset" })));

  // SVG classes use the site's colour tokens, so a theme flip needs no new
  // colours; redrawing anyway keeps focus and the saved position in sync.
  board.onTheme(() => render());
  render();
})();
