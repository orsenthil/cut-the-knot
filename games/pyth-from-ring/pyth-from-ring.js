"use strict";

/*
 * The page for PythFromRing: drawing and input only. pyth-from-ring-core.js
 * holds the three scrollbars, the tangent construction and the area facts;
 * this file turns its plain data into SVG. A focusable Geom handle rides on
 * the small circle at the tangent point: drag it, or focus it and use the
 * arrow keys (Shift for bigger steps), to turn the segment. The three native
 * sliders reproduce the applet's A, B and S scrollbars exactly. There is no
 * win or loss: the picture counts as explored after one change.
 */

(function () {
  const Core = PythFromRingCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  let state = Core.start();
  let note = "";

  /** Status line and the "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const layers = {
    sweep: board.layer("sweep"),
    circles: board.layer("circles"),
    guides: board.layer("guides"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  // Every element is made once and updated through .set(), so keyboard focus
  // on the handle survives a redraw.
  const ringSweep = board.polygon([], "ring-sweep", layers.sweep);
  const diskSweep = board.polygon([], "disk-sweep", layers.sweep);
  const outerCircle = board.circle(Core.CENTRE, 1, "circle-line", layers.circles);
  const innerCircle = board.circle(Core.CENTRE, 1, "circle-line", layers.circles);
  const diskCircle = board.circle(Core.DISK_CENTRE, 1, "circle-line", layers.circles);
  const legA = board.segment(Core.CENTRE, Core.CENTRE, "triangle-leg", layers.guides);
  const legB = board.segment(Core.CENTRE, Core.CENTRE, "triangle-leg", layers.guides);
  const hypotenuse = board.segment(Core.CENTRE, Core.CENTRE, "hypotenuse", layers.guides);
  const tangent = board.segment(Core.CENTRE, Core.CENTRE, "tangent", layers.guides);
  const diskRadius = board.segment(Core.DISK_CENTRE, Core.DISK_CENTRE, "disk-radius", layers.guides);
  const labelNames = ["a", "b", "c", "b"];
  const labels = labelNames.map((name) =>
    board.label(Core.CENTRE, name, "point-label", 0, 0, layers.labels));

  /** Clamp a drag to a circle around O; a tiny a still leaves a turnable arc. */
  function onTurnCircle(q) {
    const g = Core.compute(state);
    const dx = q.x - g.O.x, dy = q.y - g.O.y;
    const len = Math.hypot(dx, dy);
    const r = Math.max(g.a, 30);
    if (!len) return { x: g.O.x + r, y: g.O.y };
    return { x: g.O.x + (dx / len) * r, y: g.O.y + (dy / len) * r };
  }

  /** Screen angle -> the scrollbar's S, wrapped into 0..370. */
  function angleFromPoint(p) {
    const g = Core.compute(state);
    const raw = (-Math.atan2(p.y - g.O.y, p.x - g.O.x) * 180) / Math.PI;
    const wrapped = ((raw % 370) + 370) % 370;
    return Math.min(370, Math.round(wrapped));
  }

  const turnHandle = board.handle("Turn", Core.compute(state).T, {
    r: 10,
    step: Core.LIMITS.S.step,
    shift: Core.LIMITS.S.shift,
    cls: "geom-handle turn-handle",
    layer: layers.handles,
    label: "Turn the tangent. Drag it, or focus it and use the arrow keys; Shift takes bigger steps.",
    describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
    clamp: onTurnCircle,
    onMove: (p) => apply({ type: "set", param: "S", value: angleFromPoint(p) },
      "You turned the tangent to " + angleFromPoint(p) + " degrees."),
  });

  function draw() {
    const g = Core.compute(state);
    ringSweep.set(g.ringPolygon);
    diskSweep.set(g.diskPolygon);
    outerCircle.set(g.O, g.cDrawn);
    innerCircle.set(g.O, g.a);
    diskCircle.set(g.O2, g.b);
    legA.set(g.O, g.corner);
    legB.set(g.corner, g.top);
    hypotenuse.set(g.O, g.top);
    tangent.set(g.T, g.U);
    diskRadius.set(g.O2, g.D);

    labels[0].set({ x: g.O.x + g.a / 2, y: g.O.y + 16 }, "a", 0, 0);
    labels[1].set({ x: (g.T.x + g.U.x) / 2 + 12, y: (g.T.y + g.U.y) / 2 }, "b", 0, 0);
    labels[2].set({ x: (g.O.x + g.top.x) / 2 - 12, y: (g.O.y + g.top.y) / 2 - 8 }, "c", 0, 0);
    labels[3].set({ x: g.O2.x + g.b / 2, y: g.O2.y + 16 }, "b", 0, 0);
    turnHandle.set(g.T);
  }

  function statusText() {
    const f = Core.facts(state);
    const rounded = Math.abs(f.drawnRingArea - f.ringArea) > 1e-6;
    const sweep = state.S === 0
      ? "Nothing has been swept yet."
      : "The red ring piece has area ½b²θ = " + f.sectorArea.toFixed(0) +
        ", the same as the b-circle sector.";
    return "a = " + state.A + ", b = " + state.B + ", c = " + f.cExact.toFixed(1) +
      " (drawn " + f.cDrawn + "). Turned " + state.S + "°. " + sweep +
      (rounded ? " The applet rounds the drawn c to a whole pixel, so its outlined ring's area is slightly different." : "");
  }

  /** Redraw, speak what changed and save the position for the record. */
  function render() {
    draw();
    for (const param of Core.PARAMS) {
      const input = document.getElementById(param + "Input");
      input.value = state[param];
      document.getElementById(param + "Value").textContent =
        param === "S" ? state.S + "°" : String(state[param]);
    }
    say(note ? note + " " + statusText() : statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; an invalid scrollbar value leaves the picture alone. */
  function apply(m, message) {
    const next = Core.move(state, m);
    if (!next) return false;
    state = next;
    note = message || "";
    render();
    return true;
  }

  for (const param of Core.PARAMS) {
    const input = document.getElementById(param + "Input");
    input.min = Core.LIMITS[param].min;
    input.max = Core.LIMITS[param].max;
    input.step = Core.LIMITS[param].step;
    input.addEventListener("input", () =>
      apply({ type: "set", param, value: Number(input.value) },
        "You set " + param + " to " + input.value + "."));
    input.addEventListener("keydown", (e) => {
      const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
      if (!e.shiftKey || d === undefined) return;
      e.preventDefault();
      const value = state[param] + d * Core.LIMITS[param].shift;
      apply({ type: "set", param, value },
        "You jumped " + param + " to " + value + ".");
      input.focus();
    });
  }

  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the opening circles and the starting tangent."));

  // SVG classes read the site's tokens, so a theme flip needs no new colours.
  board.onTheme(() => draw());
  render();
})();
