"use strict";

/*
 * The page for Moebius: drawing and input only. The geometry, the seam gluing
 * and the topological claims live in moebius-core.js. The SVG stage shows the
 * same rectangular patches as ViewP: each quad is drawn in the painter's
 * order, shaded by its outward normal, with the centre line traced on top.
 * Drag the strip (or use the Turn handle) to rotate it in three dimensions.
 */

(function () {
  const Core = MoebiusCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const halfInput = document.getElementById("halfInput");
  const nInput = document.getElementById("nInput");
  const mInput = document.getElementById("mInput");
  const lengthInput = document.getElementById("lengthInput");
  const frameRadio = document.getElementById("frameRadio");
  const solidRadio = document.getElementById("solidRadio");
  const generatorsBox = document.getElementById("generatorsBox");
  const transparentBox = document.getElementById("transparentBox");
  const spinBtn = document.getElementById("spinBtn");
  const zoomInBtn = document.getElementById("zoomInBtn");
  const zoomOutBtn = document.getElementById("zoomOutBtn");
  const middleBtn = document.getElementById("middleBtn");
  const patchIBtn = document.getElementById("patchI");
  const patchJBtn = document.getElementById("patchJ");
  const togglePatchBtn = document.getElementById("togglePatchBtn");
  const resetBtn = document.getElementById("newBtn");

  let state = Core.start({});
  let cached = null;
  let cachedKey = "";
  let faceShapes = [];
  let raf = 0;
  const drag = { on: false, moved: false, x: 0, y: 0 };
  const LIGHT = { x: -0.2, y: -0.2, z: 0.4 };
  const LIGHT_LEN = Math.hypot(LIGHT.x, LIGHT.y, LIGHT.z);

  /** The line under the picture. An illustration has no win or loss. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Layers are created in paint order: patches, centre line, turn handle. */
  const facesLayer = board.layer("faces");
  const traceLayer = board.layer("trace");
  const tops = board.layer("handles");
  const traceFirst = board.el("path", null, "center-trace first", traceLayer);
  const traceSecond = board.el("path", null, "center-trace second", traceLayer);

  const TURN = { x: 46, y: 272 };
  const turn = board.handle("Turn", { x: TURN.x, y: TURN.y }, {
    r: 11, step: 5, cls: "geom-handle", layer: tops,
    label: "Turn the strip. Drag it, or focus it and use the arrow keys to rotate the picture.",
    describe: (p) => `turn ${Math.round((p.x - TURN.x) / 12)} degrees, tilt ${Math.round((p.y - TURN.y) / 12)} degrees`,
    clamp: (p) => ({
      x: Geom.clamp(p.x, TURN.x - 72, TURN.x + 72),
      y: Geom.clamp(p.y, TURN.y - 48, TURN.y + 48),
    }),
    onMove: (p) => {
      state = Core.setOption(state, "yaw", (p.x - TURN.x) / 12);
      state = Core.setOption(state, "pitch", (p.y - TURN.y) / 12);
      render();
    },
  });

  function optionsKey(s) {
    return [s.halfTurns, s.N, s.M, s.length].join("/");
  }

  function geometry() {
    const key = optionsKey(state);
    if (key !== cachedKey || !cached) {
      cached = Core.geometry(state);
      cachedKey = key;
    }
    return cached;
  }

  /* Rotate about the vertical axis, then tilt; perspective as in the applet
   * (eye at z = 3), scaled so even the longest strip fits the viewBox. */
  function rotated(p) {
    const cy = Math.cos(state.yaw), sy = Math.sin(state.yaw);
    const cp = Math.cos(state.pitch), sp = Math.sin(state.pitch);
    const x = p[0] * cy + p[2] * sy;
    const z = -p[0] * sy + p[2] * cy;
    return { x, y: p[1] * cp - z * sp, z: p[1] * sp + z * cp };
  }

  function scale() {
    return (85 * state.zoom) / (0.75 + state.length / 3);
  }

  function project(q) {
    const k = 3 / Math.max(0.75, 3 - q.z);
    return { x: 240 + q.x * scale() * k, y: 160 - q.y * scale() * k };
  }

  function tracePath(points) {
    let d = "";
    for (let i = 0; i < points.length; i++) {
      const q = project(rotated([points[i].x, points[i].y, points[i].z]));
      d += (i ? " L " : "M ") + q.x.toFixed(1) + " " + q.y.toFixed(1);
    }
    return d;
  }

  function rebuildFaces(count) {
    facesLayer.replaceChildren();
    faceShapes = new Array(count);
    for (let k = 0; k < count; k++) {
      const quad = board.polygon([{ x: 0, y: 0 }], "face", facesLayer);
      quad.node.setAttribute("data-face", k);
      faceShapes[k] = quad;
    }
  }

  function render() {
    const geo = geometry();
    if (faceShapes.length !== geo.faces.length) rebuildFaces(geo.faces.length);

    const projected = geo.points.map(rotated);
    const screen = projected.map(project);
    const order = [];
    for (let k = 0; k < geo.faces.length; k++) {
      if (Core.isHidden(state, (k / state.M) | 0, k % state.M)) {
        faceShapes[k].node.style.display = "none";
        continue;
      }
      const face = geo.faces[k];
      const n = rotated(geo.normals[k]);
      const lit = (n.x * LIGHT.x + n.y * LIGHT.y + n.z * LIGHT.z) / LIGHT_LEN;
      const shade = Math.max(0, Math.min(1, lit));
      const front = n.z > 0;
      const quad = faceShapes[k];
      quad.set(face.map((idx) => screen[idx]));
      const node = quad.node;
      node.setAttribute("class", "face " + (state.mode === "frame" ? "frame" : front ? "front" : "back"));
      node.style.display = "";
      node.style.opacity = state.transparent ? "0.3" : (0.3 + 0.7 * shade).toFixed(2);
      order.push({ node, depth: (projected[face[0]].z + projected[face[1]].z +
        projected[face[2]].z + projected[face[3]].z) / 4 });
    }
    order.sort((a, b) => a.depth - b.depth);
    for (const item of order) facesLayer.appendChild(item.node);
    facesLayer.classList.toggle("wire", state.generators);

    const trace = Core.centerTrace(state, 120);
    traceFirst.setAttribute("d", tracePath(trace.filter((p) => p.lap === 0)));
    traceSecond.setAttribute("d", tracePath(trace.filter((p) => p.lap === 1)));
    traceSecond.style.display = Core.centerLine(state).oneSided ? "" : "none";

    turn.set({ x: TURN.x + state.yaw * 12, y: TURN.y + state.pitch * 12 });
    spinBtn.textContent = state.spin ? "Stop spin" : "Spin";
    spinBtn.setAttribute("aria-pressed", String(state.spin));
    generatorsBox.disabled = state.mode !== "solid";
    transparentBox.disabled = state.mode !== "solid";
    middleBtn.textContent = state.hidden.length === state.N &&
      state.M === 3 && state.hidden.every((k) => k % 3 === 1)
      ? "Restore middle layer" : "Remove middle layer";
    patchIBtn.value = String(Math.min(state.N, Math.max(1, Number(patchIBtn.value) || 1)));
    patchJBtn.value = String(Math.min(state.M, Math.max(0, Number(patchJBtn.value) || 0)));

    say(Core.describe(state));

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function set(key, value) {
    state = Core.setOption(state, key, value);
    render();
  }

  function syncControls() {
    halfInput.value = String(state.halfTurns);
    nInput.value = String(state.N);
    mInput.value = String(state.M);
    lengthInput.value = state.length.toFixed(2);
    frameRadio.checked = state.mode === "frame";
    solidRadio.checked = state.mode === "solid";
    generatorsBox.checked = state.generators;
    transparentBox.checked = state.transparent;
    patchIBtn.value = "1";
    patchJBtn.value = state.M > 1 ? "1" : "0";
  }

  /* A left-button drag turns the strip; a plain click stops the spin, as the
   * original page describes. A right-click erases the patch under the cursor. */
  board.root.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || e.target.closest(".geom-handle")) return;
    const p = board.toLocal(e.clientX, e.clientY);
    drag.on = true;
    drag.moved = false;
    drag.x = p.x;
    drag.y = p.y;
    if (board.root.setPointerCapture) board.root.setPointerCapture(e.pointerId);
  });
  board.root.addEventListener("pointermove", (e) => {
    if (!drag.on) return;
    const p = board.toLocal(e.clientX, e.clientY);
    const dx = p.x - drag.x, dy = p.y - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 1) drag.moved = true;
    drag.x = p.x;
    drag.y = p.y;
    state = Core.setOption(state, "yaw", state.yaw + dx * 0.008);
    state = Core.setOption(state, "pitch", state.pitch - dy * 0.008);
    render();
  });
  const endDrag = () => { drag.on = false; };
  board.root.addEventListener("pointerup", endDrag);
  board.root.addEventListener("pointercancel", endDrag);
  board.root.addEventListener("lostpointercapture", endDrag);
  board.root.addEventListener("click", (e) => {
    if (e.target.closest(".geom-handle") || drag.moved) return;
    if (state.spin) set("spin", false);
  });
  board.root.addEventListener("contextmenu", (e) => {
    const hit = e.target.closest && e.target.closest("[data-face]");
    if (!hit) return;
    e.preventDefault();
    const k = Number(hit.getAttribute("data-face"));
    state = Core.toggleFace(state, (k / state.M) | 0, k % state.M);
    render();
  });

  halfInput.addEventListener("change", () => set("halfTurns", Number(halfInput.value)));
  nInput.addEventListener("change", () => set("N", Number(nInput.value)));
  mInput.addEventListener("change", () => set("M", Number(mInput.value)));
  lengthInput.addEventListener("change", () => set("length", Number(lengthInput.value)));
  frameRadio.addEventListener("change", () => { if (frameRadio.checked) set("mode", "frame"); });
  solidRadio.addEventListener("change", () => { if (solidRadio.checked) set("mode", "solid"); });
  generatorsBox.addEventListener("change", () => set("generators", generatorsBox.checked));
  transparentBox.addEventListener("change", () => set("transparent", transparentBox.checked));
  zoomInBtn.addEventListener("click", () => set("zoom", state.zoom + 0.2));
  zoomOutBtn.addEventListener("click", () => set("zoom", state.zoom - 0.2));
  middleBtn.addEventListener("click", () => {
    const all = state.M === 3 && state.hidden.length === state.N &&
      state.hidden.every((k) => k % 3 === 1);
    state = Core.setMiddleLayer(state, !all);
    render();
  });
  togglePatchBtn.addEventListener("click", () => {
    const i = Math.min(state.N, Math.max(1, Number(patchIBtn.value) || 1)) - 1;
    const j = Math.min(state.M, Math.max(0, Number(patchJBtn.value) || 0));
    state = Core.toggleFace(state, i, j);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.start({});
    syncControls();
    render();
  });
  spinBtn.addEventListener("click", () => {
    set("spin", !state.spin);
    if (state.spin && !raf) raf = requestAnimationFrame(spinStep);
  });

  function spinStep() {
    raf = 0;
    if (!state.spin) return;
    state = Core.setOption(state, "yaw", state.yaw + 0.01);
    render();
    raf = requestAnimationFrame(spinStep);
  }

  board.onTheme(render);
  syncControls();
  render();
})();
