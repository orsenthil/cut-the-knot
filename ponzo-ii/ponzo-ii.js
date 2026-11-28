"use strict";

/*
 * The page for Ponzo II: drawing and input only; the construction and every
 * integer in it live in ponzo-ii-core.js. The SVG has the applet canvas's
 * 500x224 board: a row of equal red circles on one horizontal line and the
 * V-shaped fat lines from Draw(). The four sliders are the applet's four
 * scrollbars; Reset restores the opening picture. The two focusable handles
 * are additions for exploring the lean and the red ring - neither can move a
 * circle off the shared line. There is no win or loss: the first change marks
 * the picture explored.
 */

(function () {
  const Core = PonzoIiCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    lines: board.layer("lines"),
    discs: board.layer("discs"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /**
   * Shows a line under the board. `kind` is "done" or nothing; the class is
   * how the player's record learns that an exploration has finished
   * (assets/progress.js), so nothing else uses it.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  // One SVG path holds all the applet's drawLine calls; two circle pairs are
  // shown for each of the at most nine circles. Elements are created once so
  // keyboard focus on a handle survives every redraw.
  const vPath = board.el("path", null, "v-strokes", layers.lines);
  const discs = Array.from({ length: Core.OPTIONS.N.max }, () => ({
    outer: board.circle({ x: 0, y: 0 }, 0, "outer-disc", layers.discs),
    inner: board.circle({ x: 0, y: 0 }, 0, "inner-disc", layers.discs),
  }));

  /** A ring handle's board point from the selected r value. */
  function ringPoint(g, value) {
    const r = Core.clampOption("r", value);
    const inner = Core.jround(((100 - r) * g.R) / 100);
    return { x: g.circles[0].x + inner, y: g.ymid };
  }

  /** The r value a ring-handle board point asks for. */
  function ringValue(g, point) {
    const dx = Math.max(0, point.x - g.circles[0].x);
    return Core.clampOption("r", 100 - Core.jround((100 * dx) / g.R));
  }

  /** Clamp the lean handle to the first V's apex track (A from 0 to 40). */
  function leanClamp(q) {
    const g = Core.compute(state);
    const apexX = g.x0 + g.R;
    const y = Math.round(Math.max(g.ymid - g.R - Core.OPTIONS.A.max,
      Math.min(g.ymid - g.R, q.y)));
    return { x: apexX, y };
  }

  /** Clamp the ring handle to the first circle's right-hand radius. */
  function ringClamp(q) {
    const g = Core.compute(state);
    return ringPoint(g, ringValue(g, q));
  }

  const handles = {};
  handles.lean = board.handle("lean", { x: 0, y: 0 }, {
    r: 15,
    step: 2,
    shift: 5,
    cls: "geom-handle lean-handle",
    layer: layers.handles,
    label: "V lean handle. Drag it up or down, or focus it and press the arrow keys; Shift makes bigger steps.",
    describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
    clamp: leanClamp,
    onMove: (p) => {
      const g = Core.compute(state);
      apply({ type: "option", name: "A", value: g.ymid - g.R - p.y },
        `You changed the V lean to ${g.ymid - g.R - p.y}. Every circle stays on the same line.`);
    },
  });
  handles.ring = board.handle("ring", { x: 0, y: 0 }, {
    r: 15,
    step: 2,
    shift: 5,
    cls: "geom-handle ring-handle",
    layer: layers.handles,
    label: "Inner ring handle. Drag it sideways, or focus it and press the arrow keys; Shift makes bigger steps.",
    describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
    clamp: ringClamp,
    onMove: (p) => {
      const value = ringValue(Core.compute(state), p);
      apply({ type: "option", name: "r", value },
        `You set the red ring to ${value}. The circles are still the same size and on one line.`);
    },
  });

  /** Paint the V strokes, the circle pairs and both handles from one picture. */
  function draw(g) {
    const d = Core.fatStrokes(g)
      .map((p) => `M ${p[0]} ${p[1]} L ${p[2]} ${p[3]}`)
      .join(" ");
    vPath.setAttribute("d", d || "M 0 0");

    discs.forEach((pair, i) => {
      const c = g.circles[i];
      if (!c) {
        pair.outer.show(false);
        pair.inner.show(false);
        return;
      }
      pair.outer.set({ x: c.x, y: c.y }, c.radius).show(true);
      pair.inner.set({ x: c.x, y: c.y }, c.inner).show(c.inner > 0);
    });

    handles.lean.set({ x: g.x0 + g.R, y: g.ymid - g.R - g.A });
    handles.ring.set(ringPoint(g, g.r));
  }

  /** Each slider shows the applet's own integer value, not a scaled ratio. */
  function syncControls() {
    for (const name of Core.OPTION_NAMES) {
      document.getElementById("opt-" + name).value = state[name];
      document.getElementById("val-" + name).textContent = state[name];
    }
  }

  function statusText(note) {
    if (note) return note + " " + Core.describe(state);
    return state.moves === 0
      ? "Equal red circles sit on one line under slanted V shapes. Move a slider or drag a handle to explore. " +
        Core.describe(state)
      : Core.describe(state);
  }

  /** Redraw, speak the picture and save the plain position for the tutor. */
  function render(note) {
    const g = Core.compute(state);
    draw(g);
    syncControls();
    say(statusText(note), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That setting is outside the applet's range.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  for (const name of Core.OPTION_NAMES) {
    document.getElementById("opt-" + name).addEventListener("input", (e) => {
      apply({ type: "option", name, value: Number(e.target.value) },
        `You set ${Core.OPTIONS[name].label.toLowerCase()} to ${e.target.value}. ` +
        "Every circle still sits on the same line.");
    });
  }
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the opening picture: five equal circles on one line."));

  // SVG classes read the site's tokens, so a theme flip only needs a redraw.
  board.onTheme(() => draw(Core.compute(state)));
  render();
})();
