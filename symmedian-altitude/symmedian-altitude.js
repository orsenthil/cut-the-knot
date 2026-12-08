"use strict";

/*
 * The page for Symmedian in a Right Triangle: drawing and input only; the
 * geometry is in symmedian-altitude-core.js. A 400 by 300 SVG board holds the
 * right triangle ABC, the median CM and the altitude CH. Drag a corner with a
 * pointer, or focus a corner and use the arrow keys (Shift for a bigger step).
 * The four checkboxes mirror the applet's "Show" row: names, premise (equal
 * angles at C), statement (right angles at H) and hint (the isosceles triangle
 * AMC). This is an illustration with nothing to win, so the status line only
 * describes what is on the board.
 */

(function () {
  const Core = SymmedianAltitudeCore;
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const premiseBox = document.getElementById("premiseBox");
  const statementBox = document.getElementById("statementBox");
  const hintBox = document.getElementById("hintBox");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  const guides = board.layer("guides");
  const shapes = board.layer("shapes");
  const marks = board.layer("marks");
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

  const edgeAB = board.segment(state.A, state.B, "tri-edge", shapes);
  const edgeBC = board.segment(state.B, state.C, "tri-edge", shapes);
  const edgeCA = board.segment(state.C, state.A, "tri-edge", shapes);
  const median = board.segment(state.C, state.A, "median", shapes);
  const altitude = board.segment(state.C, state.A, "altitude", shapes);
  const shiftA = board.segment(state.A, state.A, "shift-line", guides);
  const shiftM = board.segment(state.A, state.A, "shift-line", guides);
  const shiftB = board.segment(state.A, state.A, "shift-line", guides);
  const copyAM = board.segment(state.A, state.A, "compare-line", guides);
  const copyMB = board.segment(state.A, state.A, "compare-line", guides);

  // Small solid arrow heads: the applet drew these with MoveableVector.
  function arrowHead(at, towards, size) {
    const dx = towards.x - at.x, dy = towards.y - at.y;
    const d = Math.hypot(dx, dy) || 1;
    const ux = dx / d, uy = dy / d;
    const tip = { x: towards.x, y: towards.y };
    const base = { x: tip.x - ux * size, y: tip.y - uy * size };
    return [
      tip,
      { x: base.x - uy * size * 0.45, y: base.y + ux * size * 0.45 },
      { x: base.x + uy * size * 0.45, y: base.y - ux * size * 0.45 },
    ];
  }
  const headA = board.polygon([state.A], "shift-arrow", guides);
  const headM = board.polygon([state.A], "shift-arrow", guides);
  const headB = board.polygon([state.A], "shift-arrow", guides);
  const headAM = board.polygon([state.A], "compare-arrow", guides);
  const headMA = board.polygon([state.A], "compare-arrow", guides);
  const headMB = board.polygon([state.A], "compare-arrow", guides);
  const headBM = board.polygon([state.A], "compare-arrow", guides);

  const rightC = board.rightAngle(state.C, state.A, state.B, 11, "right-mark", marks);
  const rightHC = board.rightAngle(state.A, state.C, state.B, 11, "right-mark", marks);
  const rightHB = board.rightAngle(state.A, state.C, state.B, 11, "right-mark", marks);
  const arcACM = board.angleArc(state.C, state.A, state.A, 22, "angle-mark", marks);
  const arcBCH = board.angleArc(state.C, state.B, state.A, 30, "angle-mark", marks);
  const arcCAB = board.angleArc(state.A, state.C, state.B, 22, "hint-arc", marks);
  const arcMCA = board.angleArc(state.C, state.A, state.B, 38, "hint-arc", marks);

  const dotM = board.point(state.A, "median-dot", 4, dots);
  const dotH = board.point(state.A, "altitude-dot", 4, dots);
  const dotAp = board.point(state.A, "shift-dot", 3, dots);
  const dotMp = board.point(state.A, "shift-dot", 3, dots);
  const dotBp = board.point(state.A, "shift-dot", 3, dots);

  const text = {};
  for (const name of ["A", "B", "C", "H", "M"]) {
    text[name] = board.label(state.A, name, "point-label", 8, -8, labels);
  }

  const handles = {};
  for (const name of ["A", "B", "C"]) {
    handles[name] = board.handle(name, state[name], {
      r: 9,
      step: 2,
      shift: 10,
      cls: "geom-handle vertex-handle",
      label: "Point " + name + " of the triangle. Drag it, or focus it and use the arrow keys.",
      describe: (p) => "now at " + Math.round(p.x) + ", " + Math.round(p.y),
      clamp: (q) => Core.clampPoint(state, name, q),
      onMove: (p) => {
        state = Core.move(state, name, p);
        render();
      },
      layer: handlesLayer,
    });
  }

  function render() {
    const f = Core.compute(state);
    const { A, B, C, M, H } = f;

    edgeAB.set(A, B);
    edgeBC.set(B, C);
    edgeCA.set(C, A);
    median.set(C, M).show(true);
    altitude.set(C, H).show(f.valid);
    dotM.set(M, 4).show(true);
    dotH.set(H, 4).show(f.valid);

    // The premise overlay: the right angle at C, the equal angles at C, and
    // A, M, B moved 30 px along CH so their offsets can be compared.
    const premise = state.showPremise && f.valid;
    rightC.show(premise).set(C, A, B, 11);
    arcACM.show(premise).set(C, A, M, 22);
    arcBCH.show(premise).set(C, B, H, 30);
    shiftA.show(premise).set(A, f.Ap);
    shiftM.show(premise).set(M, f.Mp);
    shiftB.show(premise).set(B, f.Bp);
    copyAM.show(premise).set(f.Ap, f.Mp);
    copyMB.show(premise).set(f.Mp, f.Bp);
    const back = (p) => ({ x: p.x - f.v.x, y: p.y - f.v.y });
    headA.show(premise).set(arrowHead(back(f.Ap), f.Ap, 7));
    headM.show(premise).set(arrowHead(back(f.Mp), f.Mp, 7));
    headB.show(premise).set(arrowHead(back(f.Bp), f.Bp, 7));
    headAM.show(premise).set(arrowHead(f.Ap, f.Mp, 6));
    headMA.show(premise).set(arrowHead(f.Mp, f.Ap, 6));
    headMB.show(premise).set(arrowHead(f.Mp, f.Bp, 6));
    headBM.show(premise).set(arrowHead(f.Bp, f.Mp, 6));
    dotAp.show(premise).set(f.Ap, 3);
    dotMp.show(premise).set(f.Mp, 3);
    dotBp.show(premise).set(f.Bp, 3);

    // The statement overlay: CH is perpendicular to AB at H.
    const statement = state.showStatement && f.valid;
    rightHC.show(statement).set(H, C, B, 11);
    rightHB.show(statement).set(H, C, A, 11);

    // The hint overlay: angle CAB matches angle MCA, which matches angle BCH.
    const hint = state.showHint && f.valid;
    arcCAB.show(hint).set(A, C, B, 22);
    arcMCA.show(hint).set(C, M, A, 38);

    const spots = {
      A: [A, 9, 18], B: [B, -17, -8], C: [C, -17, 18],
      H: [H, 8, -8], M: [M, 8, 18],
    };
    for (const name in spots) {
      const [p, dx, dy] = spots[name];
      const exists = name === "M" ? Core.dist(H, M) > 10 : true;
      text[name].show(state.showNames && exists && (name !== "H" || f.valid)).set(p, name, dx, dy);
    }

    for (const name of ["A", "B", "C"]) handles[name].set(state[name]);
    namesBox.checked = state.showNames;
    premiseBox.checked = state.showPremise;
    statementBox.checked = state.showStatement;
    hintBox.checked = state.showHint;

    say(Core.describe(state, f));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  for (const [box, key] of [
    [namesBox, "showNames"],
    [premiseBox, "showPremise"],
    [statementBox, "showStatement"],
    [hintBox, "showHint"],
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
