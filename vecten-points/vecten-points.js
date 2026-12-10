"use strict";

/*
 * Vecten Points — the drawing and input, with all the geometry in
 * vecten-points-core.js.  The three corners A, B and C are draggable (or
 * moved with the arrow keys when focused), and the whole triangle can be
 * dragged by its middle.  Every redraw rebuilds the six squares on the
 * sides and near the corners, their diagonals, the three centres T_a,
 * T_b, T_c, and the green lines joining them to the corner-square
 * centres N_a, N_b, N_c, which meet at the Vecten point V.  Dragging a
 * corner across the opposite side turns the squares inward, and V
 * becomes the second Vecten point.
 */

(function () {
  const Core = VectenPointsCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start({});

  /* Layers, back to front: corner squares, side squares and their
   * diagonals, the green lines, the triangle itself, centres and dots,
   * names, then the handles that stay on top and keep keyboard focus. */
  const back = board.layer("back");
  const guides = board.layer("guides");
  const linesLayer = board.layer("lines");
  const marks = board.layer("marks");
  const dots = board.layer("dots");
  const names = board.layer("names");
  const top = board.layer("handles");

  const tri = board.polygon([state.A, state.B, state.C], "tri", guides);

  function segLayer(count, cls, layer) {
    const out = [];
    for (let i = 0; i < count; i++) out.push(board.segment(state.A, state.A, cls, layer));
    return out;
  }
  // Side squares: three sides each (the fourth side is a side of ABC).
  const sideSegs = segLayer(9, "square-side", linesLayer);
  // Corner squares: fully drawn, four sides each.
  const cornerSegs = segLayer(12, "corner-side", back);
  // Both diagonals of every square; their crossing is the centre.
  const diagSegs = segLayer(12, "diagonal", guides);
  // The three green lines, clipped to the board.
  const greenLines = [
    board.line(state.A, state.A, "vecten-line", linesLayer),
    board.line(state.A, state.A, "vecten-line", linesLayer),
    board.line(state.A, state.A, "vecten-line", linesLayer),
  ];

  const centreDots = {};
  for (const key of ["Ta", "Tb", "Tc", "Na", "Nb", "Nc"]) {
    centreDots[key] = board.point(state.A, "centre-dot", 3.5, dots);
  }
  const vectenDot = board.point(state.A, "vecten-dot", 6, dots);

  const labels = {};
  const labelDefs = {
    A: [-16, 22], B: [10, 22], C: [-16, -10],
    Ta: [8, -8], Tb: [-24, -8], Tc: [8, 16], V: [10, -10],
  };
  for (const key of Object.keys(labelDefs)) {
    const text = key === "Ta" ? "T_a" : key === "Tb" ? "T_b" : key === "Tc" ? "T_c" : key;
    labels[key] = board.label(state.A, text, key === "V" ? "vecten-label" : "point-label",
      labelDefs[key][0], labelDefs[key][1], names);
  }

  const handleOpts = {
    step: 5, shift: 15, r: 9, layer: top,
    clamp: (p) => Core.clamp(p),
    label: "corner of the triangle",
    onMove: (p, name) => {
      state = Core.move(state, name, p);
      render();
    },
  };
  const handles = {
    A: board.handle("A", state.A, Object.assign({}, handleOpts, {
      label: "Corner A. Drag it, or focus it and use the arrow keys to move it.",
    })),
    B: board.handle("B", state.B, Object.assign({}, handleOpts, {
      label: "Corner B. Drag it, or focus it and use the arrow keys to move it.",
    })),
    C: board.handle("C", state.C, Object.assign({}, handleOpts, {
      label: "Corner C. Drag it, or focus it and use the arrow keys to move it.",
    })),
  };

  /** `#status` is how the player's record sees a finished exploration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function setSegs(segs, quads, pairs) {
    let i = 0;
    for (const q of quads) {
      for (const [p, r] of pairs) segs[i++].set(q[p], q[r]);
    }
  }

  function render() {
    const g = Core.geometry(state);
    handles.A.set(state.A);
    handles.B.set(state.B);
    handles.C.set(state.C);
    tri.set([state.A, state.B, state.C]);

    if (!g) {
      say(Core.describe(state), state.explored ? "done" : null);
      if (window.Track) window.Track.state(state);
      return;
    }

    const sideQuads = [
      [g.B, g.Ab, g.Ac, g.C],
      [g.C, g.Bc, g.Ba, g.A],
      [g.A, g.Ca, g.Cb, g.B],
    ];
    const cornerQuads = [
      [g.Ca, g.Ba, g.cornerFree.nearA.nearP, g.cornerFree.nearA.nearQ],
      [g.Ab, g.Cb, g.cornerFree.nearB.nearP, g.cornerFree.nearB.nearQ],
      [g.Bc, g.Ac, g.cornerFree.nearC.nearP, g.cornerFree.nearC.nearQ],
    ];
    setSegs(sideSegs, sideQuads, [[0, 1], [1, 2], [2, 3]]);
    setSegs(cornerSegs, cornerQuads, [[0, 1], [1, 2], [2, 3], [3, 0]]);
    setSegs(diagSegs, sideQuads.concat(cornerQuads), [[0, 2], [1, 3]]);

    greenLines[0].set(g.Ta, g.Na);
    greenLines[1].set(g.Tb, g.Nb);
    greenLines[2].set(g.Tc, g.Nc);

    for (const key of ["Ta", "Tb", "Tc", "Na", "Nb", "Nc"]) centreDots[key].set(g[key]);
    labels.A.set(g.A);
    labels.B.set(g.B);
    labels.C.set(g.C);
    labels.Ta.set(g.Ta);
    labels.Tb.set(g.Tb);
    labels.Tc.set(g.Tc);

    if (g.vecten) {
      vectenDot.set(g.vecten).show(true);
      labels.V.set(g.vecten).show(true);
    } else {
      vectenDot.show(false);
      labels.V.show(false);
    }

    say(Core.describe(state), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: g.A, B: g.B, C: g.C,
        Ta: g.Ta, Tb: g.Tb, Tc: g.Tc,
        Na: g.Na, Nb: g.Nb, Nc: g.Nc,
        vecten: g.vecten, outward: g.outward,
      });
    }
  }

  /* Dragging the middle of the triangle moves all three corners together,
   * as the original picture allowed. */
  let dragStart = null;
  tri.node.addEventListener("pointerdown", (e) => {
    dragStart = {
      at: board.toLocal(e.clientX, e.clientY),
      state: {
        A: { x: state.A.x, y: state.A.y },
        B: { x: state.B.x, y: state.B.y },
        C: { x: state.C.x, y: state.C.y },
        explored: state.explored,
      },
    };
    if (tri.node.setPointerCapture) tri.node.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  tri.node.addEventListener("pointermove", (e) => {
    if (!dragStart) return;
    const now = board.toLocal(e.clientX, e.clientY);
    state = Core.shift(dragStart.state, {
      x: now.x - dragStart.at.x, y: now.y - dragStart.at.y,
    });
    render();
    e.preventDefault();
  });
  const endDrag = () => { dragStart = null; };
  tri.node.addEventListener("pointerup", endDrag);
  tri.node.addEventListener("pointercancel", endDrag);

  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    render();
  });

  // SVG colours are CSS classes, so a theme flip needs no recompute; redraw
  // anyway to keep the hook the shared Geom helper provides.
  board.onTheme(render);
  render();
})();
