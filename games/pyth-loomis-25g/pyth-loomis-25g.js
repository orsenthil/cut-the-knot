"use strict";

/*
 * The page for PythLoomis25G: drawing and input only. pyth-loomis-25g-core.js
 * cuts five pieces out of the two leg squares and translates them into the
 * square on the hypotenuse; this file turns that plain data into SVG. A, B
 * and C are focusable Geom handles. C rides on the circle with diameter AB;
 * dragging A or B rebuilds C with the angle at A held fixed; after a point
 * drag the core swaps A and B when the triangle changes orientation. The
 * one checkbox is the applet's "hint"; Reset is added here. There is no win
 * or loss: the picture counts as explored after the first change.
 */

(function () {
  const Core = PythLoomis25GCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    squares: board.layer("squares"),
    pieces: board.layer("pieces"),
    hint: board.layer("hint"),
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
  const squareFills = [0, 1, 2].map((i) =>
    board.polygon(blank, "square-fill square-fill-" + i, layers.squares));
  const squareEdges = [0, 1, 2].map((i) =>
    board.polygon(blank, "square-edge square-edge-" + i, layers.edges));
  const pieceFills = [0, 1, 2, 3, 4].map((i) =>
    board.polygon(blank, "piece piece-" + i, layers.pieces));
  const copyFills = [0, 1, 2, 3, 4].map((i) =>
    board.polygon(blank, "copy copy-" + i, layers.pieces));
  const hintLines = [0, 1, 2, 3, 4].map(() =>
    board.line(state.A, state.B, "hint-line", layers.hint));
  const triangleFill = board.polygon(blank, "triangle-fill", layers.pieces);
  const triangleEdge = board.polygon(blank, "triangle-edge", layers.edges);
  const rightMark = board.rightAngle(state.C, state.A, state.B, 12, "right-mark", layers.edges);
  const labelOffsets = { A: [-17, -10], B: [-17, -10], C: [8, 18] };
  const labels = ["A", "B", "C"].map((name) =>
    board.label(state.A, name, "point-label", labelOffsets[name][0],
      labelOffsets[name][1], layers.labels));

  function limit(p) {
    return Core.clampPoint(p) || { x: Core.WIDTH / 2, y: Core.HEIGHT / 2 };
  }
  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 10,
      step: 4,
      shift: 4,
      cls: "geom-handle vertex-handle",
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys; Shift takes bigger steps.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => name === "C"
        ? (Core.onCircle(limit(q), state.A, state.B, state.C) || state.C)
        : limit(q),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  function draw() {
    const g = Core.compute(state);
    if (!g) return;

    [g.squares.legA, g.squares.legB, g.squares.hyp].forEach((sq, i) => {
      squareFills[i].set(sq);
      squareEdges[i].set(sq);
    });
    g.poly.forEach((poly, i) => pieceFills[i].set(poly).show(g.finiteGeometry));
    g.transPoly.forEach((poly, i) => copyFills[i].set(poly).show(g.finiteGeometry));
    for (let i = pieceFills.length - 1; i >= g.poly.length; i--) {
      pieceFills[i].show(false);
      copyFills[i].show(false);
    }
    g.hintLines.forEach((segment, i) => {
      const ok = state.hint && segment.every(Core.finite);
      hintLines[i].set(ok ? segment[0] : state.A, ok ? segment[1] : state.A).show(!!ok);
    });
    if (!g.hintLines.length) hintLines.forEach((line) => line.show(false));

    const triangle = [g.A, g.B, g.C];
    triangleFill.set(triangle);
    triangleEdge.set(triangle);
    rightMark.set(g.C, g.A, g.B, 12);
    ["A", "B", "C"].forEach((name, i) => {
      const [dx, dy] = labelOffsets[name];
      labels[i].set(state[name], undefined, dx, dy);
    });
    for (const name of Core.HANDLES) handles[name].set(state[name]);
  }

  function statusText() {
    const f = Core.facts(state);
    if (!f) return "The triangle has collapsed. Move a corner apart.";
    if (f.pieces === 0)
      return "The two legs are within half a board unit of equal, so the applet draws no pieces here. Move a corner to make one leg longer.";
    if (!f.finiteGeometry)
      return "This triangle is too thin: the applet's line intersections give NaN. Move C away from the side AB.";
    return "a = " + f.a.toFixed(1) + ", b = " + f.b.toFixed(1) + ", c = " + f.c.toFixed(1) +
      ". The two small squares add to " + Math.round(f.legSquares) + " and the big square is " +
      Math.round(f.hypSquare) + ": the five coloured pieces fit in both places.";
  }

  /** Redraw, speak what changed and save the position for the record. */
  function render() {
    draw();
    document.getElementById("hintBox").checked = state.hint;
    say(note ? note + " " + statusText() : statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, message, base) {
    const from = base || state;
    const next = Core.move(from, m);
    if (!next) return false;
    const swapped = m.type === "point" &&
      Math.abs(next.A.x - from.B.x) < 1e-9 && Math.abs(next.A.y - from.B.y) < 1e-9 &&
      Math.abs(next.B.x - from.A.x) < 1e-9 && Math.abs(next.B.y - from.A.y) < 1e-9;
    if (m.type === "point") {
      // A pointer drag calls this on every move: keep saying "swapped" once
      // it has happened, rather than losing the words on the next pixel.
      const prefix = "You moved " + m.name + ". ";
      const swapWords = "The applet swapped A and B. ";
      const keep = note.startsWith(prefix) && note.includes(swapWords);
      note = prefix + ((swapped || keep) ? swapWords : "") + (message || "");
    } else {
      note = message || "";
    }
    state = next;
    render();
    return true;
  }

  // The applet also lets the whole triangle be dragged by its interior.
  let drag = null;
  triangleFill.node.addEventListener("pointerdown", (e) => {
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

  document.getElementById("hintBox").addEventListener("change", (e) =>
    apply({ type: "toggle", option: "hint" },
      e.target.checked
        ? "The hint shows the extra lines used to line the pieces up."
        : "The hint is off."));
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the opening triangle; the hint switch stays as it is."));

  // SVG classes read the site's tokens, so a theme flip needs no new geometry.
  board.onTheme(() => draw());
  render();
})();
