"use strict";

/*
 * The page for Schwarz Lantern: drawing and input. The mesh, the turning, the
 * picking of triangles and the areas are in schwarz-lantern-core.js.
 *
 * As in the applet, the lantern spins on its own until it is pressed, a drag
 * throws it into a new spin, an Alt or middle-button drag zooms, and a right
 * click on the front of a triangle removes or returns it. The picture is a
 * canvas, because the largest lantern has 5000 triangles.
 */

(function () {
  const Core = SchwarzLanternCore;
  const SIDE = 360;               // the canvas in its own units
  const UNIT = 600;               // canvas units to one unit of the core's picture
  const SAVED_REMOVED = 200;      // triangle numbers kept in the saved position

  const $ = (id) => document.getElementById(id);
  const canvas = $("board");
  const ctx = canvas.getContext("2d");
  const inputs = { n: $("inputN"), m: $("inputM") };
  const picking = $("picking");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");

  const calm = (s) => (still.matches ? Core.move(s, { type: "stop" }) : s);
  let state = calm(Core.start());
  let drag = null;

  /** The status line, updated only when it changes. */
  function say(text, kind) {
    const el = $("status");
    if (el.textContent === text && el.className === (kind || "")) return;
    el.textContent = text;
    el.classList.remove("win", "lose", "done");
    if (kind) el.classList.add(kind);
  }

  const spinning = () => state.spin.some((v) => v !== 0);
  const ratio = () => Core.lanternArea(state.n, state.m) / Core.cylinderArea();
  const missing = () => {
    const k = state.removed.length;
    return k === 0 ? "No triangles are missing." : k === 1 ? "1 triangle is missing." : `${k} triangles are missing.`;
  };

  /* ------------------------------------------------------------- drawing */

  /** A token colour as [r, g, b], through the canvas's own colour parser. */
  function rgb(name) {
    ctx.fillStyle = "#000";
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    const hex = String(ctx.fillStyle);
    return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  }

  let colours = null;
  function readColours() {
    colours = { outside: rgb("--accent"), inside: rgb("--good"), ink: rgb("--ink"), muted: rgb("--muted") };
  }

  const css = (c, light, alpha) =>
    `rgba(${c.map((v) => Math.round(v * light)).join(",")},${alpha === undefined ? 1 : alpha})`;

  function trace(points) {
    ctx.beginPath();
    points.forEach((p, i) => {
      const x = SIDE / 2 + p[0] * UNIT, y = SIDE / 2 + p[1] * UNIT;
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    });
    ctx.closePath();
  }

  function draw() {
    const width = Math.round(SIDE * Math.min(window.devicePixelRatio || 1, 3));
    if (canvas.width !== width) canvas.width = canvas.height = width;
    ctx.setTransform(width / SIDE, 0, 0, width / SIDE, 0, 0);
    ctx.clearRect(0, 0, SIDE, SIDE);
    ctx.lineJoin = "round";
    const frame = state.mode === "frame";
    for (const f of Core.project(state)) {
      if (f.removed) continue;
      trace(f.points);
      if (frame) {
        ctx.strokeStyle = css(f.front ? colours.ink : colours.inside, 1, f.front ? 0.95 : 0.65);
        ctx.lineWidth = 0.7;
        ctx.stroke();
        continue;
      }
      const base = f.front ? colours.outside : colours.inside;
      const colour = css(base, 0.45 + 0.55 * f.shade, state.transparent ? 0.35 : 1);
      ctx.fillStyle = colour;
      ctx.fill();
      if (state.generators) {
        ctx.strokeStyle = css(colours.ink, 1);
        ctx.lineWidth = 0.7;
        ctx.stroke();
      } else if (!state.transparent) {
        ctx.strokeStyle = colour;      // closes the hairline gaps between neighbours
        ctx.lineWidth = 0.6;
        ctx.stroke();
      }
    }
    if (document.activeElement === canvas && canvas.matches(":focus-visible")) {
      // The spot Enter acts on.
      ctx.beginPath();
      ctx.arc(SIDE / 2, SIDE / 2, 7, 0, 2 * Math.PI);
      ctx.moveTo(SIDE / 2 - 12, SIDE / 2);
      ctx.lineTo(SIDE / 2 + 12, SIDE / 2);
      ctx.moveTo(SIDE / 2, SIDE / 2 - 12);
      ctx.lineTo(SIDE / 2, SIDE / 2 + 12);
      ctx.strokeStyle = css(colours.ink, 1);
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  /** Everything that changes with the position, apart from the turning itself. */
  function render() {
    draw();
    const area = Core.lanternArea(state.n, state.m);
    const lean = (Core.lean(state.n, state.m) * 180) / Math.PI;
    $("countLine").textContent = `2 × M × N = ${2 * state.m * state.n} triangles` +
      (state.removed.length ? `, ${state.removed.length} removed` : "");
    $("areaLine").textContent =
      `Lantern area ${area.toFixed(3)} = ${ratio().toFixed(3)} × cylinder (π ≈ 3.142)`;
    $("leanLine").textContent =
      `Triangles lean ${lean.toFixed(1)}° from the wall; M / N² = ${(state.m / (state.n * state.n)).toFixed(3)}`;
    canvas.setAttribute("aria-label",
      `Schwarz lantern with N = ${state.n} and M = ${state.m}. Arrow keys turn it, plus and minus zoom, Enter removes or returns the middle triangle.`);
    for (const key of ["n", "m"]) inputs[key].value = String(state[key]);
    const solid = state.mode === "solid";
    $("modeSolid").checked = solid;
    $("modeFrame").checked = !solid;
    for (const key of ["generators", "transparent"]) {
      $(key).checked = state[key];
      $(key).disabled = !solid;
      $(key + "Label").classList.toggle("off", !solid);
    }
    $("spinBtn").textContent = spinning() ? "Stop spinning" : "Start spinning";
    canvas.classList.toggle("picking", picking.checked);

    if (window.Track) {
      window.Track.state({
        n: state.n,
        m: state.m,
        mode: state.mode,
        generators: state.generators,
        transparent: state.transparent,
        zoom: Number(state.zoom.toFixed(2)),
        spinning: spinning(),
        removedCount: state.removed.length,
        removed: state.removed.slice(-SAVED_REMOVED),
        area: Number(area.toFixed(4)),
        cylinderArea: Number(Core.cylinderArea().toFixed(4)),
        ratio: Number(ratio().toFixed(4)),
      });
    }
  }

  /** Makes a move and redraws; false if it changed nothing. */
  function apply(m) {
    const next = Core.move(state, m);
    if (!next) return false;
    state = next;
    render();
    return true;
  }

  /* ------------------------------------------------------------ controls */

  function setSize(key, value) {
    const name = key.toUpperCase();
    const lo = key === "n" ? Core.N_MIN : Core.M_MIN;
    const hi = key === "n" ? Core.N_MAX : Core.M_MAX;
    if (!Number.isInteger(value) || value < lo || value > hi) {
      // Like the applet's spinner, keep the old value.
      inputs[key].value = String(state[key]);
      say(`${name} is a whole number from ${lo} to ${hi}.`);
      return;
    }
    if (apply({ type: key === "n" ? "setN" : "setM", [key]: value })) {
      say(`New lantern, N = ${state.n} and M = ${state.m}: ${ratio().toFixed(3)} times the cylinder's area.`);
    }
  }

  document.querySelectorAll("[data-key]").forEach((button) => {
    button.addEventListener("click", () => {
      const key = button.dataset.key;
      setSize(key, state[key] + Number(button.dataset.delta));
    });
  });
  for (const key of ["n", "m"]) {
    inputs[key].addEventListener("change", () => {
      setSize(key, inputs[key].value.trim() === "" ? NaN : Number(inputs[key].value));
    });
  }

  for (const id of ["modeSolid", "modeFrame"]) {
    $(id).addEventListener("change", () => {
      if (apply({ type: "mode", mode: $(id).value })) {
        say(state.mode === "frame" ? "Drawing the frame only." : "Drawing solid triangles.");
      }
    });
  }
  $("generators").addEventListener("change", () => {
    if (apply({ type: "generators", value: $("generators").checked })) {
      say(state.generators ? "Edges drawn." : "Edges not drawn.");
    }
  });
  $("transparent").addEventListener("change", () => {
    if (apply({ type: "transparent", value: $("transparent").checked })) {
      say(state.transparent ? "You can see through the triangles." : "The triangles are solid again.");
    }
  });

  $("spinBtn").addEventListener("click", () => {
    apply({ type: spinning() ? "stop" : "spin" });
    say(spinning() ? "The lantern is spinning." : "Spinning stopped.");
  });

  function zoom(dy) {
    if (apply({ type: "zoom", dy })) say(`Zoom ${Math.round((state.zoom / Core.ZOOM) * 100)}%.`);
    else say(dy > 0 ? "That is as close as it goes." : "That is as far as it goes.");
  }
  $("zoomIn").addEventListener("click", () => zoom(5));
  $("zoomOut").addEventListener("click", () => zoom(-5));

  picking.addEventListener("change", () => {
    if (picking.checked) apply({ type: "stop" });
    render();
    say(picking.checked ? "Tap a triangle facing you to remove it, or a gap to put it back." : "Dragging spins the lantern.");
  });

  $("restoreBtn").addEventListener("click", () => {
    say(apply({ type: "restore" }) ? "All the triangles are back." : missing());
  });

  $("newBtn").addEventListener("click", () => {
    state = calm(Core.start());
    picking.checked = false;
    render();
    say("Back to the starting lantern.");
  });

  /* ------------------------------------------------- pointer and keyboard */

  /** Removes or returns the triangle at (x, y) in the core's picture units. */
  function pick(x, y) {
    const before = state.removed.length;
    if (!apply({ type: "remove", x, y })) {
      say("There is no triangle facing you there.");
      return;
    }
    say(`${state.removed.length > before ? "Triangle removed." : "Triangle put back."} ${missing()}`);
  }

  function place(e) {
    const box = canvas.getBoundingClientRect();
    const k = SIDE / box.width;
    return { x: (e.clientX - box.left) * k, y: (e.clientY - box.top) * k };
  }

  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  canvas.addEventListener("pointerdown", (e) => {
    const p = place(e);
    if (e.button === 2) {
      pick((p.x - SIDE / 2) / UNIT, (p.y - SIDE / 2) / UNIT);
      return;
    }
    if (e.button !== 0 && e.button !== 1) return;
    e.preventDefault();
    canvas.focus({ preventScroll: true, focusVisible: false });
    const zooming = e.altKey || e.button === 1;
    if (!zooming) {
      apply({ type: "stop" });
      if (picking.checked) {
        pick((p.x - SIDE / 2) / UNIT, (p.y - SIDE / 2) / UNIT);
        return;
      }
    }
    drag = { id: e.pointerId, x: p.x, y: p.y, zooming };
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const p = place(e);
    const m = drag.zooming
      ? { type: "zoom", dy: drag.y - p.y }
      : { type: "drag", dx: p.x - drag.x, dy: p.y - drag.y };
    drag.x = p.x;
    drag.y = p.y;
    state = Core.move(state, m) || state;
    if (drag.zooming) draw();
  });

  function release(e) {
    if (!drag || e.pointerId !== drag.id) return;
    drag = null;
    state = calm(state);
    render();
  }
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);

  canvas.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const step = e.shiftKey ? 0.3 : 0.1;
    const turns = { ArrowUp: [-step, 0], ArrowDown: [step, 0], ArrowLeft: [0, -step], ArrowRight: [0, step] };
    if (turns[e.key]) apply({ type: "turn", a: turns[e.key][0], b: turns[e.key][1] });
    else if (e.key === "+" || e.key === "=") zoom(5);
    else if (e.key === "-") zoom(-5);
    else if (e.key === "Enter" || e.key === " ") {
      if (e.repeat) { e.preventDefault(); return; }
      apply({ type: "stop" });
      pick(0, 0);
    } else return;
    e.preventDefault();
    draw();
  });
  canvas.addEventListener("focus", draw);
  canvas.addEventListener("blur", draw);

  // The applet turned the lantern by its current spin every 40 milliseconds.
  setInterval(() => {
    if (document.hidden) return;
    const next = Core.move(state, { type: "tick" });
    if (!next) return;
    state = next;
    draw();
  }, Core.FRAME_MS);

  window.addEventListener("themechange", () => {
    readColours();
    draw();
  });

  readColours();
  render();
  say("Drag the lantern to spin it.");
})();
