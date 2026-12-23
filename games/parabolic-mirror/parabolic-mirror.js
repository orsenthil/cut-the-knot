"use strict";

/*
 * The page for Parabolic Mirror: drawing and input only; the geometry is in
 * parabolic-mirror-core.js. The dish is drawn where the Java applet drew it,
 * with its ray slider at 0..60. Two focusable handles let a player move the
 * light source along the axis and the marked point along the dish; a thick
 * green ray shows what the law of reflection actually does there. Nothing is
 * won or lost — the picture counts as explored after the first change.
 */

(function () {
  const Core = ParabolicMirrorCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");
  const slider = document.getElementById("raysRange");
  const rayCount = document.getElementById("rayCount");

  const layers = {
    axis: board.layer("axis"),
    incident: board.layer("incident"),
    mirror: board.layer("mirror"),
    outgoing: board.layer("outgoing"),
    analysis: board.layer("analysis"),
    marks: board.layer("marks"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** The status line, and the "done" marker for the player's record. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  // Static objects are created once and updated in place, so keyboard focus
  // on a handle survives every redraw.
  const axis = board.line({ x: state.W / 2, y: 0 }, { x: state.W / 2, y: state.H }, "axis-line", layers.axis);
  const mirror = board.el("path", null, "mirror-curve", layers.mirror);
  const focusRing = board.circle(Core.focus(state), 7, "focus-ring", layers.marks);
  const focusDot = board.point(Core.focus(state), "focus-dot", 2.5, layers.marks);
  const focusLabel = board.label(Core.focus(state), "focus", "focus-label", 10, -10, layers.labels);
  const rimLabel = board.label({ x: state.W / 2, y: 50 }, "dish rim", "rim-label", -18, -8, layers.labels);

  const MAX_IN = 2 * (Core.N_MAX - 1);
  const incidentLines = [];
  const outgoingLines = [];
  for (let i = 0; i < MAX_IN; i++) {
    incidentLines.push(board.line(state.source, state.source, "ray-in", layers.incident));
    outgoingLines.push(board.line(state.source, state.source, "ray-out", layers.outgoing));
  }
  const centreLine = board.line(state.source, state.source, "ray-out", layers.outgoing);
  const hitIn = board.line(state.source, state.source, "ray-hit-in", layers.analysis);
  const hitOut = board.line(state.source, state.source, "ray-hit-out", layers.analysis);

  const sourceHandle = board.handle("F", state.source, {
    r: 12,
    step: 5,
    shift: 5,
    cls: "geom-handle source-handle",
    layer: layers.handles,
    label: "Light source. Drag it up or down the axis, or focus it and use the arrow keys; Shift moves further",
    describe: (p) => "Board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
    clamp: (q) => Core.clampSource(state, q),
    onMove: (p) => apply({ type: "source", point: p }),
  });
  const hitHandle = board.handle("T", Core.hitPoint(state), {
    r: 10,
    step: 4,
    shift: 5,
    cls: "geom-handle hit-handle",
    layer: layers.handles,
    label: "Point on the mirror. Drag it along the curve, or focus it and use the arrow keys; Shift moves further",
    describe: (p) => "Sideways offset " + Math.round(p.x - state.W / 2) + ".",
    clamp: (q) => Core.hitPoint({ ...state, t: Core.clampOffset(state, q.x - state.W / 2) }),
    onMove: (p) => apply({ type: "hit", t: p.x - state.W / 2 }),
  });

  /** Where the green reflected ray reaches the top of the board. */
  function reflectionEnd(p, r) {
    if (r.y > 1e-9) {
      const k = p.y / r.y;
      return { x: p.x + r.x * k, y: 0 };
    }
    const len = Math.hypot(r.x, r.y) || 1;
    return { x: p.x + (r.x / len) * 90, y: p.y - (r.y / len) * 90 };
  }

  function draw() {
    const curve = Core.curve(state);
    mirror.setAttribute("d", "M " + curve.map((p) => p.x + " " + p.y).join(" L "));
    axis.set({ x: state.W / 2, y: 0 }, { x: state.W / 2, y: state.H });

    const f = Core.focus(state);
    focusRing.set(f, 7);
    focusDot.set(f, 2.5);
    focusLabel.set(f);
    rimLabel.set({ x: state.W / 2, y: Core.yAt(state, Core.halfWidth(state)) });

    // AWT clipped lines at the canvas edge; board.line does the same with the
    // SVG viewBox, so rays whose far end is off the dish are still drawn in.
    const g = Core.rays(state);
    incidentLines.forEach((shape, i) => {
      const ray = g.incident[i];
      if (ray) shape.set(ray.from, ray.to).show(true);
      else shape.show(false);
    });
    outgoingLines.forEach((shape, i) => {
      const ray = g.outgoing[i + 1];
      if (ray) shape.set(ray.from, ray.to).show(true);
      else shape.show(false);
    });
    if (g.central) centreLine.set(g.central.from, g.central.to).show(true);
    else centreLine.show(false);

    const hit = Core.hitPoint(state);
    const r = Core.reflection(state, state.t);
    hitIn.set(state.source, hit);
    hitOut.set(hit, reflectionEnd(hit, r));
    sourceHandle.set(state.source);
    hitHandle.set(hit);
  }

  function statusText() {
    const f = Core.focus(state);
    const old = Core.originalSource(state);
    const deg = (Core.offAxis(state, state.t) * 180) / Math.PI;
    let head;
    if (Core.atFocus(state)) {
      head = "The source is at the focus: rays from it leave the mirror straight up, parallel to the axis.";
    } else if (Math.abs(state.source.y - old.y) < 0.5 && state.source.x === old.x) {
      head = "The source is on the old applet's red dot, 150 units above the focus; the green ray is not parallel.";
    } else {
      const dy = Math.round(f.y - state.source.y);
      head = "The source is " + Math.abs(dy) + " units " + (dy > 0 ? "above" : "below") +
        " the focus; the green ray leaves " + deg.toFixed(0) + "° off straight up.";
    }
    const tail = state.N === 0
      ? " No rays are drawn at 0."
      : " " + state.N + (state.N === 1 ? " ray setting" : " ray settings") + " drawn.";
    return head + tail;
  }

  /** Redraw, speak what is on screen and save the position for the record. */
  function render(note) {
    draw();
    slider.value = String(state.N);
    rayCount.textContent = String(state.N);
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That setting is not available on this board.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  slider.addEventListener("input", () => apply({ type: "rays", N: Number(slider.value) }));
  document.getElementById("focusBtn").addEventListener("click", () =>
    apply({ type: "focus" }, "Source moved to the focus: the green ray now goes straight up, and so do all the others."));
  document.getElementById("originalBtn").addEventListener("click", () =>
    apply({ type: "original" }, "The source is on the old applet's red dot, 150 units above the focus; the green ray is not parallel."));
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Fresh picture: 5 ray settings, the source at the focus and the marked point back at offset 120."));

  board.onTheme(() => draw());
  render();
})();
