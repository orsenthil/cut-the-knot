"use strict";

/*
 * Three Homologous Lines: drawing and input only. The geometry is in
 * three-homologous-lines-core.js. Three directed segments A1B1, A2B2, A3B3
 * can be reshaped by dragging their endpoints or translated by dragging their
 * midpoints (all keyboard-accessible SVG handles). Eight checkboxes toggle the
 * applet's overlays: names, triangle, circle, perspective, lines,
 * constructions, hint A, and hint B. There is nothing to win or lose.
 */

(() => {
  const Core = ThreeHomologousLinesCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board(document.getElementById("board"));

  let state = Core.start();

  const circleLayer = board.layer("circles");
  const guideLayer = board.layer("guides");
  const triLayer = board.layer("triangles");
  const segLayer = board.layer("segments");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const constCircles = [0, 1, 2].map((i) =>
    [0, 1].map(() => board.circle({ x: 0, y: 0 }, 1, "const-circle const-circle-" + i, circleLayer))
  );
  const hintACircles = [0, 1, 2].map(() =>
    board.circle({ x: 0, y: 0 }, 1, "hint-a-circle", circleLayer)
  );
  const hintBCircles = [0, 1, 2].map(() =>
    board.circle({ x: 0, y: 0 }, 1, "hint-b-circle", circleLayer)
  );
  const simCircle = board.circle({ x: 0, y: 0 }, 1, "sim-circle", circleLayer);

  const sideLines = [0, 1, 2].map(() =>
    board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "side-line", guideLayer)
  );
  const cevianLines = [0, 1, 2].map(() =>
    board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "cevian-line", guideLayer)
  );

  const dTriEdges = [0, 1, 2].map(() =>
    board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "d-triangle-edge", triLayer)
  );
  const oTriEdges = [0, 1, 2].map(() =>
    board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "o-triangle-edge", triLayer)
  );

  const segLines = [0, 1, 2].map((i) =>
    board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "seg-line seg-" + i, segLayer)
  );

  const dDots = [0, 1, 2].map(() => board.point({ x: 0, y: 0 }, "dot dot-d", 3.5, markLayer));
  const oDots = [0, 1, 2].map((i) => board.point({ x: 0, y: 0 }, "dot dot-o dot-o-" + i, 4.5, markLayer));
  const vDot = board.point({ x: 0, y: 0 }, "dot dot-v", 4.5, markLayer);
  const wDot = board.point({ x: 0, y: 0 }, "dot dot-w", 4.5, markLayer);
  const uDot = board.point({ x: 0, y: 0 }, "dot dot-u", 5, markLayer);

  const subs = ["\u2081", "\u2082", "\u2083"];
  const aLabels = [0, 1, 2].map((i) =>
    board.label({ x: 0, y: 0 }, "A" + subs[i], "pt-label seg-label-" + i, 0, 0, labelLayer)
  );
  const bLabels = [0, 1, 2].map((i) =>
    board.label({ x: 0, y: 0 }, "B" + subs[i], "pt-label seg-label-" + i, 0, 0, labelLayer)
  );
  const oLabels = [0, 1, 2].map((i) =>
    board.label({ x: 0, y: 0 }, "O" + subs[i], "pt-label o-label", 0, 0, labelLayer)
  );
  const dLabels = [0, 1, 2].map((i) =>
    board.label({ x: 0, y: 0 }, "D" + subs[i], "pt-label d-label", 0, 0, labelLayer)
  );
  const vLabel = board.label({ x: 0, y: 0 }, "V", "pt-label v-label", 8, -8, labelLayer);
  const wLabel = board.label({ x: 0, y: 0 }, "W", "pt-label w-label", 8, 15, labelLayer);
  const uLabel = board.label({ x: 0, y: 0 }, "U", "pt-label u-label", 8, -8, labelLayer);

  const fmt = (n) => (Math.abs(n) < 0.05 ? "0" : n.toFixed(1));

  /** A demo has no result: the status line only describes what is on screen. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /** Offset a point label slightly outward from the figure's center. */
  function placeLabel(label, p, center, dist) {
    if (!p) { label.show(false); return; }
    const dx = p.x - center.x, dy = p.y - center.y;
    const len = Math.hypot(dx, dy) || 1;
    const ox = (dx / len) * dist;
    const oy = (dy / len) * dist + 4;
    label.set({ x: p.x + ox, y: p.y + oy });
  }

  const endHandles = [];
  for (let i = 0; i < 3; i++) {
    const idx = i + 1;
    endHandles.push(board.handle("A" + idx, state.A[i], {
      r: 7, step: 4, shift: 10, cls: "geom-handle end-handle seg-handle-" + i, layer: handleLayer,
      label: `Endpoint A${idx}. Drag it, or focus it and use the arrow keys, to rotate or stretch segment ${idx}.`,
      describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y),
      onMove: (p, name) => { state = Core.withPoint(state, name, p); render(); },
    }));
    endHandles.push(board.handle("B" + idx, state.B[i], {
      r: 7, step: 4, shift: 10, cls: "geom-handle end-handle seg-handle-" + i, layer: handleLayer,
      label: `Endpoint B${idx}. Drag it, or focus it and use the arrow keys, to rotate or stretch segment ${idx}.`,
      describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y),
      onMove: (p, name) => { state = Core.withPoint(state, name, p); render(); },
    }));
  }

  const midHandles = [0, 1, 2].map((i) => {
    const idx = i + 1;
    return board.handle("M" + idx, Core.midpoint(state.A[i], state.B[i]), {
      r: 5.5, step: 4, shift: 10, cls: "geom-handle mid-handle seg-handle-" + i, layer: handleLayer,
      label: `Midpoint of segment ${idx}. Drag it, or focus it and use the arrow keys, to slide the whole segment.`,
      describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y),
      onMove: (p, name) => { state = Core.withPoint(state, name, p); render(); },
    });
  });

  function render() {
    const g = Core.compute(state);
    const showD = state.showCenters || state.showLines || state.showPerspective || state.showHintA || state.showHintB;

    constCircles.forEach((pair, i) => {
      pair.forEach((shape, k) => {
        const c = g.circles[i][k];
        shape.set(c ? c.center : { x: 0, y: 0 }, c ? c.radius : 1)
          .show(state.showCenters && Boolean(c));
      });
    });
    hintACircles.forEach((shape, i) => {
      const c = g.circles[i][0];
      shape.set(c ? c.center : { x: 0, y: 0 }, c ? c.radius : 1)
        .show(state.showHintA && Boolean(c));
    });
    hintBCircles.forEach((shape, i) => {
      const c = g.circles[i][1];
      shape.set(c ? c.center : { x: 0, y: 0 }, c ? c.radius : 1)
        .show(state.showHintB && Boolean(c));
    });
    simCircle.set(g.circleP ? g.circleP.center : { x: 0, y: 0 }, g.circleP ? g.circleP.radius : 1)
      .show(state.showCircle && Boolean(g.circleP));

    sideLines.forEach((shape, i) => {
      const s = g.sides[i];
      shape.set(s ? s.p : { x: 0, y: 0 }, s ? s.q : { x: 1, y: 1 })
        .show(state.showLines && Boolean(s));
    });
    cevianLines.forEach((shape, i) => {
      const l = g.cevians[i];
      shape.set(l ? l.p : { x: 0, y: 0 }, l ? l.q : { x: 1, y: 1 })
        .show(state.showPerspective && Boolean(l));
    });

    oTriEdges.forEach((shape, i) => {
      const p = g.O[i], q = g.O[(i + 1) % 3];
      shape.set(p || { x: 0, y: 0 }, q || { x: 0, y: 0 })
        .show(state.showTriangle && Boolean(p && q));
    });
    dTriEdges.forEach((shape, i) => {
      const p = g.D[i], q = g.D[(i + 1) % 3];
      shape.set(p || { x: 0, y: 0 }, q || { x: 0, y: 0 })
        .show(state.showTriangle && state.showPerspective && Boolean(p && q));
    });

    segLines.forEach((shape, i) => shape.set(state.A[i], state.B[i]));

    dDots.forEach((dot, i) => dot.set(g.D[i] || { x: 0, y: 0 }).show(showD && Boolean(g.D[i])));
    oDots.forEach((dot, i) => dot.set(g.O[i] || { x: 0, y: 0 }).show(Boolean(g.O[i])));
    vDot.set(g.V || { x: 0, y: 0 }).show(state.showHintA && Boolean(g.V));
    wDot.set(g.W || { x: 0, y: 0 }).show(state.showHintB && Boolean(g.W));
    uDot.set(g.U || { x: 0, y: 0 }).show(state.showPerspective && Boolean(g.U));

    for (let i = 0; i < 3; i++) {
      placeLabel(aLabels[i], state.A[i], g.labelCenter, 13);
      aLabels[i].show(state.showNames);
      placeLabel(bLabels[i], state.B[i], g.labelCenter, 13);
      bLabels[i].show(state.showNames);
      placeLabel(oLabels[i], g.O[i], g.labelCenter, 12);
      oLabels[i].show(state.showNames && Boolean(g.O[i]));
      placeLabel(dLabels[i], g.D[i], g.labelCenter, 12);
      dLabels[i].show(state.showNames && showD && Boolean(g.D[i]));

      endHandles[2 * i].set(state.A[i]);
      endHandles[2 * i + 1].set(state.B[i]);
      midHandles[i].set(g.midpoints[i]);
    }
    vLabel.set(g.V || { x: 0, y: 0 }).show(state.showNames && state.showHintA && Boolean(g.V));
    wLabel.set(g.W || { x: 0, y: 0 }).show(state.showNames && state.showHintB && Boolean(g.W));
    uLabel.set(g.U || { x: 0, y: 0 }).show(state.showNames && state.showPerspective && Boolean(g.U));

    if (!g.U || !g.circleP) {
      say("Two segments are parallel or collapsed, so a center of similitude moves off to infinity. Drag an endpoint to tilt a segment.");
    } else {
      let msg = `The perspective lines D\u2081O\u2081, D\u2082O\u2082, D\u2083O\u2083 meet at U (${fmt(g.U.x)}, ${fmt(g.U.y)}), on the circle of similitude (r = ${fmt(g.circleP.radius)}).`;
      if (state.showHintA && g.V) msg += ` Pivot V (${fmt(g.V.x)}, ${fmt(g.V.y)}) also lies on that circle.`;
      if (state.showHintB && g.W) msg += ` Pivot W (${fmt(g.W.x)}, ${fmt(g.W.y)}) also lies on that circle.`;
      if (state.showCenters) msg += " Dashed circles show the three pairs that locate O\u2081, O\u2082, O\u2083.";
      say(msg);
    }

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  const boxes = [
    ["nameBox", "showNames"],
    ["triangleBox", "showTriangle"],
    ["circleBox", "showCircle"],
    ["perspectiveBox", "showPerspective"],
    ["linesBox", "showLines"],
    ["centersBox", "showCenters"],
    ["hintABox", "showHintA"],
    ["hintBBox", "showHintB"],
  ];
  boxes.forEach(([id, flag]) => {
    const box = document.getElementById(id);
    box.checked = state[flag];
    box.addEventListener("change", () => {
      state = Core.withFlag(state, flag, box.checked);
      render();
    });
  });

  document.getElementById("resetBtn").addEventListener("click", () => {
    state = Core.start();
    boxes.forEach(([id, flag]) => { document.getElementById(id).checked = state[flag]; });
    render();
  });

  board.onTheme(render);
  render();
})();
