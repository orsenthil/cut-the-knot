"use strict";

/*
 * The page for Reverse Spokes: drawing and input only; all formulas, ranges
 * and frame changes are in reverse-spokes-core.js. The wheel is an SVG in a
 * Geom board: grey sector wedges under dark-green spokes and dots, with two
 * focusable marker handles that let a player keep an eye on one spoke and one
 * dot. There is no win or loss: the picture counts as explored once anything
 * is changed.
 */

(function () {
  const Core = ReverseSpokesCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    sectors: board.layer("sectors"),
    spokes: board.layer("spokes"),
    dots: board.layer("dots"),
    rim: board.layer("rim"),
    handles: board.layer("handles"),
  };

  let state = Core.start();
  let timer = null;

  /** Status line and "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* One SVG object per possible sector, spoke and dot; redraw by setting
     attributes, never by rebuilding nodes, so handles keep keyboard focus. */
  const sectorShapes = Array.from({ length: Core.LIMITS.N.max }, () => {
    const node = board.el("path", null, "wheel-sector", layers.sectors);
    return {
      node,
      set(sec) {
        node.setAttribute("d", sec.path);
        node.style.fill = `rgb(${sec.grey}, ${sec.grey}, ${sec.grey})`;
      },
      show(on) { node.style.display = on ? "" : "none"; },
    };
  });
  const spokeShapes = Array.from({ length: Core.LIMITS.N.max }, () => {
    const shape = board.segment({ x: Core.Cx, y: Core.Cy }, { x: Core.Cx, y: Core.Cy },
      "wheel-spoke", layers.spokes);
    return shape;
  });
  const dotShapes = Array.from({ length: Core.LIMITS.N.max }, () => {
    const shape = board.point({ x: Core.Cx, y: Core.Cy }, "wheel-dot", Core.DOT_RADIUS, layers.dots);
    return shape;
  });
  const rim = board.circle({ x: Core.Cx, y: Core.Cy }, Core.R, "wheel-rim", layers.rim);
  const centre = board.point({ x: Core.Cx, y: Core.Cy }, "wheel-centre", 3, layers.rim);

  const centrePoint = { x: Core.Cx, y: Core.Cy };

  function markerRadius(name) {
    return name === "dot" ? Core.DOT_FRACTION * Core.R : Core.R;
  }

  function clampToSpoke(q, name) {
    const radius = markerRadius(name);
    const index = Core.nearestSpokeIndex(state.N, q, radius);
    return Core.pointOnWheel(radius, state.N, index);
  }

  function watchMessage(name) {
    const key = name === "dot" ? "watchDot" : "watchSpoke";
    const index = state[key];
    const angle = Math.round((360 * index) / state.N);
    return name === "dot"
      ? `Watching dot ${index + 1} of ${state.N} at ${angle}°. Dots sit two thirds of the way out and never leave their spokes.`
      : `Watching spoke ${index + 1} of ${state.N} at ${angle}°. Its angle stays the same while the grey sectors turn.`;
  }

  function makeMarker(name, startPoint, cls, label) {
    const h = board.handle(name, startPoint, {
      r: 16,
      step: 1,
      cls: "geom-handle watch-handle " + cls,
      layer: layers.handles,
      label,
      describe: (p) => {
        const key = name === "dot" ? "watchDot" : "watchSpoke";
        return `spoke ${state[key] + 1} of ${state.N}, at board position ${Math.round(p.x)}, ${Math.round(p.y)}. Arrow keys step around the wheel.`;
      },
      clamp: (q) => clampToSpoke(q, name),
      onMove: (p, which) => {
        const radius = markerRadius(which);
        state = Core.setWatch(state, which, Core.nearestSpokeIndex(state.N, p, radius));
        render(watchMessage(which));
      },
    });
    // Geom's own arrow handler works in board pixels; here an arrow step means
    // one whole spoke (Shift means five), so intercept before that handler.
    h.node.addEventListener("keydown", (e) => {
      const direction = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (direction === undefined) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const key = name === "dot" ? "watchDot" : "watchSpoke";
      const step = (e.shiftKey ? 5 : 1) * direction;
      state = Core.setWatch(state, name, (state[key] + step + state.N) % state.N);
      h.node.focus();
      render(watchMessage(name));
    }, true);
    return h;
  }

  const startGeometry = Core.geometry(state);
  const spokeMarker = makeMarker("spoke", startGeometry.watchSpoke, "spoke-marker",
    "Spoke marker. Drag it around the rim, or focus it and use the arrow keys to step from spoke to spoke");
  const dotMarker = makeMarker("dot", startGeometry.watchDot, "dot-marker",
    "Dot marker. Drag it around the wheel, or focus it and use the arrow keys to step from dot to dot");

  function optionMessage(key) {
    if (key === "W") return `Pen width ${state.W}: the spokes and the rim are ${state.W} and ${state.W + 2} pixels thick. Wider strokes cover more of each gap.`;
    if (key === "N") return `${state.N} spokes and ${state.N} grey sectors; each sector spans about ${Math.round(360 / state.N)} degrees. The wheel turns one slot per frame.`;
    return `Speed ${state.speed}: ${Core.period(state.speed)} milliseconds per frame. ${state.running ? "Speed stays locked until you press Stop." : "Press Start to use it."}`;
  }

  /** Paint every object from the position and save it for the record/tutor. */
  function draw() {
    const g = Core.geometry(state);
    for (let j = 0; j < sectorShapes.length; j++) {
      const sec = g.sectors[j];
      sectorShapes[j].show(!!sec);
      if (sec) sectorShapes[j].set(sec);
    }
    for (let k = 0; k < spokeShapes.length; k++) {
      const spoke = g.spokes[k];
      spokeShapes[k].show(!!spoke);
      if (spoke) {
        spokeShapes[k].set(centrePoint, spoke.end);
        spokeShapes[k].node.style.strokeWidth = String(state.W);
      }
    }
    for (let k = 0; k < dotShapes.length; k++) {
      const dot = g.dots[k];
      dotShapes[k].show(!!dot);
      if (dot) dotShapes[k].set({ x: dot.rect.x + Core.DOT_RADIUS, y: dot.rect.y + Core.DOT_RADIUS });
    }
    rim.set(g.circle.center, g.circle.r);
    rim.node.style.strokeWidth = String(state.W + 2);
    centre.set(centrePoint);

    spokeMarker.set(g.watchSpoke);
    dotMarker.set(g.watchDot);

    document.getElementById("startBtn").textContent = state.running ? Core.LABELS.stop : Core.LABELS.start;
    document.getElementById("startBtn").setAttribute("aria-pressed", String(state.running));
    const dotsBtn = document.getElementById("dotsBtn");
    dotsBtn.setAttribute("aria-pressed", String(state.showDots));
    for (const [key, id] of [["W", "widthIn"], ["N", "spokesIn"], ["speed", "speedIn"]]) {
      const input = document.getElementById(id);
      input.value = String(state[key]);
      input.setAttribute("aria-valuenow", String(state[key]));
    }
    document.getElementById("speedIn").disabled = state.running;
  }

  function render(message) {
    draw();
    say(message || Core.describe(state), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function schedule() {
    if (!state.running) return;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (!state.running) return;
      state = Core.move(state, { type: "tick" });
      render();
      schedule();
    }, Math.max(1, Core.period(state.speed)));
  }

  function apply(m, message) {
    const hadOptions = ["W", "N", "speed"].some((k) => m && m.type === "option" && m.key === k);
    const wasRunning = state.running;
    state = Core.move(state, m);
    if (state.running !== wasRunning) {
      window.clearTimeout(timer);
      if (state.running) schedule();
    }
    render(message || (hadOptions ? optionMessage(m.key) : undefined));
  }

  document.getElementById("startBtn").addEventListener("click", () => apply({ type: "start" },
    state.running ? "Stopped: the sectors hold their angle; the spokes and dots never moved."
      : "Wheel turning clockwise: the grey sectors advance one slot per frame, while the spokes and dots stay still. Speed is locked until Stop."));

  document.getElementById("dotsBtn").addEventListener("click", () => apply({ type: "dots" },
    state.showDots ? "Dots off: the wheel has only its spokes and grey sectors."
      : "Dots on: ten-pixel white dots sit two thirds of the way along every spoke; they stay put as the sectors pass."));

  for (const [key, id] of [["W", "widthIn"], ["N", "spokesIn"], ["speed", "speedIn"]]) {
    document.getElementById(id).addEventListener("change", (e) =>
      apply({ type: "option", key, value: e.target.value }));
  }

  document.getElementById("resetBtn").addEventListener("click", () => {
    window.clearTimeout(timer);
    state = Core.move(state, { type: "reset" });
    render("Back at frame 0 with the wheel stopped; your option choices stay.");
  });

  board.onTheme(() => draw());
  render("The wheel is still. Press Start: the grey sectors turn clockwise, but the green spokes and their dots stay exactly where they are. The two markers are added here to help you follow one spoke and one dot.");
})();
