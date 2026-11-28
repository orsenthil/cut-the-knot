"use strict";

/*
 * The page for PythDroodle: drawing and input only. pyth-droodle-core.js
 * builds the right triangle, the three squares on its sides and the water
 * below the pivot line; this file turns that plain data into SVG. A, B and C
 * are focusable Geom handles with the applet's three constrained drags. Go,
 * Stop and Triangle are its mutually exclusive checkboxes; Hint and Turn are
 * the water switch and a small keyboard-friendly addition. There is no win or
 * loss: the picture counts as explored after the first change.
 */

(function () {
  const Core = PythDroodleCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    guides: board.layer("guides"),
    water: board.layer("water"),
    squares: board.layer("squares"),
    triangle: board.layer("triangle"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();
  let note = "";
  let timer = null;

  const buttons = {
    triangle: document.getElementById("triangleBtn"),
    go: document.getElementById("goBtn"),
    stop: document.getElementById("stopBtn"),
    hint: document.getElementById("hintBtn"),
    turn: document.getElementById("turnBtn"),
    reset: document.getElementById("resetBtn"),
  };

  /** Status line and the "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const blank = [state.A, state.B, state.C];
  const waterShapes = Core.SQUARE_NAMES.map((name) =>
    board.polygon(blank, "water water-" + name.toLowerCase(), layers.water));
  const squareShapes = Core.SQUARE_NAMES.map((name) =>
    board.polygon(blank, "square square-" + name.toLowerCase(), layers.squares));
  const triangleShape = board.polygon(blank, "tri", layers.triangle);
  const rightMark = board.rightAngle(state.B, state.A, state.C, 14, "right-mark", layers.triangle);
  const initialLevel = Math.trunc((state.A.y + state.C.y) / 2);
  const waterLine = board.line({ x: 0, y: initialLevel }, { x: Core.WIDTH, y: initialLevel },
    "water-line", layers.guides);
  const pivot = board.point({ x: Core.WIDTH / 2, y: Core.HEIGHT / 2 }, "pivot", 5, layers.guides);
  const squareLabels = Core.SQUARE_NAMES.map(() =>
    board.label(state.A, "", "area-label", 0, 0, layers.labels));
  const cornerLabels = ["A", "B", "C"].map(() =>
    board.label(state.A, "", "corner-label", 0, 0, layers.labels));

  const handles = {};
  for (const name of ["A", "B", "C"]) {
    handles[name] = board.handle(name, state[name], {
      r: 17,
      step: 5,
      shift: 4,
      cls: "geom-handle vertex-handle",
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys; Shift takes bigger steps.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => Core.clampPoint(q) || { x: Core.WIDTH / 2, y: Core.HEIGHT / 2 },
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  const centre = (poly) => ({
    x: poly.reduce((s, p) => s + p.x, 0) / poly.length,
    y: poly.reduce((s, p) => s + p.y, 0) / poly.length,
  });

  function draw() {
    const g = Core.compute(state);
    if (!g || !g.finiteGeometry) return;
    const shown = g.demo ? g.rotated : g.base;

    squareShapes.forEach((shape, i) => {
      shape.set(g.squares[i]);
      shape.show(g.demo);
      waterShapes[i].set(g.water[i]);
      waterShapes[i].show(g.demo && state.water);
    });
    triangleShape.set(shown);
    rightMark.set(shown[1], shown[0], shown[2], 14);
    rightMark.show(!g.demo);
    waterLine.set({ x: 0, y: g.waterLevel }, { x: Core.WIDTH, y: g.waterLevel });
    waterLine.show(g.demo);
    pivot.set(g.center);
    pivot.show(g.demo);

    const symbols = ["a²", "b²", "c²"];
    squareLabels.forEach((label, i) => {
      label.set(centre(g.squares[i]), symbols[i], -8, 5);
      label.show(g.demo);
    });
    const offsets = { A: [-20, 26], B: [16, 26], C: [16, -12] };
    cornerLabels.forEach((label, i) => {
      const name = ["A", "B", "C"][i];
      label.set(g.base[i], name, offsets[name][0], offsets[name][1]);
      label.show(!g.demo);
    });
    for (const name of ["A", "B", "C"]) {
      handles[name].set(state[name]);
      handles[name].show(!g.demo);
    }
    for (const mode of ["triangle", "go", "stop"]) {
      buttons[mode].setAttribute("aria-pressed", String(state.mode === mode));
    }
    buttons.hint.setAttribute("aria-pressed", String(state.water));
    buttons.hint.disabled = state.mode === "triangle";
    buttons.turn.disabled = !state.demo;
  }

  function statusText() {
    const f = Core.facts(state);
    if (!f) return "The triangle has collapsed; press Reset to start again.";
    const areas = "a² + b² = c²: " + f.squareAreas[0].toFixed(0) + " + " +
      f.squareAreas[1].toFixed(0) + " = " + f.squareAreas[2].toFixed(0) + ".";
    if (!f.demo) {
      return "Triangle: A and B share a row, C and B share a column, so the corner at B stays square. " +
        "a = " + f.a.toFixed(0) + ", b = " + f.b.toFixed(0) + ", c = " + f.c.toFixed(1) + ". " + areas;
    }
    const degrees = (f.angle * 180 / Math.PI).toFixed(1);
    const water = f.water
      ? "Hint paints " + f.waterTotal.toFixed(0) + " square units below the line through the pivot."
      : "Press Hint to paint the water below the line through the pivot.";
    const action = f.running ? "Go: the wheel is turning" : "Stop: the wheel is held still";
    return action + " at " + degrees + "° (turn " + f.step + "). " + areas + " " + water;
  }

  /** Redraw, speak what changed and save the position for the record. */
  function render() {
    draw();
    say(note ? note + " " + statusText() : statusText(), Core.result(state));
    if (window.Track) window.Track.state({
      A: state.A, B: state.B, C: state.C, mode: state.mode,
      demo: state.demo, water: state.water, step: state.step,
    });
  }

  /** The applet's 100 ms repaint thread, in a form a browser tab can run. */
  function syncTimer() {
    if (state.running && timer === null) {
      timer = window.setTimeout(() => {
        timer = null;
        if (state.running) apply({ type: "step" });
      }, 100);
    } else if (!state.running && timer !== null) {
      window.clearTimeout(timer);
      timer = null;
    }
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, message) {
    const next = Core.move(state, m);
    if (!next) return false;
    state = next;
    note = message || "";
    render();
    syncTimer();
    return true;
  }

  buttons.triangle.addEventListener("click", () =>
    apply({ type: "mode", mode: "triangle" }, "Back to the triangle; drag A, B or C."));
  buttons.go.addEventListener("click", () =>
    apply({ type: "mode", mode: "go" }, "Go: the three squares are turning about the pivot."));
  buttons.stop.addEventListener("click", () =>
    apply({ type: "mode", mode: "stop" }, "The wheel holds its angle."));
  buttons.hint.addEventListener("click", () => {
    const message = state.water
      ? "Hint off."
      : "Hint on: blue water fills each square up to the pivot line.";
    apply({ type: "water" }, message);
  });
  buttons.turn.addEventListener("click", () =>
    apply({ type: "step" }, "One small turn."));
  buttons.reset.addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the opening triangle."));

  // Arrow keys move a focused corner; these keys reach the buttons without a
  // pointer too, and are harmless when the focus is on a handle.
  document.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const key = e.key.toLowerCase();
    const map = { t: "triangle", g: "go", s: "stop", h: "water" };
    if (key === "r") { e.preventDefault(); buttons.reset.click(); }
    else if (map[key]) { e.preventDefault(); buttons[map[key]].click(); }
  });

  board.onTheme(() => draw());
  render();
})();
