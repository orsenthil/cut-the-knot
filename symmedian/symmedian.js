"use strict";

/*
 * The page for Symmedian and the Tangents: drawing and input only; all the
 * geometry is in symmedian-core.js. A 400 by 340 SVG board holds the triangle
 * ABC, its circumcircle, the tangents at A and B meeting at S, and the three
 * lines from C: the median CM, the bisector CL and the symmedian CS. Drag A,
 * B or C with a pointer, or focus a handle and use the arrow keys (Shift for a
 * bigger step). "Show hint" adds the antiparallel through S, which meets CA
 * and CB at U and V, and S being the midpoint of UV. This is an illustration:
 * nothing to win, so the status line only describes the figure.
 */

(function () {
  const Core = SymmedianCore;
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const hintBox = document.getElementById("hintBox");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  const guides = board.layer("guides");
  const shapes = board.layer("shapes");
  const dots = board.layer("dots");
  const labels = board.layer("labels");
  const handlesLayer = board.layer("handles");

  let state = Core.start();

  /**
   * Shows a line under the figure. `kind` is "win", "lose", "done" or nothing;
   * those classes tell the player's record that a play ended. This is a demo,
   * so no kind is ever used here.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const f0 = Core.compute(state);
  const at = f0.S || f0.A;
  const circle = board.circle(f0.O, f0.R, "circ", shapes);
  const tanA = board.segment(f0.A, at, "tangent", shapes);
  const tanB = board.segment(f0.B, at, "tangent", shapes);
  const edgeAB = board.segment(f0.A, f0.B, "tri-edge", shapes);
  const edgeBC = board.segment(f0.B, f0.C, "tri-edge", shapes);
  const edgeCA = board.segment(f0.C, f0.A, "tri-edge", shapes);
  const median = board.segment(f0.C, f0.M, "median", shapes);
  const bisector = board.segment(f0.C, at, "bisector", shapes);
  const symmedian = board.segment(f0.C, at, "symmedian", shapes);
  const anti = board.line(at, at, "antiparallel", guides);
  const sa = board.segment(at, at, "hint-seg", guides);
  const sb = board.segment(at, at, "hint-seg", guides);
  const dotM = board.point(at, "aux-dot", 3.5, dots);
  const dotL = board.point(at, "aux-dot", 3.5, dots);
  const dotT = board.point(at, "aux-dot", 3.5, dots);
  const dotS = board.point(at, "sym-dot", 4.5, dots);
  const dotU = board.point(at, "hint-dot", 3.5, dots);
  const dotV = board.point(at, "hint-dot", 3.5, dots);

  const text = {};
  for (const name of ["A", "B", "C", "M", "L", "T", "S", "U", "V"]) {
    text[name] = board.label(at, name, "point-label", 7, -7, labels);
  }

  const onMove = (name) => (p) => {
    state = Core.move(state, name, p);
    render();
  };
  const handles = {};
  for (const name of ["A", "B", "C"]) {
    handles[name] = board.handle(name, state[name], {
      r: 8,
      step: 2,
      shift: 10,
      cls: "geom-handle vertex-handle",
      label: "Point " + name + " of the triangle. Drag it, or focus it and use the arrow keys.",
      clamp: (q) => Core.clampPoint(state, name, q),
      onMove: onMove(name),
      layer: handlesLayer,
    });
  }

  function render() {
    const f = Core.compute(state);
    const { A, B, C } = f;
    const has = !!f.O;
    const hasS = !!f.S;

    edgeAB.set(A, B);
    edgeBC.set(B, C);
    edgeCA.set(C, A);
    circle.show(has);
    if (has) circle.set(f.O, f.R);
    tanA.show(hasS); tanB.show(hasS);
    median.show(has);
    bisector.show(hasS);
    symmedian.show(hasS);
    if (has) median.set(C, f.M);
    if (hasS) {
      tanA.set(A, f.S);
      tanB.set(B, f.S);
      bisector.set(C, f.L);
      symmedian.set(C, f.S);
    }
    dotM.show(has); dotL.show(hasS); dotT.show(hasS); dotS.show(hasS);
    if (has) dotM.set(f.M);
    if (hasS) { dotL.set(f.L); dotT.set(f.T); dotS.set(f.S); }

    const hint = state.showHint && hasS && !!f.U && !!f.V;
    anti.show(hint); sa.show(hint); sb.show(hint);
    dotU.show(hint); dotV.show(hint);
    if (hint) {
      anti.set(f.U, f.V);
      sa.set(f.S, A);
      sb.set(f.S, B);
      dotU.set(f.U); dotV.set(f.V);
    }

    const spots = {
      A: [A, -14, -8], B: [B, 8, -8], C: [C, 8, 16], M: [f.M || A, 6, 17],
      L: [f.L || A, 8, -8], T: [f.T || A, 8, 14], S: [f.S || A, 9, 14],
      U: [f.U || A, -16, -8], V: [f.V || A, 8, -8],
    };
    for (const name in spots) {
      const [p, dx, dy] = spots[name];
      const exists = name === "A" || name === "B" || name === "C" ? true :
        name === "M" ? has : name === "U" || name === "V" ? hint : hasS;
      text[name].show(state.showNames && exists).set(p, name, dx, dy);
    }

    for (const name of ["A", "B", "C"]) handles[name].set(state[name]);
    namesBox.checked = state.showNames;
    hintBox.checked = state.showHint;

    say(Core.describe(f, state));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  for (const [box, key] of [[namesBox, "showNames"], [hintBox, "showHint"]]) {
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
