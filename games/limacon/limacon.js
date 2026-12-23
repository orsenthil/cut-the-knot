"use strict";

/*
 * Limaçon - the drawing and input; all the geometry is in limacon-core.js.
 *
 * The board is the applet's canvas: four lines, each pinned by two draggable
 * dots. The Circles box draws the four circumcircles of the triangles the
 * lines make (solid), Johnson's circle through their centres (dashed), the
 * centres, and the Miquel point M. The cardioid is always drawn: its cusp is
 * M and it touches all four circles. Geom keeps the pointer in viewBox units
 * and keeps arrow-key focus on the dot a player is using.
 */

(function () {
  const Core = LimaconCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const circlesBox = document.getElementById("circles");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();

  /* Layers, back to front. Handles stay on top so keyboard focus survives. */
  const linesLayer = board.layer("lines");
  const circlesLayer = board.layer("circles");
  const curveLayer = board.layer("curve");
  const dotsLayer = board.layer("dots");
  const namesLayer = board.layer("names");
  const handlesLayer = board.layer("handles");

  const lineShapes = [];
  for (let i = 0; i < Core.N_LINES; i++) {
    lineShapes.push(board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "lima-line", linesLayer));
  }
  const miquelCircles = [];
  const centreDots = [];
  for (let i = 0; i < Core.N_LINES; i++) {
    miquelCircles.push(board.circle({ x: 0, y: 0 }, 1, "miquel-circle", circlesLayer));
    centreDots.push(board.point({ x: 0, y: 0 }, "circle-centre", 2.5, dotsLayer));
  }
  const johnsonCircle = board.circle({ x: 0, y: 0 }, 1, "johnson-circle", circlesLayer);
  const curve = board.polygon([{ x: 0, y: 0 }], "limacon-curve", curveLayer);
  const miquelDot = board.point({ x: 0, y: 0 }, "miquel-dot", 5, dotsLayer);
  const miquelLabel = board.label({ x: 0, y: 0 }, "M", "point-label", 8, -8, namesLayer);

  const handles = [];
  for (let i = 0; i < 8; i++) {
    handles.push(board.handle("P" + (i + 1), state.points[i], {
      r: 11,
      step: 4,
      shift: 16,
      layer: handlesLayer,
      clamp: Core.clampToView,
      label: `Dot ${i + 1} of line ${Math.floor(i / 2) + 1}. Drag it, or focus it and use the arrow keys, to move the line.`,
      onMove: (p) => {
        state = Core.movePoint(state, i, p);
        render();
      },
    }));
  }

  /** `#status` is how the player's record sees the picture being explored. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const g = Core.geometry(state);
    const showCircles = circlesBox.checked;
    const hasCircles = g.circles.length === Core.N_LINES;

    g.lines.forEach((l, i) => lineShapes[i].set(l[0], l[1]));
    handles.forEach((h, i) => h.set(state.points[i]));

    miquelCircles.forEach((c, i) => {
      if (hasCircles) c.set(g.circles[i].c, g.circles[i].r);
      c.show(showCircles && hasCircles);
    });
    centreDots.forEach((d, i) => {
      if (hasCircles) d.set(g.circles[i].c);
      d.show(showCircles && hasCircles);
    });
    if (hasCircles && g.johnson) johnsonCircle.set(g.johnson.c, g.johnson.r);
    johnsonCircle.show(showCircles && hasCircles && !!g.johnson);

    if (g.miquel) {
      miquelDot.set(g.miquel);
      miquelLabel.set(g.miquel);
    }
    miquelDot.show(!!g.miquel && showCircles);
    miquelLabel.show(!!g.miquel && showCircles);

    if (g.cardioid) curve.set(Core.cardioidPath(g.cardioid));
    curve.show(!!g.cardioid);

    if (!hasCircles) {
      say("Two of the lines are parallel or nearly so: drag a dot to make them cross.", state.explored ? "done" : null);
    } else if (!g.cardioid) {
      say("Move a dot: the curve is undefined for this position.", state.explored ? "done" : null);
    } else if (showCircles) {
      say("The four circles meet at M, and the curve touches all four.", state.explored ? "done" : null);
    } else {
      say(Core.describe(state), state.explored ? "done" : null);
    }

    /* The position, in board units, for the player's record and the tutor. */
    if (window.Track) {
      window.Track.state({
        points: state.points.map((p) => ({ x: p.x, y: p.y })),
        circles: showCircles,
        explored: state.explored,
      });
    }
  }

  circlesBox.addEventListener("change", render);
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    render();
  });

  // SVG colours are CSS classes, so a theme flip needs no recompute; the hook
  // keeps the same shape as the other illustration ports.
  board.onTheme(render);
  render();
})();
