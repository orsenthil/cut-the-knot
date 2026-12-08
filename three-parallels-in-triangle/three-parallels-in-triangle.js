"use strict";

/*
 * Three Parallels in a Triangle: drawing and input only. The geometry is in
 * three-parallels-in-triangle-core.js. The three corners of triangle ABC are
 * draggable, keyboard-accessible SVG handles. Three checkboxes match
 * ThreeParallelsInTrianglePanel: names, construction, and incircle. There is
 * nothing to win or lose: the applet is an illustration.
 */

(() => {
  const Core = ThreeParallelsInTriangleCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board(document.getElementById("board"));

  let state = Core.start();

  const constructionLayer = board.layer("construction");
  const incircleLayer = board.layer("incircle");
  const extLayer = board.layer("extensions");
  const parallelLayer = board.layer("parallels");
  const triangleLayer = board.layer("triangle");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  // Six construction circles (2 per parallel line pair).
  const constructionCircles = [0, 0, 1, 1, 2, 2].map((pairIdx) =>
    board.circle({ x: 0, y: 0 }, 1, "constr-circle constr-" + pairIdx, constructionLayer)
  );

  // Incircle and its three points of tangency.
  const inCircle = board.circle({ x: 0, y: 0 }, 1, "in-circle", incircleLayer);
  const touchDots = [0, 1, 2].map(() =>
    board.point({ x: 0, y: 0 }, "dot dot-touch", 3.5, incircleLayer)
  );

  // Up to six side-line extension segments.
  const extSegments = [0, 1, 2, 3, 4, 5].map(() =>
    board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "side-ext", extLayer)
  );

  // Three parallel lines DE, KL, MN clipped to the viewBox.
  const parallelLines = [0, 1, 2].map((k) =>
    board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "parallel-line parallel-" + k, parallelLayer)
  );

  // Triangle ABC edges.
  const triangleEdges = [0, 1, 2].map(() =>
    board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "triangle-edge", triangleLayer)
  );

  // Six constructed points: D, E (pair 0), K, L (pair 1), M, N (pair 2).
  const pointMeta = [
    { key: "D", pair: 0 },
    { key: "E", pair: 0 },
    { key: "K", pair: 1 },
    { key: "L", pair: 1 },
    { key: "M", pair: 2 },
    { key: "N", pair: 2 },
  ];
  const pointDots = pointMeta.map((m) =>
    board.point({ x: 0, y: 0 }, "dot dot-" + m.pair, 4, markLayer)
  );

  // Labels for A, B, C and D, E, K, L, M, N.
  const vertexLabels = [0, 1, 2].map((k) =>
    board.label({ x: 0, y: 0 }, "ABC"[k], "pt-label vertex-label", 0, 0, labelLayer)
  );
  const pointLabels = pointMeta.map((m) =>
    board.label({ x: 0, y: 0 }, m.key, "pt-label pt-label-" + m.pair, 0, 0, labelLayer)
  );

  const fmt = (n) => (Math.abs(n) < 0.05 ? "0" : n.toFixed(1));

  /** Place a label slightly outward from a reference point. */
  function outwardOffset(pt, from, dist) {
    const dx = pt.x - from.x;
    const dy = pt.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    return [Math.round((dx / len) * dist), Math.round((dy / len) * dist) + 4];
  }

  /** A demo has no result: the status line only describes what is on screen. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const handles = [0, 1, 2].map((k) => board.handle("ABC"[k], state.V[k], {
    r: 12, step: 4, shift: 10, cls: "geom-handle vertex-handle", layer: handleLayer,
    label: "Corner " + "ABC"[k] + ". Drag it, or focus it and use the arrow keys, to reshape the triangle.",
    describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y),
    onMove: (p, name) => {
      state = Core.withPoint(state, name, p);
      render();
    },
  }));

  function render() {
    const g = Core.compute(state);

    triangleEdges.forEach((seg, k) => seg.set(state.V[k], state.V[(k + 1) % 3]));
    handles.forEach((h, k) => h.set(state.V[k]));

    const centroid = {
      x: (state.V[0].x + state.V[1].x + state.V[2].x) / 3,
      y: (state.V[0].y + state.V[1].y + state.V[2].y) / 3,
    };

    if (!g.valid) {
      constructionCircles.forEach((c) => c.show(false));
      inCircle.show(false);
      touchDots.forEach((d) => d.show(false));
      extSegments.forEach((s) => s.show(false));
      parallelLines.forEach((l) => l.show(false));
      pointDots.forEach((d) => d.show(false));
      pointLabels.forEach((l) => l.show(false));
      vertexLabels.forEach((l, k) => l.set(state.V[k], "ABC"[k], 10, -10).show(state.showNames));

      say("These three corners lie on one line, so there is no triangle. Move a corner a little.");
      if (window.Track) window.Track.state(state);
      return;
    }

    // Construction circles.
    constructionCircles.forEach((shape, k) => {
      const c = g.circles[k];
      shape.set(c.center, c.radius).show(state.showConstruction);
    });

    // Incircle and its touchpoints.
    if (g.incircle) {
      inCircle.set(g.incircle.center, g.incircle.radius).show(state.showIncircle);
      touchDots.forEach((dot, k) => dot.set(g.incircle.touch[k]).show(state.showIncircle));
    } else {
      inCircle.show(false);
      touchDots.forEach((d) => d.show(false));
    }

    // Side-line extensions.
    extSegments.forEach((seg, k) => {
      const pair = g.extensions[k];
      if (pair) seg.set(pair[0], pair[1]).show(true);
      else seg.show(false);
    });

    // Three parallel lines.
    parallelLines.forEach((line, k) => {
      const pair = g.pairs[k];
      if (pair && pair.validLine) line.set(pair.a, pair.b).show(true);
      else line.show(false);
    });

    // Constructed points and labels.
    vertexLabels.forEach((label, k) => {
      const [dx, dy] = outwardOffset(state.V[k], centroid, 17);
      label.set(state.V[k], "ABC"[k], dx, dy).show(state.showNames);
    });

    pointMeta.forEach((m, k) => {
      const p = g.points[m.key];
      pointDots[k].set(p).show(true);
      const [dx, dy] = outwardOffset(p, centroid, 14);
      pointLabels[k].set(p, m.key, dx, dy).show(state.showNames);
    });

    const { a, b, c } = g.sides;
    if (g.equilateral) {
      say(`Equilateral triangle (a = b = c = ${fmt(a)}): D and E meet at C, K and L at B, M and N at A, so the three lines collapse to points.`);
    } else {
      let msg = `Sides a = ${fmt(a)}, b = ${fmt(b)}, c = ${fmt(c)}. Lines DE, KL, and MN are all parallel (direction ${fmt(g.commonAngleDeg)}°).`;
      if (state.showIncircle) {
        msg += " Each pair on a side line is equidistant from the incircle touchpoint.";
      } else if (state.showConstruction) {
        msg += " Each pair of circles copies one side length onto the other two sides.";
      }
      say(msg);
    }

    if (window.Track) window.Track.state(state);
  }

  const boxes = [
    ["nameBox", "showNames"],
    ["constructionBox", "showConstruction"],
    ["incircleBox", "showIncircle"],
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
    boxes.forEach(([id, flag]) => {
      document.getElementById(id).checked = state[flag];
    });
    render();
  });

  board.onTheme(render);
  render();
})();
