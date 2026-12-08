"use strict";

/*
 * Straight Edge Polar: the drawing and input for straight-edge-polar-core.js.
 *
 * One SVG board (the applet's 400 by 250). Back to front: the circle, the four
 * sides of the quadrilateral ABCD (extended to M and N), the two secants
 * through P, the line OP, the polar MN, the dots, the point names, and the
 * five draggable handles O, R, A, B and P. A and B slide along the circle.
 * The names O, A, B, C, D, M, N, P, Q, R, S can be switched off, as in the
 * applet's "Show names" box.
 */

(function () {
  const Core = StraightEdgePolarCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("names");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();

  const circleLayer = board.layer("circle");
  const lineLayer = board.layer("lines");
  const polarLayer = board.layer("polar");
  const dotLayer = board.layer("dots");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const circleShape = board.circle(state.O, state.r, "circle", circleLayer);
  const sides = ["AB-N", "CD-N", "BC-M", "AD-M"].map(() => board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "side", lineLayer));
  const secants = ["AC", "BD"].map((_, i) => board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "secant s" + i, lineLayer));
  const axis = board.line({ x: 0, y: 0 }, { x: 1, y: 0 }, "axis", lineLayer);
  const polar = board.line({ x: 0, y: 0 }, { x: 1, y: 0 }, "polar", polarLayer);

  const NAMES = ["C", "D", "M", "N", "S", "K", "L", "Q", "T"];
  const dots = {};
  for (const n of NAMES) {
    dots[n] = board.point({ x: 0, y: 0 }, "dot dot-" + n, n === "S" ? 4.5 : 3.5, dotLayer);
  }
  const labelOf = { T: "R" };              // the applet calls the second end of the diameter R
  const labels = {};
  for (const n of ["O", "A", "B", "P"].concat(NAMES)) {
    if (n === "K" || n === "L") continue;   // tangent points are dots only
    labels[n] = board.label({ x: 0, y: 0 }, labelOf[n] || n, "point-label", 7, -7, labelLayer);
  }

  const hopts = { step: 2, shift: 10, r: 9, layer: handleLayer };
  const handles = {};
  const spec = {
    O: "Centre O of the circle. Drag it, or focus it and use the arrow keys (Shift for bigger steps).",
    R: "Radius point R. Drag it to change the radius of the circle, or use the arrow keys.",
    A: "Point A on the circle. Drag it round the circle, or use the arrow keys. The line MN will not change.",
    B: "Point B on the circle. Drag it round the circle, or use the arrow keys. The line MN will not change.",
    P: "Point P. Drag it, or use the arrow keys; MN is its polar.",
  };
  for (const name of Object.keys(spec)) {
    handles[name] = board.handle(name, { x: 0, y: 0 }, Object.assign({}, hopts, {
      cls: "geom-handle h-" + name,
      label: spec[name],
      clamp: (p) => Core.clamp(state, name, p),
      onMove: (p) => {
        const next = Core.move(state, name, p);
        if (!next) return;
        state = next;
        render();
      },
    }));
  }

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function seg(shape, p, q, r) {
    const ends = Core.span(p, q, r);
    shape.set(ends[0], ends[1]);
  }

  function render() {
    const c = Core.construct(state);
    const A = Core.pointA(state), B = Core.pointB(state);

    circleShape.set(state.O, state.r);
    handles.O.set(state.O);
    handles.R.set(Core.radiusPoint(state));
    handles.A.set(A);
    handles.B.set(B);
    handles.P.set(state.P);

    const showNames = namesBox.checked;
    const show = (shape, on) => shape.show(on);
    labels.O.set({ x: state.O.x, y: state.O.y });
    labels.A.set(A);
    labels.B.set(B);
    labels.P.set(state.P);
    for (const n of ["O", "A", "B", "P"]) show(labels[n], showNames);

    const drawn = !!c;
    for (const s of sides) show(s, drawn);
    for (const s of secants) show(s, drawn);
    show(axis, drawn && !!c.S);
    show(polar, drawn);
    for (const n of NAMES) show(dots[n], false);
    for (const n of Object.keys(labels)) if (!"OABP".includes(n)) show(labels[n], false);

    if (drawn) {
      seg(sides[0], c.A, c.B, c.N);
      seg(sides[1], c.C, c.D, c.N);
      seg(sides[2], c.B, c.C, c.M);
      seg(sides[3], c.A, c.D, c.M);
      seg(secants[0], c.A, c.C, c.P);
      seg(secants[1], c.B, c.D, c.P);
      if (c.S) axis.set(c.O, c.P);
      polar.set(c.M, c.N);
      const place = (n, p) => {
        if (!p) return;
        dots[n].set(p);
        show(dots[n], true);
        if (labels[n]) {
          labels[n].set(p);
          show(labels[n], showNames);
        }
      };
      for (const n of ["C", "D", "M", "N", "S", "K", "L", "Q", "T"]) place(n, c[n]);
    }

    say(Core.describe(state), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      const r2 = (p) => (p ? { x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 } : null);
      window.Track.state({
        O: r2(state.O), r: Math.round(state.r * 100) / 100,
        A: r2(A), B: r2(B), P: r2(state.P),
        C: c ? r2(c.C) : null, D: c ? r2(c.D) : null,
        M: c ? r2(c.M) : null, N: c ? r2(c.N) : null, S: c ? r2(c.S) : null,
        outside: c ? c.outside : null,
        showNames: showNames,
      });
    }
  }

  namesBox.addEventListener("change", render);
  resetBtn.addEventListener("click", () => {
    state = Core.start();
    render();
  });

  board.onTheme(render);
  render();
})();
