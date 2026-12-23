"use strict";

/*
 * The page for Reflection In Pedal: drawing and input only; the construction
 * is in reflection-in-pedal-core.js. Four focusable dots A, B, C and P sit on
 * an SVG board. The three equal circles, the pedal feet and the reflected
 * points are redrawn from the core on every move. The four buttons are the
 * applet's checkboxes; Reset is an addition that restores its opening picture.
 * There is no win or loss: the picture counts as explored after the first move.
 */

(function () {
  const Core = ReflectionInPedalCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    circles: board.layer("circles"),
    lines: board.layer("lines"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line and the "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const circumCircle = board.circle(state.A, 1, "circum-circle", layers.circles);
  const circleP = board.circle(state.A, 1, "circle-p", layers.circles);
  const circles = {
    A: board.circle(state.A, 1, "equal-circle circle-a", layers.circles),
    B: board.circle(state.A, 1, "equal-circle circle-b", layers.circles),
    C: board.circle(state.A, 1, "equal-circle circle-c", layers.circles),
  };

  const triangleLines = [
    board.segment(state.A, state.B, "tri-side", layers.lines),
    board.segment(state.B, state.C, "tri-side", layers.lines),
    board.segment(state.C, state.A, "tri-side", layers.lines),
  ];
  const pedalLines = ["Pa", "Pb", "Pc"].map((name) =>
    board.segment(state.P, state[name] || state.A, "pedal-line", layers.lines));

  // The rectangle construction, drawn only with the "rectangles" button.
  const rectangleEdges = [
    ["P", "X"], ["Pa", "Ap"], ["P", "Y"], ["Pb", "Bp"], ["P", "Z"], ["Pc", "Cp"],
    ["Ap", "X"], ["Bp", "Y"], ["Cp", "Z"],
    ["A", "Ba"], ["A", "Ca"], ["B", "Ab"], ["B", "Cb"], ["C", "Ac"], ["C", "Bc"],
  ];
  const rectLines = rectangleEdges.map(([a, b]) =>
    board.segment(state[a] || state.P, state[b] || state.P, "rect-edge", layers.lines));
  const midpointGuides = [
    ["A", "P"], ["B", "P"], ["C", "P"], ["O", "Ma"], ["O", "Mb"], ["O", "Mc"],
  ];
  const midLines = midpointGuides.map(() => board.line(state.A, state.B, "mid-guide", layers.lines));

  const dotNames = ["Pa", "Pb", "Pc", "Ab", "Ac", "Ba", "Bc", "Ca", "Cb",
    "O", "X", "Y", "Z", "Ap", "Bp", "Cp", "Am", "Bm", "Cm", "Ma", "Mb", "Mc"];
  const labelOffsets = {
    A: [-15, -10], B: [-15, -10], C: [7, -10], P: [9, -11],
    Pa: [7, -8], Pb: [7, -11], Pc: [-25, 15],
    Ab: [-23, -9], Ac: [-23, -9], Ba: [7, -9], Bc: [7, -9], Ca: [7, -9], Cb: [7, -9],
    O: [7, -9], X: [7, -9], Y: [-17, -9], Z: [7, -9],
    Ap: [7, -9], Bp: [7, -9], Cp: [7, -9],
    Am: [5, 17], Bm: [5, 17], Cm: [5, 17],
    Ma: [5, 17], Mb: [-20, 17], Mc: [5, -15],
  };
  const dots = {};
  const labels = {};
  for (const name of dotNames) {
    dots[name] = board.point(state.P, name === "O" ? "dot-center" : "dot-extra", 4, layers.dots);
    labels[name] = board.label(state.P, name, "point-label",
      (labelOffsets[name] || [7, -9])[0], (labelOffsets[name] || [7, -9])[1], layers.labels);
  }
  for (const name of Core.HANDLES) {
    labels[name] = board.label(state[name], name, "point-label",
      labelOffsets[name][0], labelOffsets[name][1], layers.labels);
  }

  const clampBoard = (p) => ({
    x: Math.min(Core.WIDTH - Core.PAD, Math.max(Core.PAD, p.x)),
    y: Math.min(Core.HEIGHT - Core.PAD, Math.max(Core.PAD, p.y)),
  });
  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 11,
      step: 3,
      shift: 5,
      layer: layers.handles,
      cls: "geom-handle drag-handle",
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys, to move it.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: clampBoard,
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  function drawCircle(shape, circle, show) {
    if (!show || !circle || !Core.finite(circle.center) ||
        !Number.isFinite(circle.radius) || circle.radius > 4000) {
      shape.show(false);
      return;
    }
    shape.set(circle.center, circle.radius).show(true);
  }

  function pointFor(g, name) {
    return name === "O" ? g.O : g[name];
  }

  // The applet names every auxiliary dot; on a phone that piles letters on
  // top of each other. Keep the names that explain the construction, and
  // leave the other dots visible without their letters.
  const namedDots = ["Pa", "Pb", "Pc", "O", "X", "Y", "Z"];
  const onBoard = (p) => !!p && Core.finite(p) &&
    p.x >= 8 && p.x <= Core.WIDTH - 8 && p.y >= 8 && p.y <= Core.HEIGHT - 8;
  function labelWanted(name) {
    if (!namedDots.includes(name)) return false;
    if (name === "O") return state.showMidpoints || state.showRectangles || state.showCircumcircles;
    return ["X", "Y", "Z"].includes(name) ? state.showRectangles : true;
  }

  /** Repaint from the position, leaving the handle nodes (and focus) in place. */
  function draw() {
    const g = Core.geometry(state);
    drawCircle(circumCircle, g.circle, state.showCircumcircles);
    drawCircle(circleP, g.circleP, state.showMidpoints || state.showRectangles);
    for (const key of ["A", "B", "C"]) drawCircle(circles[key], g["Circle" + key], true);

    triangleLines[0].set(g.A, g.B);
    triangleLines[1].set(g.B, g.C);
    triangleLines[2].set(g.C, g.A);
    ["Pa", "Pb", "Pc"].forEach((name, i) => pedalLines[i].set(g.P, g[name]));

    rectangleEdges.forEach(([a, b], i) => {
      const p = pointFor(g, a), q = pointFor(g, b);
      const show = state.showRectangles && Core.finite(p) && Core.finite(q);
      if (show) rectLines[i].set(p, q);
      rectLines[i].show(show);
    });
    midpointGuides.forEach(([a, b], i) => {
      const show = state.showMidpoints && Core.finite(pointFor(g, a)) && Core.finite(pointFor(g, b));
      if (show) midLines[i].set(pointFor(g, a), pointFor(g, b));
      midLines[i].show(show);
    });

    for (const name of dotNames) {
      const p = pointFor(g, name);
      const show = !!p && Core.finite(p) &&
        ((name === "O") ? state.showMidpoints || state.showRectangles || state.showCircumcircles
          : ["X", "Y", "Z", "Ap", "Bp", "Cp"].includes(name) ? state.showRectangles
            : ["Am", "Bm", "Cm", "Ma", "Mb", "Mc"].includes(name) ? state.showMidpoints
              : true);
      if (show) dots[name].set(p);
      dots[name].show(show);
    }
    for (const name of Core.HANDLES) labels[name].set(g[name]).show(state.showNames);
    for (const name of dotNames) {
      const p = pointFor(g, name);
      const show = state.showNames && labelWanted(name) && onBoard(p);
      if (show) labels[name].set(p);
      labels[name].show(show);
    }
    for (const name of Core.HANDLES) handles[name].set(g[name]);

    const buttons = {
      namesBtn: state.showNames,
      midpointsBtn: state.showMidpoints,
      circumcircleBtn: state.showCircumcircles,
      rectanglesBtn: state.showRectangles,
    };
    for (const [id, pressed] of Object.entries(buttons)) {
      document.getElementById(id).setAttribute("aria-pressed", String(pressed));
    }
    return g;
  }

  function statusText(g) {
    if (!Core.finite(g.circle.center)) {
      return "A, B and C are in a line, so their circumcircle has no centre. Move one of them.";
    }
    const hidden = ["A", "B", "C"].filter((key) => !g.made[key]);
    const base = "The three coloured circles all have radius " + g.OP.toFixed(1) +
      ", the distance from O to P.";
    return hidden.length
      ? base + " Circle " + hidden.join(" and ") + " is hidden while two of its points coincide."
      : base + " Drag a dot to keep the three radii equal.";
  }

  /** Redraw, speak what is shown and save the position for the record. */
  function render(note) {
    const g = draw();
    say(note ? note + " " + statusText(g) : statusText(g), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply a core move; a refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That point cannot be moved there.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  const toggleButtons = {
    namesBtn: "names",
    midpointsBtn: "midpoints",
    circumcircleBtn: "circumcircle",
    rectanglesBtn: "rectangles",
  };
  for (const [id, key] of Object.entries(toggleButtons)) {
    document.getElementById(id).addEventListener("click", () =>
      apply({ type: "toggle", key }));
  }
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the opening picture; your button choices stay."));

  // Class-styled SVG needs no colour recomputation, but redrawing keeps the
  // saved position and focus in sync after a theme flip.
  board.onTheme(() => draw());
  render();
})();
