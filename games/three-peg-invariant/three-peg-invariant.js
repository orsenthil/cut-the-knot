"use strict";

/*
 * Three Peg Invariant: drawing and input only. The geometry lives in
 * three-peg-invariant-core.js.
 *
 * Three draggable, keyboard-accessible pegs start at the vertices of an
 * isosceles right triangle with legs of length 3 (area 4.5). Dragging or
 * nudging any peg slides it along the line parallel to the opposite side,
 * showing both parallel guide lines while the peg is active. A checkbox
 * toggles the unit grid and Reset restores the starting triangle. There is
 * nothing to win or lose.
 */

(() => {
  const Core = ThreePegInvariantCore;
  const statusEl = document.getElementById("status");
  const gridBox = document.getElementById("gridBox");
  const resetBtn = document.getElementById("resetBtn");
  const board = Geom.board(document.getElementById("board"));

  const pegNames = ["A", "B", "C"];
  let state = Core.start();
  let activeIndex = -1;
  let lastMovedIndex = -1;

  const gridLayer = board.layer("grid");
  const targetLayer = board.layer("target");
  const guideLayer = board.layer("guides");
  const shapeLayer = board.layer("shapes");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  // Build the unit grid once; toggling Show grid just hides/shows the layer.
  const xStart = Core.MARGIN;
  const xEnd = Core.WIDTH - Core.MARGIN;
  const yStart = Core.MARGIN;
  const yEnd = Core.HEIGHT - Core.MARGIN;
  for (let i = 0; i <= Core.GRID_N; i++) {
    const pos = Core.MARGIN + i * Core.CELL;
    board.segment({ x: pos, y: yStart }, { x: pos, y: yEnd }, "grid-line", gridLayer);
    board.segment({ x: xStart, y: pos }, { x: xEnd, y: pos }, "grid-line", gridLayer);
  }
  board.el(
    "rect",
    { x: xStart, y: yStart, width: xEnd - xStart, height: yEnd - yStart },
    "grid-frame",
    gridLayer
  );

  // Target right triangle (legs 4 and 2, area 4)
  const targetSvg = Core.TARGET.map(Core.toSvg);
  board.polygon(targetSvg, "target-tri", targetLayer);
  targetSvg.forEach((pt) => board.point(pt, "target-dot", 3.5, targetLayer));

  // Parallel guide lines shown while dragging or focusing a peg (LineB and Line)
  const baseLine = board.line({ x: 0, y: 0 }, { x: 1, y: 0 }, "guide-base", guideLayer).show(false);
  const trackLine = board.line({ x: 0, y: 0 }, { x: 1, y: 0 }, "guide-track", guideLayer).show(false);

  // Peg triangle polygon
  const pegTri = board.polygon(state.pegs.map(Core.toSvg), "peg-tri", shapeLayer);

  // Peg labels A, B, C
  const pegLabels = pegNames.map((name) =>
    board.label({ x: 0, y: 0 }, name, "peg-label", 0, 0, labelLayer)
  );

  const fmt = (n) => {
    const r = Math.abs(n) < 0.05 ? 0 : n;
    return r.toFixed(1);
  };

  /** A demo has no result: the status line only describes what is on screen. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  // Three draggable, keyboard-accessible peg handles
  const handles = pegNames.map((name, k) => {
    const p0 = Core.toSvg(state.pegs[k]);
    const h = board.handle(name, p0, {
      r: 10,
      step: Core.CELL * 0.5,
      shift: Core.CELL * 2,
      cls: "geom-handle",
      layer: handleLayer,
      label:
        "Peg " +
        name +
        ". Drag it, or focus it and use the arrow keys to slide it parallel to the opposite side.",
      describe: () =>
        "at (" + fmt(state.pegs[k].x) + ", " + fmt(state.pegs[k].y) + "), area " + fmt(Core.area(state.pegs)),
      clamp: (svgPt) => {
        const gridPt = Core.fromSvg(svgPt);
        const projected = Core.projectOnTrack(state.pegs, k, gridPt, true);
        return Core.toSvg(projected);
      },
      onMove: (svgPt) => {
        const gridPt = Core.fromSvg(svgPt);
        state = Core.movePeg(state, k, gridPt, true);
        activeIndex = k;
        lastMovedIndex = k;
        render();
      },
    });

    h.node.addEventListener("pointerdown", () => {
      activeIndex = k;
      render();
    });
    h.node.addEventListener("focus", () => {
      activeIndex = k;
      render();
    });
    h.node.addEventListener("blur", () => {
      if (activeIndex === k) {
        activeIndex = -1;
        render();
      }
    });

    return h;
  });

  // Hide guide lines when a pointer drag finishes and focus leaves the board
  const clearPointerGuides = () => {
    if (activeIndex >= 0 && document.activeElement !== handles[activeIndex].node) {
      activeIndex = -1;
      render();
    }
  };
  board.root.addEventListener("pointerup", clearPointerGuides);
  board.root.addEventListener("pointercancel", clearPointerGuides);

  function render() {
    const g = Core.compute(state, activeIndex);
    const svgPegs = g.pegs.map(Core.toSvg);

    gridLayer.style.display = g.showGrid ? "" : "none";
    gridBox.checked = g.showGrid;

    pegTri.set(svgPegs);

    // Centroid in SVG coordinates so each label sits cleanly outside the triangle
    const cx = (svgPegs[0].x + svgPegs[1].x + svgPegs[2].x) / 3;
    const cy = (svgPegs[0].y + svgPegs[1].y + svgPegs[2].y) / 3;
    for (let k = 0; k < 3; k++) {
      handles[k].set(svgPegs[k]);
      const dx = svgPegs[k].x - cx;
      const dy = svgPegs[k].y - cy;
      const d = Math.hypot(dx, dy) || 1;
      const ox = (dx / d) * 18;
      const oy = (dy / d) * 18;
      pegLabels[k].set(svgPegs[k], pegNames[k], ox, oy + 5);
    }

    if (g.track) {
      baseLine.set(Core.toSvg(g.track.base[0]), Core.toSvg(g.track.base[1])).show(true);
      trackLine.set(Core.toSvg(g.track.line[0]), Core.toSvg(g.track.line[1])).show(true);
    } else {
      baseLine.show(false);
      trackLine.show(false);
    }

    if (g.moves === 0) {
      say(
        "Triangle area: " +
          fmt(g.area) +
          " (target: " +
          fmt(g.targetArea) +
          "). Drag any peg along its parallel line."
      );
    } else if (lastMovedIndex >= 0) {
      const p = g.pegs[lastMovedIndex];
      say(
        "Peg " +
          pegNames[lastMovedIndex] +
          " at (" +
          fmt(p.x) +
          ", " +
          fmt(p.y) +
          ") \u2014 triangle area is still " +
          fmt(g.area) +
          " (target: " +
          fmt(g.targetArea) +
          ")."
      );
    }

    if (window.Track) Track.state(state);
  }

  gridBox.addEventListener("change", () => {
    state = Core.setShowGrid(state, gridBox.checked);
    render();
  });

  resetBtn.addEventListener("click", () => {
    const keepGrid = state.showGrid;
    state = Core.start({ showGrid: keepGrid });
    activeIndex = -1;
    lastMovedIndex = -1;
    render();
  });

  render();
})();
