"use strict";

/*
 * Three Incircles in a Right Triangle: drawing and input only.
 * The geometry lives in three-incircles-in-right-triangle-core.js.
 *
 * Vertex C is a draggable, keyboard-accessible SVG handle constrained to the
 * upper Thales semicircle on diameter AB so angle ACB stays 90 degrees.
 * A checkbox toggles point names (matching the applet's Show names), and
 * Reset restores the starting triangle. There is nothing to win or lose.
 */

(() => {
  const Core = ThreeIncirclesInRightTriangleCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board(document.getElementById("board"));

  let state = Core.start();

  const guideLayer = board.layer("guides");
  const circleLayer = board.layer("circles");
  const triLayer = board.layer("triangle");
  const radiiLayer = board.layer("radii");
  const barLayer = board.layer("bars");
  const dotLayer = board.layer("dots");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  // Thales semicircle guide showing the track that C moves along.
  board.el(
    "path",
    {
      d: `M ${Core.A.x} ${Core.A.y} A ${Core.RADIUS} ${Core.RADIUS} 0 0 1 ${Core.B.x} ${Core.B.y}`,
    },
    "thales-arc",
    guideLayer
  );

  // Subtle horizontal guide from C across to the comparison bars.
  const levelGuide = board.segment(Core.A, Core.B, "level-guide", guideLayer);
  const rightC = board.rightAngle(Core.A, Core.B, Core.A, 11, "right-angle", guideLayer);
  const rightD = board.rightAngle(Core.A, Core.B, Core.A, 9, "right-angle", guideLayer);

  // Three dashed incircles: ABC (main), ADC (left), BDC (right).
  const circleMain = board.circle({ x: 0, y: 0 }, 1, "incircle incircle-main", circleLayer);
  const circleLeft = board.circle({ x: 0, y: 0 }, 1, "incircle incircle-left", circleLayer);
  const circleRight = board.circle({ x: 0, y: 0 }, 1, "incircle incircle-right", circleLayer);

  // Triangle ABC edges.
  const edgeAB = board.segment(Core.A, Core.B, "triangle-edge", triLayer);
  const edgeBC = board.segment(Core.B, Core.A, "triangle-edge", triLayer);
  const edgeCA = board.segment(Core.A, Core.B, "triangle-edge", triLayer);

  // Altitude CD and the three vertical inradii to hypotenuse AB.
  const segCD = board.segment(Core.A, Core.B, "seg-altitude", radiiLayer);
  const segR2 = board.segment(Core.A, Core.B, "seg-left", radiiLayer);
  const segR1 = board.segment(Core.A, Core.B, "seg-main", radiiLayer);
  const segR3 = board.segment(Core.A, Core.B, "seg-right", radiiLayer);

  // Side-by-side comparison bars (ShowBars): altitude CD vs stacked r2 + r1 + r3.
  const barBase = board.segment(
    { x: Core.CX + Core.RADIUS + 20, y: Core.CY },
    { x: Core.CX + Core.RADIUS + 40, y: Core.CY },
    "bar-base",
    barLayer
  );
  const barAlt = board.segment(Core.A, Core.B, "bar-altitude", barLayer);
  const barLeft = board.segment(Core.A, Core.B, "bar-left", barLayer);
  const barMain = board.segment(Core.A, Core.B, "bar-main", barLayer);
  const barRight = board.segment(Core.A, Core.B, "bar-right", barLayer);

  // Points: vertices A, B, altitude foot D, incenters and tangency feet L, I, R.
  board.point(Core.A, "dot dot-vertex", 4, dotLayer);
  board.point(Core.B, "dot dot-vertex", 4, dotLayer);
  const dotD = board.point(Core.A, "dot dot-foot", 3.8, dotLayer);
  const dotO1 = board.point(Core.A, "dot dot-main", 3.5, dotLayer);
  const dotO2 = board.point(Core.A, "dot dot-left", 3.5, dotLayer);
  const dotO3 = board.point(Core.A, "dot dot-right", 3.5, dotLayer);
  const dotI = board.point(Core.A, "dot dot-main", 3, dotLayer);
  const dotL = board.point(Core.A, "dot dot-left", 3, dotLayer);
  const dotR = board.point(Core.A, "dot dot-right", 3, dotLayer);

  // Point labels (shown when "names" is checked).
  const lblA = board.label(Core.A, "A", "pt-label vertex-label", -14, 17, labelLayer);
  const lblB = board.label(Core.B, "B", "pt-label vertex-label", 7, 17, labelLayer);
  const lblC = board.label(Core.A, "C", "pt-label vertex-label", 0, -16, labelLayer);
  const lblD = board.label(Core.A, "D", "pt-label foot-label", -5, 19, labelLayer);
  const lblO1 = board.label(Core.A, "O\u2081", "pt-label main-label", 6, -4, labelLayer);
  const lblO2 = board.label(Core.A, "O\u2082", "pt-label left-label", -19, -4, labelLayer);
  const lblO3 = board.label(Core.A, "O\u2083", "pt-label right-label", 6, -4, labelLayer);
  const lblBarH = board.label(
    { x: Core.CX + Core.RADIUS + 23, y: Core.CY },
    "h",
    "pt-label bar-label",
    0,
    17,
    labelLayer
  );
  const lblBarSum = board.label(
    { x: Core.CX + Core.RADIUS + 34, y: Core.CY },
    "\u03A3r",
    "pt-label bar-label",
    0,
    17,
    labelLayer
  );

  const fmt = (n) => (Math.abs(n) < 0.05 ? "0.0" : n.toFixed(1));

  /** A demo has no win or loss: the status line describes the current triangle. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const handleC = board.handle("C", Core.pointForAngle(state.angle), {
    r: 12,
    step: 8,
    shift: 20,
    cls: "geom-handle vertex-handle",
    layer: handleLayer,
    label: "Corner C on the semicircle. Drag it, or focus it and use the arrow keys, to reshape the right triangle.",
    describe: () => `angle ${Math.round((state.angle * 180) / Math.PI)} degrees along the semicircle`,
    clamp: (q) => Core.pointForAngle(Core.angleFromPoint(q)),
    onMove: (p) => {
      state = Core.withPoint(state, p);
      render();
    },
  });

  function render() {
    const g = Core.compute(state);
    const show = g.valid;

    edgeAB.set(g.A, g.B);
    edgeBC.set(g.B, g.C);
    edgeCA.set(g.C, g.A);

    handleC.set(g.C);

    if (!show) {
      [circleMain, circleLeft, circleRight, segCD, segR1, segR2, segR3,
        barAlt, barLeft, barMain, barRight, barBase, levelGuide, rightC, rightD,
        dotD, dotO1, dotO2, dotO3, dotI, dotL, dotR,
        lblA, lblB, lblC, lblD, lblO1, lblO2, lblO3, lblBarH, lblBarSum]
        .forEach((s) => s.show(false));
      say("Move corner C away from A or B to form a right triangle.");
      if (window.Track) window.Track.state(state);
      return;
    }

    barBase.show(true);
    levelGuide.set(g.C, { x: g.bars.left.x + 5, y: g.C.y }).show(true);
    rightC.set(g.C, g.A, g.B, 11).show(g.a > 24 && g.b > 24);
    const dSide = g.D.x >= Core.CX ? g.A : g.B;
    rightD.set(g.D, g.C, dSide, 9).show(g.h > 18);

    circleMain.set(g.circleI.center, g.r1).show(true);
    circleLeft.set(g.circleL.center, g.r2).show(true);
    circleRight.set(g.circleR.center, g.r3).show(true);

    segCD.set(g.C, g.D).show(true);
    segR2.set(g.circleL.center, g.L).show(true);
    segR1.set(g.circleI.center, g.I).show(true);
    segR3.set(g.circleR.center, g.R).show(true);

    barAlt.set({ x: g.bars.altitude.x, y: g.bars.altitude.y0 }, { x: g.bars.altitude.x, y: g.bars.altitude.y1 }).show(true);
    barLeft.set({ x: g.bars.left.x, y: g.bars.left.y0 }, { x: g.bars.left.x, y: g.bars.left.y1 }).show(true);
    barMain.set({ x: g.bars.main.x, y: g.bars.main.y0 }, { x: g.bars.main.x, y: g.bars.main.y1 }).show(true);
    barRight.set({ x: g.bars.right.x, y: g.bars.right.y0 }, { x: g.bars.right.x, y: g.bars.right.y1 }).show(true);

    dotD.set(g.D).show(true);
    dotO1.set(g.circleI.center).show(true);
    dotO2.set(g.circleL.center).show(true);
    dotO3.set(g.circleR.center).show(true);
    dotI.set(g.I).show(true);
    dotL.set(g.L).show(true);
    dotR.set(g.R).show(true);

    const names = state.showNames;
    lblA.set(g.A).show(names);
    lblB.set(g.B).show(names);
    const cOffX = g.C.x < Core.CX ? -15 : 8;
    lblC.set(g.C, "C", cOffX, -14).show(names);
    lblD.set(g.D).show(names);
    lblO1.set(g.circleI.center).show(names && g.r1 > 10);
    lblO2.set(g.circleL.center).show(names && g.r2 > 10);
    lblO3.set(g.circleR.center).show(names && g.r3 > 10);
    lblBarH.show(names);
    lblBarSum.show(names);

    say(
      `r\u2081 = ${fmt(g.r1)}, r\u2082 = ${fmt(g.r2)}, r\u2083 = ${fmt(g.r3)} \u2014 sum r\u2081 + r\u2082 + r\u2083 = ${fmt(g.sum)}, altitude CD = ${fmt(g.h)}.`
    );

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  const nameBox = document.getElementById("nameBox");
  nameBox.checked = state.showNames;
  nameBox.addEventListener("change", () => {
    state = Core.withShowNames(state, nameBox.checked);
    render();
  });

  document.getElementById("resetBtn").addEventListener("click", () => {
    state = Core.start();
    nameBox.checked = state.showNames;
    render();
  });

  board.onTheme(render);
  render();
})();
