"use strict";

/*
 * The page for Radical Center: drawing and input only. All the geometry is in
 * radical-center-core.js. The six handles are focusable Geom dots; O1, O2,
 * S1 and S2 keep their y and P keeps its x, as in the applet's Fix(2)/Fix(1).
 * Shapes are created once and updated in place, so keyboard focus survives a
 * redraw. The extra toggle is the applet's "Show names" checkbox.
 */

(function () {
  const Core = RadicalCenterCore;
  const Geom = window.Geom;
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("newBtn");
  const namesBtn = document.getElementById("namesBtn");
  const board = Geom.board(document.getElementById("board"));

  const tangentLayer = board.layer("tangent");
  const circleLayer = board.layer("circles");
  const secantLayer = board.layer("secants");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const tangent = board.line({ x: 250, y: 0 }, { x: 250, y: 450 }, "tangent", tangentLayer);
  const given = [0, 1].map(() => board.circle({ x: 0, y: 0 }, 1, "circle-given", circleLayer));
  const derived = board.circle({ x: 0, y: 0 }, 1, "circle-derived", circleLayer);
  const secants = [0, 1].map(() => board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "secant", secantLayer));
  const crossNames = ["A1", "B1", "A2", "B2"];
  const crossDots = crossNames.map(() => board.point({ x: 0, y: 0 }, "cross-dot", 4, markLayer));
  const handleLabels = {
    T: "T", O1: "O1", O2: "O2", P: "P", S1: "S1", S2: "S2",
  };
  const labels = Core.NAMES.map((name) =>
    board.label({ x: 0, y: 0 }, handleLabels[name], "point-label", 10, -9, labelLayer));
  const crossLabels = crossNames.map((name) =>
    board.label({ x: 0, y: 0 }, name, "point-label cross-label", 8, -9, labelLayer));

  let state = Core.start({});
  let shown = Core.compute(state);
  let explored = false;

  /**
   * A picture has no win or loss: `say` only writes to the live status line.
   * The first interaction adds .done, which is how the player's record learns
   * that this illustration has been explored.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function finite(p) {
    return !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  }

  function place(shape, p, visible) {
    shape.show(!!visible && finite(p));
    if (finite(p)) shape.set(p);
  }

  const handles = Core.NAMES.map((name) => board.handle(name, state.points[name], {
    r: 10, step: 5, shift: 5, layer: handleLayer,
    label: "Point " + name + ". Drag it, or focus it and use the arrow keys; hold Shift for bigger steps",
    describe: (p) => "at " + Math.round(p.x) + ", " + Math.round(p.y),
    onMove: (point) => {
      explored = true;
      state = Core.movePoint(state, name, point);
      render();
    },
  }));

  function render() {
    shown = Core.compute(state);
    const p = state.points;
    const c = shown.circle1, d = shown.circle2, third = shown.circle3;

    tangent.set({ x: shown.tangent.x, y: 0 }, { x: shown.tangent.x, y: state.height });
    given[0].set(c.center, c.radius);
    given[1].set(d.center, d.radius);
    given.forEach((shape) => shape.show(true));

    secants[0].set(p.P, p.S1);
    secants[1].set(p.P, p.S2);
    secants.forEach((shape) => shape.show(true));

    const ok = shown.drawn && !!third && finite(third.center) && Number.isFinite(third.radius);
    derived.show(ok);
    if (ok) derived.set(third.center, third.radius);

    Core.NAMES.forEach((name, i) => {
      handles[i].set(p[name]);
      place(labels[i], p[name], state.showNames);
    });
    crossNames.forEach((name, i) => {
      const point = shown.points && shown.points[name];
      const visible = shown.drawn && finite(point);
      place(crossDots[i], point, visible);
      place(crossLabels[i], point, visible && state.showNames);
    });

    let message;
    if (!shown.drawn) {
      message = "A line misses its circle, so no third circle can be drawn. " +
        "Drag S1 or S2 until both lines cross the circles.";
    } else if (!ok) {
      message = "The crossing points are too close together to fix one circle. " +
        "Move P, S1 or S2 a little.";
    } else {
      const cyc = Core.cyclicError(shown);
      const spread = Core.radicalSpread(state, shown) / Math.max(1, c.radius ** 2, d.radius ** 2);
      message = cyc < 1e-7 && spread < 1e-7
        ? "The four crossing points lie on one circle, and P has the same power in all three circles."
        : "The circles and lines moved; the drawing is nearly degenerate. Move a point to separate them.";
    }
    say(message, explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(Core.position(state, shown));
  }

  function press(button, on) {
    button.setAttribute("aria-pressed", String(on));
    render();
  }

  resetBtn.addEventListener("click", () => {
    explored = true;
    state = Core.reset(state);
    render();
  });
  namesBtn.addEventListener("click", () => {
    explored = true;
    state = Core.setShowNames(state, !state.showNames);
    press(namesBtn, state.showNames);
  });

  board.onTheme(() => render());
  render();
})();
