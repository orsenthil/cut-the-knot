"use strict";

/*
 * The page for Morley Final: drawing and input only; all geometry is in
 * morley-final-core.js. The SVG board shows the triangle, its three Morley
 * points, the optional trisectors, spurious lines and nine axes, and a
 * cardioid with draggable centre and cusp. Five checkboxes mirror the applet's
 * five checkboxes; Reset restores the starting triangle.
 */

(function () {
  const Core = MorleyFinalCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");

  /* Paint order: extended sides and axes behind, trisectors, foci, cardioid,
     triangle edges and points, then the draggable handles on top. */
  const guides = board.layer("guides");
  const axesLayer = board.layer("axes");
  const sectors = board.layer("sectors");
  const curves = board.layer("curves");
  const figures = board.layer("figures");
  const labels = board.layer("labels");
  const tops = board.layer("handles");

  let state = Core.start({});

  /** The line under the picture. An illustration has no win or loss to report. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const sideLines = [0, 1, 2].map(() => board.line(state.center, state.cusp, "tri-side", figures));
  const extended = [0, 1, 2].map(() => board.line(state.center, state.cusp, "tri-ext", guides));
  const axisLines = Array.from({ length: 9 }, (_, i) => {
    const family = (Math.floor(i / 3) + i % 3) % 3;
    return board.line(state.center, state.cusp, "axis axis-f" + family, axesLayer);
  });
  const internals = [0, 1, 2, 3, 4, 5].map(() => board.segment(state.center, state.cusp, "trisector", sectors));
  const externals = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(() => board.line(state.center, state.cusp, "external", sectors));
  const spurii = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14,
    15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26]
    .map(() => board.line(state.center, state.cusp, "spurious", sectors));
  const triangle = board.polygon(state.vertices, "tri-fill", figures);
  const morleyPoints = [0, 1, 2].map(() => board.point(state.center, "morley-point", 4, figures));
  const morleyEdges = [0, 1, 2].map(() => board.segment(state.center, state.cusp, "morley-edge", figures));
  const cardiNode = board.el("path", null, "cardioid-curve", curves);
  const cardiPath = {
    node: cardiNode,
    show: (on) => { cardiNode.style.display = on ? "" : "none"; },
  };
  const cardiCentre = board.point(state.center, "cardioid-centre", 3.5, curves);
  const nameA = board.label(state.vertices[0], "A", "pt-label", 10, -9, labels);
  const nameB = board.label(state.vertices[1], "B", "pt-label", 10, -9, labels);
  const nameC = board.label(state.vertices[2], "C", "pt-label", 10, -9, labels);

  const vertexHandles = ["A", "B", "C"].map((name, i) => board.handle(name, state.vertices[i], {
    r: 11, step: 4, cls: "geom-handle vertex-handle", layer: tops,
    label: `Vertex ${name}. Drag it, or focus it and use the arrow keys to reshape the triangle.`,
    describe: (p) => `at ${Math.round(p.x)} across, ${Math.round(p.y)} down`,
    onMove: (p, who) => { state = Core.movePoint(state, who, p); render(); },
  }));
  const centreHandle = board.handle("cardioid centre", state.center, {
    r: 9, step: 2, cls: "geom-handle cardi-handle", layer: tops,
    label: "Cardioid centre. Drag it, or focus it and use the arrow keys to move the cardioid.",
    describe: (p) => `at ${Math.round(p.x)} across, ${Math.round(p.y)} down`,
    onMove: (p) => { state = Core.movePoint(state, "center", p); render(); },
  });
  const cuspHandle = board.handle("cardioid cusp", state.cusp, {
    r: 9, step: 2, cls: "geom-handle cusp-handle", layer: tops,
    label: "Cardioid cusp. Drag it, or focus it and use the arrow keys to change the cardioid's size.",
    describe: (p) => `at ${Math.round(p.x)} across, ${Math.round(p.y)} down`,
    onMove: (p) => { state = Core.movePoint(state, "cusp", p); render(); },
  });

  /* The whole cardioid can be dragged as in the applet; its centre and cusp
     handles move together, and a drag starting on the curve does the same. */
  let dragOffset = null;
  cardiPath.node.addEventListener("pointerdown", (e) => {
    if (!state.show.cardioid) return;
    const q = board.toLocal(e.clientX, e.clientY);
    dragOffset = { x: state.center.x - q.x, y: state.center.y - q.y };
    cardiPath.node.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  cardiPath.node.addEventListener("pointermove", (e) => {
    if (!dragOffset) return;
    const q = board.toLocal(e.clientX, e.clientY);
    state = Core.moveCardioid(state, { x: q.x + dragOffset.x, y: q.y + dragOffset.y });
    render();
    e.preventDefault();
  });
  const endDrag = () => { dragOffset = null; };
  cardiPath.node.addEventListener("pointerup", endDrag);
  cardiPath.node.addEventListener("pointercancel", endDrag);

  function render() {
    const d = Core.compute(state);
    const show = state.show;

    sideLines.forEach((line, i) => line.set(d.vertices[i], d.vertices[(i + 1) % 3]));
    extended.forEach((line, i) => {
      line.set(d.vertices[i], d.vertices[(i + 1) % 3]);
      line.show(show.extended);
    });
    d.axes.forEach((l, i) => {
      axisLines[i].set(l.p, l.q);
      axisLines[i].show(show.axes);
    });
    d.internal.forEach((l, i) => {
      internals[i].set(l.p, l.q);
      internals[i].show(show.trisectors);
    });
    d.external.forEach((l, i) => {
      externals[i].set(l.p, l.q);
      externals[i].show(show.trisectors);
    });
    d.spurious.forEach((l, i) => {
      spurii[i].set(l.p, l.q);
      spurii[i].show(show.spurious);
    });
    triangle.set(d.vertices);
    d.morleys.forEach((p, i) => {
      morleyPoints[i].set(p);
      morleyEdges[i].set(p, d.morleys[(i + 1) % 3]);
    });
    cardiPath.node.setAttribute("d", d.cardioid.map((p, i) =>
      (i ? " L " : "M ") + p.x.toFixed(2) + " " + p.y.toFixed(2)).join(""));
    cardiPath.show(show.cardioid);
    cardiCentre.set(d.center);
    cardiCentre.show(show.cardioid);
    centreHandle.node.style.display = show.cardioid ? "" : "none";
    cuspHandle.node.style.display = show.cardioid ? "" : "none";
    vertexHandles.forEach((h, i) => h.set(d.vertices[i]));
    centreHandle.set(d.center);
    cuspHandle.set(d.cusp);
    [nameA, nameB, nameC].forEach((label, i) => label.set(d.vertices[i]));

    const details = [];
    if (show.axes) details.push("9 axes in 3 parallel families: 27 equilateral triangles");
    if (show.trisectors) details.push("6 inner and 9 outer trisectors");
    if (show.spurious) details.push("27 spurious lines from the other cube roots");
    if (show.cardioid) details.push("a cardioid you can drag by its centre or cusp");
    say(details.length ? details.join("; ") + "." :
      "Triangle and Morley points. Tick the boxes to reveal the axes and trisectors.");

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  const boxes = ["axes", "trisectors", "cardioid", "extended", "spurious"];
  boxes.forEach((flag) => {
    const el = document.getElementById(flag + "Box");
    el.checked = state.show[flag];
    el.addEventListener("change", () => {
      state = Core.setFlag(state, flag, el.checked);
      render();
    });
  });
  document.getElementById("resetBtn").addEventListener("click", () => {
    state = Core.start({ show: state.show });
    render();
  });

  board.onTheme(render);
  render();
})();
