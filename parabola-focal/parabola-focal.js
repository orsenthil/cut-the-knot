"use strict";

/*
 * The page for Parabola Focal: drawing and input only; the geometry is in
 * parabola-focal-core.js. A slider and one draggable point A move along the
 * rounded parabola; the focus, directrix, foot A', midpoint T, tangent and
 * equal-angle arcs are drawn from the same position. The six Show switches
 * only change which of those objects are painted, exactly as in the applet.
 * There is no win or loss: the picture counts as explored after one change.
 */

(function () {
  const Core = ParabolaFocalCore;
  const statusEl = document.getElementById("status");
  const slider = document.getElementById("tSlider");
  const sliderOut = document.getElementById("tValue");
  const switches = Object.fromEntries(Core.TOGGLES.map((name) => [name, document.getElementById("show" + name[0].toUpperCase() + name.slice(1))]));
  const board = Geom.board("board");

  const layers = {
    axes: board.layer("axes"),
    curve: board.layer("curve"),
    guides: board.layer("guides"),
    triangle: board.layer("triangle"),
    tangent: board.layer("tangent"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** The status line also carries the record's "done" marker, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const axisV = board.line(state.P, state.P, "axis-line", layers.axes);
  const axisH = board.line(state.P, state.P, "axis-line", layers.axes);
  const directrix = board.line(state.P, state.P, "directrix-line", layers.guides);
  const curve = board.el("polyline", null, "parabola-curve", layers.curve);
  const triAF = board.segment(state.P, state.P, "triangle-line", layers.triangle);
  const triAAp = board.segment(state.P, state.P, "triangle-line", layers.triangle);
  const triFAp = board.segment(state.P, state.P, "triangle-line", layers.triangle);
  const tangent = board.line(state.P, state.P, "tangent-line", layers.tangent);
  const arcAp = board.angleArc(state.P, state.P, state.P, 20, "arc-ap", layers.triangle);
  const arcF = board.angleArc(state.P, state.P, state.P, 30, "arc-f", layers.triangle);
  const focusDot = board.point(state.P, "focus-dot", 5, layers.dots);
  const tDot = board.point(state.P, "mid-dot", 4, layers.dots);
  const apDot = board.point(state.P, "foot-dot", 4, layers.dots);
  const labels = {
    A: board.label(state.P, "A", "point-label", 9, -10, layers.labels),
    F: board.label(state.P, "F", "point-label", 6, -10, layers.labels),
    T: board.label(state.P, "T", "point-label", 6, -10, layers.labels),
    AP: board.label(state.P, "A′", "point-label", 8, 4, layers.labels),
  };

  // A keyboard press arrives before Geom's own keydown handler (capture phase),
  // so the clamp can tell a vertical arrow from a pointer drag.
  let keyMove = false;
  let aHandle;
  function snap(q) {
    let t;
    if (keyMove) {
      keyMove = false;
      const dx = q.x - aHandle.point.x, dy = q.y - aHandle.point.y;
      if (dx !== 0) t = state.t + Math.round(dx);
      else {
        // Up travels away from the vertex, down travels back towards it.
        const along = state.t === 0 ? (dy > 0 ? -1 : 1) : (state.t > 0 ? 1 : -1) * (dy > 0 ? -1 : 1);
        t = state.t + along * Math.max(1, Math.round(Math.abs(dy)));
      }
    } else {
      t = Math.round(q.x - Core.WIDTH / 2);
    }
    t = Core.clamp(t, Core.T_MIN, Core.T_MAX);
    return { x: Core.WIDTH / 2 + t, y: Core.computeY(Core.HEIGHT, t) };
  }
  aHandle = board.handle("A", state.P, {
    r: 11,
    step: 1,
    shift: 5,
    cls: "geom-handle point-handle",
    layer: layers.handles,
    label: "Point A. Drag it along the parabola, or focus it and use the arrow keys (Shift for bigger steps).",
    describe: (p) => "slider position " + Math.round(p.x - Core.WIDTH / 2) + ".",
    clamp: snap,
    onMove: (p) => apply({ type: "point", name: "A", point: p }),
  });
  aHandle.node.addEventListener("keydown", () => { keyMove = true; }, true);

  function draw() {
    const g = Core.compute(state);
    curve.setAttribute("points", g.curve.map((p) => p.x + "," + p.y).join(" "));

    axisV.set({ x: g.origin.x, y: 0 }, { x: g.origin.x, y: Core.HEIGHT }).show(g.show.axes);
    axisH.set({ x: 0, y: g.origin.y }, { x: Core.WIDTH, y: g.origin.y }).show(g.show.axes);
    directrix.set({ x: 0, y: g.directrixY }, { x: Core.WIDTH, y: g.directrixY }).show(g.show.directrix);

    triAF.set(g.focus, g.P).show(g.show.statement);
    triAAp.set(g.P, g.AP).show(g.show.statement);
    triFAp.set(g.focus, g.AP).show(g.show.statement);
    const arcs = state.t !== 0 && Number.isFinite(g.angleDeg);
    arcAp.set(g.P, g.AP, g.T, 20).show(g.show.statement && arcs);
    arcF.set(g.P, g.focus, g.T, 30).show(g.show.statement && arcs);

    tangent.set(g.P, g.PT).show(g.show.tangent);
    focusDot.set(g.focus, g.focusRadius).show(g.show.focus);
    tDot.set(g.T).show(g.show.statement);
    apDot.set(g.AP).show(g.show.statement);

    labels.A.set(g.P).show(g.show.names);
    labels.F.set(g.focus).show(g.show.names && g.show.focus);
    labels.T.set(g.T).show(g.show.names && g.show.statement && g.show.tangent);
    labels.AP.set(g.AP).show(g.show.names && g.show.statement && g.show.directrix);
    aHandle.set(g.P);
  }

  /** What is on screen, spoken on the shared live status line. */
  function statusText() {
    const g = Core.compute(state);
    const angle = Number.isFinite(g.angleDeg) ? Math.round(g.angleDeg) + "°" : "right angles";
    const shown = Core.TOGGLES.filter((n) => state[n]);
    const extra = shown.length ? " Showing: " + shown.join(", ") + "." : "";
    return "A is at position " + state.t + ": its distances to the focus and the directrix match, " +
      "and the tangent makes equal angles (" + angle + " each)." + extra;
  }

  /** Redraw, speak, and save the position for the player's record and tutor. */
  function render(note) {
    draw();
    slider.value = String(state.t);
    sliderOut.textContent = String(state.t);
    for (const name of Core.TOGGLES) switches[name].checked = !!state[name];
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That move is outside the slider's range, from -250 to 260.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  slider.addEventListener("input", () => apply({ type: "slider", t: Number(slider.value) }));
  for (const name of Core.TOGGLES) {
    switches[name].addEventListener("change", () =>
      apply({ type: "toggle", name, value: switches[name].checked },
        "Show " + name + " turned " + (switches[name].checked ? "on" : "off") + "."));
  }
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "A is back at position 50. Your Show choices stayed as they were."));

  // SVG classes use the site's colour tokens, so a theme flip needs no new
  // colours; redrawing also keeps the saved position in sync.
  board.onTheme(() => draw());
  render();
})();
