"use strict";

/*
 * The page for Propeller (the Asymmetric Propeller): drawing and input only;
 * the geometry is in propeller-core.js. One SVG board holds the centre O,
 * three draggable points P0, P1, P2 and a fourth point L. Each P is copied
 * about O into P1' and P2' so that the three triangles O-Pi-Pi' are similar;
 * the slider slides the blue midpoint triangle from O out to the completed
 * parallelograms, and the box shows the parallelograms themselves. There is
 * nothing to win or lose: the picture is an illustration.
 */

(function () {
  const Core = PropellerCore;
  const board = Geom.board("board");
  const statusEl = document.getElementById("status");
  const slider = document.getElementById("lambda");
  const paraBox = document.getElementById("para");
  const newBtn = document.getElementById("newBtn");

  const layers = {
    fills: board.layer("fills"),
    lines: board.layer("lines"),
    mids: board.layer("mids"),
    para: board.layer("para"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  const origin = { x: 0, y: 0 };
  const fills = [0, 1, 2].map(() => board.polygon([origin, origin, origin], "tri-fill", layers.fills));
  const outlines = [0, 1, 2].map(() => board.polygon([origin, origin, origin], "tri-line", layers.lines));
  const midEdges = [0, 1, 2].map(() => board.segment(origin, origin, "mid-edge", layers.lines));
  const midTri = board.polygon([origin, origin, origin], "mid-tri", layers.mids);
  const midDots = [0, 1, 2].map(() => board.point(origin, "mid-dot", 3.5, layers.dots));
  const paraSpokes = [];
  for (let i = 0; i < 3; i++) {
    paraSpokes.push(board.segment(origin, origin, "para-spoke", layers.para));
    paraSpokes.push(board.segment(origin, origin, "para-spoke", layers.para));
    paraSpokes.push(board.segment(origin, origin, "para-spoke", layers.para));
  }
  const paraTri = board.polygon([origin, origin, origin], "para-tri", layers.para);
  const centreDot = board.point(origin, "centre-dot", 4.5, layers.dots);
  const centreLabel = board.label(origin, "O", "glabel", 8, -8, layers.labels);
  const labels = {};
  for (const name of Core.HANDLES) labels[name] = board.label(origin, name, "glabel", 11, -11, layers.labels);

  const START_RANDOMS = [0.18, 0.52, 0.83];
  let state = Core.start({ randoms: START_RANDOMS });
  let moved = "";

  /**
   * Shows the line under the picture. This is a demo: it has no win or loss,
   * so `kind` is kept for the shared status classes but nothing ends a play.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function statusText(g) {
    if (!g) return "Move the points apart: a triangle with no side cannot be copied.";
    const at = state.lambda.toFixed(2);
    const where = state.lambda === 0
      ? `The slider is at ${at}, so the blue triangle has shrunk to the centre O.`
      : state.lambda === 1
        ? `The slider is at ${at}: each segment is completed to a parallelogram, and the blue triangle is the amber one at half size.`
        : `The slider is at ${at}: the blue triangle joins points ${Math.round(state.lambda * 100)}% of the way from O to each parallelogram corner${Math.abs(state.lambda - 0.5) < 1e-9 ? ", exactly the midpoints" : ""}.`;
    return (moved ? `Moved ${moved}. ` : "") + "The three triangles at O are similar, and so is the blue one. " + where;
  }

  function render() {
    const g = Core.compute(state);
    if (g) {
      g.triangles.forEach((t, i) => {
        const tri = [t.vertex, t.a, t.b];
        fills[i].set(tri);
        outlines[i].set(tri);
      });
      g.midEdges.forEach((e, i) => {
        midEdges[i].set(e.a, e.b);
        midDots[i].set(g.midpoints[i]);
      });
      midTri.set(g.midpoints);
      g.midEdges.forEach((e, i) => {
        const q = g.parallelograms[i];
        paraSpokes[3 * i].set(e.a, q);
        paraSpokes[3 * i + 1].set(e.b, q);
        paraSpokes[3 * i + 2].set(g.centre, q);
      });
      paraTri.set(g.parallelograms);
      centreDot.set(g.centre);
      centreLabel.set(g.centre);
    }
    // A similarity with no side to work with has nothing to draw (the applet
    // would paint NaN); everything else stays as it was.
    fills.forEach((f) => f.show(!!g));
    outlines.forEach((o) => o.show(!!g));
    midEdges.forEach((e) => e.show(!!g));
    midDots.forEach((d) => d.show(!!g));
    midTri.show(!!g);
    paraSpokes.forEach((s) => s.show(!!g && state.showParallelogram));
    paraTri.show(!!g && state.showParallelogram);
    for (const name of Core.HANDLES) {
      const p = Core.pointOf(state, name);
      handles[name].set(p);
      labels[name].set(p);
    }
    slider.value = String(Math.round(state.lambda * 200));
    document.getElementById("lambdaValue").textContent = state.lambda.toFixed(2);
    paraBox.checked = state.showParallelogram;
    say(statusText(g));
    if (window.Track) window.Track.state(Core.position(state));
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, Core.pointOf(state, name), {
      r: 14,
      step: 3,
      shift: 15,
      layer: layers.handles,
      label: `Point ${name}. Drag it, or focus it and use the arrow keys; hold Shift for bigger steps`,
      describe: (p) => `At board position ${Math.round(p.x)}, ${Math.round(p.y)}.`,
      clamp: (p) => Core.clampPoint(p, state.width, state.height),
      onMove: (p, which) => {
        state = Core.withPoint(state, which, p);
        moved = which;
        render();
      },
    });
  }

  slider.addEventListener("input", () => {
    state = Core.withLambda(state, Core.lambdaFromValue(slider.value));
    render();
  });
  paraBox.addEventListener("change", () => {
    state = Core.withParallelogram(state, paraBox.checked);
    render();
  });
  newBtn.addEventListener("click", () => {
    state = Core.start({
      randoms: [Math.random(), Math.random(), Math.random()],
      lambda: state.lambda,
      showParallelogram: state.showParallelogram,
    });
    moved = "";
    render();
    handles.P0.node.focus();
  });

  board.onTheme(render);
  render();
})();
