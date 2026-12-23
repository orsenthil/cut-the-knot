"use strict";

/*
 * The page for Pairs Of Homologous Lines: drawing and input only. The geometry
 * lives in pairs-of-homologous-lines-core.js. The stage shows the original
 * triangle and its two spiral images, the crossing-point triangles D and D',
 * the circle through the three centres of similitude, and the two points from
 * which each triangle is perspective to the centre triangle. Everything is
 * drawn once with Geom helpers and updated in place, so a handle keeps focus.
 */

(function () {
  const Core = PairsOfHomologousLinesCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const toggles = {
    names: document.getElementById("showNames"),
    lines: document.getElementById("showLines"),
    triangles: document.getElementById("showTriangles"),
    circle: document.getElementById("showCircle"),
    perspective: document.getElementById("showPerspective"),
    construction: document.getElementById("showConstruction"),
  };
  const sliders = [
    [document.getElementById("angle0"), document.getElementById("scale0")],
    [document.getElementById("angle1"), document.getElementById("scale1")],
  ];

  let state = Core.start();

  /** A line under the picture. This is an illustration, so no win or loss. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Paint order: guides, figures, side lines, sight lines, crossing triangles,
     special points, labels, handles. */
  const guides = board.layer("guides");
  const figures = board.layer("figures");
  const sideLayer = board.layer("sides");
  const sightLayer = board.layer("sights");
  const crossLayer = board.layer("crossing");
  const marks = board.layer("marks");
  const words = board.layer("labels");
  const tops = board.layer("handles");

  const rings = [0, 1].map((i) => board.circle(state.centres[i], Core.DIAL_RADIUS, "dial-ring", guides));
  const rays = [0, 1].map((i) => board.segment(state.centres[i], Core.controlPoint(state, i), "dial-ray", guides));
  const figures3 = [0, 1, 2].map((i) => board.polygon(state.A, "figure figure-" + i, figures));
  const sideLines = [0, 1, 2].flatMap((s) => [0, 1].map(() => board.line(state.A[0], state.A[1], "side-line", sideLayer)));
  const dTriangles = [0, 1].map((i) => board.polygon(state.A, "d-triangle d-" + (i ? "prime" : "plain"), crossLayer));
  const sightLines = [0, 1].flatMap(() => [0, 1, 2].map(() => board.line(state.centres[0], state.A[0], "sight-line", sightLayer)));
  const littleCircles = [0, 1, 2].map((i) => board.circle(state.A[0], 1, "little-circle", guides));
  const simCircle = board.circle(state.A[0], 1, "sim-circle", guides);
  const centreDots = [0, 1, 2].map(() => board.point(state.centres[0], "centre-dot", 5, marks));
  const specialDots = [0, 1, 2].map((i) => board.point(state.A[0], "special-dot special-" + i, 5, marks));
  const dialDots = [0, 1].map((i) => board.point(Core.controlPoint(state, i), "dial-dot", 4, marks));

  const figureNames = ["A", "B", "C"];
  const subscripts = ["\u2081", "\u2082", "\u2083"];
  const figureLabels = [0, 1, 2].flatMap((s) => [0, 1, 2].map((v) =>
    board.label(state.A[v], figureNames[s] + subscripts[v], "pt-label", 11, -9, words)));
  const dLabels = [0, 1].flatMap((t) => [0, 1, 2].map((i) =>
    board.label(state.A[i], (t ? "D\u2032" : "D") + (i + 1), "pt-label", 11, -9, words)));
  const centreLabels = [0, 1, 2].map((i) => board.label(state.centres[0], "O" + (i + 1), "pt-label", 10, -10, words));
  const specialLabels = [0, 1, 2].map((i) => board.label(state.A[0], ["M", "V", "W"][i], "special-label", 11, -10, words));

  const clamp = (p) => ({ x: Geom.clamp(p.x, 88, 432), y: Geom.clamp(p.y, 68, 372) });
  const describePoint = (p) => `at ${Math.round(p.x)} across, ${Math.round(p.y)} down`;

  const vertexHandles = [0, 1, 2].map((v) => board.handle("A" + v, state.A[v], {
    r: 14, step: 4, layer: tops,
    label: `Triangle vertex ${v + 1}. Drag it, or focus it and use the arrow keys to reshape the triangle.`,
    describe: describePoint, clamp,
    onMove: (p) => { state = Core.movePoint(state, "A" + v, clamp(p)); render(); },
  }));
  const wholeHandle = board.handle("centroid", Core.centroid(state.A), {
    r: 13, step: 4, cls: "geom-handle move-handle", layer: tops,
    label: "Middle of the first triangle. Drag it, or use the arrow keys, to move the whole triangle.",
    describe: describePoint, clamp,
    onMove: (p) => { state = Core.movePoint(state, "centroid", clamp(p)); render(); },
  });
  const centreHandles = [0, 1].map((i) => board.handle("S" + i, state.centres[i], {
    r: 14, step: 4, layer: tops,
    label: `Centre of similitude ${i + 1}. Drag it, or focus it and use the arrow keys.`,
    describe: describePoint, clamp,
    onMove: (p) => { state = Core.movePoint(state, "S" + i, clamp(p)); render(); },
  }));
  const dialHandles = [0, 1].map((i) => board.handle("P" + i, Core.controlPoint(state, i), {
    r: 12, step: 3, cls: "geom-handle dial-handle", layer: tops,
    label: `Dial ${i + 1}. Drag around the centre to turn the spiral; drag in and out to change its scale. Arrow keys work too.`,
    describe: describePoint, clamp,
    onMove: (p) => { state = Core.setDialFromControl(state, i, clamp(p)); render(); },
  }));

  const visible = (key) => toggles[key] && toggles[key].checked;

  function render() {
    const g = Core.geometry(state);
    const allFigures = g.shapes;

    rings.forEach((node, i) => node.set(state.centres[i], Core.DIAL_RADIUS));
    dialHandles.forEach((h, i) => h.set(Core.controlPoint(state, i)));
    rays.forEach((node, i) => node.set(state.centres[i], Core.controlPoint(state, i)));
    figures3.forEach((node, i) => node.set(allFigures[i]));
    vertexHandles.forEach((h, i) => h.set(state.A[i]));
    wholeHandle.set(Core.centroid(state.A));
    centreHandles.forEach((h, i) => h.set(state.centres[i]));

    const show = g.valid;
    const lines = show && visible("lines");
    sideLines.forEach((node, k) => {
      const s = Math.floor(k / 2), t = k % 2;
      node.set(allFigures[s][0], allFigures[s][t + 1]);
      node.show(lines);
    });
    sightLines.forEach((node, k) => {
      const t = Math.floor(k / 3), i = k % 3;
      if (show) node.set(g.O[i], g.D[t][i]);
      node.show(show && visible("perspective"));
    });
    dTriangles.forEach((node, t) => {
      if (show) node.set(g.D[t]);
      node.show(show && visible("triangles"));
    });
    littleCircles.forEach((node, i) => {
      if (show) node.set(g.littleCircles[i].c, g.littleCircles[i].r);
      node.show(show && visible("construction"));
    });
    if (show) simCircle.set(g.circle.c, g.circle.r);
    simCircle.show(show && visible("circle"));

    centreDots.forEach((node, i) => { node.set(g.O[i]); node.show(show); });
    specialDots.forEach((node, i) => {
      node.set([g.Main, g.V, g.W][i]);
      node.show(show && (visible("circle") || visible("perspective")));
    });
    dialDots.forEach((node, i) => node.set(Core.controlPoint(state, i)));

    const names = show && visible("names");
    [0, 1, 2].forEach((s) => [0, 1, 2].forEach((v) => {
      const node = figureLabels[s * 3 + v];
      node.set(allFigures[s][v], figureNames[s] + subscripts[v]);
      node.show(names);
    }));
    [0, 1].forEach((t) => [0, 1, 2].forEach((i) => {
      const node = dLabels[t * 3 + i];
      if (show) node.set(g.D[t][i], (t ? "D\u2032" : "D") + (i + 1));
      node.show(names && show && (visible("lines") || visible("triangles")));
    }));
    centreLabels.forEach((node, i) => { node.set(g.O[i], "O" + (i + 1)); node.show(names && show); });
    specialLabels.forEach((node, i) => {
      node.set([g.Main, g.V, g.W][i], ["M", "V", "W"][i]);
      node.show(names && show && (visible("circle") || visible("perspective")));
    });

    sliders.forEach((pair, i) => {
      pair[0].value = String(state.dials[i].angle);
      pair[1].value = String(state.dials[i].scale);
    });

    say(Core.describe(state, g));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  sliders.forEach((pair, i) => {
    pair[0].addEventListener("input", () => {
      state = Core.setDial(state, i, Number(pair[0].value), state.dials[i].scale);
      render();
    });
    pair[1].addEventListener("input", () => {
      state = Core.setDial(state, i, state.dials[i].angle, Number(pair[1].value));
      render();
    });
  });
  Object.values(toggles).forEach((box) => box.addEventListener("change", render));
  newBtn.addEventListener("click", () => { state = Core.start(); render(); });

  board.onTheme(render);
  render();
})();
