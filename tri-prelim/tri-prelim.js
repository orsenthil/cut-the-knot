"use strict";

/*
 * A Line Parallel to the Base — the drawing and input, with all the geometry
 * in tri-prelim-core.js.  The three corners A, B and C and the two points P
 * (on CA) and Q (on CB) are draggable; every line is redrawn from the core on
 * each move.  P is joined to B and a parallel to AQ is drawn through P to meet
 * BC at X; Q is joined to A and a parallel to BP meets AC at Y; the green XY
 * is what the page claims is parallel to the base.  Reset restores the
 * applet's starting triangle.
 */

(function () {
  const Core = TriPrelimCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();

  /* Layers, back to front: the sides, the construction lines, the points,
   * the names, then the handles that stay on top and keep keyboard focus. */
  const guides = board.layer("guides");
  const dots = board.layer("dots");
  const names = board.layer("names");
  const top = board.layer("handles");

  const sides = [
    board.segment(state.A, state.B, "side", guides),
    board.segment(state.B, state.C, "side", guides),
    board.segment(state.C, state.A, "side", guides),
  ];
  const linePB = board.segment(state.A, state.A, "line-p", guides);
  const linePX = board.segment(state.A, state.A, "line-p", guides);
  const lineQA = board.segment(state.A, state.A, "line-q", guides);
  const lineQY = board.segment(state.A, state.A, "line-q", guides);
  const lineXY = board.segment(state.A, state.A, "line-xy", guides);
  const dotX = board.point(state.A, "cross", 4, dots);
  const dotY = board.point(state.A, "cross", 4, dots);

  const labelOffsets = {
    A: [14, 16], B: [-16, 16], C: [-4, -14],
    P: [10, -10], Q: [-18, -10], X: [-16, -10], Y: [12, -10],
  };
  const labels = {};
  for (const key of Object.keys(labelOffsets)) {
    labels[key] = board.label(state.A, key, "point-label",
      labelOffsets[key][0], labelOffsets[key][1], names);
  }

  function vertexOptions(name) {
    return {
      label: `Corner ${name}. Drag it, or focus it and use the arrow keys to move the triangle.`,
      step: 5, shift: 15, r: 9, layer: top,
      clamp: (p) => Core.clampVertex(p),
      onMove: (p) => { state = Core.move(state, name, p); render(); },
    };
  }

  function gliderOptions(name) {
    return {
      label: `Point ${name}. Drag it along its side, or focus it and use the arrow keys to slide it.`,
      step: 3, shift: 9, r: 8, layer: top,
      cls: name === "P" ? "geom-handle handle-p" : "geom-handle handle-q",
      clamp: (p) => {
        const t = Core.clampGlider(state, name, p);
        return Core.lerp(name === "P" ? state.A : state.B, state.C, t);
      },
      onMove: (p) => { state = Core.move(state, name, p); render(); },
    };
  }

  const handles = {
    A: board.handle("A", state.A, vertexOptions("A")),
    B: board.handle("B", state.B, vertexOptions("B")),
    C: board.handle("C", state.C, vertexOptions("C")),
    P: board.handle("P", Core.points(state).P, gliderOptions("P")),
    Q: board.handle("Q", Core.points(state).Q, gliderOptions("Q")),
  };

  /** `#status` is how the player's record sees a finished exploration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const pq = Core.points(state);
    const g = Core.compute(state);

    handles.A.set(state.A);
    handles.B.set(state.B);
    handles.C.set(state.C);
    handles.P.set(pq.P);
    handles.Q.set(pq.Q);

    sides[0].set(state.A, state.B);
    sides[1].set(state.B, state.C);
    sides[2].set(state.C, state.A);
    linePB.set(pq.P, state.B);
    lineQA.set(pq.Q, state.A);

    labels.A.set(state.A);
    labels.B.set(state.B);
    labels.C.set(state.C);
    labels.P.set(pq.P);
    labels.Q.set(pq.Q);

    if (g) {
      linePX.set(g.P, g.X).show(true);
      lineQY.set(g.Q, g.Y).show(true);
      lineXY.set(g.X, g.Y).show(true);
      dotX.set(g.X).show(true);
      dotY.set(g.Y).show(true);
      labels.X.set(g.X).show(true);
      labels.Y.set(g.Y).show(true);
    } else {
      for (const el of [linePX, lineQY, lineXY, dotX, dotY, labels.X, labels.Y]) el.show(false);
    }

    say(Core.describe(state), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: state.A, B: state.B, C: state.C, u: state.u, v: state.v,
        P: pq.P, Q: pq.Q, X: g ? g.X : null, Y: g ? g.Y : null,
      });
    }
  }

  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    render();
  });

  // SVG colours are CSS classes, so a theme flip needs no recompute; redraw
  // anyway to keep the hook the shared Geom helper provides.
  board.onTheme(render);
  render();
})();
