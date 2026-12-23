"use strict";

/*
 * The page for Tangent and Equilateral Triangle: drawing and input only; all
 * the geometry is in tangent-and-equilateral-triangle-core.js. A 500 by 300
 * SVG board holds the fixed equilateral triangle ABC, the horizontal line AB
 * and the line l through C and the draggable point P. Two circles touch l, AB
 * and CA or CB. "Show names" labels the tangency points, "Show hint" adds the
 * radii and equal tangent segments (the page's proof), and "Show statement"
 * adds the three horizontal guide lines and the height markers on the left.
 * This is an illustration: there is nothing to win, so the status describes
 * the figure instead.
 */

(function () {
  const Core = TangentAndEquilateralTriangleCore;
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const hintBox = document.getElementById("hintBox");
  const stmtBox = document.getElementById("stmtBox");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  const guides = board.layer("guides");
  const shapes = board.layer("shapes");
  const hintLayer = board.layer("hint");
  const dots = board.layer("dots");
  const labels = board.layer("labels");
  const handlesLayer = board.layer("handles");

  let state = Core.start();
  const at = state.C;

  /**
   * Shows a line under the figure. `kind` is "win", "lose", "done" or nothing;
   * those classes tell the player's record that a play has ended. This is a
   * demo, so no kind is ever used here.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Every element is created once and only moved or hidden on a redraw, so a
     handle keeps its keyboard focus while the line turns. */
  const edgeBC = board.segment(at, at, "tri-edge", shapes);
  const edgeCA = board.segment(at, at, "tri-edge", shapes);
  const base = board.segment(at, at, "base-line", shapes);
  const lineL = board.line(at, at, "moving-line", shapes);
  const circleA = board.circle(at, 1, "circle-a", shapes);
  const circleB = board.circle(at, 1, "circle-b", shapes);

  const guideA = board.line(at, at, "stmt-line", guides);
  const guideB = board.line(at, at, "stmt-line", guides);
  const guideC = board.line(at, at, "stmt-line", guides);
  const markerA = board.segment(at, at, "stmt-marker", guides);
  const markerB = board.segment(at, at, "stmt-marker", guides);

  const radA = board.segment(at, at, "hint-thin-a", hintLayer);
  const radB = board.segment(at, at, "hint-thin-b", hintLayer);
  const bisA = board.segment(at, at, "hint-thin-a", hintLayer);
  const bisB = board.segment(at, at, "hint-thin-b", hintLayer);
  const touchTA = board.segment(at, at, "hint-thick-a", hintLayer);
  const touchPA = board.segment(at, at, "hint-thick-a", hintLayer);
  const touchTB = board.segment(at, at, "hint-thick-b", hintLayer);
  const touchPB = board.segment(at, at, "hint-thick-b", hintLayer);
  const sidePA = board.segment(at, at, "hint-side-a", hintLayer);
  const sidePB = board.segment(at, at, "hint-side-b", hintLayer);
  const sideK = board.segment(at, at, "hint-side-a", hintLayer);
  const sideL = board.segment(at, at, "hint-side-b", hintLayer);
  const bothSides = board.segment(at, at, "hint-base", hintLayer);

  const dotA = board.point(at, "vertex-dot", 3.5, dots);
  const dotB = board.point(at, "vertex-dot", 3.5, dots);
  const dotC = board.point(at, "vertex-dot", 3.5, dots);
  const dotK = board.point(at, "dot-a", 3, dots);
  const dotL = board.point(at, "dot-b", 3, dots);
  const dotM = board.point(at, "dot-a", 3, dots);
  const dotN = board.point(at, "dot-b", 3, dots);
  const dotS = board.point(at, "dot-a", 3, dots);
  const dotT = board.point(at, "dot-b", 3, dots);

  const text = {};
  for (const name of ["A", "B", "C", "O", "Q", "K", "L", "M", "N", "S", "T"]) {
    text[name] = board.label(at, name, "point-label", 7, -7, labels);
  }

  const handle = board.handle("P", state.P, {
    r: 8,
    step: 3,
    shift: 12,
    cls: "geom-handle point-handle",
    label: "Point P on the moving line. Drag it, or focus it and use the arrow keys to turn the line.",
    describe: (p) => "at " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
    clamp: (q) => Core.clampPoint(q),
    onMove: (p) => {
      state = Core.move(state, "P", p);
      render();
    },
    layer: handlesLayer,
  });

  function render() {
    const f = Core.compute(state);
    if (!f.valid) {
      // Compute()'s early return leaves the last drawing in place.
      say(Core.describe(f));
      if (window.Track) window.Track.state(state);
      return;
    }
    const { A, B, C, P } = f;

    edgeBC.set(B, C);
    edgeCA.set(C, A);
    base.set({ x: 0, y: A.y }, { x: Core.WIDTH, y: A.y });
    lineL.set(C, P);
    circleA.set(f.CircleA, f.CircleA.r);
    circleB.set(f.CircleB, f.CircleB.r);

    const hasStmt = state.showStatement;
    guideA.show(hasStmt); guideB.show(hasStmt); guideC.show(hasStmt);
    markerA.show(hasStmt); markerB.show(hasStmt);
    if (hasStmt) {
      guideA.set({ x: 0, y: f.lineAy }, { x: Core.WIDTH, y: f.lineAy });
      guideB.set({ x: 0, y: f.lineBy }, { x: Core.WIDTH, y: f.lineBy });
      guideC.set({ x: 0, y: C.y }, { x: Core.WIDTH, y: C.y });
      markerA.set({ x: 30, y: f.lineAy }, { x: 30, y: C.y });
      markerB.set({ x: 30, y: f.lineBy }, { x: 30, y: C.y });
    }

    const hint = state.showHint;
    for (const s of [radA, radB, bisA, bisB, touchTA, touchPA, touchTB, touchPB,
      sidePA, sidePB, sideK, sideL, bothSides]) s.show(hint);
    dotK.show(hint); dotL.show(hint); dotM.show(hint);
    dotN.show(hint); dotS.show(hint); dotT.show(hint);
    if (hint) {
      radA.set(f.CircleA, f.Ba);
      radB.set(f.CircleB, f.Bb);
      bisA.set(f.CircleA, A);
      bisB.set(f.CircleB, B);
      touchTA.set(C, f.Ta);
      touchPA.set(C, f.Pa);
      touchTB.set(C, f.Tb);
      touchPB.set(C, f.Pb);
      sidePA.set(A, f.Pa);
      sidePB.set(B, f.Pb);
      sideK.set(A, f.Ba);
      sideL.set(B, f.Bb);
      bothSides.set(A, B);
      dotK.set(f.Ba); dotL.set(f.Bb); dotM.set(f.Pa);
      dotN.set(f.Pb); dotS.set(f.Ta); dotT.set(f.Tb);
    }
    dotA.set(A); dotB.set(B); dotC.set(C);

    const spots = {
      A: [A, -16, -8], B: [B, 8, -8], C: [C, 8, -7],
      O: [f.CircleA, 8, -8], Q: [f.CircleB, 8, -8],
      K: [f.Ba, -12, 18], L: [f.Bb, 8, 18],
      M: [f.Pa, -16, -8], N: [f.Pb, 8, -8],
      S: [f.Ta, -16, -8], T: [f.Tb, 8, -8],
    };
    for (const name in spots) {
      const [p, dx, dy] = spots[name];
      const shown = state.showNames && (["A", "B", "C"].includes(name) || hint);
      text[name].show(shown).set(p, name, dx, dy);
    }

    handle.set(P);
    namesBox.checked = state.showNames;
    hintBox.checked = state.showHint;
    stmtBox.checked = state.showStatement;

    say(Core.describe(f));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  for (const [box, key] of [[namesBox, "showNames"], [hintBox, "showHint"], [stmtBox, "showStatement"]]) {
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
