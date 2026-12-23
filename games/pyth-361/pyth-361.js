"use strict";

/*
 * The page for Pyth361: drawing and input only. pyth-361-core.js builds the
 * three squares, the sixteen coloured triangles and every cut point; this
 * file turns that plain data into SVG. Three focusable Geom handles move A
 * sideways, B freely and C up and down, exactly as the Java applet's
 * HMoveable, MoveableDude and VMoveable did. There is no win or loss: the
 * picture counts as explored after one change, and the status line says
 * whether the angle at B is right and whether the coloured halves of the CA
 * square still have the areas of the two leg squares.
 */

(function () {
  const Core = Pyth361Core;
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const board = Geom.board("board");

  const layers = {
    fills: board.layer("fills"),
    squares: board.layer("squares"),
    cuts: board.layer("cuts"),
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

  // The sixteen triangles in the bytecode's fill order: all eight cut from
  // the leg squares first (two per colour), then the eight drawn in the CA
  // square by BigSquare. Later fills paint over earlier ones, as in the applet.
  const pieces = [];
  for (const colour of Core.COLOR_NAMES) {
    for (let i = 0; i < 2; i++) {
      pieces.push({ colour, index: i, big: false,
        shape: board.polygon([], "piece piece-" + colour, layers.fills) });
    }
  }
  for (const colour of Core.COLOR_NAMES) {
    for (let i = 2; i < 4; i++) {
      pieces.push({ colour, index: i, big: true,
        shape: board.polygon([], "piece piece-" + colour + " big", layers.fills) });
    }
  }

  const squareShapes = {
    BC: board.polygon([], "square", layers.squares),
    CA: board.polygon([], "square square-CA", layers.squares),
    AB: board.polygon([], "square", layers.squares),
  };
  const triangle = board.polygon([], "core-triangle", layers.squares);
  const rightCorner = board.el("path", {}, "right-corner", layers.squares);
  // The applet draws thirteen cut lines inside the squares.
  const cutLines = [];
  for (let i = 0; i < 13; i++) {
    cutLines.push(board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "cut", layers.cuts));
  }

  function limit(p) {
    return Core.clampPoint(p) || { x: Core.WIDTH / 2, y: Core.HEIGHT / 2 };
  }
  const handles = {};
  for (const name of ["A", "B", "C"]) {
    handles[name] = board.handle(name, state[name], {
      r: 16,
      step: 4,
      shift: 5,
      cls: "geom-handle vertex-handle",
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys; Shift takes bigger steps",
      describe: (p) => "At board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => limit(name === "A"
        ? { x: q.x, y: state.A.y }
        : name === "C" ? { x: state.C.x, y: q.y } : q),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  /** A small square corner at B, shown only while the angle there is right. */
  function cornerPath(g) {
    const u = Core.sub(g.A, g.B), v = Core.sub(g.C, g.B);
    const ul = Math.hypot(u.x, u.y) || 1, vl = Math.hypot(v.x, v.y) || 1;
    const s = 14;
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
      piece.shape.set(g.triangles[piece.colour][piece.index]).show(true);
    }
    squareShapes.BC.set(g.squares.BC);
    squareShapes.CA.set(g.squares.CA);
    squareShapes.AB.set(g.squares.AB);
    triangle.set([g.A, g.B, g.C]);
    g.cuts.forEach(([p, q], i) => cutLines[i].set(p, q));
    rightCorner.setAttribute("d", cornerPath(g));
    rightCorner.style.display = f && f.right ? "" : "none";
    for (const name of ["A", "B", "C"]) handles[name].set(state[name]);
  }

  function statusText() {
    const f = Core.facts(state);
    if (!f) return "That drag made the picture degenerate. Move the points apart to bring the pieces back.";
    const sides = `BC = ${f.a.toFixed(1)}, AB = ${f.c.toFixed(1)}, CA = ${f.b.toFixed(1)}.`;
    if (f.right) {
      return "The angle at B is right: the blue and red pieces of the CA square have area " +
        f.blueRed.toFixed(1) + " = BC², the green and yellow ones " +
        f.greenYellow.toFixed(1) + " = AB², so BC² + AB² = CA². " + sides;
    }
    return "The angle at B is not right: the blue and red pieces have area " +
      f.blueRed.toFixed(1) + " but BC² = " + (f.a * f.a).toFixed(1) +
      ", so the pieces no longer match. " + sides;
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

  resetBtn.addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the opening right triangle."));

  // The SVG classes read the site's tokens, so a theme flip needs no colours.
  board.onTheme(() => draw());
  render();
})();
