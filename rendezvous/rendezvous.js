"use strict";

/*
 * The page for Rendezvous: drawing and input only; all the geometry and the
 * drags live in rendezvous-core.js. The SVG has five focusable handles — the
 * two velocity tips, the two travellers, the crossroads — plus a sixth handle
 * that drags the whole picture the way the applet's empty background does.
 * There is no win or loss: the picture counts as explored after the first
 * change. During animation the handles give way to the moving dots.
 */

(function () {
  const Core = RendezvousCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    roads: board.layer("roads"),
    relative: board.layer("relative"),
    arrows: board.layer("arrows"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();
  let timer = null;
  let allAnchor = { x: 130, y: 195 };

  /** Status line and the demo's "done" marker for the player's record. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const road0 = board.line(state.O, state.A[0], "road", layers.roads);
  const road1 = board.line(state.O, state.A[1], "road", layers.roads);
  const rel0 = board.line(state.T[0], state.T[0], "relative-line", layers.relative);
  const rel1 = board.line(state.T[1], state.T[1], "relative-line", layers.relative);
  const arrow0 = board.segment(state.O, state.A[0], "velocity-arrow arrow-one", layers.arrows);
  const arrow1 = board.segment(state.O, state.A[1], "velocity-arrow arrow-two", layers.arrows);
  const head0 = board.polygon([state.O, state.O, state.O], "arrow-head head-one", layers.arrows);
  const head1 = board.polygon([state.O, state.O, state.O], "arrow-head head-two", layers.arrows);
  const meetRing = board.point(state.O, "meet-ring", 17, layers.dots);
  const traveler0 = board.point(state.T[0], "traveler-dot", 8, layers.dots);
  const traveler1 = board.point(state.T[1], "traveler-dot", 8, layers.dots);
  const moveDots = [0, 1, 2, 3, 4].map((i) =>
    board.point(state.O, "moving-dot", 6, layers.dots));

  const labels = {
    O: board.label(state.O, "O", "point-label", 10, 5, layers.labels),
    A0: board.label(state.A[0], "v1", "point-label", -18, 18, layers.labels),
    A1: board.label(state.A[1], "v2", "point-label", -18, -10, layers.labels),
    T0: board.label(state.T[0], "1", "point-label", 8, -8, layers.labels),
    T1: board.label(state.T[1], "2", "point-label", 8, 16, layers.labels),
  };

  // Keep points inside the SVG window, not just inside the applet canvas.
  const clampBoard = (p, pad) => ({
    x: Math.min(Core.VIEW.x + Core.VIEW.w - pad, Math.max(Core.VIEW.x + pad, p.x)),
    y: Math.min(Core.VIEW.y + Core.VIEW.h - pad, Math.max(Core.VIEW.y + pad, p.y)),
  });

  function arrowHead(from, to) {
    const d = Core.sub(to, from);
    const n = Core.len(d) || 1;
    const u = { x: d.x / n, y: d.y / n };
    const base = Core.sub(to, Core.scale(u, 12));
    const side = { x: -u.y * 5, y: u.x * 5 };
    return [to, Core.add(base, side), Core.sub(base, side)];
  }

  /** A handle's drag is a core move; the redraw never replaces its node. */
  function onHandle(p, name) {
    if (name === "All") {
      const delta = Core.sub(p, allAnchor);
      allAnchor = p;
      apply({ type: "translate", delta });
      return;
    }
    if (name === "O") apply({ type: "crossing", point: p });
    else if (name === "A0" || name === "A1") apply({ type: "velocity", index: Number(name[1]), point: p });
    else if (name === "T0" || name === "T1") apply({ type: "traveler", index: Number(name[1]), point: p });
  }

  const handles = {};
  for (const name of ["O", "A0", "A1", "T0", "T1", "All"]) {
    const point = name === "All" ? allAnchor
      : name === "O" ? state.O
        : name[0] === "A" ? state.A[Number(name[1])] : state.T[Number(name[1])];
    const description = {
      O: "Crossroads, the shared end of both velocity arrows. Drag it, or use the arrow keys, to move it.",
      A0: "Tip of velocity arrow 1. Drag it, or use the arrow keys, to change traveller 1's speed and road.",
      A1: "Tip of velocity arrow 2. Drag it, or use the arrow keys, to change traveller 2's speed and road.",
      T0: "Traveller 1. Drag it, or use the arrow keys, along its road to change the distance to the crossroads.",
      T1: "Traveller 2. Drag it, or use the arrow keys, along its road to change the distance to the crossroads.",
      All: "Move the whole picture. Drag it, or use the arrow keys, to slide every point together.",
    }[name];
    handles[name] = board.handle(name, point, {
      r: name === "All" ? 8 : 10,
      step: 3,
      shift: 5,
      cls: "geom-handle " + (name === "All" ? "all-handle" : "point-handle"),
      layer: layers.handles,
      label: description,
      describe: (q) => "at board position " + Math.round(q.x) + ", " + Math.round(q.y) + ".",
      clamp: (q) => {
        if (name === "All") return clampBoard(q, 12);
        if (name === "T0" || name === "T1") {
          const i = Number(name[1]);
          return Core.projectOnLine(q, state.O, state.A[i]) || state.T[i];
        }
        if ((name === "A0" || name === "A1") && state.fixLines) {
          const i = Number(name[1]);
          return Core.projectOnLine(q, state.O, state.A[i]) || state.A[i];
        }
        return clampBoard(q, 8);
      },
      onMove: onHandle,
    });
  }

  /** Repaint every SVG object from the position, keeping the handle nodes. */
  function draw() {
    const g = Core.geometry(state);
    road0.set(state.O, Core.add(state.O, Core.sub(state.A[0], state.O)));
    road1.set(state.O, Core.add(state.O, Core.sub(state.A[1], state.O)));
    g.relativeLines.forEach((line, i) => (i === 0 ? rel0 : rel1).set(line[0], line[1]));

    arrow0.set(state.O, state.A[0]);
    arrow1.set(state.O, state.A[1]);
    head0.set(arrowHead(state.O, state.A[0]));
    head1.set(arrowHead(state.O, state.A[1]));
    meetRing.set(state.O).show(g.meeting && !state.running);

    traveler0.set(state.T[0]).show(!state.running);
    traveler1.set(state.T[1]).show(!state.running);
    const dots = state.running ? Core.movingDots(state) : [];
    moveDots.forEach((shape, i) => {
      const dot = dots[i];
      shape.show(!!dot);
      if (dot) shape.set(dot.pos);
    });

    for (const name of ["O", "A0", "A1", "T0", "T1"]) {
      const p = name === "O" ? state.O
        : name[0] === "A" ? state.A[Number(name[1])] : state.T[Number(name[1])];
      handles[name].set(p).show(!state.running && (name !== "O" || !state.fixLines));
    }
    handles.All.set(allAnchor).show(!state.running && !state.fixLines);

    const show = state.showNames && !state.running;
    labels.O.set(state.O).show(show);
    labels.A0.set(state.A[0]).show(show);
    labels.A1.set(state.A[1]).show(show);
    labels.T0.set(state.T[0]).show(show);
    labels.T1.set(state.T[1]).show(show);

    for (const frame of Core.FRAMES) {
      document.getElementById("frame-" + frame)
        .setAttribute("aria-pressed", String(state.frame === frame));
    }
    document.getElementById("fixBtn").setAttribute("aria-pressed", String(state.fixLines));
    document.getElementById("namesBtn").setAttribute("aria-pressed", String(state.showNames));
    const animate = document.getElementById("animateBtn");
    animate.textContent = state.running ? Core.CONTROL_LABELS.stop : Core.CONTROL_LABELS.go;
    animate.setAttribute("aria-label", state.running ? "Stop the travellers" : "Let the travellers go");
  }

  function statusText() {
    const g = Core.geometry(state);
    const frame = Core.LABELS[state.frame];
    const times = g.times.map((t) => Number.isFinite(t) ? t.toFixed(2) : "never");
    let base;
    if (state.running) {
      base = "Frame " + frame + ": the dots are moving (tick " + state.tick + "). Press Stop to put the travellers back on their roads.";
    } else if (g.meeting) {
      base = "Rendezvous: both take " + times[0] + " time units, so d1/v1 = d2/v2 and they reach the crossroads together.";
    } else {
      base = "They miss each other: traveller 1 takes " + times[0] + " and traveller 2 takes " + times[1] + " time units.";
    }
    if (state.frame === "stationary") {
      return base + " Switch frame to #1 or #2 to watch the relative motion.";
    }
    const moving = state.frame === "two" ? "1" : "2";
    return base + " In frame " + frame + ", the dashed line through traveller " + moving +
      (g.collinear ? " runs through the still traveller: they meet." : " misses the still traveller: they do not meet.");
  }

  /** Redraw, speak what is on screen, and save the position for record/tutor. */
  function render(note) {
    draw();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That drag cannot be made here.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  function stopAnimation() {
    if (timer !== null) { clearInterval(timer); timer = null; }
    if (state.running) apply({ type: "stop" }, "Stopped: the travellers are back on their roads.");
  }

  document.getElementById("animateBtn").addEventListener("click", () => {
    if (state.running) { stopAnimation(); return; }
    apply({ type: "animate" }, "Let them go: watch the dots until they meet or miss.");
    if (timer !== null) clearInterval(timer);
    timer = setInterval(() => apply({ type: "tick", n: 1 }), Core.ANIM_MS);
  });
  for (const frame of Core.FRAMES) {
    document.getElementById("frame-" + frame).addEventListener("click", () => {
      stopAnimation();
      apply({ type: "frame", value: frame }, "Frame " + Core.LABELS[frame] + " selected.");
    });
  }
  document.getElementById("fixBtn").addEventListener("click", () => {
    apply({ type: "fixLines" }, state.fixLines
      ? "Fix lines off: all three points can be dragged."
      : "Fix lines on: only the speeds change; the crossroads and whole picture are fixed.");
  });
  document.getElementById("namesBtn").addEventListener("click", () =>
    apply({ type: "names" }));
  document.getElementById("resetBtn").addEventListener("click", () => {
    stopAnimation();
    allAnchor = { x: 130, y: 195 };
    apply({ type: "reset" }, "Back to the opening picture; the buttons keep their choices.");
  });

  // Class-styled SVG needs no colour recomputation after a theme flip, but
  // redrawing keeps the objects and the record in sync.
  board.onTheme(() => draw());
  render();
})();
