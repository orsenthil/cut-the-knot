"use strict";

/*
 * The page for Parallelogram Law: drawing and input only; the geometry is in
 * parallelogram-law-core.js. The stage holds an SVG with a 6-by-6 lattice of
 * coloured tiles; one group of tiles is the applet's Draw decomposition and
 * the other is its ExtraDraw decomposition. Three focusable blue handles A,
 * B and C move the corners, and a fourth focusable outline moves the whole
 * triangle. There is no win or loss: the first change marks the play done.
 */

(function () {
  const Core = ParallelogramLawCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    pieces: board.layer("pieces"),
    outlines: board.layer("outlines"),
    shape: board.layer("shape"),
    handles: board.layer("handles"),
  };

  let state = Core.start();
  let picture = Core.picture(state);

  /** Status line and the "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const fmt = (n) => Math.round(n).toLocaleString("en-US");

  function measureText() {
    const l = Core.lengths(state);
    const equal = Math.abs(l.diagonals - l.sides) < 1e-6 * Math.max(1, l.sides);
    return `Squares on the two diagonals: ${fmt(l.diagonals)}. ` +
      `Squares on all four sides: ${fmt(l.sides)}. ` +
      (equal ? "They are equal." : "Drag a corner to bring them back together.");
  }

  /* -------------------------------------------- prebuilt tile SVG elements */

  const key = (t) => t.i + ":" + t.j;
  const tileNodes = new Map();

  function pathData(t, variant) {
    const parts = [];
    for (const [p, q] of t.lines[variant]) {
      parts.push(`M ${p.x} ${p.y} L ${q.x} ${q.y}`);
    }
    for (const sq of t.squares) {
      for (let i = 0; i < sq.length; i++) {
        const p = sq[i], q = sq[(i + 1) % sq.length];
        parts.push(`M ${p.x} ${p.y} L ${q.x} ${q.y}`);
      }
    }
    return parts.join(" ");
  }

  function buildTile(t) {
    const group = board.el("g", null, "tile", layers.pieces);
    const variants = {};
    for (const variant of ["draw", "extra"]) {
      const sub = board.el("g", null, "tile-" + variant, group);
      const polys = t.fills[variant].map((f) =>
        board.el("polygon", null, "piece piece-" + f.color, sub));
      const outline = board.el("path", null, "tile-outline", layers.outlines);
      variants[variant] = { sub, polys, outline };
    }
    tileNodes.set(key(t), variants);
  }

  function updateTile(t) {
    const nodes = tileNodes.get(key(t));
    for (const variant of ["draw", "extra"]) {
      const v = nodes[variant];
      v.sub.style.display = variant === t.variant ? "" : "none";
      v.outline.style.display = variant === t.variant ? "" : "none";
      if (variant !== t.variant) continue;
      const fills = t.fills[variant];
      for (let k = 0; k < v.polys.length; k++) {
        v.polys[k].setAttribute("points", fills[k].points.map((p) => p.x + "," + p.y).join(" "));
      }
      v.outline.setAttribute("d", pathData(t, variant));
    }
  }

  for (const t of picture.tiles) buildTile(t);

  /* ---------------------------------------------------------------- handles */

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 10,
      step: 3,
      shift: 5,
      layer: layers.handles,
      label: "Corner " + name + ". Drag it, or focus it and use the arrow keys to move it.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => Core.clampPoint(q),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  // The blue triangle itself is draggable, as in the applet's MoveablePoly.
  const shapeHit = board.el("polygon", {
    tabindex: "0", role: "button",
    "aria-label": "Blue parallelogram corner triangle. Drag it, or focus it and use the arrow keys to move all three corners.",
  }, "shape-hit", layers.shape);

  const shapeKeys = {
    ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
  };
  shapeHit.addEventListener("keydown", (e) => {
    const d = shapeKeys[e.key];
    if (!d) return;
    e.preventDefault();
    const s = e.shiftKey ? 15 : 3;
    apply({ type: "shape", dx: d[0] * s, dy: d[1] * s });
    shapeHit.focus();
  });

  let shapeDrag = null;
  shapeHit.addEventListener("pointerdown", (e) => {
    shapeDrag = { start: board.toLocal(e.clientX, e.clientY), state: state };
    if (board.root.setPointerCapture) board.root.setPointerCapture(e.pointerId);
    shapeHit.focus();
    e.preventDefault();
  });
  board.root.addEventListener("pointermove", (e) => {
    if (!shapeDrag) return;
    const at = board.toLocal(e.clientX, e.clientY);
    apply({
      type: "shape",
      dx: at.x - shapeDrag.start.x,
      dy: at.y - shapeDrag.start.y,
    }, null, shapeDrag.state);
    e.preventDefault();
  });
  const endShapeDrag = () => { shapeDrag = null; };
  board.root.addEventListener("pointerup", endShapeDrag);
  board.root.addEventListener("pointercancel", endShapeDrag);
  board.root.addEventListener("lostpointercapture", endShapeDrag);

  /* --------------------------------------------------------------- drawing */

  function draw() {
    for (const t of picture.tiles) updateTile(t);
    for (const name of Core.HANDLES) handles[name].set(state[name]);
    shapeHit.setAttribute("points", [state.A, state.B, state.C]
      .map((p) => p.x + "," + p.y).join(" "));
  }

  /** Redraw, speak the measurement and save the position for the record. */
  function render(note) {
    picture = Core.picture(state);
    draw();
    const measurement = measureText();
    say(note ? note + " " + measurement : measurement, Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move, from `from` when a drag spans several events. */
  function apply(m, note, from) {
    const next = Core.move(from || state, m);
    if (!next) {
      say("That corner cannot go there.", Core.result(state));
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the opening parallelogram; the identity still holds."));

  board.onTheme(() => draw());
  render();
})();
