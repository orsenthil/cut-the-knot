"use strict";

/*
 * The page for Pitot: drawing and input only; all the geometry is in
 * pitot-core.js. Four focusable blue handles ride on a fixed circle; their
 * tangents and the four corners are redrawn from the saved state. The three
 * checkboxes are the applet's "vertices", "tangency points" and "segments".
 * There is no win or loss: the illustration counts as explored after the
 * first change.
 */

(function () {
  const Core = PitotCore;
  const board = Geom.board("board");
  const statusEl = document.getElementById("status");
  const boxes = {
    showVertices: document.getElementById("showVertices"),
    showTangency: document.getElementById("showTangency"),
    showSegments: document.getElementById("showSegments"),
  };

  let state = Core.start();
  const first = Core.compute(state);

  const layers = {
    guide: board.layer("guide"),
    tangents: board.layer("tangents"),
    stubs: board.layer("stubs"),
    sides: board.layer("sides"),
    corners: board.layer("corners"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  const guide = board.circle(Core.centre, Core.RADIUS, "guide-circle", layers.guide);
  const tangents = Core.HANDLES.map(() =>
    board.line(Core.pointAt(0), Core.pointAt(0.1), "tangent-line", layers.tangents));
  const stubs = [];
  for (let i = 0; i < 8; i++) {
    stubs.push(board.segment(Core.centre, Core.centre, "stub-line", layers.stubs));
  }
  const sides = board.polygon([Core.centre, Core.centre, Core.centre], "side-poly", layers.sides);
  const cornerDots = Core.CORNERS.map(() =>
    board.point(Core.centre, "corner-dot", 5, layers.corners));

  // ShowPoints names the four corners A,B,C,D; ShowTangents names the four blue
  // contact points A',B',C',D'; ShowSegments prints the tangent lengths twice.
  const cornerNames = { AB: "A", BC: "B", CD: "C", DA: "D" };
  const cornerLabels = {};
  const tangencyLabels = {};
  const segmentLabels = [];
  for (const name of Core.CORNERS) {
    cornerLabels[name] = board.label(Core.centre, cornerNames[name], "point-label corner-label",
      -11, -9, layers.labels);
  }
  for (const name of Core.HANDLES) {
    tangencyLabels[name] = board.label(Core.centre, name + "\u2032", "point-label tangent-label",
      8, -8, layers.labels);
  }
  for (let i = 0; i < 8; i++) {
    segmentLabels.push(board.label(Core.centre, "a", "point-label segment-label", -5, -6, layers.labels));
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, first.points[name], {
      r: 11, step: 2, shift: 5, layer: layers.handles,
      cls: "geom-handle circle-handle",
      label: `Contact point ${name}. Drag it round the circle, or focus it and use the arrow keys (Shift for bigger steps).`,
      describe: (p) => `at board position ${Math.round(p.x)}, ${Math.round(p.y)}.`,
      clamp: (p) => {
        const g = Core.glide(p);
        return g ? g.point : handles[name].point;
      },
      onMove: (p, which) => {
        state = Core.move(state, { type: "point", name: which, point: p });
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

  const visible = (p) => Core.finite(p) && p.x >= -20 && p.x <= Core.WIDTH + 20 &&
    p.y >= -20 && p.y <= Core.HEIGHT + 20;

  function draw() {
    const g = Core.compute(state);
    guide.set(g.center, g.radius);
    Core.HANDLES.forEach((name, i) => {
      const t = g.lines[name];
      tangents[i].set(t.p, t.q).show(g.ok);
    });
    const stubPairs = [
      [g.corners.AB, g.points.A], [g.corners.AB, g.points.B],
      [g.corners.BC, g.points.B], [g.corners.BC, g.points.C],
      [g.corners.CD, g.points.C], [g.corners.CD, g.points.D],
      [g.corners.DA, g.points.D], [g.corners.DA, g.points.A],
    ];
    stubPairs.forEach(([a, b], i) => {
      stubs[i].set(a, b).show(g.ok);
    });
    sides.set(g.ok ? [g.corners.AB, g.corners.BC, g.corners.CD, g.corners.DA] : [g.center]).show(g.ok);
    Core.CORNERS.forEach((name, i) => {
      const p = g.corners[name];
      cornerDots[i].set(p).show(g.ok && visible(p));
      cornerLabels[name].set(p).show(state.showVertices && g.ok && visible(p));
    });
    for (const name of Core.HANDLES) {
      tangencyLabels[name].set(g.points[name]).show(state.showTangency);
    }
    ["a", "b", "c", "d"].forEach((letter, k) => {
      const [u, v] = stubPairs[k * 2];
      const [u2, v2] = stubPairs[k * 2 + 1];
      const spot = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      segmentLabels[k * 2].set(spot(u, v), letter).show(state.showSegments && g.ok);
      segmentLabels[k * 2 + 1].set(spot(u2, v2), letter).show(state.showSegments && g.ok);
    });
    for (const name of Core.HANDLES) {
      handles[name].set(g.points[name]);
    }
    for (const key of Object.keys(boxes)) boxes[key].checked = state[key];
  }

  /** Redraw, speak what the picture shows and save board units for the tutor. */
  function render() {
    draw();
    say(Core.describe(state), Core.result(state));
    if (window.Track) {
      const g = Core.compute(state);
      window.Track.state({
        angles: { ...state.angles },
        points: g.points,
        corners: g.corners,
        halves: g.halves,
        showVertices: state.showVertices,
        showTangency: state.showTangency,
        showSegments: state.showSegments,
        moves: state.moves,
        result: Core.result(state),
      });
    }
  }

  for (const key of Object.keys(boxes)) {
    boxes[key].addEventListener("change", () => {
      state = Core.move(state, { type: "option", key, value: boxes[key].checked });
      render();
    });
  }
  document.getElementById("resetBtn").addEventListener("click", () => {
    state = Core.move(state, { type: "reset" });
    render();
  });
  document.getElementById("randomBtn").addEventListener("click", () => {
    state = Core.move(state, { type: "random" });
    render();
  });

  // SVG colours come from tokens, so a theme flip needs no new numbers.
  board.onTheme(draw);
  render();
})();
