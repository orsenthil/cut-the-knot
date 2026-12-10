"use strict";

/*
 * Angles In Cube — drawing and input only. The corners, edge midpoints,
 * angles and projection live in angles-in-cube-core.js.
 *
 * The SVG is a flat picture of a cube that can be turned: a see-through (or
 * solid) cube, two joins meeting at the featured point, and — when asked —
 * every join of the picture (3 for the triangle of face diagonals, 6 for
 * the hexagon through the edge midpoints). Dragging the picture, or a
 * numbered point, turns the cube; the buttons turn, tilt and zoom it too.
 * There is no win or loss: it is an illustration.
 */

(function () {
  const Core = AnglesInCubeCore;
  const svg = document.getElementById("board");
  const board = Geom.board(svg);
  const statusEl = document.getElementById("status");
  const view = board.viewBox;
  let state = Core.start();

  const buttons = {
    sixty: document.getElementById("sixtyBtn"),
    hundred: document.getElementById("hundredBtn"),
    two: document.getElementById("twoBtn"),
    all: document.getElementById("allBtn"),
    transparent: document.getElementById("transparentBtn"),
    reset: document.getElementById("resetBtn"),
    turnLeft: document.getElementById("turnLeft"),
    turnRight: document.getElementById("turnRight"),
    tiltUp: document.getElementById("tiltUp"),
    tiltDown: document.getElementById("tiltDown"),
    zoomIn: document.getElementById("zoomIn"),
    zoomOut: document.getElementById("zoomOut"),
  };

  /* Layers, back to front. Handles are last so a redraw keeps their focus. */
  const faceLayer = board.layer("cube-faces");
  const edgeLayer = board.layer("cube-edges");
  const segLayer = board.layer("segments");
  const arcLayer = board.layer("arcs");
  const dotLayer = board.layer("dots");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const startAt = { x: view.x + 20, y: view.y + 20 };

  /* Every shape is made once and only updated on a redraw. */
  const cubeFaces = [0, 1, 2, 3, 4, 5].map(() =>
    board.polygon([startAt, startAt, startAt, startAt], "cube-face", faceLayer));
  const cubeEdges = Array.from({ length: 12 }, () =>
    board.segment(startAt, startAt, "cube-edge", edgeLayer));
  const segs = Array.from({ length: 6 }, (unused, i) =>
    board.segment(startAt, startAt, "seg seg-" + i, segLayer));
  const angleArc = board.angleArc(startAt, startAt, startAt, 30, "angle-arc", arcLayer);
  const pointDots = Array.from({ length: 6 }, () =>
    board.point(startAt, "point-dot", 4.5, dotLayer));
  const pointLabels = Array.from({ length: 6 }, () =>
    board.label(startAt, "", "point-label", 10, -10, labelLayer));
  const angleLabel = board.label(startAt, "", "angle-label", 0, 0, labelLayer);

  /* Where each point was last drawn: dragging a point turns the cube by how
   * far the pointer moves from there, and arrow keys turn it the same way. */
  const handleAt = [];

  function inside(p) {
    return {
      x: Geom.clamp(p.x, view.x + 18, view.x + view.width - 18),
      y: Geom.clamp(p.y, view.y + 18, view.y + view.height - 18),
    };
  }

  function pointMoved(p, name) {
    const i = Number(name);
    const at = handleAt[i];
    if (!at) return;
    state = Core.rotate(state, (p.x - at.x) * 0.008, -(p.y - at.y) * 0.008);
    render();
  }

  const handles = [];
  for (let i = 0; i < 6; i++) {
    const name = String(i);
    handles.push(board.handle(name, Core.handlePoint(state, i) || startAt, {
      r: 9, step: 5, shift: 15, layer: handleLayer,
      clamp: inside,
      label: "Point " + (i + 1) + ". Drag it, or focus it and use the arrow keys, to turn the cube",
      onMove: pointMoved,
    }));
  }

  /* Dragging the picture itself also turns the cube. */
  let dragAt = null;
  svg.addEventListener("pointerdown", (e) => {
    if (e.target.closest && e.target.closest(".geom-handle")) return;
    dragAt = board.toLocal(e.clientX, e.clientY);
    if (svg.setPointerCapture) svg.setPointerCapture(e.pointerId);
    svg.focus();
    e.preventDefault();
  });
  svg.addEventListener("pointermove", (e) => {
    if (!dragAt) return;
    const at = board.toLocal(e.clientX, e.clientY);
    state = Core.rotate(state, (at.x - dragAt.x) * 0.009, -(at.y - dragAt.y) * 0.009);
    dragAt = at;
    render();
    e.preventDefault();
  });
  const stopDrag = () => { dragAt = null; };
  svg.addEventListener("pointerup", stopDrag);
  svg.addEventListener("pointercancel", stopDrag);
  svg.addEventListener("lostpointercapture", stopDrag);

  /** Paint a layer's shapes far first, near last, using the core's depths. */
  function depthOrder(shapes, drawn) {
    const order = shapes.map((shape, i) => ({ shape: shape, depth: drawn[i].depth }));
    order.sort((a, b) => a.depth - b.depth);
    for (const item of order) item.shape.node.parentNode.appendChild(item.shape.node);
  }

  /** Where to park the number on the angle arc, along the rays' bisector. */
  function bisector(v, a, b, radius) {
    const va = { x: a.x - v.x, y: a.y - v.y };
    const vb = { x: b.x - v.x, y: b.y - v.y };
    const na = Math.hypot(va.x, va.y) || 1;
    const nb = Math.hypot(vb.x, vb.y) || 1;
    let dx = va.x / na + vb.x / nb, dy = va.y / na + vb.y / nb;
    const l = Math.hypot(dx, dy);
    if (l < 1e-6) { dx = -va.y / na; dy = va.x / na; }
    else { dx /= l; dy /= l; }
    return { x: v.x + dx * radius, y: v.y + dy * radius };
  }

  /**
   * Shows a line under the picture. "done" tells the player's record that
   * this illustration has been explored; there is no win or loss to report.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function updateButtons() {
    buttons.sixty.setAttribute("aria-pressed", String(state.picture === "sixty"));
    buttons.hundred.setAttribute("aria-pressed", String(state.picture === "hundredtwenty"));
    buttons.two.setAttribute("aria-pressed", String(state.segmentMode === "two"));
    buttons.all.setAttribute("aria-pressed", String(state.segmentMode === "all"));
    const allCount = state.picture === "sixty" ? 3 : 6;
    buttons.all.textContent = allCount + " segments";
    buttons.all.setAttribute("aria-label", "Show all " + allCount + " segments");
    buttons.transparent.setAttribute("aria-pressed", String(state.transparent));
    buttons.transparent.textContent = state.transparent ? "See-through cube" : "Solid cube";
  }

  function render() {
    const g = Core.geometry(state);

    if (!g) {
      for (const shape of cubeFaces.concat(cubeEdges, segs,
        [angleArc, angleLabel], pointDots, pointLabels, handles)) {
        shape.show(false);
      }
      say(Core.describe(state), state.explored ? "done" : null);
      if (window.Track) window.Track.state(state);
      updateButtons();
      return;
    }

    /* The cube: faces far first, then its twelve edges. */
    for (let i = 0; i < cubeFaces.length; i++) {
      cubeFaces[i].set(g.cubeFaces[i].points).show(true);
      cubeFaces[i].node.setAttribute("class",
        "cube-face" + (state.transparent ? "" : " opaque"));
    }
    depthOrder(cubeFaces, g.cubeFaces);
    for (let i = 0; i < cubeEdges.length; i++) {
      const edge = g.cubeEdges[i];
      cubeEdges[i].set(edge.ends[0], edge.ends[1]).show(true);
      cubeEdges[i].node.setAttribute("class",
        edge.depth < 0 ? "cube-edge back" : "cube-edge");
    }

    /* The picture's joins: the first two always, the rest on request. */
    for (let i = 0; i < segs.length; i++) {
      if (i >= g.allSegments.length) { segs[i].show(false); continue; }
      const seg = g.allSegments[i];
      const a = Core.project(state, seg.a), b = Core.project(state, seg.b);
      segs[i].set(a, b).show(g.visibleIndex.indexOf(i) >= 0);
      segs[i].node.setAttribute("class",
        "seg seg-" + i + (a.depth + b.depth < 0 ? " back" : ""));
    }

    /* The featured angle and its number. */
    const f = g.screenFeatured;
    angleArc.set(f.vertex, f.a, f.b, 30).show(true);
    angleLabel.set(bisector(f.vertex, f.a, f.b, 48),
      Math.round(g.featured.angleDeg) + "°").show(true);

    /* The points: dots, numbers, and the handles that turn the cube. */
    for (let i = 0; i < 6; i++) {
      if (i >= g.points.length) {
        pointDots[i].show(false);
        pointLabels[i].show(false);
        handles[i].show(false);
        handleAt[i] = null;
        continue;
      }
      const at = g.screenPoints[i];
      pointDots[i].set(at).show(i !== Core.FEATURED);
      pointLabels[i].set(at, g.pointNames[i]).show(true);
      handles[i].set(at).show(true);
      handleAt[i] = { x: at.x, y: at.y };
    }

    say(Core.describe(state), state.explored ? "done" : null);

    // The position, in plain data, for the player's record and the tutor.
    if (window.Track) window.Track.state({
      picture: state.picture, segmentMode: state.segmentMode,
      transparent: state.transparent, yaw: state.yaw, pitch: state.pitch,
      zoom: state.zoom, side: state.side,
      points: g.points, segments: g.segments,
      featured: { angleDeg: g.featured.angleDeg, cos: g.featured.cos },
      angles: g.angles, sides: g.sides, claims: g.claims,
    });
    updateButtons();
  }

  buttons.sixty.addEventListener("click", () => {
    state = Core.setPicture(state, "sixty"); render();
  });
  buttons.hundred.addEventListener("click", () => {
    state = Core.setPicture(state, "hundredtwenty"); render();
  });
  buttons.two.addEventListener("click", () => {
    state = Core.setSegmentMode(state, "two"); render();
  });
  buttons.all.addEventListener("click", () => {
    state = Core.setSegmentMode(state, "all"); render();
  });
  buttons.transparent.addEventListener("click", () => {
    state = Core.setTransparent(state, !state.transparent); render();
  });
  buttons.reset.addEventListener("click", () => {
    state = Core.reset(state); render();
  });
  buttons.turnLeft.addEventListener("click", () => {
    state = Core.rotate(state, -Math.PI / 12, 0); render();
  });
  buttons.turnRight.addEventListener("click", () => {
    state = Core.rotate(state, Math.PI / 12, 0); render();
  });
  buttons.tiltUp.addEventListener("click", () => {
    state = Core.rotate(state, 0, Math.PI / 12); render();
  });
  buttons.tiltDown.addEventListener("click", () => {
    state = Core.rotate(state, 0, -Math.PI / 12); render();
  });
  buttons.zoomIn.addEventListener("click", () => {
    state = Core.zoomBy(state, 1.15); render();
  });
  buttons.zoomOut.addEventListener("click", () => {
    state = Core.zoomBy(state, 1 / 1.15); render();
  });

  /* Keyboard play on the board itself: arrows turn, + and - zoom. */
  svg.addEventListener("keydown", (e) => {
    const step = e.shiftKey ? Math.PI / 6 : Math.PI / 12;
    if (e.key === "ArrowLeft") state = Core.rotate(state, -step, 0);
    else if (e.key === "ArrowRight") state = Core.rotate(state, step, 0);
    else if (e.key === "ArrowUp") state = Core.rotate(state, 0, step);
    else if (e.key === "ArrowDown") state = Core.rotate(state, 0, -step);
    else if (e.key === "+" || e.key === "=") state = Core.zoomBy(state, 1.15);
    else if (e.key === "-" || e.key === "_") state = Core.zoomBy(state, 1 / 1.15);
    else return;
    e.preventDefault();
    render();
  });

  document.addEventListener("keydown", (e) => {
    if (e.target !== document.body) return; // a focused handle or button keeps its keys
    const k = e.key.toLowerCase();
    if (k === "1") { state = Core.setPicture(state, "sixty"); render(); }
    else if (k === "2") { state = Core.setPicture(state, "hundredtwenty"); render(); }
    else if (k === "3") { state = Core.setSegmentMode(state, "two"); render(); }
    else if (k === "4") { state = Core.setSegmentMode(state, "all"); render(); }
    else if (k === "t") { state = Core.setTransparent(state, !state.transparent); render(); }
    else if (k === "r") { state = Core.reset(state); render(); }
    else if (k === "[") { state = Core.rotate(state, -Math.PI / 12, 0); render(); }
    else if (k === "]") { state = Core.rotate(state, Math.PI / 12, 0); render(); }
    else if (k === ",") { state = Core.rotate(state, 0, -Math.PI / 12); render(); }
    else if (k === ".") { state = Core.rotate(state, 0, Math.PI / 12); render(); }
    else if (k === "-") { state = Core.zoomBy(state, 1 / 1.15); render(); }
    else if (k === "=" || k === "+") { state = Core.zoomBy(state, 1.15); render(); }
    else return;
    e.preventDefault();
  });

  board.onTheme(render);
  render();
})();
