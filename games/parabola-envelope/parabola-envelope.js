"use strict";

/*
 * The page for Parabola Envelope. All the geometry lives in
 * parabola-envelope-core.js; this file draws it and takes input.
 *
 * The opening picture is the applet's: a focus above a horizontal line,
 * eleven tangents (blue) drawn from equally spaced feet T, and no focal
 * segments (red) until the checkbox is ticked. Two focusable handles let a
 * player move the focus and a chosen foot T; the moving tangent stays
 * perpendicular to FT. There is no win or loss: the first change explores the
 * illustration and records a "done" result.
 */

(function () {
  const Core = ParabolaEnvelopeCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");
  const nRange = document.getElementById("nRange");
  const nValue = document.getElementById("nValue");
  const focalBox = document.getElementById("focalBox");
  const MAX_LINES = 2 * Core.N_MAX + 1;

  let state = Core.start();

  const layers = {
    guide: board.layer("guide"),
    curve: board.layer("curve"),
    family: board.layer("family"),
    focal: board.layer("focal"),
    current: board.layer("current"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  /** Status line and the "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  // The shared shapes are made once and only updated, so keyboard focus on a
  // handle survives every redraw.
  const axisLine = board.segment({ x: 0, y: 260 }, { x: 400, y: 260 }, "given-line", layers.guide);
  const directrix = board.segment({ x: 0, y: 310 }, { x: 400, y: 310 }, "directrix", layers.guide);
  const curvePath = board.el("path", null, "parabola", layers.curve);
  const tangents = Array.from({ length: MAX_LINES }, () =>
    board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "family-line", layers.family));
  const focalLines = Array.from({ length: MAX_LINES }, () =>
    board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "focal-line", layers.focal));
  const currentLine = board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "current-line", layers.current);
  const currentFocal = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "current-focal", layers.current);
  const touchDot = board.point({ x: 0, y: 0 }, "touch-dot", 4, layers.current);
  const labelF = board.label({ x: 0, y: 0 }, "F", "point-label", -16, -12, layers.labels);
  const labelT = board.label({ x: 0, y: 0 }, "T", "point-label", 8, -10, layers.labels);
  const labelAxis = board.label({ x: 0, y: 0 }, "given line", "axis-label", 8, -8, layers.labels);
  const labelDirectrix = board.label({ x: 0, y: 0 }, "directrix", "axis-label", 8, 14, layers.labels);

  // Geom's handles map pointer coordinates through the SVG viewBox and move
  // with the arrow keys (Shift multiplies the step); clamp keeps F on the
  // axis of symmetry and T on the given line.
  const focusHandle = board.handle("F", Core.focus(state), {
    r: 11,
    step: 3,
    shift: 5,
    cls: "geom-handle focus-handle",
    layer: layers.handles,
    label: "Focus F. Drag it up or down, or focus it and use the arrow keys to move it",
    describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
    clamp: (q) => ({ x: Core.focus(state).x, y: q.y }),
    onMove: (p) => apply({ type: "focus", point: p }),
  });
  const footHandle = board.handle("T", Core.tangent(state, state.t).foot, {
    r: 11,
    step: 5,
    shift: 5,
    cls: "geom-handle foot-handle",
    layer: layers.handles,
    label: "Foot T on the given line. Drag it sideways, or focus it and use the arrow keys to move it",
    describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
    clamp: (q) => ({ x: q.x, y: Core.axisY(state) }),
    onMove: (p) => apply({ type: "foot", point: p }),
  });

  /** The drawn parabola: y = axisY - u²/(4A), clipped by the SVG viewBox. */
  function curveD(g) {
    const limit = 2 * Math.sqrt(Math.max(1, state.A) * Math.max(1, g.axisY));
    const parts = [];
    for (let i = 0; i <= 120; i++) {
      const u = -limit + (2 * limit * i) / 120;
      const p = Core.parabolaPoint(state, u);
      parts.push((i ? "L " : "M ") + p.x.toFixed(2) + " " + p.y.toFixed(2));
    }
    return parts.join(" ");
  }

  function draw() {
    const g = Core.compute(state);
    axisLine.set({ x: 0, y: g.axisY }, { x: g.w, y: g.axisY });
    directrix.set({ x: 0, y: g.directrixY }, { x: g.w, y: g.directrixY })
      .show(g.directrixY >= 0 && g.directrixY <= g.h);
    labelDirectrix.set({ x: 12, y: g.directrixY }, undefined, 8, 14)
      .show(g.directrixY >= 0 && g.directrixY <= g.h);
    curvePath.setAttribute("d", curveD(g));

    tangents.forEach((line, i) => {
      const t = g.tangents[i];
      if (!t) { line.show(false); return; }
      line.set(t.foot, t.end).show(true);
    });
    focalLines.forEach((line, i) => {
      const f = g.focalSegments[i];
      if (!f) { line.show(false); return; }
      line.set(f.a, f.b).show(state.focal);
    });
    currentLine.set(g.current.foot, g.current.end);
    currentFocal.set(g.currentFocal.a, g.currentFocal.b);
    touchDot.set(g.current.touch);
    focusHandle.set(g.focus);
    footHandle.set(g.current.foot);
    labelF.set(g.focus);
    labelT.set(g.current.foot);
    labelAxis.set({ x: 12, y: g.axisY });
  }

  function statusText() {
    const g = Core.compute(state);
    const side = state.t > 0 ? "right" : state.t < 0 ? "left" : "directly below";
    const first = `Focus F is ${Math.round(state.A)} units above the given line; T is ${Math.round(Math.abs(state.t))} units ${side} of F.`;
    return state.focal
      ? `${first} Show focal lines: each red segment joins F to a foot T, and its blue line meets the curve once at right angles.`
      : `${first} ${state.N} blue tangents on each side trace the curve; tick Show focal lines to see why they are perpendicular to FT.`;
  }

  function updateControls() {
    nRange.value = String(state.N);
    nValue.textContent = String(state.N);
    focalBox.checked = state.focal;
  }

  /** Redraw, speak the picture and save the plain-data position for the tutor. */
  function render(note) {
    draw();
    updateControls();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That position is off the drawing board; try a smaller move.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  nRange.addEventListener("input", () =>
    apply({ type: "n", n: Number(nRange.value) },
      `Now ${nRange.value} blue tangents on each side of F.`));
  focalBox.addEventListener("change", () =>
    apply({ type: "focal", value: focalBox.checked },
      focalBox.checked
        ? "Show focal lines: the red segments go from F to each foot T; each blue line is perpendicular to its red segment."
        : "Focal lines hidden. The blue lines still touch the green curve once each."));
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the opening picture: focus 50 units up, five tangents each side, no focal lines."));

  board.onTheme(() => draw());
  render();
})();
