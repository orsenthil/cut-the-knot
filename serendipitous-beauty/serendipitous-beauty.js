"use strict";

/*
 * The page for Serendipitous Beauty: drawing and input only. The surface, its
 * motion and the applet's way of painting it are in
 * serendipitous-beauty-core.js. One canvas holds the picture; the applet's
 * two radio buttons, two boxes and two spinners sit below it.
 *
 * The mouse works as in the applet: pressing stops the surface, a drag gives
 * it a push that lasts after you let go, and Alt-drag (or the middle button)
 * changes the size. The arrow keys push too.
 */

(function () {
  const Core = SerendipitousBeautyCore;
  const canvas = document.getElementById("board");
  const ctx = canvas.getContext("2d");
  const statusEl = document.getElementById("status");
  const complexityInput = document.getElementById("complexityInput");
  const gridInput = document.getElementById("gridInput");
  const frameRadio = document.getElementById("frameRadio");
  const solidRadio = document.getElementById("solidRadio");
  const generatorsBox = document.getElementById("generatorsBox");
  const transparentBox = document.getElementById("transparentBox");
  const spinBtn = document.getElementById("spinBtn");
  const biggerBtn = document.getElementById("biggerBtn");
  const smallerBtn = document.getElementById("smallerBtn");
  const resetBtn = document.getElementById("newBtn");

  /* Picture widths per unit of the core's coordinates. */
  const MAGNIFY = 5.2;
  const ZOOM_STEP = 0.05;
  const PUSH = 3;

  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const opening = () => Core.start({ still: still.matches });

  let state = opening();
  let geo = null;
  let geoKey = "";
  let frame = 0;
  let last = 0;
  let pointer = null;

  /** The line under the picture. An illustration has no win or loss. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function geometry() {
    const key = state.halfTurns + "/" + state.grid;
    if (key !== geoKey) {
      geo = Core.geometry(state.halfTurns, state.grid);
      geoKey = key;
    }
    return geo;
  }

  /* The applet's colours: green behind in the frame; yellow in front and blue
   * (green when transparent) behind when solid, brighter toward the light. */
  function colour(patch, ink) {
    const g = patch.light;
    if (state.mode === "frame") {
      return patch.side === "front" ? ink : "hsl(140, 70%, " + Math.round(28 + 28 * g) + "%)";
    }
    const alpha = state.transparent ? 0.3 : 1;
    if (patch.side === "front") return "hsla(50, 90%, " + Math.round(18 + 42 * g) + "%, " + alpha + ")";
    const hue = state.transparent ? 140 : 225;
    return "hsla(" + hue + ", 70%, " + Math.round(28 + 40 * g) + "%, " + alpha + ")";
  }

  function draw() {
    const box = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    const side = Math.max(1, Math.round(box.width * ratio));
    if (canvas.width !== side || canvas.height !== side) {
      canvas.width = side;
      canvas.height = side;
    }
    const ink = getComputedStyle(canvas).getPropertyValue("--ink").trim();
    const at = (p) => [side / 2 + p[0] * side * MAGNIFY, side / 2 + p[1] * side * MAGNIFY];
    const trace = (points) => {
      ctx.beginPath();
      points.forEach((p, i) => {
        const [x, y] = at(p);
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      });
    };
    ctx.clearRect(0, 0, side, side);
    ctx.lineWidth = ratio;
    ctx.lineJoin = "round";
    const picture = Core.view(state, geometry());
    if (picture.line) {
      trace(picture.line);
      ctx.strokeStyle = ink;
      ctx.stroke();
      // Seen end on, the line is only a dot.
      ctx.fillStyle = ink;
      for (const end of picture.line) {
        const [x, y] = at(end);
        ctx.beginPath();
        ctx.arc(x, y, 3 * ratio, 0, 2 * Math.PI);
        ctx.fill();
      }
    }
    for (const patch of picture.patches) {
      trace(patch.corners);
      ctx.closePath();
      if (state.mode === "frame") {
        ctx.strokeStyle = colour(patch, ink);
        ctx.stroke();
      } else {
        ctx.fillStyle = colour(patch, ink);
        ctx.fill("evenodd");
        if (state.generators) {
          ctx.strokeStyle = ink;
          ctx.stroke();
        }
      }
    }
  }

  /* One step every 40 ms, as the applet's thread does, while it is turning. */
  function animate(time) {
    frame = 0;
    if (!Core.moving(state)) return;
    let steps = Math.min(5, Math.floor((time - last) / Core.LIMITS.TICK_MS));
    if (steps > 0) {
      last = time;
      while (steps-- > 0) state = Core.tick(state);
      draw();
    }
    frame = requestAnimationFrame(animate);
  }

  function run() {
    if (!frame && Core.moving(state)) {
      last = performance.now();
      frame = requestAnimationFrame(animate);
    }
  }

  function render() {
    complexityInput.value = String(state.halfTurns);
    gridInput.value = String(state.grid);
    frameRadio.checked = state.mode === "frame";
    solidRadio.checked = state.mode === "solid";
    generatorsBox.checked = state.generators;
    transparentBox.checked = state.transparent;
    generatorsBox.disabled = state.mode !== "solid";
    transparentBox.disabled = state.mode !== "solid";
    spinBtn.textContent = Core.moving(state) ? "Stop" : "Spin";
    biggerBtn.disabled = state.zoom >= Core.LIMITS.ZOOM_MAX;
    smallerBtn.disabled = state.zoom <= Core.LIMITS.ZOOM_MIN;
    draw();
    const line = Core.describe(state);
    if (statusEl.textContent !== line) say(line);
    run();

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(Core.snapshot(state));
  }

  function change(next) {
    state = next;
    render();
  }

  const set = (key, value) => change(Core.setOption(state, key, value));
  const toggleSpin = () => change(Core.moving(state) ? Core.press(state) : Core.spin(state));
  const resize = (amount) => change(Core.zoomBy(state, amount));

  canvas.addEventListener("pointerdown", (e) => {
    if (pointer || (e.button !== 0 && e.button !== 1)) return;
    e.preventDefault();
    canvas.focus({ preventScroll: true });
    const zoom = e.altKey || e.button === 1;
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, zoom };
    canvas.setPointerCapture(e.pointerId);
    if (!zoom) change(Core.press(state));
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!pointer || e.pointerId !== pointer.id) return;
    const dx = e.clientX - pointer.x;
    const dy = e.clientY - pointer.y;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    if (!dx && !dy) return;
    if (pointer.zoom) change(Core.zoomDrag(state, dy));
    else change(Core.drag(state, dx, dy));
  });
  const release = (e) => {
    if (!pointer || e.pointerId !== pointer.id) return;
    pointer = null;
    render();
  };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("lostpointercapture", release);

  const ARROWS = { ArrowLeft: [-PUSH, 0], ArrowRight: [PUSH, 0], ArrowUp: [0, -PUSH], ArrowDown: [0, PUSH] };
  canvas.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (ARROWS[e.key]) change(Core.push(state, ARROWS[e.key][0], ARROWS[e.key][1]));
    else if (e.key === " " || e.key === "Enter") toggleSpin();
    else if (e.key === "+" || e.key === "=") resize(ZOOM_STEP);
    else if (e.key === "-") resize(-ZOOM_STEP);
    else return;
    e.preventDefault();
  });

  /* A number outside the box's range is refused and the old one comes back. */
  complexityInput.addEventListener("change", () => set("halfTurns", complexityInput.value));
  gridInput.addEventListener("change", () => set("grid", gridInput.value));
  frameRadio.addEventListener("change", () => set("mode", "frame"));
  solidRadio.addEventListener("change", () => set("mode", "solid"));
  generatorsBox.addEventListener("change", () => set("generators", generatorsBox.checked));
  transparentBox.addEventListener("change", () => set("transparent", transparentBox.checked));
  spinBtn.addEventListener("click", toggleSpin);
  biggerBtn.addEventListener("click", () => resize(ZOOM_STEP));
  smallerBtn.addEventListener("click", () => resize(-ZOOM_STEP));
  resetBtn.addEventListener("click", () => change(opening()));

  window.addEventListener("themechange", draw);
  window.addEventListener("resize", draw);

  render();
})();
