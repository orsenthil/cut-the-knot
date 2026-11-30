"use strict";

/*
 * The page for Right Angle: drawing and input only; the walk is in
 * right-angle-core.js. The SVG board has five focusable dots: O, A and B set
 * the two rays, C and D glide along them and set the starting step. Buttons
 * take one, three or ten steps, the slider changes the angle, and six boxes
 * reveal the applet's folds, ghost walk and distance labels. It is an
 * illustration with no win or loss: it counts as done once explored.
 */

(function () {
  const Core = RightAngleCore;
  const statusEl = document.getElementById("status");
  const angleInput = document.getElementById("angle");
  const angleValue = document.getElementById("angleValue");
  const board = Geom.board("board");

  const layers = {
    folds: board.layer("folds"),
    rays: board.layer("rays"),
    real: board.layer("real"),
    ghost: board.layer("ghost"),
    guides: board.layer("guides"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line and the record's "done" marker, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const rayA = board.line(state.O, state.A, "ray", layers.rays);
  const rayB = board.line(state.O, state.B, "ray", layers.rays);
  const angleArc = board.angleArc(state.O, state.A, state.B, 26, "angle-arc", layers.guides);
  const angleLabel = board.label(state.O, "60°", "value-label", 0, 0, layers.labels);
  const corner = board.rightAngle(state.O, state.A, state.B, 12, "corner-mark", layers.guides);
  const focusReal = board.line(state.O, state.C, "focus-real", layers.guides);
  const focusGhost = board.line(state.O, state.D, "focus-ghost", layers.guides);
  const realDistance = board.label(state.C, "", "value-label", 0, 0, layers.labels);
  const ghostDistance = board.label(state.D, "", "value-label", 0, 0, layers.labels);

  const MAX_SHOWN = 120; // enough for a long walk, without 400 SVG lines at once
  const realSegments = [];
  const ghostSegments = [];
  for (let i = 0; i < MAX_SHOWN; i++) {
    realSegments.push(board.segment(state.O, state.A, "step-seg", layers.real));
    ghostSegments.push(board.segment(state.O, state.B, "ghost-seg", layers.ghost));
  }

  const labelOffsets = {
    O: [-16, 19], A: [-18, -10], B: [7, -10], C: [-18, -10], D: [7, -10],
  };
  const labels = {};
  for (const name of Core.HANDLES) {
    labels[name] = board.label(state[name], name, "point-label",
      labelOffsets[name][0], labelOffsets[name][1], layers.labels);
  }

  const clampBoard = (p, pad) => ({
    x: Math.max(pad, Math.min(Core.WIDTH - pad, p.x)),
    y: Math.max(pad, Math.min(Core.HEIGHT - pad, p.y)),
  });

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 10,
      step: 4,
      shift: 5,
      cls: "geom-handle " + (name === "C" || name === "D" ? "step-handle" : "line-handle"),
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys, to move it.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (p) => {
        const inside = clampBoard(p, 8);
        return name === "C" || name === "D" ? Core.onLine(state, name, inside) : inside;
      },
      onMove: (p, which) => {
        const next = Core.drag(state, which, p);
        apply(next, "Moved " + which + "; the walk is cleared. Keep stepping to see where it goes.");
      },
    });
  }

  /** Repaint every object from the position, leaving the focusable dots in place. */
  function draw() {
    rayA.set(state.O, state.A);
    rayB.set(state.O, state.B);
    const a0 = Math.atan2(state.A.y - state.O.y, state.A.x - state.O.x);
    const a1 = Math.atan2(state.B.y - state.O.y, state.B.x - state.O.x);
    const mid = a0 + Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)) / 2;
    angleArc.set(state.O, state.A, state.B, 26);
    angleLabel.set({ x: state.O.x + 36 * Math.cos(mid), y: state.O.y + 36 * Math.sin(mid) },
      state.angle + "°");

    board.clear(layers.folds);
    if (state.showFolds) {
      for (const ray of Core.folds(state)) board.line(ray.a, ray.b, "fold-ray", layers.folds);
    }

    for (let i = 0; i < MAX_SHOWN; i++) {
      const a = state.V[i], b = state.V[i + 1];
      realSegments[i].set(a || state.O, b || state.O).show(!!(a && b));
      const p = state.phantom[i], q = state.phantom[i + 1];
      ghostSegments[i].set(p || state.O, q || state.O).show(!!(state.showPhantomLines && p && q));
    }

    const last = state.V[state.V.length - 1] || state.C;
    const lastGhost = state.phantom[state.phantom.length - 1] || state.D;
    focusReal.set(state.O, last).show(!!(state.showSteps && state.V.length));
    focusGhost.set(state.O, lastGhost).show(!!(state.showPhantomSteps && state.phantom.length));
    realDistance.set({ x: (state.O.x + last.x) / 2, y: (state.O.y + last.y) / 2 - 7 },
      String(Math.round(Core.dist(state.O, last)))).show(state.showDistances && state.V.length > 0);
    ghostDistance.set({ x: (state.O.x + lastGhost.x) / 2, y: (state.O.y + lastGhost.y) / 2 + 14 },
      String(Math.round(Core.dist(state.O, lastGhost))))
      .show(state.showPhantomDistances && state.phantom.length > 0);

    const folded = Math.abs(((180 - 2 * state.angle + 540) % 360) - 180);
    corner.set(state.V[1] || state.O, state.V[0] || state.A, state.phantom[2] || state.B, 12)
      .show(state.V.length > 2 && !!state.phantom[2] && Math.abs(folded - 90) < 1e-6);

    for (const name of Core.HANDLES) {
      handles[name].set(state[name]);
      labels[name].set(state[name]);
    }
    angleInput.value = String(state.angle);
    angleValue.textContent = state.angle + "°";
    for (const key of Core.TOGGLES) {
      document.getElementById(key + "Toggle").checked =
        !!state["show" + key[0].toUpperCase() + key.slice(1)];
    }
  }

  function statusText() {
    const steps = state.steps === 1 ? "1 step" : state.steps + " steps";
    const head = "Angle " + state.angle + "°. " + steps + " taken.";
    if (state.message) return head + " " + state.message + " Press Reset to walk again.";
    if (state.steps === 0) return head + " Press One step to start the walk.";
    return head + " The next step has the same length. Keep going to see whether you return.";
  }

  /** Redraw, speak the status and save the plain-data position for the tutor. */
  function render(note) {
    draw();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(next, note) {
    if (!next) return false;
    state = next;
    render(note);
    return true;
  }

  document.getElementById("oneBtn").addEventListener("click", () =>
    apply(Core.advance(state, 1)));
  document.getElementById("threeBtn").addEventListener("click", () =>
    apply(Core.advance(state, 3)));
  document.getElementById("tenBtn").addEventListener("click", () =>
    apply(Core.advance(state, 10)));
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply(Core.reset(state), "Cleared the walk. The lines and the starting dots stayed put."));

  angleInput.addEventListener("input", () => {
    const next = Core.setAngle(state, Number(angleInput.value));
    apply({ ...next, explored: true }, "Angle set to " + next.angle + " degrees; the walk is cleared.");
  });

  for (const key of Core.TOGGLES) {
    document.getElementById(key + "Toggle").addEventListener("change", () => {
      const next = Core.move(state, { type: "toggle", key });
      apply(next, "Showing " + key.replace(/([A-Z])/g, " $1").toLowerCase() + ".");
    });
  }

  // The applet clears its picture on any press in the drawing area.
  board.root.addEventListener("pointerdown", () => {
    if (state.steps > 0 || state.message) {
      apply(Core.reset(state), "Cleared the walk before the drag.");
    }
  });

  // Class-styled SVG needs no colour recomputation, but keep the saved
  // position and the drawn shapes in sync after a theme flip.
  board.onTheme(() => draw());
  render();
})();
