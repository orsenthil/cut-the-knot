"use strict";

/*
 * The page for Conway Circle: drawing and input only; the mathematics is
 * in conway-circle-core.js. An SVG holds a draggable triangle. Each side
 * is extended past both corners by the opposite side plus the extra
 * length x, giving six points on one circle. A red dot on a rail at the
 * bottom sets x (the applet's movable L, with its zero mark O); corners
 * A, B and C can be dragged anywhere, and “Show hint” adds the angle
 * bisectors and the incenter, where the circle is centred.
 */

(function () {
  const Core = ConwayCircleCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const zeroBtn = document.getElementById("zeroBtn");
  const hintBox = document.getElementById("hintBox");

  const view = board.viewBox;
  const inside = (p) => ({
    x: Geom.clamp(p.x, view.x + 6, view.x + view.width - 6),
    y: Geom.clamp(p.y, view.y + 6, view.y + view.height - 6),
  });
  const fmt = (v) => (Number.isFinite(v) ? Math.round(v * 10) / 10 : "—");

  let state = Core.start();

  const shapes = board.layer("shapes");
  const marks = board.layer("marks");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  /* The objects are made once and only their geometry changes on a redraw. */
  const sides = [
    board.segment(state.A, state.B, "tri-side", shapes),
    board.segment(state.B, state.C, "tri-side", shapes),
    board.segment(state.C, state.A, "tri-side", shapes),
  ];
  const circle = board.circle(state.A, 1, "conway-circle", shapes);
  const extensions = [
    board.segment(state.A, state.A, "ext-line", shapes),
    board.segment(state.A, state.A, "ext-line", shapes),
    board.segment(state.B, state.B, "ext-line", shapes),
    board.segment(state.B, state.B, "ext-line", shapes),
    board.segment(state.C, state.C, "ext-line", shapes),
    board.segment(state.C, state.C, "ext-line", shapes),
  ];
  const extDots = Core.measurements(state).names.map(() =>
    board.point(state.A, "ext-dot", 4.5, marks));
  const bisectors = [
    board.segment(state.A, state.A, "bisector", marks),
    board.segment(state.B, state.B, "bisector", marks),
    board.segment(state.C, state.C, "bisector", marks),
  ];
  const centerLines = [
    board.segment(state.A, state.A, "center-line", marks),
    board.segment(state.A, state.A, "center-line", marks),
  ];
  const footDots = [
    board.point(state.A, "foot-dot", 3.5, marks),
    board.point(state.B, "foot-dot", 3.5, marks),
    board.point(state.C, "foot-dot", 3.5, marks),
  ];
  const incenterDot = board.point(state.A, "incenter-dot", 5, marks);
  const incenterLabel = board.label(state.A, "I", "glabel center-label", 10, -8, marks);
  const cornerLabels = [
    board.label(state.A, "A", "glabel", -26, 2, marks),
    board.label(state.B, "B", "glabel", 10, 4, marks),
    board.label(state.C, "C", "glabel", 10, 4, marks),
  ];
  const sliderRail = board.segment(Core.SLIDER_ZERO, Core.sliderPoint(state), "slider-line", marks);
  const zeroDot = board.point(Core.SLIDER_ZERO, "zero-dot", 4, marks);
  const zeroLabel = board.label(Core.SLIDER_ZERO, "0", "glabel small-label", -4, 20, labelsLayer);
  const sliderLabel = board.label(Core.sliderPoint(state), "x", "glabel small-label", 10, 20, labelsLayer);
  const railText = board.label(
    { x: view.x + 10, y: Core.SLIDER_ZERO.y - 10 },
    "extra length", "glabel small-label", 0, 0, labelsLayer);

  /**
   * Shows the status line. `kind` is "done" at the two special slider
   * positions (x = 0, and x = -s on the incircle), or nothing while the
   * player is exploring; the shared record reads the class.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const m = Core.measurements(state);
    const A = state.A, B = state.B, Cc = state.C;
    const pts = m.points;

    sides[0].set(A, B);
    sides[1].set(B, Cc);
    sides[2].set(Cc, A);

    const at = [A, A, B, B, Cc, Cc];
    m.names.forEach((name, i) => {
      extensions[i].set(at[i], pts[name]);
      extDots[i].set(pts[name]);
    });

    circle.show(Boolean(m.circle));
    if (m.circle) circle.set(m.circle.center, m.circle.radius);

    const hint = Boolean(state.showHint && m.incenter && m.feet.A);
    const feet = [m.feet.A, m.feet.B, m.feet.C];
    const corners = [A, B, Cc];
    for (let i = 0; i < 3; i++) {
      bisectors[i].show(hint);
      footDots[i].show(hint);
      if (hint) {
        bisectors[i].set(corners[i], feet[i]);
        footDots[i].set(feet[i]);
      }
    }
    centerLines[0].show(hint);
    centerLines[1].show(hint);
    incenterDot.show(hint);
    incenterLabel.show(hint);
    if (hint) {
      centerLines[0].set(m.incenter, pts.AB);
      centerLines[1].set(m.incenter, pts.AC);
      incenterDot.set(m.incenter);
      incenterLabel.set(m.incenter);
    }

    cornerLabels[0].set(A);
    cornerLabels[1].set(B);
    cornerLabels[2].set(Cc);

    const lp = Core.sliderPoint(state);
    sliderRail.set(Core.SLIDER_ZERO, lp);
    zeroLabel.set(Core.SLIDER_ZERO);
    sliderLabel.set(lp);

    if (m.degenerate) {
      say("Move the corners apart so they make a triangle.", null);
    } else if (Math.abs(state.x + m.semiperimeter) <= 0.5) {
      say("All six points lie on the incircle itself — the extra length is minus the semiperimeter.", "done");
    } else if (state.x === 0) {
      say("At extra length 0, each side is extended by exactly the opposite side, and all six points lie on one circle.", "done");
    } else {
      say(`Extra length x = ${state.x}. All six dots lie on the circle, radius ${fmt(m.radius)}, centred at the incenter.`, null);
    }
    if (window.Track) window.Track.state(state);
  }

  function moveVertex(name, p) {
    state = Core.withPoint(state, name, inside(p));
    render();
  }

  const clampVertex = (p) => inside(p);
  const clampSlider = (p) => ({
    x: Geom.clamp(p.x, Core.SLIDER_ZERO.x + Core.X_MIN, Core.SLIDER_ZERO.x + Core.X_MAX),
    y: Core.SLIDER_ZERO.y,
  });

  const vertexLabel = (name) =>
    `Corner ${name}. Drag it, or focus it and use the arrow keys to move it.`;

  const hA = board.handle("A", state.A, {
    r: 9, step: 3, shift: 12, layer: handlesLayer, clamp: clampVertex,
    label: vertexLabel("A"),
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p) => moveVertex("A", p),
  });
  const hB = board.handle("B", state.B, {
    r: 9, step: 3, shift: 12, layer: handlesLayer, clamp: clampVertex,
    label: vertexLabel("B"),
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p) => moveVertex("B", p),
  });
  const hC = board.handle("C", state.C, {
    r: 9, step: 3, shift: 12, layer: handlesLayer, clamp: clampVertex,
    label: vertexLabel("C"),
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p) => moveVertex("C", p),
  });

  const hSlider = board.handle("x", Core.sliderPoint(state), {
    r: 9, step: 1, shift: 10, cls: "geom-handle slider-handle", layer: handlesLayer,
    clamp: clampSlider,
    label: "Extra length x. Drag it along the rail to 0, or focus it and use the left and right arrow keys.",
    describe: (p) => `extra length ${Math.round(p.x - Core.SLIDER_ZERO.x)}`,
    onMove: (p) => {
      state = Core.withOffset(state, p.x - Core.SLIDER_ZERO.x);
      hSlider.set(Core.sliderPoint(state));
      render();
    },
  });

  function newTriangle() {
    state = Core.start({ random: true, x: state.x, showHint: state.showHint });
    hA.set(state.A);
    hB.set(state.B);
    hC.set(state.C);
    hSlider.set(Core.sliderPoint(state));
    render();
    hA.node.focus();
  }

  function setZero() {
    state = Core.withOffset(state, 0);
    hSlider.set(Core.sliderPoint(state));
    render();
  }

  newBtn.addEventListener("click", newTriangle);
  zeroBtn.addEventListener("click", setZero);
  hintBox.addEventListener("change", () => {
    state = Core.withHint(state, hintBox.checked);
    render();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "r" || e.key === "R") newTriangle();
    if (e.key === "0") setZero();
  });

  board.onTheme(render);
  render();
})();
