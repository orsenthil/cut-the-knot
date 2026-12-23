"use strict";

/*
 * The page for Sangaku Iterations: drawing and input only; the walk is in
 * sangaku-iterations-core.js. An SVG board the size of the applet holds the
 * triangle ABC (draggable corners), the walk, and thin aim lines from each
 * point to the corner it was walking towards. As in the applet, releasing the
 * pointer on empty picture starts a walk there, and touching a corner or Rn or
 * Rd erases it. Keyboard players move a start ring with the arrow keys.
 */

(function () {
  const Core = SangakuIterationsCore;
  const board = Geom.board("board");
  const aimLayer = board.layer("aims");
  const triangleLayer = board.layer("triangle");
  const walkLayer = board.layer("walk");
  const handleLayer = board.layer("handles");

  const statusEl = document.getElementById("status");
  const stepEl = document.getElementById("stepLine");
  const sidesEl = document.getElementById("sidesLine");
  const fitEl = document.getElementById("fitLine");
  const walkBtn = document.getElementById("walkBtn");
  const stepBtn = document.getElementById("stepBtn");
  const resetBtn = document.getElementById("resetBtn");
  const rates = { rateN: document.getElementById("rateN"), rateD: document.getElementById("rateD") };

  let state = Core.start();
  let cursor = { x: Core.WIDTH / 2, y: Core.HEIGHT / 2 };
  let timer = 0;

  /** The status line, spoken only when it changes. */
  function say(text, kind) {
    if (statusEl.textContent === text && statusEl.className === (kind || "")) return;
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const triangle = board.polygon(state.vertices, "triangle", triangleLayer);
  const path = board.el("polyline", {}, "path", walkLayer);
  const closedPath = board.el("polyline", {}, "closed", walkLayer);
  const aims = [];
  const dots = [];
  const last = board.point(cursor, "latest", 5, walkLayer);

  const labels = Core.NAMES.map((name) => board.label(cursor, name, "corner-name", 0, 0, handleLayer));
  const corners = Core.NAMES.map((name, index) => {
    const h = board.handle(name, state.vertices[index], {
      r: 9,
      step: 2,
      shift: 10,
      cls: "geom-handle corner",
      layer: handleLayer,
      label: "Corner " + name + ". Drag it, or use the arrow keys; this erases the walk",
      describe: (p) => "At " + Math.round(p.x) + ", " + Math.round(p.y),
      onMove: (p) => apply({ type: "vertex", index, point: p }),
    });
    h.node.addEventListener("pointerdown", () => apply({ type: "grab" }));
    return h;
  });

  const ring = board.handle("start", cursor, {
    r: 7,
    step: 2,
    shift: 10,
    cls: "geom-handle start-ring",
    layer: handleLayer,
    label: "Start ring. Arrow keys move it and start a walk there; Enter starts again",
    describe: (p) => "At " + Math.round(p.x) + ", " + Math.round(p.y),
    clamp: (p) => ({
      x: Geom.clamp(p.x, 3, Core.WIDTH - 1),
      y: Geom.clamp(p.y, 1, Core.HEIGHT - 3),
    }),
    onMove: (p) => seed(p),
  });
  ring.node.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    seed(ring.point);
  });

  /** A release on the picture: a new walk from there, if the applet takes it. */
  function seed(p) {
    if (!Core.eligible(p)) return;
    cursor = { x: Math.round(p.x), y: Math.round(p.y) };
    if (!apply({ type: "seed", point: cursor })) render();
  }

  let pressed = null;
  board.root.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || corners.some((h) => h.node === e.target)) return;
    pressed = e.pointerId;
    board.root.setPointerCapture(e.pointerId);
  });
  board.root.addEventListener("pointerup", (e) => {
    if (e.pointerId !== pressed) return;
    pressed = null;
    seed(board.toLocal(e.clientX, e.clientY));
  });
  board.root.addEventListener("pointercancel", () => { pressed = null; });

  function drawWalk() {
    const points = state.iterates;
    points.forEach((p, i) => {
      if (!aims[i]) {
        aims[i] = board.segment(p, p, "aim", aimLayer);
        dots[i] = board.point(p, "walk-dot", 2.5, walkLayer);
      }
      aims[i].set(p, state.vertices[p.index]).show(true);
      dots[i].set(p).show(true);
    });
    for (let i = points.length; i < aims.length; i++) {
      aims[i].show(false);
      dots[i].show(false);
    }
    path.setAttribute("points", points.map((p) => p.x + "," + p.y).join(" "));
    if (points.length) last.set(points[points.length - 1]).show(true);
    else last.show(false);
  }

  const round = (v) => (v < 10 ? v.toFixed(2) : v.toFixed(1));

  function describe(shape) {
    const target = Core.targetLength(state);
    if (shape === "triangle") {
      say("Closed into an equilateral triangle: three equal sides of " + round(target) +
        ", and each side, carried on along its thin line, reaches a corner.", "done");
    } else if (shape === "hexagon") {
      say("Not a triangle: the walk has closed into a six-sided path that crosses itself, " +
        "with equal sides of " + round(target) + ".", "done");
    } else if (state.broken) {
      say("Stopped: a point landed exactly on the corner it had to walk towards next, " +
        "so it has no direction. Start somewhere else.");
    } else if (!state.iterates.length) {
      say("Tap or click inside the picture to start a walk.");
    } else if (!state.running) {
      say("Paused. Press Walk or One step.");
    } else if (state.stationary) {
      const tooLong = target > Core.longestSide(state.vertices) * 1.001;
      say("Past 30 steps, so old steps are rubbed out. The walk has not closed up yet." +
        (tooLong ? " Its steps are too long for any equal-sided triangle through A, B and C." : ""));
    } else {
      say("Walking: towards A, then B, then C, and round again.");
    }
  }

  function readout() {
    if (!state.iterates.length) {
      stepEl.textContent = "No walk yet.";
      sidesEl.textContent = "Last three steps: none.";
    } else {
      stepEl.textContent = "Steps: " + state.steps + ". Next one heads for " +
        Core.NAMES[state.which] + ".";
      const lengths = Core.stepLengths(state).slice(-3);
      sidesEl.textContent = "Last three steps: " +
        (lengths.length ? lengths.map(round).join(", ") : "none") + ".";
    }
    const target = state.iterates.length ? Core.targetLength(state) : null;
    fitEl.textContent = "Steps are heading for: " + (target === null ? "?" : round(target)) +
      ". Longest equal-sided triangle through A, B, C: " + round(Core.longestSide(state.vertices)) + ".";
  }

  function render() {
    const shape = Core.shape(state);
    triangle.set(state.vertices);
    const centre = {
      x: (state.vertices[0].x + state.vertices[1].x + state.vertices[2].x) / 3,
      y: (state.vertices[0].y + state.vertices[1].y + state.vertices[2].y) / 3,
    };
    state.vertices.forEach((v, i) => {
      corners[i].set(v);
      corners[i].node.classList.toggle("next", state.iterates.length > 0 && state.which === i);
      const away = Geom.distance(centre, v) || 1;
      labels[i].set({
        x: Geom.clamp(v.x + ((v.x - centre.x) / away) * 24, 10, Core.WIDTH - 10),
        y: Geom.clamp(v.y + ((v.y - centre.y) / away) * 24, 12, Core.HEIGHT - 12),
      });
    });
    drawWalk();
    // Once the walk has closed, its last six steps are the shape it found.
    closedPath.setAttribute("points",
      shape ? state.iterates.slice(-7).map((p) => p.x + "," + p.y).join(" ") : "");
    ring.set(cursor);

    for (const name of ["rateN", "rateD"]) {
      if (document.activeElement !== rates[name]) rates[name].value = String(state[name]);
    }
    walkBtn.textContent = state.running ? "Pause" : "Walk";
    walkBtn.disabled = stepBtn.disabled = !state.iterates.length || state.broken;
    readout();
    describe(shape);
    schedule();

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  /** The applet's thread: one more point every 166 ms while the walk runs. */
  function schedule() {
    if (state.running && !timer) {
      timer = window.setInterval(() => apply({ type: "step" }), Core.FRAME_MS);
    } else if (!state.running && timer) {
      window.clearInterval(timer);
      timer = 0;
    }
  }

  function apply(m) {
    const next = Core.move(state, m);
    if (!next) {
      // A corner pushed off the picture stays where it was.
      if (m.type === "vertex") corners[m.index].set(state.vertices[m.index]);
      return false;
    }
    state = next;
    render();
    return true;
  }

  walkBtn.addEventListener("click", () => apply({ type: "running", value: !state.running }));
  stepBtn.addEventListener("click", () => {
    if (state.running) apply({ type: "running", value: false });
    apply({ type: "step" });
  });
  resetBtn.addEventListener("click", () => {
    cursor = { x: Core.WIDTH / 2, y: Core.HEIGHT / 2 };
    apply({ type: "reset" });
    for (const name of ["rateN", "rateD"]) rates[name].value = String(state[name]);
  });

  for (const button of document.querySelectorAll("button[data-rate]")) {
    button.addEventListener("click", () => {
      const name = button.dataset.rate;
      apply({ type: "rate", name, delta: Number(button.dataset.delta) });
      rates[name].value = String(state[name]);
    });
  }
  for (const name of ["rateN", "rateD"]) {
    rates[name].addEventListener("change", () => {
      const text = rates[name].value.trim();
      if (text !== "") apply({ type: "rate", name, value: Number(text) });
      rates[name].value = String(state[name]);
    });
  }

  render();
})();
