"use strict";

/*
 * The page for Pyth AG: drawing and input only. pyth-ag-core.js computes the
 * three outward squares, the x/y/z split of the hypotenuse and the hint's
 * five circles; this file turns that plain data into SVG. A slides sideways,
 * B up and down, and C is free, so the angle at C stays right. The triangle
 * itself can also be dragged. The two switches reproduce the applet's
 * "names" and "hint" checkboxes; Reset is added here. No win or loss: the
 * picture counts as explored after the first change.
 */

(function () {
  const Core = PythAGCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    hint: board.layer("hint"),
    fills: board.layer("fills"),
    strips: board.layer("strips"),
    edges: board.layer("edges"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();
  let note = "";

  /** Status line and the "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const blank = [state.A, state.B, state.C];
  const hintCircles = Array.from({ length: 5 }, () =>
    board.circle(state.A, 1, "hint-circle", layers.hint));
  const hintLines = Array.from({ length: 3 }, () =>
    board.segment(state.A, state.B, "hint-line", layers.hint));
  const hintExtension = board.line(state.A, state.B, "hint-line", layers.hint);
  const squareFills = [0, 1, 2].map((i) =>
    board.polygon(blank, "square-fill square-fill-" + i, layers.fills));
  const triangleFill = board.polygon(blank, "triangle-fill", layers.fills);
  const rightMark = board.polygon(blank, "right-mark", layers.fills);
  const squareEdges = [0, 1, 2].map(() =>
    board.polygon(blank, "square-edge", layers.edges));
  const strips = Array.from({ length: 8 }, () =>
    board.segment(state.A, state.B, "measure-strip", layers.strips));
  const cutDots = [0, 1].map(() => board.point(state.A, "measure-dot", 3.5, layers.strips));
  const triangleEdges = board.polygon(blank, "triangle-edge", layers.edges);
  const nameLabels = ["A", "B", "C"].map(() =>
    board.label(state.A, "", "point-label", 0, 0, layers.labels));
  const splitLabels = ["x", "y", "z"].map(() =>
    board.label(state.A, "", "split-label", 0, 0, layers.labels));

  function limit(p) {
    return Core.clampPoint(p) || { x: Core.WIDTH / 2, y: Core.HEIGHT / 2 };
  }
  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 11,
      step: 4,
      shift: 4,
      cls: "geom-handle vertex-handle",
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys; Shift takes bigger steps.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => limit(name === "A"
        ? { x: q.x, y: state.C.y }
        : name === "B" ? { x: state.C.x, y: q.y } : q),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  /** A small right-angle square inside the triangle, at C. */
  function rightAngle(g) {
    const ux = Math.sign(g.A.x - g.C.x) || 1;
    const uy = Math.sign(g.B.y - g.C.y) || 1;
    const s = 13;
    return [
      { x: g.C.x + ux * s, y: g.C.y },
      { x: g.C.x + ux * s, y: g.C.y + uy * s },
      { x: g.C.x, y: g.C.y + uy * s },
    ];
  }

  /** Midpoint of a hypotenuse piece, with a small offset for its label. */
  function splitLabel(p, q, text, dx, dy) {
    return {
      point: { x: (p.x + q.x) / 2 + dx, y: (p.y + q.y) / 2 + dy },
      text,
    };
  }

  function draw() {
    const g = Core.compute(state);
    if (!g) return;

    g.circles.forEach((c, i) => hintCircles[i].set(c.center, c.r).show(state.hint));
    g.hintLines.forEach((segment, i) =>
      hintLines[i].set(segment[0], segment[1]).show(state.hint));
    hintExtension.set(g.hintExtended[0], g.hintExtended[1]).show(state.hint);

    [g.squares.hyp, g.squares.legA, g.squares.legB].forEach((sq, i) => {
      squareFills[i].set(sq);
      squareEdges[i].set(sq);
    });
    triangleFill.set(g.triangle);
    triangleEdges.set(g.triangle);
    rightMark.set(rightAngle(g));
    g.strips.forEach((segment, i) => strips[i].set(segment[0], segment[1]));
    cutDots[0].set(g.Ap);
    cutDots[1].set(g.Bp);

    const offsets = { A: [-16, -11], B: [-16, -11], C: [7, 17] };
    nameLabels.forEach((label, i) => {
      const name = Core.HANDLES[i];
      const [dx, dy] = offsets[name];
      label.set(state[name], name, dx, dy).show(state.names);
    });

    const along = Core.sub(g.B, g.A);
    const len = Math.hypot(along.x, along.y) || 1;
    const nx = -along.y / len * 17, ny = along.x / len * 17;
    const pieces = [
      splitLabel(g.A, g.Ap, "x", nx, ny),
      splitLabel(g.Ap, g.Bp, "y", nx, ny),
      splitLabel(g.Bp, g.B, "z", nx, ny),
    ];
    splitLabels.forEach((label, i) =>
      label.set(pieces[i].point, pieces[i].text, 0, 0).show(g.finiteGeometry));
    for (const name of Core.HANDLES) handles[name].set(state[name]);
  }

  function statusText() {
    const f = Core.facts(state);
    if (!f) return "This triangle has collapsed, so a length cannot be measured. Move a corner apart.";
    return "a = " + f.a.toFixed(1) + ", b = " + f.b.toFixed(1) + ", c = " + f.c.toFixed(1) +
      ". The slanted side is split into x = " + f.x.toFixed(1) + ", y = " + f.y.toFixed(1) +
      ", z = " + f.z.toFixed(1) + ". Check: a = y + z, b = x + y, c = x + y + z, and " +
      "y² = 2xz gives a² + b² = c².";
  }

  /** Redraw, speak what changed and save the position for the record. */
  function render() {
    draw();
    document.getElementById("namesBox").checked = state.names;
    document.getElementById("hintBox").checked = state.hint;
    say(note ? note + " " + statusText() : statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, message, base) {
    const next = Core.move(base || state, m);
    if (!next) return false;
    state = next;
    note = message || "";
    render();
    return true;
  }

  // The applet also lets the whole triangle be dragged by its interior.
  let drag = null;
  triangleFill.node.addEventListener("pointerdown", (e) => {
    if (!Core.compute(state)) return;
    const p = board.toLocal(e.clientX, e.clientY);
    drag = { origin: p, base: state };
    triangleFill.node.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  triangleFill.node.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const p = board.toLocal(e.clientX, e.clientY);
    apply({ type: "shape", dx: p.x - drag.origin.x, dy: p.y - drag.origin.y },
      "You moved the whole triangle.", drag.base);
  });
  const endDrag = () => { drag = null; };
  triangleFill.node.addEventListener("pointerup", endDrag);
  triangleFill.node.addEventListener("pointercancel", endDrag);

  for (const option of Core.OPTION_NAMES) {
    const box = document.getElementById(option + "Box");
    box.addEventListener("change", () => apply({ type: "toggle", option },
      option === "names"
        ? (box.checked ? "Point names are on." : "Point names are off.")
        : (box.checked ? "The hint shows the five circles and the power-of-a-point lines." : "The hint is off.")));
  }
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the opening right triangle; the switches stay as they are."));

  // SVG classes read the site's tokens, so a theme flip needs no new geometry.
  board.onTheme(() => draw());
  render();
})();
