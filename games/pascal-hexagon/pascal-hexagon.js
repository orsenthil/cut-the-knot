"use strict";

/*
 * The page for Pascal's mystic hexagon. The construction lives in
 * pascal-hexagon-core.js; this script only draws it and takes input.
 *
 * Six focusable handles slide around a fixed circle. The six sides are joined
 * in the applet's P order (A B C D E F to start, shuffled by Permute), and the
 * three Pascal crossings J = AB∩DE, K = EF∩BC and L = CD∩FA are redrawn from
 * that order. The two checkboxes reproduce the applet's "The line of
 * colinearity" (the blue Pascal line) and "Extend lines" (whole lines instead
 * of segments). There is no win or loss: the first change counts as explored.
 */

(function () {
  const Core = PascalHexagonCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    circle: board.layer("circle"),
    sides: board.layer("sides"),
    pascal: board.layer("pascal"),
    crossings: board.layer("crossings"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line and the record's "done" mark, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const conic = board.circle(state.circle.center, state.circle.radius, "conic-circle", layers.circle);
  const sideSegments = Core.SIDES.map(() =>
    board.segment(state.points.A, state.points.B, "side-segment", layers.sides));
  const sideLines = Core.SIDES.map(() =>
    board.line(state.points.A, state.points.B, "side-line", layers.sides));
  const pascalLine = board.line(state.points.A, state.points.B, "pascal-line", layers.pascal);
  const crossDots = ["J", "K", "L"].map(() =>
    board.point(state.points.A, "cross-dot", 6, layers.crossings));

  const pointLabels = {};
  for (const name of Core.NAMES) {
    pointLabels[name] = board.label(state.points[name], name, "point-label", 7, -8, layers.labels);
  }
  const crossLabels = {};
  const crossOffsets = { J: [9, -9], K: [-19, -10], L: [9, 18] };
  for (const name of ["J", "K", "L"]) {
    const [dx, dy] = crossOffsets[name];
    crossLabels[name] = board.label(state.points.A, name, "cross-label", dx, dy, layers.labels);
  }

  const handles = {};
  for (const name of Core.NAMES) {
    handles[name] = board.handle(name, state.points[name], {
      r: 12,
      step: 3,
      shift: 5,
      cls: "geom-handle point-handle",
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys to slide it around the circle.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  function visible(p) {
    return Core.finite(p) && p.x >= -10 && p.x <= Core.WIDTH + 10 &&
      p.y >= -10 && p.y <= Core.HEIGHT + 10;
  }

  /** Redraw the whole picture from the position; never rebuild a handle. */
  function draw() {
    const g = Core.compute(state);
    conic.set(state.circle.center, state.circle.radius);
    g.sides.forEach((side, i) => {
      sideSegments[i].set(side.a, side.b).show(!state.extend);
      sideLines[i].set(side.a, side.b).show(state.extend);
    });
    pascalLine.set(g.line.a, g.line.b).show(state.addons && !g.line.nan && visible(g.line.a) && visible(g.line.b));
    ["J", "K", "L"].forEach((name, i) => {
      const p = g.crossings[name];
      crossDots[i].set(p).show(visible(p));
      const [dx, dy] = crossOffsets[name];
      crossLabels[name].set(p, name, dx, dy).show(visible(p));
    });
    for (const name of Core.NAMES) {
      handles[name].set(state.points[name]);
      pointLabels[name].set(state.points[name]);
    }
  }

  function statusText() {
    const g = Core.compute(state);
    if (!Core.finite(g.crossings.J) || !Core.finite(g.crossings.K) || !Core.finite(g.crossings.L)) {
      return "Two opposite sides are parallel here, so their crossing runs off the board. Drag a point or press Permute to bring it back.";
    }
    if (state.addons) {
      return "The blue line runs through J, K and L: Pascal's line for the order " + state.order.join("-") + ".";
    }
    return "J, K and L lie on one straight line. Tick \"The line of colinearity\" to see it, or press Permute to try a new hexagon order.";
  }

  /** Redraw, speak what is on screen and save the position for the record. */
  function render(note) {
    draw();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture where it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That point cannot leave the circle. Try a spot a little away from the centre.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  const addonsCb = document.getElementById("addonsCb");
  const extendCb = document.getElementById("extendCb");
  addonsCb.addEventListener("change", () => apply({
    type: "option", name: "addons", value: addonsCb.checked,
  }, addonsCb.checked
    ? "Here is the line of colinearity: it passes through all three crossings."
    : "The line of colinearity is hidden again; the crossings still line up."));
  extendCb.addEventListener("change", () => apply({
    type: "option", name: "extend", value: extendCb.checked,
  }, extendCb.checked
    ? "The six sides now run right across the board."
    : "The six sides are back to short segments between their points."));
  document.getElementById("permuteBtn").addEventListener("click", () =>
    apply({ type: "permute" },
      "A shuffled hexagon order: the same six points joined in a new sequence. J, K and L still line up."));
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" },
      "Back to the order A-B-C-D-E-F. Your dragged points have stayed where you left them."));

  // The SVG classes read site tokens, so a theme flip needs no fresh colours;
  // redrawing anyway keeps the saved position and focus in sync.
  board.onTheme(() => draw());
  render();
})();
