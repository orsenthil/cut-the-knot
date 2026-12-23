"use strict";

/*
 * Two Circles In Square — the drawing and input, with all the geometry in
 * two-circles-in-square-core.js. The square, both circles and the points
 * A, B, C, D are fixed; E is the only draggable point and is kept on the
 * small circle, as the applet's RestrictToCircle kept it. F follows E on the
 * ray from B, and T is the second meeting of AF with the small circle.
 * The three checkboxes reproduce the applet panel's "names", "statement"
 * and "hint" switches; in the applet the hint also brings the statement
 * marks with it, and the statement point below AB is Dp instead of D.
 */

(function () {
  const Core = TwoCirclesInSquareCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const statementBox = document.getElementById("statementBox");
  const hintBox = document.getElementById("hintBox");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start({});

  /* Layers, back to front: circles and square, the moving segments, the
   * angle marks, the fixed dots and labels, then the handle on top. */
  const back = board.layer("back");
  const shapes = board.layer("shapes");
  const marks = board.layer("marks");
  const dots = board.layer("dots");
  const names = board.layer("names");
  const top = board.layer("handles");

  const smallCircle = board.circle(Core.SMALL.c, Core.SMALL.r, "small-circle", back);
  const bigCircle = board.circle(Core.BIG.c, Core.BIG.r, "big-circle", back);
  const square = board.polygon([Core.A, Core.B, Core.C, Core.D], "square", back);

  const rayBF = board.segment(Core.B, Core.START_F, "ray", shapes);
  const chordAF = board.segment(Core.A, Core.START_F, "chord-dashed", shapes);
  const chordAE = board.segment(Core.A, Core.START_E, "chord-dashed", shapes);
  const dpSeg = board.segment(Core.A, Core.Dp, "dp-seg", shapes);
  const hintSeg = board.segment(Core.B, Core.START_E, "hint-seg", marks);

  // The statement marks at A (radii 25 and 20 in the applet) and the hint
  // marks at B, where BT halves angle ABF.
  const arcStatement = board.angleArc(Core.A, Core.D, Core.START_F, 26, "angle-statement", marks);
  const arcEAF = board.angleArc(Core.A, Core.START_E, Core.START_F, 20, "angle-statement", marks);
  const arcHintF = board.angleArc(Core.B, Core.START_E, Core.START_F, 26, "angle-hint", marks);
  const arcHintA = board.angleArc(Core.B, Core.START_E, Core.A, 20, "angle-hint", marks);

  const dotA = board.point(Core.A, "fixed-dot", 4, dots);
  const dotB = board.point(Core.B, "fixed-dot", 4, dots);
  const dotC = board.point(Core.C, "fixed-dot", 4, dots);
  const dotD = board.point(Core.D, "fixed-dot", 4, dots);
  const dotMid = board.point(Core.MID, "fixed-dot", 4, dots);
  const dotF = board.point(Core.START_F, "fixed-dot", 4, dots);
  const dotT = board.point(Core.START_E, "hint-dot", 4, dots);

  const labelOffsets = {
    A: [-16, 18], B: [8, 18], C: [8, -8], D: [-16, -8],
    E: [10, 18], F: [-16, -10], T: [-18, 16], Dp: [8, 18],
  };
  const labels = {};
  for (const key of Object.keys(labelOffsets)) {
    labels[key] = board.label(Core.A, key === "Dp" ? "D′" : key, "point-label",
      labelOffsets[key][0], labelOffsets[key][1], names);
  }

  const handle = board.handle("E", state.E, {
    step: 4, shift: 12, r: 10, layer: top,
    label: "Point E on the small circle. Drag it, or focus it and use the arrow keys to move it round the circle.",
    describe: (p) => {
      const g = Core.geometry(Object.assign({}, state, { E: p }));
      const deg = (r) => (r * Core.DEG).toFixed(1) + "°";
      const name = g.below ? "∠D′AF" : "∠DAF";
      return `at (${Math.round(p.x)}, ${Math.round(p.y)}). ${name} = ∠EAF = ${deg(g.angles.EAF)}.`;
    },
    clamp: (p) => Core.clamp(p),
    onMove: (p) => {
      state = Core.move(state, p);
      render();
    },
  });

  /** `#status` is how the player's record sees an explored picture. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const g = Core.geometry(state);
    const statementOn = state.showStatement || state.showHint;

    handle.set(g.E);

    smallCircle.set(g.small.c, g.small.r);
    bigCircle.set(g.big.c, g.big.r);
    square.set([g.A, g.B, g.C, g.D]);

    rayBF.set(g.B, g.F);
    chordAF.set(g.A, g.F);
    chordAE.set(g.A, g.E);
    dpSeg.set(g.A, g.Dp).show(g.below && statementOn);
    hintSeg.set(g.B, g.T).show(state.showHint);

    arcStatement.set(g.A, g.statementPoint, g.F, 26).show(statementOn);
    arcEAF.set(g.A, g.E, g.F, 20).show(statementOn);
    arcHintF.set(g.B, g.T, g.F, 26).show(state.showHint);
    arcHintA.set(g.B, g.T, g.A, 20).show(state.showHint);

    dotA.set(g.A);
    dotB.set(g.B);
    dotC.set(g.C);
    dotD.set(g.D);
    dotMid.set(g.MID);
    dotF.set(g.F);
    dotT.set(g.T).show(state.showHint);

    labels.A.set(g.A).show(state.showNames);
    labels.B.set(g.B).show(state.showNames);
    labels.C.set(g.C).show(state.showNames);
    labels.D.set(g.D).show(state.showNames);
    labels.E.set(g.E).show(state.showNames);
    labels.F.set(g.F).show(state.showNames);
    labels.T.set(g.T).show(state.showNames && state.showHint);
    labels.Dp.set(g.Dp).show(state.showNames && g.below);

    say(Core.describe(state), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        E: g.E, F: g.F, T: g.T, A: g.A, B: g.B, MID: g.MID,
        small: g.small, big: g.big, angles: g.angles, below: g.below,
        options: {
          showNames: state.showNames,
          showStatement: state.showStatement,
          showHint: state.showHint,
        },
      });
    }
  }

  const boxes = { showNames: namesBox, showStatement: statementBox, showHint: hintBox };
  for (const key of Object.keys(boxes)) {
    const box = boxes[key];
    box.checked = state[key];
    box.addEventListener("change", () => {
      state = Core.setOption(state, key, box.checked);
      render();
    });
  }
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    namesBox.checked = state.showNames;
    statementBox.checked = state.showStatement;
    hintBox.checked = state.showHint;
    render();
  });

  // SVG colours are CSS classes, so a theme flip needs no recompute; redraw
  // anyway to keep the hook the shared Geom helper provides.
  board.onTheme(render);
  render();
})();
