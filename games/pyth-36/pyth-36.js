"use strict";

/*
 * The page for Pyth36: drawing and input only. pyth-36-core.js builds the
 * squares, the eight coloured triangles and the cut points; this file turns
 * that plain data into SVG. Three focusable Geom handles move A (sideways),
 * B (freely) and C (up and down), exactly as the Java applet's HMoveable,
 * MoveableDude and VMoveable did. There is no win or loss: the picture counts
 * as explored after one change, and the status line says whether the angle at
 * B is still a right angle and whether the pieces fill the square on CA.
 */

(function () {
  const Core = Pyth36Core;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    fills: board.layer("fills"),
    squares: board.layer("squares"),
    guides: board.layer("guides"),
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

  // Four triangles of each colour: two cut from a leg square and two copies
  // drawn in the square on CA. Kept in bytecode order by the core.
  const pieces = [];
  for (const color of Core.COLOR_NAMES) {
    for (let i = 0; i < 4; i++) {
      pieces.push({
        color, index: i,
        shape: board.polygon([state.A, state.B, state.C],
          "piece piece-" + color + (i >= 2 ? " copy" : ""), layers.fills),
      });
    }
  }
  const triangle = board.polygon([state.A, state.B, state.C], "core-triangle", layers.squares);
  const squareShapes = ["BC", "CA", "AB"].map((name) =>
    board.polygon([state.A, state.B, state.C, state.A],
      "square square-" + name, layers.squares));
  const rightCorner = board.el("path", {}, "right-corner", layers.guides);
  const guideLines = Core.compute(state).lines.map(() =>
    board.segment(state.A, state.B, "guide", layers.guides));

  function limit(p) {
    return Core.clampPoint(p) || { x: Core.WIDTH / 2, y: Core.HEIGHT / 2 };
  }
  const handles = {};
  for (const name of ["A", "B", "C"]) {
    handles[name] = board.handle(name, state[name], {
      r: 13,
      step: 4,
      shift: 5,
      cls: "geom-handle vertex-handle",
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys; Shift takes bigger steps.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => limit(name === "A"
        ? { x: q.x, y: state.A.y }
        : name === "C" ? { x: state.C.x, y: q.y } : q),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  /** A small square corner at B, shown only while the angle is right. */
  function cornerPath(g) {
    const u = Core.sub(g.A, g.B), v = Core.sub(g.C, g.B);
    const ul = Math.hypot(u.x, u.y) || 1, vl = Math.hypot(v.x, v.y) || 1;
    const s = 13;
    const p = { x: g.B.x + (u.x / ul) * s, y: g.B.y + (u.y / ul) * s };
    const q = { x: g.B.x + (v.x / vl) * s, y: g.B.y + (v.y / vl) * s };
    const r = { x: p.x + (v.x / vl) * s, y: p.y + (v.y / vl) * s };
    return "M " + p.x + " " + p.y + " L " + r.x + " " + r.y + " L " + q.x + " " + q.y;
  }

  function draw() {
    const g = Core.compute(state);
    if (!g) return;
    const f = Core.facts(state);
    for (const piece of pieces) {
      piece.shape.set(g.triangles[piece.color][piece.index]).show(true);
    }
    triangle.set([g.A, g.B, g.C]);
    ["BC", "CA", "AB"].forEach((name, i) => squareShapes[i].set(g.squares[name]));
    g.lines.forEach(([p, q], i) => guideLines[i].set(p, q));
    rightCorner.setAttribute("d", cornerPath(g));
    rightCorner.style.display = f && f.right ? "" : "none";
    for (const name of ["A", "B", "C"]) handles[name].set(state[name]);
  }

  function statusText() {
    const f = Core.facts(state);
    if (!f) return "That drag made the construction degenerate. Move the points apart to bring the pieces back.";
    const shape = f.right
      ? "The angle at B is a right angle: the eight pieces fill the square on CA."
      : "The angle at B is not a right angle: the pieces no longer fill the square on CA.";
    return shape + " BC = " + f.a.toFixed(1) + ", AB = " + f.c.toFixed(1) +
      ", CA = " + f.b.toFixed(1) + ".";
  }

  /** Redraw, speak what is on screen and save the position for the record. */
  function render() {
    draw();
    say(note ? note + " " + statusText() : statusText(), Core.result(state));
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

  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the opening right triangle."));

  // The SVG classes read the site's tokens, so a theme flip needs no colours.
  board.onTheme(() => draw());
  render();
})();
