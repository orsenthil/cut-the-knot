"use strict";

/*
 * Three Pyramids are Better Than Two — drawing and input only. The 3-D
 * geometry, exact applet transform, coplanarity and volume calculations, and
 * orthographic projection live in three-pyramids-core.js.
 *
 * The SVG is a flat picture of the applet's 3-D scene: a green square pyramid
 * on the left, a blue regular tetrahedron in the middle, and an optional red
 * square pyramid on the right. Faces are painted far first using the core's
 * depth so the assembly can be turned, tilted, separated, and made transparent
 * without losing its 3-D reading.
 */

(function () {
  const Core = ThreePyramidsCore;
  const svgEl = document.getElementById("board");
  const board = Geom.board(svgEl);
  const statusEl = document.getElementById("status");
  const view = board.viewBox;

  const buttons = {
    two: document.getElementById("twoBtn"),
    three: document.getElementById("threeBtn"),
    combine: document.getElementById("combineBtn"),
    separate: document.getElementById("separateBtn"),
    opaque: document.getElementById("opaqueBtn"),
    transparent: document.getElementById("transparentBtn"),
    reset: document.getElementById("resetBtn"),
    turnLeft: document.getElementById("turnLeft"),
    turnRight: document.getElementById("turnRight"),
    tiltUp: document.getElementById("tiltUp"),
    tiltDown: document.getElementById("tiltDown"),
    zoomIn: document.getElementById("zoomIn"),
    zoomOut: document.getElementById("zoomOut"),
  };

  let state = Core.start();

  /* Layers, back to front. Handles are last so a redraw keeps their focus. */
  const faceLayer = board.layer("pyramid-faces");
  const edgeLayer = board.layer("pyramid-edges");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const startAt = { x: view.x + 20, y: view.y + 20 };

  /* Pre-allocate 14 faces (5 + 4 + 5) and 22 edges (8 + 6 + 8). */
  const faceShapes = Array.from({ length: 14 }, () =>
    board.polygon([startAt, startAt, startAt], "pyr-face", faceLayer));
  const edgeShapes = Array.from({ length: 22 }, () =>
    board.segment(startAt, startAt, "pyr-edge", edgeLayer));

  const slideLabel = board.label(startAt, "Slide", "handle-label", -16, -13, labelLayer);
  const orbitLabel = board.label(startAt, "Turn", "handle-label", 11, -11, labelLayer);

  let lastSlidePos = startAt;
  let lastOrbitPos = startAt;

  function inside(p) {
    return {
      x: Geom.clamp(p.x, view.x + 14, view.x + view.width - 14),
      y: Geom.clamp(p.y, view.y + 14, view.y + view.height - 14),
    };
  }

  const handles = {
    slide: board.handle("slide", startAt, {
      r: 8, step: 8, shift: 18, layer: handleLayer,
      clamp: inside,
      label: "Slide pyramids apart or together. Drag left or right, or use the Left and Right arrow keys",
      describe: () => state.combined ? "combined (glued together)" : "separated (" + Math.round(state.gap * 100) + "%)",
      onMove: (p) => {
        const dx = p.x - lastSlidePos.x;
        const dGap = -dx / (Core.SIDE * 7.5 * state.zoom);
        state = Core.setGap(state, state.gap + dGap);
        render();
      },
    }),
    orbit: board.handle("orbit", startAt, {
      r: 8, step: 8, shift: 18, layer: handleLayer,
      clamp: inside,
      label: "Turn and tilt the 3D view. Drag, or use the arrow keys",
      describe: () => "yaw " + Math.round((state.yaw * 180) / Math.PI) + " degrees, tilt " + Math.round((state.pitch * 180) / Math.PI) + " degrees",
      onMove: (p) => {
        const dx = p.x - lastOrbitPos.x;
        const dy = p.y - lastOrbitPos.y;
        state = Core.setView(state, { dYaw: dx * 0.022, dPitch: dy * 0.022 });
        render();
      },
    }),
  };

  /* Pointer-drag on the SVG background orbits the 3-D scene directly. */
  let dragOrbit = null;
  svgEl.addEventListener("pointerdown", (e) => {
    if (e.target && e.target.classList && e.target.classList.contains("geom-handle")) return;
    dragOrbit = { id: e.pointerId, x: e.clientX, y: e.clientY };
    if (svgEl.setPointerCapture) svgEl.setPointerCapture(e.pointerId);
  });
  svgEl.addEventListener("pointermove", (e) => {
    if (!dragOrbit || e.pointerId !== dragOrbit.id) return;
    const dx = e.clientX - dragOrbit.x;
    const dy = e.clientY - dragOrbit.y;
    dragOrbit.x = e.clientX;
    dragOrbit.y = e.clientY;
    state = Core.setView(state, { dYaw: dx * 0.012, dPitch: dy * 0.012 });
    render();
  });
  function endOrbit(e) {
    if (!dragOrbit || e.pointerId !== dragOrbit.id) return;
    dragOrbit = null;
  }
  svgEl.addEventListener("pointerup", endOrbit);
  svgEl.addEventListener("pointercancel", endOrbit);

  /**
   * The line under the picture. "done" tells the player's record that this
   * illustration has been explored; there is no win or loss in a demonstration.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function statusText(summary) {
    if (summary.count === 2) {
      if (summary.combined) {
        return "2 pyramids combined: 5 faces (not 7) — front and back pairs are coplanar; volume ratio 2 : 1.";
      }
      return "2 pyramids separated: 5 + 4 = 9 individual faces. Drag Slide right or press Combine to glue them.";
    }
    if (summary.combined) {
      return "3 pyramids combined: 5 faces — all three front triangles and all three back triangles lie flat on two planes.";
    }
    return "3 pyramids separated: 5 + 4 + 5 = 14 individual faces. Press Combine to align the two flat side planes.";
  }

  function updateButtons() {
    buttons.two.setAttribute("aria-pressed", String(state.count === 2));
    buttons.three.setAttribute("aria-pressed", String(state.count === 3));
    buttons.combine.setAttribute("aria-pressed", String(state.combined));
    buttons.separate.setAttribute("aria-pressed", String(!state.combined));
    buttons.opaque.setAttribute("aria-pressed", String(!state.transparent));
    buttons.transparent.setAttribute("aria-pressed", String(state.transparent));
  }

  function shadeBucket(shade) {
    if (shade < 0.45) return "shade-0";
    if (shade < 0.72) return "shade-1";
    return "shade-2";
  }

  function render() {
    const g = Core.geometry(state);
    svgEl.classList.toggle("is-transparent", state.transparent);

    /* Collect visible faces from all active pyramids and paint far to near. */
    const drawFaces = [];
    for (const pyr of g.pyramids) {
      for (const f of pyr.faces) {
        if (!state.transparent) {
          if (state.combined && f.shared) continue;
          if (!f.facingCamera) continue;
        }
        drawFaces.push(f);
      }
    }
    drawFaces.sort((a, b) => a.depth - b.depth);

    for (let i = 0; i < faceShapes.length; i++) {
      if (i < drawFaces.length) {
        const f = drawFaces[i];
        const cls = "pyr-face face-" + f.pyramidId + " " + shadeBucket(f.shade) +
          (f.shared && state.combined ? " face-shared" : "");
        faceShapes[i].set(f.points).show(true);
        faceShapes[i].node.setAttribute("class", cls);
        faceLayer.appendChild(faceShapes[i].node);
      } else {
        faceShapes[i].show(false);
      }
    }

    /* Collect edges and paint far to near. */
    const drawEdges = [];
    for (const pyr of g.pyramids) {
      for (const e of pyr.edges) {
        drawEdges.push(e);
      }
    }
    drawEdges.sort((a, b) => a.depth - b.depth);

    for (let i = 0; i < edgeShapes.length; i++) {
      if (i < drawEdges.length) {
        const e = drawEdges[i];
        const isSeam = state.combined && e.seam;
        const cls = "pyr-edge edge-" + e.pyramidId +
          (isSeam ? " edge-seam" : "") +
          (e.depth < -4 ? " edge-back" : "");
        edgeShapes[i].set(e.p1, e.p2).show(true);
        edgeShapes[i].node.setAttribute("class", cls);
        edgeLayer.appendChild(edgeShapes[i].node);
      } else {
        edgeShapes[i].show(false);
      }
    }

    /* Update draggable / keyboard-accessible handles. */
    const leftPyr = g.pyramids[0];
    const midPyr = g.pyramids[1];
    lastSlidePos = inside(leftPyr.handlePos);
    lastOrbitPos = inside(midPyr.handlePos);
    handles.slide.set(lastSlidePos).show(true);
    handles.orbit.set(lastOrbitPos).show(true);
    slideLabel.set(lastSlidePos).show(true);
    orbitLabel.set(lastOrbitPos).show(true);

    say(statusText(g.summary), state.explored ? "done" : null);
    updateButtons();

    if (window.Track) {
      window.Track.state({
        count: state.count,
        combined: state.combined,
        gap: Math.round(state.gap * 1000) / 1000,
        transparent: state.transparent,
        yaw: Math.round(state.yaw * 1000) / 1000,
        pitch: Math.round(state.pitch * 1000) / 1000,
        zoom: Math.round(state.zoom * 1000) / 1000,
        actualFaces: g.summary.actualFaces,
      });
    }
  }

  buttons.two.addEventListener("click", () => { state = Core.setCount(state, 2); render(); });
  buttons.three.addEventListener("click", () => { state = Core.setCount(state, 3); render(); });
  buttons.combine.addEventListener("click", () => { state = Core.setCombined(state, true); render(); });
  buttons.separate.addEventListener("click", () => { state = Core.setCombined(state, false); render(); });
  buttons.opaque.addEventListener("click", () => { state = Core.setTransparent(state, false); render(); });
  buttons.transparent.addEventListener("click", () => { state = Core.setTransparent(state, true); render(); });
  buttons.reset.addEventListener("click", () => { state = Core.reset(); render(); });
  buttons.turnLeft.addEventListener("click", () => { state = Core.setView(state, { dYaw: -Math.PI / 12 }); render(); });
  buttons.turnRight.addEventListener("click", () => { state = Core.setView(state, { dYaw: Math.PI / 12 }); render(); });
  buttons.tiltUp.addEventListener("click", () => { state = Core.setView(state, { dPitch: Math.PI / 12 }); render(); });
  buttons.tiltDown.addEventListener("click", () => { state = Core.setView(state, { dPitch: -Math.PI / 12 }); render(); });
  buttons.zoomIn.addEventListener("click", () => { state = Core.setView(state, { zoomFactor: 1.15 }); render(); });
  buttons.zoomOut.addEventListener("click", () => { state = Core.setView(state, { zoomFactor: 1 / 1.15 }); render(); });

  document.addEventListener("keydown", (e) => {
    if (e.target !== document.body) return;
    const k = e.key.toLowerCase();
    if (k === "r") state = Core.reset();
    else if (k === "2") state = Core.setCount(state, 2);
    else if (k === "3") state = Core.setCount(state, 3);
    else if (k === "c") state = Core.setCombined(state, !state.combined);
    else if (k === "t") state = Core.setTransparent(state, !state.transparent);
    else if (k === "[") state = Core.setView(state, { dYaw: -Math.PI / 12 });
    else if (k === "]") state = Core.setView(state, { dYaw: Math.PI / 12 });
    else if (k === "-") state = Core.setView(state, { zoomFactor: 1 / 1.15 });
    else if (k === "=" || k === "+") state = Core.setView(state, { zoomFactor: 1.15 });
    else return;
    e.preventDefault();
    render();
  });

  board.onTheme(render);
  render();
})();
