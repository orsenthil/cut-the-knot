"use strict";

/*
 * Polyhedra Viewer (applet ViewPolyhedra): drawing and input only. The
 * models, turning and projection live in view-polyhedra-core.js.
 *
 * The stage is one SVG polygon per face, painted far to near. Dragging the
 * picture turns the solid; the arrow keys do the same when the board has
 * focus, and + and - zoom. The controls pick the model and the rendering the
 * applet offered: Frame only or Solid, with the Frame outline and the
 * Transparent colour, and Perspective on or off. A right click (or a click
 * while "Remove face" is on, which is how touch and keyboard readers do it)
 * takes the face under the pointer away, and puts it back. There is no win or
 * loss: it is a picture to explore.
 */

(function () {
  const Core = ViewPolyhedraCore;
  const svg = document.getElementById("board");
  const board = Geom.board(svg);
  const statusEl = document.getElementById("status");

  const controls = {
    model: document.getElementById("modelSel"),
    frameOnly: document.getElementById("frameOnly"),
    solid: document.getElementById("solidRadio"),
    frame: document.getElementById("frameChk"),
    transparent: document.getElementById("transparentChk"),
    perspective: document.getElementById("perspectiveChk"),
    remove: document.getElementById("removeBtn"),
    showAll: document.getElementById("showAllBtn"),
    reset: document.getElementById("resetBtn"),
    zoomIn: document.getElementById("zoomIn"),
    zoomOut: document.getElementById("zoomOut"),
  };

  let state = Core.start();
  let removeMode = false;

  /* The model picker: the applet's `model` parameter, one solid at a time. */
  for (const name of Core.modelNames()) {
    const option = document.createElement("option");
    option.value = name;
    option.textContent = Core.title(name);
    controls.model.appendChild(option);
  }

  /* One polygon per face; the count only changes with the model. */
  const faceLayer = board.layer("faces");
  const faceShapes = [];

  function ensureFaces(n) {
    while (faceShapes.length < n) {
      faceShapes.push(board.polygon([{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }], "face shade-3", faceLayer));
    }
    for (let i = 0; i < faceShapes.length; i++) faceShapes[i].show(i < n);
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

  function shadeClass(brightness) {
    const level = Math.max(1, Math.min(6, Math.ceil(brightness * 6)));
    return "shade-" + level;
  }

  function updateControls() {
    controls.frameOnly.checked = state.mode === "frame";
    controls.solid.checked = state.mode === "solid";
    controls.frame.checked = state.frame;
    controls.transparent.checked = state.transparent;
    controls.frame.disabled = state.mode !== "solid";
    controls.transparent.disabled = state.mode !== "solid";
    controls.perspective.checked = state.perspective;
    controls.model.value = state.model;
    controls.remove.setAttribute("aria-pressed", String(removeMode));
    controls.showAll.disabled = state.hidden.length === 0;
  }

  function render() {
    const projection = Core.project(state);
    ensureFaces(projection.faces.length);

    for (const index of projection.order) {
      const face = projection.faces[index];
      const shape = faceShapes[index];
      shape.set(face.points.map((p) => ({ x: p[0], y: p[1] })));
      shape.show(!face.hidden);
      let cls = "face";
      if (state.mode === "frame") cls += " wire";
      else cls += " " + shadeClass(face.brightness);
      if (state.frame && state.mode === "solid") cls += " framed";
      if (state.transparent && state.mode === "solid") cls += " ghost";
      shape.node.setAttribute("class", cls);
      /* Re-append in painter order: far faces first, near ones last. */
      faceLayer.appendChild(shape.node);
    }

    say(Core.describe(state), state.explored ? "done" : null);
    updateControls();

    // The position, in plain data, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function change(next) {
    if (next === state) return;
    state = next;
    render();
  }

  /* ------------------------------------------------------------ controls */

  controls.model.addEventListener("change", () => change(Core.setModel(state, controls.model.value)));
  controls.frameOnly.addEventListener("change", () => change(Core.setMode(state, "frame")));
  controls.solid.addEventListener("change", () => change(Core.setMode(state, "solid")));
  controls.frame.addEventListener("change", () => change(Core.setFrame(state, controls.frame.checked)));
  controls.transparent.addEventListener("change", () => change(Core.setTransparent(state, controls.transparent.checked)));
  controls.perspective.addEventListener("change", () => change(Core.setPerspective(state, controls.perspective.checked)));
  controls.showAll.addEventListener("click", () => change(Core.showAllFaces(state)));
  controls.reset.addEventListener("click", () => change(Core.reset(state)));
  controls.zoomIn.addEventListener("click", () => change(Core.zoomBy(state, 1.15)));
  controls.zoomOut.addEventListener("click", () => change(Core.zoomBy(state, 1 / 1.15)));
  controls.remove.addEventListener("click", () => {
    removeMode = !removeMode;
    updateControls();
    if (removeMode) say("Remove face is on: click or tap a face to take it away or put it back.");
    else say(Core.describe(state), state.explored ? "done" : null);
  });

  /* ------------------------------------------------- pointer: turn and remove */

  let drag = null;

  svg.addEventListener("pointerdown", (e) => {
    if (e.button !== undefined && e.button !== 0) return;   // the right button is for removing
    drag = { x: e.clientX, y: e.clientY, moved: false, id: e.pointerId };
    if (svg.setPointerCapture) svg.setPointerCapture(e.pointerId);
    svg.focus();
    e.preventDefault();
  });

  svg.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true;
    drag.x = e.clientX;
    drag.y = e.clientY;
    /* The applet's mouse: the left button turns, and the middle button (or
     * the left one with Alt held) changes the size instead. */
    if (e.altKey) change(Core.zoomBy(state, 1 + dy * 0.005));
    else change(Core.rotate(state, dx * 0.01, dy * 0.01));
  });

  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const wasClick = !drag.moved;
    drag = null;
    if (wasClick && removeMode) {
      const at = board.toLocal(e.clientX, e.clientY);
      const hit = Core.faceAt(Core.project(state), at.x, at.y);
      if (hit >= 0) change(Core.toggleFace(state, hit));
    }
  }
  svg.addEventListener("pointerup", endDrag);
  svg.addEventListener("pointercancel", () => { drag = null; });

  /* The applet's right button: take a face away and put it back. */
  svg.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    const at = board.toLocal(e.clientX, e.clientY);
    const hit = Core.faceAt(Core.project(state), at.x, at.y);
    if (hit >= 0) change(Core.toggleFace(state, hit));
  });

  svg.addEventListener("wheel", (e) => {
    e.preventDefault();
    change(Core.zoomBy(state, e.deltaY < 0 ? 1.1 : 1 / 1.1));
  }, { passive: false });

  /* -------------------------------------------------- keyboard on the board */

  svg.addEventListener("keydown", (e) => {
    const step = e.shiftKey ? Math.PI / 6 : Math.PI / 18;
    if (e.key === "ArrowLeft") change(Core.rotate(state, -step, 0));
    else if (e.key === "ArrowRight") change(Core.rotate(state, step, 0));
    else if (e.key === "ArrowUp") change(Core.rotate(state, 0, step));
    else if (e.key === "ArrowDown") change(Core.rotate(state, 0, -step));
    else if (e.key === "+" || e.key === "=") change(Core.zoomBy(state, 1.15));
    else if (e.key === "-" || e.key === "_") change(Core.zoomBy(state, 1 / 1.15));
    else if (e.key === "h" || e.key === "H") {
      const hit = Core.faceAt(Core.project(state), Core.VIEW.width / 2, Core.VIEW.height / 2);
      if (hit >= 0) change(Core.toggleFace(state, hit));
    } else if (e.key === "r" || e.key === "R") change(Core.reset(state));
    else return;
    e.preventDefault();
  });

  board.onTheme(render);
  render();
})();
