"use strict";

/*
 * The page for Orthic Axis: drawing and input only; every construction is in
 * orthic-axis-core.js. A 500 by 500 SVG board holds the triangle, its orthic
 * triangle, the centre L on AB, the perpendicular through it and the square
 * with opposite vertices on AB. Drag A, B or C with a pointer, or focus a
 * handle and move it with the arrow keys (Shift for a bigger step). The four
 * checkboxes are the applet's "names", "orthic triangle", "altitudes" and
 * "square"; Reset restores the opening triangle (the page's Show=1 applet).
 */

(function () {
  const Core = OrthicAxisCore;
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const orthicBox = document.getElementById("orthicBox");
  const altitudesBox = document.getElementById("altitudesBox");
  const squareBox = document.getElementById("squareBox");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  const guides = board.layer("guides");
  const squareLayer = board.layer("square");
  const shapes = board.layer("shapes");
  const dots = board.layer("dots");
  const labels = board.layer("labels");
  const handlesLayer = board.layer("handles");

  let state = Core.start();

  /**
   * Shows a line under the board. `kind` is "win", "lose" or "done" when a
   * play ends; this is an illustration with no win or loss, so the line is
   * always plain text here.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const startState = state;
  const edgeAB = board.segment(startState.A, startState.B, "tri-edge", shapes);
  const edgeBC = board.segment(startState.B, startState.C, "tri-edge", shapes);
  const edgeCA = board.segment(startState.C, startState.A, "tri-edge", shapes);
  const orthicEdges = [
    board.segment(startState.A, startState.B, "orthic-edge", shapes),
    board.segment(startState.A, startState.B, "orthic-edge", shapes),
    board.segment(startState.A, startState.B, "orthic-edge", shapes),
  ];
  const altitudes = [
    board.line(startState.A, startState.A, "altitude", guides),
    board.line(startState.B, startState.B, "altitude", guides),
    board.line(startState.C, startState.C, "altitude", guides),
  ];
  const centreLine = board.line(startState.A, startState.B, "centre-line", guides);
  const perpendicular = board.line(startState.A, startState.B, "perpendicular", guides);
  const diagonal = board.segment(startState.A, startState.B, "diagonal", squareLayer);
  const outline = board.polygon([startState.A, startState.B, startState.C], "square-outline", squareLayer);
  const axis = board.line(startState.A, startState.B, "axis-line", guides);

  const dot = {};
  for (const name of ["Ha", "Hb", "Hc", "H", "La", "Lb", "L", "M", "N"]) {
    dot[name] = board.point(startState.A, name === "L" || name === "M" || name === "N" ? "centre-dot" : "aux-dot",
      name === "L" || name === "M" || name === "N" ? 6 : 4, dots);
  }
  const text = {};
  for (const name of ["A", "B", "C", "Ha", "Hb", "Hc", "H", "La", "Lb", "L", "M", "N"]) {
    text[name] = board.label(startState.A, name, "point-label", 7, -7, labels);
  }

  const vertex = ["A", "B", "C"];
  const handles = {};
  for (const name of vertex) {
    handles[name] = board.handle(name, state[name], {
      r: 9,
      step: 3,
      shift: 15,
      cls: "geom-handle vertex-handle",
      label: "Point " + name + " of the triangle. Drag it, or focus it and use the arrow keys.",
      clamp: (q) => Core.clampPoint(q),
      onMove: (p, which) => {
        state = Core.move(state, which, p);
        render();
      },
      layer: handlesLayer,
    });
  }

  function render() {
    const f = Core.compute(state);
    const { A, B, C, H, Ha, Hb, Hc, L, M, N } = f;
    const sq = f.squareL;
    // Java's Intersect returns NaN for parallel lines: keep those out of the
    // SVG attributes while hiding the shapes they belong to.
    const V = (p) => (Core.finite(p) ? p : A);

    edgeAB.set(A, B);
    edgeBC.set(B, C);
    edgeCA.set(C, A);
    orthicEdges[0].set(V(Ha), V(Hb));
    orthicEdges[1].set(V(Hb), V(Hc));
    orthicEdges[2].set(V(Hc), V(Ha));
    altitudes[0].set(A, V(Ha));
    altitudes[1].set(B, V(Hb));
    altitudes[2].set(C, V(Hc));
    centreLine.set(V(Ha), V(Hb));
    perpendicular.set(V(L), V(sq.perpendicular));
    diagonal.set(V(sq.p), V(sq.q));
    outline.set([V(sq.p), V(sq.rotatedP), V(sq.q), V(sq.rotatedQ)]);
    axis.set(V(M), V(N));

    const feet = { Ha, Hb, Hc, H, La: sq.p, Lb: sq.q, L, M, N };
    for (const name in dot) {
      const p = feet[name];
      const good = Core.finite(p);
      dot[name].show(good).set(good ? p : A);
    }

    const at = {
      A: [A, -14, -10], B: [B, -14, 18], C: [C, 8, 18],
      Ha: [Ha, 7, 15], Hb: [Hb, 7, -8], Hc: [Hc, -22, -8],
      H: [H, -18, -8], La: [sq.p, 8, -8], Lb: [sq.q, 8, -8],
      L: [L, 8, 18], M: [M, 8, 18], N: [N, 8, 18],
    };
    const labelsOn = {
      Ha: state.showOrthic || state.showAltitudes,
      Hb: state.showOrthic || state.showAltitudes,
      Hc: state.showOrthic || state.showAltitudes,
      H: state.showAltitudes,
      La: true, Lb: true, L: true,
      M: state.showSquare, N: state.showSquare,
    };
    for (const name in text) {
      const [p, dx, dy] = at[name];
      const used = state.showNames && labelsOn[name] !== false && Core.finite(p);
      text[name].show(used).set(used ? p : A, name, dx, dy);
    }

    for (const name of vertex) handles[name].set(state[name]);
    const orthicShown = state.showOrthic || state.showAltitudes;
    for (const edge of orthicEdges) edge.show(orthicShown);
    for (const line of altitudes) line.show(state.showAltitudes);
    centreLine.show(Core.finite(L));
    perpendicular.show(sq.valid);
    diagonal.show(sq.valid);
    outline.show(state.showSquare && sq.valid);
    axis.show(state.showSquare && f.axisValid);
    dot.H.show(state.showAltitudes && Core.finite(H));

    namesBox.checked = state.showNames;
    orthicBox.checked = state.showOrthic;
    altitudesBox.checked = state.showAltitudes;
    squareBox.checked = state.showSquare;

    say(Core.describe(f));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  for (const [box, key] of [
    [namesBox, "showNames"], [orthicBox, "showOrthic"],
    [altitudesBox, "showAltitudes"], [squareBox, "showSquare"],
  ]) {
    box.addEventListener("change", () => {
      state = Core.option(state, key, box.checked);
      render();
    });
  }

  resetBtn.addEventListener("click", () => {
    state = Core.start();
    render();
  });

  board.onTheme(render);
  render();
})();
