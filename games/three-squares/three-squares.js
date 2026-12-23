"use strict";

/*
 * Three Squares: drawing and input only. The geometry lives in
 * three-squares-core.js.
 *
 * Three equal squares sit in a row with diagonals from B to D, F and E.
 * Three checkboxes match the original applet's panel: Show names, Show angles
 * and Hint (which adds a second row of three squares to reveal the right
 * isosceles triangle BKD). There is nothing to win or lose.
 */

(() => {
  const Core = ThreeSquaresCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board(document.getElementById("board"));

  let state = Core.start();
  const g0 = Core.compute(state);
  const { A, B, C, D, E, F, K, G, H } = g0.points;
  const s = g0.layout.s;

  const backLayer = board.layer("back");
  const gridLayer = board.layer("grid");
  const lineLayer = board.layer("lines");
  const angleLayer = board.layer("angles");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");

  // Shaded right isosceles triangle BKD (shown with Hint)
  const hintTri = board.polygon([B, K, D], "hint-tri", backLayer);

  // Top row of 3 squares (always visible)
  board.el("rect", { x: A.x, y: A.y, width: 3 * s, height: s }, "sq-outline", gridLayer);
  board.segment({ x: A.x + s, y: A.y }, { x: A.x + s, y: A.y + s }, "sq-divider", gridLayer);
  board.segment({ x: A.x + 2 * s, y: A.y }, { x: A.x + 2 * s, y: A.y + s }, "sq-divider", gridLayer);

  // Lower row of 3 squares (shown with Hint)
  const lowerGrid = [
    board.el("rect", { x: D.x, y: D.y, width: 3 * s, height: s }, "sq-lower", gridLayer),
    board.segment({ x: D.x + s, y: D.y }, { x: D.x + s, y: D.y + s }, "sq-lower", gridLayer),
    board.segment({ x: D.x + 2 * s, y: D.y }, { x: D.x + 2 * s, y: D.y + s }, "sq-lower", gridLayer),
  ];

  // Top-row diagonals from B to D, F and E (always visible)
  board.segment(B, D, "diag", lineLayer);
  board.segment(B, F, "diag", lineLayer);
  board.segment(B, E, "diag", lineLayer);

  // Hint segments BK and DK forming right isosceles triangle BKD
  const hintSegs = [
    board.segment(B, K, "hint-seg", lineLayer),
    board.segment(D, K, "hint-seg", lineLayer),
  ];

  // Angle arcs (1 arc for α = ∠BDC, 2 arcs for β = ∠BFC = ∠CDK, 3 arcs for 45° = ∠BEC = ∠DBK)
  const arcAlpha = [
    board.angleArc(D, B, C, 38, "angle-arc angle-arc-1", angleLayer),
  ];
  const arcBeta = [30, 36].map((r) =>
    board.angleArc(F, B, C, r, "angle-arc angle-arc-2", angleLayer)
  );
  const arcGamma = [28, 34, 40].map((r) =>
    board.angleArc(E, B, C, r, "angle-arc angle-arc-3", angleLayer)
  );
  const arcCDK = [30, 36].map((r) =>
    board.angleArc(D, C, K, r, "angle-arc angle-arc-2", angleLayer)
  );
  const arcDBK = [28, 34, 40].map((r) =>
    board.angleArc(B, D, K, r, "angle-arc angle-arc-3", angleLayer)
  );

  // Right-angle square marker at K (MakeSquare in applet)
  const rightSq = board.polygon(g0.rightAngleSquare, "right-angle-sq", angleLayer);

  // Corner dots
  const upperDots = [A, B, C, D, E, F].map((p) => board.point(p, "dot", 3.5, markLayer));
  const lowerDots = [K, G, H].map((p) => board.point(p, "dot dot-lower", 3.5, markLayer));

  // Point labels matching the applet's U[0..5] and L[0..2]
  const upperLabels = [
    board.label(A, "A", "pt-label", -18, -10, labelLayer),
    board.label(B, "B", "pt-label", 10, -10, labelLayer),
    board.label(C, "C", "pt-label", 12, 6, labelLayer),
    board.label(D, "D", "pt-label", -22, 6, labelLayer),
    board.label(E, "E", "pt-label", 8, 22, labelLayer),
    board.label(F, "F", "pt-label", -18, 22, labelLayer),
  ];
  const lowerLabels = [
    board.label(K, "K", "pt-label pt-label-lower", -5, 24, labelLayer),
    board.label(G, "G", "pt-label pt-label-lower", 12, 16, labelLayer),
    board.label(H, "H", "pt-label pt-label-lower", -22, 16, labelLayer),
  ];

  const fmt = (n) => n.toFixed(1);

  /** A demo has no result: the status line only describes what is on screen. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const g = Core.compute(state);
    const { showNames, showAngles, hint } = state;

    hintTri.show(hint);
    lowerGrid[0].style.display = hint ? "" : "none";
    lowerGrid[1].show(hint);
    lowerGrid[2].show(hint);
    hintSegs.forEach((seg) => seg.show(hint));

    arcAlpha.forEach((a) => a.show(showAngles));
    arcBeta.forEach((a) => a.show(showAngles));
    arcGamma.forEach((a) => a.show(showAngles));
    arcCDK.forEach((a) => a.show(showAngles && hint));
    arcDBK.forEach((a) => a.show(showAngles && hint));
    rightSq.show(showAngles && hint);

    upperDots.forEach((d) => d.show(true));
    lowerDots.forEach((d) => d.show(hint));
    upperLabels.forEach((l) => l.show(showNames));
    lowerLabels.forEach((l) => l.show(showNames && hint));

    const a = g.angles;
    if (hint && showAngles) {
      say(
        `∠CDK = ∠BFC ≈ ${fmt(a.beta)}° (double arcs) and ∠BKD = 90°, so ∠BDC + ∠BFC = ∠BDK = 45° = ∠BEC (triple arcs).`
      );
    } else if (hint) {
      say(
        "A second row of three squares forms triangle BKD with BK = DK = √5 and a right angle at K, so ∠BDK = ∠DBK = 45°."
      );
    } else if (showAngles) {
      say(
        `∠BDC ≈ ${fmt(a.alpha)}° (1 arc), ∠BFC ≈ ${fmt(a.beta)}° (2 arcs) and ∠BEC = 45° (3 arcs): notice that ∠BDC + ∠BFC = ∠BEC.`
      );
    } else if (showNames) {
      say(
        "Three equal squares form rectangle ABCD with dividers at F and E. How are the angles ∠BDC, ∠BFC and ∠BEC related?"
      );
    } else {
      say(
        "Three equal squares sit side by side with three diagonals from the top-right corner. How are the three angles along the bottom related?"
      );
    }

    if (window.Track) window.Track.state(state);
  }

  const boxes = [
    ["nameBox", "showNames"],
    ["angleBox", "showAngles"],
    ["hintBox", "hint"],
  ];
  boxes.forEach(([id, flag]) => {
    const box = document.getElementById(id);
    box.checked = state[flag];
    box.addEventListener("change", () => {
      state = Core.withFlag(state, flag, box.checked);
      render();
    });
  });

  document.getElementById("resetBtn").addEventListener("click", () => {
    state = Core.start();
    boxes.forEach(([id, flag]) => {
      document.getElementById(id).checked = state[flag];
    });
    render();
  });

  board.onTheme(render);
  render();
})();
