"use strict";

/*
 * The page for Perigal: drawing and input only. perigal-core.js computes the
 * squares, the two cuts through M and the four moved pieces; this file turns
 * that plain data into SVG. A, B and C are focusable Geom handles: A slides
 * sideways, B up and down, and C is free, so the triangle stays right-angled.
 * The three checkboxes reproduce the applet's names/colors/hint switches.
 * There is no win or loss: the picture counts as explored after one change.
 */

(function () {
  const Core = PerigalCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    fills: board.layer("fills"),
    squares: board.layer("squares"),
    cuts: board.layer("cuts"),
    hint: board.layer("hint"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();
  let note = "";

  /** Status line and "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const blank = [state.A, state.B, state.C];
  const original = Core.PIECE_CLASSES.map((cls) =>
    board.polygon(blank, "piece " + cls, layers.fills));
  const moved = Core.PIECE_CLASSES.map((cls) =>
    board.polygon(blank, "piece " + cls + " moved", layers.fills));
  const yellowSquares = [0, 1].map(() => board.polygon(blank, "color-square", layers.fills));
  const triangle = board.polygon(blank, "triangle", layers.squares);
  const squareLines = [0, 1, 2].map(() => board.polygon(blank, "square", layers.squares));
  const cutLines = [0, 1].map(() => board.segment(state.A, state.B, "cut-line", layers.cuts));
  const centreDot = board.point(state.A, "centre-dot", 4, layers.cuts);
  const hintArm = board.segment(state.A, state.B, "hint-arm", layers.hint);
  const hintMarks = Array.from({ length: 8 }, () =>
    board.segment(state.A, state.B, "hint-mark", layers.hint));

  const labelOffsets = {
    A: [-14, -12], B: [-15, -12], C: [6, -12],
    Ab: [-26, 15], Ac: [-26, -8], Ba: [6, 15], Bc: [6, 15],
    Ca: [6, -10], Cb: [6, -10], M: [7, -8],
  };
  const labels = Core.POINT_NAMES.map(() => board.label(state.A, "", "point-label", 0, 0, layers.labels));

  function limit(p) {
    return Core.clampPoint(p) || { x: Core.WIDTH / 2, y: Core.HEIGHT / 2 };
  }
  const handles = {};
  for (const name of ["A", "B", "C"]) {
    handles[name] = board.handle(name, state[name], {
      r: 12,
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

  /** Two small equal-length ticks at the midpoint of a side. */
  function tickAt(side, index) {
    if (!side || !Core.finite(side[0]) || !Core.finite(side[1])) return null;
    const mid = Core.midpoint(side[0], side[1]);
    const along = Core.sub(side[1], side[0]);
    const length = Math.hypot(along.x, along.y) || 1;
    const ux = along.x / length, uy = along.y / length;
    const nx = -uy * 5, ny = ux * 5;
    const off = index % 2 ? 4 : -4;
    const base = { x: mid.x + ux * off, y: mid.y + uy * off };
    return [{ x: base.x - nx, y: base.y - ny }, { x: base.x + nx, y: base.y + ny }];
  }

  function draw() {
    const g = Core.compute(state);
    if (!g) return;

    [g.original, g.moved].forEach((setOfPieces, which) => {
      const shapes = which ? moved : original;
      shapes.forEach((shape, i) => {
        shape.set(setOfPieces[i]).show(state.colors);
      });
    });
    yellowSquares[0].set(g.quad1).show(state.colors);
    yellowSquares[1].set(g.quad2).show(state.colors);

    triangle.set([g.A, g.B, g.C]);
    [g.squares.legA, g.squares.legB, g.squares.hyp].forEach((sq, i) => squareLines[i].set(sq));
    cutLines[0].set(g.X, g.Z);
    cutLines[1].set(g.W, g.Y);
    centreDot.set(g.M).show(Core.finite(g.M));

    hintArm.set(g.hint.segment[0], g.hint.segment[1]).show(state.hint);
    g.hint.marked.forEach((side, i) => {
      const first = tickAt(side, i * 2);
      const second = tickAt(side, i * 2 + 1);
      hintMarks[i * 2].set(first ? first[0] : state.A, first ? first[1] : state.A).show(state.hint && !!first);
      hintMarks[i * 2 + 1].set(second ? second[0] : state.A, second ? second[1] : state.A).show(state.hint && !!second);
    });

    labels.forEach((shape, i) => {
      const [p, name] = g.names[i];
      const [dx, dy] = labelOffsets[name] || [6, -8];
      shape.set(p, name, dx, dy).show(state.names && Core.finite(p));
    });
    for (const name of ["A", "B", "C"]) handles[name].set(state[name]);
  }

  function statusText() {
    const f = Core.facts(state);
    if (!f) return "That drag made the construction degenerate. Move a point apart to bring the pieces back.";
    const longer = f.b >= f.a ? "b" : "a";
    const switches = [state.names ? "names" : null, state.colors ? "colors" : null,
      state.hint ? "hint" : null].filter(Boolean).join(", ");
    return "b = " + f.b.toFixed(1) + ", a = " + f.a.toFixed(1) + ", c = " + f.c.toFixed(1) +
      ". The cuts in the square on " + longer + " make four pieces that fill the c-square." +
      (switches ? " Showing: " + switches + "." : "");
  }

  /** Redraw, speak what is on screen and save the position for the record. */
  function render(message) {
    draw();
    document.getElementById("namesBox").checked = state.names;
    document.getElementById("colorsBox").checked = state.colors;
    document.getElementById("hintBox").checked = state.hint;
    say(message || note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, message) {
    const next = Core.move(state, m);
    if (!next) return false;
    state = next;
    note = message || "";
    render();
    return true;
  }

  for (const option of Core.OPTION_NAMES) {
    const box = document.getElementById(option + "Box");
    box.addEventListener("change", () => apply({ type: "toggle", option },
      option === "names" ? (box.checked ? "Point names are on." : "Point names are off.") :
        option === "colors" ? (box.checked ? "The pieces are coloured: matching pieces have matching colours." : "Colours are off; only the outlines remain.") :
          (box.checked ? "The hint shows M, its foot, and the equal sides of the c-square." : "The hint is off.")));
  }
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the opening right triangle; the switches stay as they are."));

  // SVG classes read the site's tokens, so a theme flip needs no new colours.
  board.onTheme(() => draw());
  render();
})();
