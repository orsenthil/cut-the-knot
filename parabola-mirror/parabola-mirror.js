"use strict";

/*
 * The page for Parabola Mirror: drawing and input only; the construction is in
 * parabola-mirror-core.js. The SVG keeps the applet's 450-by-360 board and adds
 * a margin above it so P stays visible at the slider's extreme values. One
 * focusable point handle rides the curve; dragging it changes the same integer
 * t that the applet's scrollbar changes. The two checkboxes and Reset are real
 * buttons. There is no win or loss: the picture counts as explored after one
 * change, reported through the shared #status line.
 */

(function () {
  const Core = ParabolaMirrorCore;
  const statusEl = document.getElementById("status");
  const slider = document.getElementById("slider");
  const tValue = document.getElementById("tValue");
  const axesBtn = document.getElementById("axesBtn");
  const tangentBtn = document.getElementById("tangentBtn");
  const resetBtn = document.getElementById("resetBtn");
  const board = Geom.board("board");

  const layers = {
    guides: board.layer("guides"),
    curve: board.layer("curve"),
    rays: board.layer("rays"),
    tangent: board.layer("tangent"),
    angles: board.layer("angles"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line for the record. "win", "lose" and "done" are the three kinds. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  // The curve never changes; the applet draws it from -225 to 225 in steps of 2.
  board.el("polyline", {
    points: Core.curvePoints().map((p) => `${p.x},${p.y}`).join(" "),
  }, "curve-line", layers.curve);

  const axis = board.line({ x: Core.CENTER_X, y: -60 },
    { x: Core.CENTER_X, y: Core.HEIGHT }, "axis-line", layers.guides);
  const directrix = board.line({ x: 0, y: Core.DIRECTRIX_Y },
    { x: Core.WIDTH, y: Core.DIRECTRIX_Y }, "directrix-line", layers.guides);
  const focusDot = board.point(Core.FOCUS, "focus-dot", 6, layers.guides);
  const opening = Core.point(state.t);
  const footDot = board.point(opening, "foot-dot", 4, layers.guides);
  const incident = board.segment(Core.FOCUS, opening, "ray-line", layers.rays);
  const reflected = board.segment(opening, opening, "ray-line ray-out", layers.rays);
  const tangent = board.line(opening, Core.tangentEnd(state.t), "tangent-line", layers.tangent);
  const focusLabel = board.label(Core.FOCUS, "F", "point-label", 9, -9, layers.labels);
  const directrixLabel = board.label({ x: 8, y: Core.DIRECTRIX_Y },
    "directrix", "small-label", 0, -8, layers.labels);
  const axisLabel = board.label({ x: Core.CENTER_X, y: Core.VERTEX_Y },
    "axis", "small-label", 8, 14, layers.labels);

  // DrawAngles draws four arcs in each of three directions. Keep the same
  // radii and redraw the paths from the core's Java-style start/sweep values.
  const arcs = [0, 1, 2].flatMap((i) => Core.ARC_RADII.map((radius) => board.arc(
    opening, radius, 0, 0,
    i === 1 ? "angle-arc angle-tangent" : "angle-arc angle-mirror", layers.angles)));

  /**
   * A pointer gives a board point; only its x matters, because the old canvas
   * had no mouse listener at all. The keyboard's left/right arrows change t by
   * 2, and Shift multiplies that step, just like the Geom handles elsewhere.
   */
  const handleP = board.handle("P", Core.point(state.t), {
    r: 10,
    step: 2,
    shift: 5,
    layer: layers.handles,
    label: "Point P on the mirror. Drag it, or focus it and use the left and right arrow keys; Shift makes bigger steps.",
    describe: (p) => "at position " + Math.round(p.x) + ", " + Math.round(p.y) +
      ", slider setting " + Math.round(p.x - Core.CENTER_X) + ".",
    clamp: (q) => {
      const t = Core.clampT(q.x - Core.CENTER_X);
      return Core.point(t === null ? state.t : t);
    },
    onMove: (p) => apply({ type: "point", name: "P", point: p }),
  });

  function statusText() {
    if (state.t === 0) {
      return "P is at the vertex. The tangent is flat there, so the equal angle arcs are hidden; move the slider away from zero.";
    }
    const side = state.t > 0 ? "right" : "left";
    let text = `P is ${side} of the axis (slider ${state.t}). A ray from the focus bounces here and leaves straight up, parallel to the axis.`;
    if (state.showTangent) text += " The tangent crosses the axis halfway between the axis and P.";
    return text;
  }

  function draw() {
    const g = Core.geometry(state);
    axis.show(state.showAxes);
    directrix.show(state.showAxes);
    axisLabel.show(state.showAxes);
    directrixLabel.show(state.showAxes);
    focusDot.set(g.focus);
    focusLabel.set(g.focus);
    footDot.set(g.foot);
    incident.set(g.focus, g.P);
    reflected.set(g.P, { x: g.P.x, y: -60 });
    tangent.set(g.P, g.PT).show(state.showTangent);

    arcs.forEach((shape, i) => {
      const spec = g.arcs[Math.floor(i / Core.ARC_RADII.length)];
      if (!spec || !state.showTangent) {
        shape.show(false);
        return;
      }
      const radius = Core.ARC_RADII[i % Core.ARC_RADII.length];
      const a0 = spec.start * Math.PI / 180;
      const a1 = (spec.start + spec.sweep) * Math.PI / 180;
      shape.set(spec.center, radius, a0, a1).show(true);
    });

    handleP.set(g.P);
    slider.value = String(state.t);
    tValue.textContent = String(state.t);
    axesBtn.setAttribute("aria-pressed", String(state.showAxes));
    tangentBtn.setAttribute("aria-pressed", String(state.showTangent));
  }

  /** Redraw, speak the current picture and save the position for the record. */
  function render(note) {
    draw();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That setting is outside the slider's range.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  slider.addEventListener("input", () =>
    apply({ type: "slider", t: Number(slider.value) }));
  axesBtn.addEventListener("click", () =>
    apply({ type: "toggle", name: "axes" },
      state.showAxes ? "Axes hidden." : "Axes shown: the axis and the directrix are drawn."));
  tangentBtn.addEventListener("click", () =>
    apply({ type: "toggle", name: "tangent" },
      state.showTangent ? "Tangent hidden." : "Tangent shown: watch the equal angles it makes."));
  resetBtn.addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the opening picture: slider 120, no axes, no tangent."));

  // Classes read the site's tokens; a redraw keeps the SVG and the record in sync.
  board.onTheme(() => draw());
  render();
})();
