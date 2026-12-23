"use strict";

/*
 * Equilic Quadrilateral I: One Triangle. Drawing and input only.
 *
 * The geometry is in equilic-quad-one-triangle-core.js: S slides on the
 * circle, C and D slide on the lines BS and AS with AD = BC, and Q is the tip
 * of the equilateral triangle on CD. "Construction" marks the 60-degree angles
 * and the equal sides; "Hint" draws the matching triangles ADQ and BCQ, and
 * hides the construction marks while it is on, as the applet does. Shapes are
 * made once and moved afterwards, so a focused handle keeps its focus.
 */

(function () {
  const Core = EquilicQuadOneTriangleCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const boxes = {};
  for (const name of Core.OPTIONS) boxes[name] = document.getElementById(name);

  let state = Core.start();

  const { A, B, CIRCLE } = Core;
  const guides = board.layer("guides");
  const shapes = board.layer("shapes");
  const marks = board.layer("marks");
  const names = board.layer("names");
  const top = board.layer("handles");

  board.circle(CIRCLE.c, CIRCLE.r, "guide", guides);
  const secants = [board.segment(A, A, "guide", guides), board.segment(B, B, "guide", guides)];
  const quad = board.polygon([A, B, B, A], "quad", shapes);
  const triangle = [board.segment(A, A, "tri", shapes), board.segment(A, A, "tri", shapes)];
  const hintLines = [board.segment(A, A, "hint", shapes), board.segment(B, B, "hint", shapes)];

  /* The four 60-degree marks of "construction" and the two of "hint". */
  const arc = (cls) => board.angleArc(A, B, B, 1, cls, marks);
  const sixty = [arc("angle"), arc("angle"), arc("angle"), arc("angle")];
  const matching = [arc("angle hint"), arc("angle hint")];

  /* Two strokes across AD and BC, one across QC and QD. */
  const tickPath = () => board.el("path", {}, "tick", marks);
  const longTicks = [tickPath(), tickPath()];
  const shortTicks = [tickPath(), tickPath()];
  function tick(node, p, q, count, on) {
    const len = Core.dist(p, q);
    let d = "";
    if (len > 14) {
      const ux = (q.x - p.x) / len, uy = (q.y - p.y) / len;
      for (let i = 0; i < count; i++) {
        const t = len / 2 + (i - (count - 1) / 2) * 6;
        const x = p.x + ux * t, y = p.y + uy * t;
        d += `M ${x - uy * 6} ${y + ux * 6} L ${x + uy * 6} ${y - ux * 6} `;
      }
    }
    node.setAttribute("d", d);
    node.style.display = on ? "" : "none";
  }

  const dotQ = board.point(A, "apex", 6, names);
  board.point(A, "base", 5, names);
  board.point(B, "base", 5, names);
  const label = {};
  for (const key of ["A", "B", "C", "D", "Q", "S"]) {
    label[key] = board.label(A, key, "name", 0, 0, names);
  }

  const aria = {
    S: "Point S. Drag it round the circle, or focus it and use the arrow keys.",
    C: "Point C. Drag it along the line from B to S, or focus it and use the arrow keys.",
    D: "Point D. Drag it along the line from A to S, or focus it and use the arrow keys.",
  };
  const handles = {};
  for (const key of Core.HANDLES) {
    handles[key] = board.handle(key, state[key], {
      r: 8, step: 4, shift: 16, layer: top, label: aria[key], clamp: Core.clamp,
      onMove: (p, name) => {
        state = Core.move(state, name, p);
        render();
      },
    });
  }

  /** #status is how the player's record sees an explored illustration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /** An angle mark at v between the rays to p and q, if both are long enough. */
  function mark(shape, v, p, q, r, on) {
    const short = Math.min(Core.dist(v, p), Core.dist(v, q));
    if (on && short > 12) shape.set(v, p, q, Math.min(r, short * 0.45)).show(true);
    else shape.show(false);
  }

  /** A letter `gap` units from p, in the direction of (dx, dy). */
  function place(key, p, dx, dy, on) {
    const n = Math.hypot(dx, dy) || 1, gap = 19;
    label[key].set({ x: p.x + (dx / n) * gap, y: p.y + (dy / n) * gap }).show(on);
  }

  /** Off the line from `from` to S, on the side away from the other corner. */
  function beside(key, p, from, other, on) {
    let nx = -(state.S.y - from.y), ny = state.S.x - from.x;
    if (nx * (other.x - from.x) + ny * (other.y - from.y) > 0) { nx = -nx; ny = -ny; }
    place(key, p, nx, ny, on);
  }

  function render() {
    const v = Core.view(state);
    const { S, C, D, Q } = v;
    for (const key of Core.HANDLES) handles[key].set(state[key]);

    secants[0].set(A, S);
    secants[1].set(B, S);
    quad.set([A, B, C, D]);
    triangle[0].set(C, Q);
    triangle[1].set(D, Q);
    dotQ.set(Q);
    hintLines[0].set(A, Q).show(v.showHint);
    hintLines[1].set(B, Q).show(v.showHint);

    mark(sixty[0], Q, D, C, 22, v.showConstruction);
    mark(sixty[1], D, C, Q, 22, v.showConstruction);
    mark(sixty[2], C, D, Q, 22, v.showConstruction);
    mark(sixty[3], S, A, B, 24, v.showConstruction);
    mark(matching[0], C, Q, B, 18, v.showHint);
    mark(matching[1], D, Q, A, 18, v.showHint);

    const sides = v.showConstruction || v.showHint;
    tick(longTicks[0], A, D, 2, sides);
    tick(longTicks[1], B, C, 2, sides);
    tick(shortTicks[0], Q, C, 1, v.showHint);
    tick(shortTicks[1], Q, D, 1, v.showHint);

    const on = state.options.names;
    place("A", A, -1, 0.6, on);
    place("B", B, 1, 0.6, on);
    place("Q", Q, 0, Core.dist(S, Q) < 30 ? 1 : -1, on);
    place("S", S, S.x - CIRCLE.c.x, S.y - CIRCLE.c.y, on);
    beside("C", C, B, A, on && v.nameC);
    beside("D", D, A, B, on && v.nameD);

    say(Core.describe(state), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        S, C, D, Q, length: state.length, options: state.options,
        equilateral: v.equilateral, longArc: v.longArc,
      });
    }
  }

  for (const name of Core.OPTIONS) {
    boxes[name].checked = state.options[name];
    boxes[name].addEventListener("change", () => {
      state = Core.setOption(state, name, boxes[name].checked);
      render();
    });
  }
  document.getElementById("resetBtn").addEventListener("click", () => {
    state = Core.reset(state);
    render();
  });

  render();
})();
