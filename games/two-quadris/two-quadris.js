"use strict";

/*
 * Two Quadrilaterals, drawing and input only. The geometry is in
 * two-quadris-core.js: A, B, C, D slide round a circle (dragging is
 * projected onto the circle), the tangents at them form the outer
 * quadrilateral A'B'C'D', and M, K, P mark where the sidelines and
 * diagonals meet. Centre O and radius point R are draggable too.
 *
 * Shapes are created once and only updated on a redraw, so a handle keeps
 * keyboard focus. With "Extend lines" on, sidelines are drawn right across
 * the board (clipped by the viewBox); with it off they are the segments
 * between corners, exactly as the applet drew its tangent segments.
 * The inner quadrilateral's sides and the inner diagonals are drawn so
 * that M, K and P can be seen at all; the applet computed them but only
 * ever drew the tangent segments and (optionally) the outer diagonals.
 */

(function () {
  const Core = TwoQuadrisCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const boxes = {
    names: document.getElementById("names"),
    extendLines: document.getElementById("extendLines"),
    diagonals: document.getElementById("diagonals"),
  };

  let state = Core.start();
  const g0 = Core.geometry(state);

  /* Layers, back to front. */
  const back = board.layer("back");
  const guides = board.layer("guides");
  const diags = board.layer("diags");
  const dots = board.layer("dots");
  const names = board.layer("names");
  const top = board.layer("handles");

  const circle = board.circle(g0.O, g0.radius, "circle", back);
  const radiusBar = board.segment(g0.O, g0.R, "radius-bar", back);

  const outerSegs = [
    board.segment(g0.Ap, g0.Bp, "outer-side", guides),
    board.segment(g0.Bp, g0.Cp, "outer-side", guides),
    board.segment(g0.Cp, g0.Dp, "outer-side", guides),
    board.segment(g0.Dp, g0.Ap, "outer-side", guides),
  ];
  const outerLines = [
    board.line(g0.A, g0.Ap, "outer-line", guides),
    board.line(g0.B, g0.Bp, "outer-line", guides),
    board.line(g0.C, g0.Cp, "outer-line", guides),
    board.line(g0.D, g0.Dp, "outer-line", guides),
  ];
  const innerSegs = [
    board.segment(g0.A, g0.B, "inner-side", guides),
    board.segment(g0.B, g0.C, "inner-side", guides),
    board.segment(g0.C, g0.D, "inner-side", guides),
    board.segment(g0.D, g0.A, "inner-side", guides),
  ];
  const innerLines = [
    board.line(g0.A, g0.B, "inner-line", guides),
    board.line(g0.B, g0.C, "inner-line", guides),
    board.line(g0.C, g0.D, "inner-line", guides),
    board.line(g0.D, g0.A, "inner-line", guides),
  ];
  const outerDiags = [
    board.segment(g0.Ap, g0.Cp, "outer-diag", diags),
    board.segment(g0.Bp, g0.Dp, "outer-diag", diags),
  ];
  const innerDiags = [
    board.segment(g0.A, g0.C, "inner-diag", diags),
    board.segment(g0.B, g0.D, "inner-diag", diags),
  ];

  const outerDots = [g0.Ap, g0.Bp, g0.Cp, g0.Dp].map(
    (p) => board.point(p, "outer-point", 4, dots),
  );
  const mDot = board.point(g0.M, "meet-point", 5, dots);
  const kDot = board.point(g0.K, "meet-point", 5, dots);
  const pDot = board.point(g0.P, "meet-point", 5, dots);

  const PR = "\u2032";
  const labelDefs = [
    ["O", "O", 10, 15], ["A", "A", 10, 4], ["B", "B", 9, 13],
    ["C", "C", -17, -11], ["D", "D", 10, -11],
    ["Ap", "A" + PR, 9, -8], ["Bp", "B" + PR, -17, -8],
    ["Cp", "C" + PR, -8, -12], ["Dp", "D" + PR, 10, -8],
    ["M", "M", 9, -9], ["K", "K", 9, -9], ["P", "P", -15, 15],
  ];
  const labels = {};
  for (const [key, word, dx, dy] of labelDefs) {
    labels[key] = board.label(g0.O, word, "point-label", dx, dy, names);
  }

  const clampTo = (p, name) => Core.clampFor(state, name, p);
  const onMove = (p, name) => {
    state = Core.move(state, name, p);
    render();
  };
  const degrees = (name) => {
    const d = Math.round(((state.angles[name] * 180 / Math.PI) % 360 + 360) % 360);
    return `${d} degrees round the circle.`;
  };

  const handles = {};
  for (const key of ["A", "B", "C", "D"]) {
    handles[key] = board.handle(key, g0[key], {
      step: 5, shift: 15, r: 9, layer: top,
      clamp: clampTo, onMove,
      label: `Point ${key} on the circle. Drag it round the circle, or focus it and use the arrow keys.`,
      describe: (p, name) => degrees(name),
    });
  }
  handles.O = board.handle("O", g0.O, {
    step: 5, shift: 15, r: 9, layer: top,
    clamp: clampTo, onMove,
    label: "Centre O. Drag it, or focus it and use the arrow keys, to move the whole circle.",
  });
  handles.R = board.handle("R", g0.R, {
    step: 5, shift: 15, r: 8, cls: "geom-handle radius-handle", layer: top,
    clamp: clampTo, onMove,
    label: "Radius point R. Drag it away from or towards O, or focus it and use the arrow keys, to resize the circle.",
    describe: () => `Circle radius ${Math.round(state.radius)}.`,
  });

  /** #status is how the player's record sees an explored illustration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const g = Core.geometry(state);
    const ext = state.options.extendLines;

    circle.set(g.O, g.radius);
    radiusBar.set(g.O, g.R);
    handles.A.set(g.A); handles.B.set(g.B); handles.C.set(g.C); handles.D.set(g.D);
    handles.O.set(g.O); handles.R.set(g.R);

    const outerPairs = [[g.Ap, g.Bp], [g.Bp, g.Cp], [g.Cp, g.Dp], [g.Dp, g.Ap]];
    const tangentPairs = [[g.A, g.B], [g.B, g.C], [g.C, g.D], [g.D, g.A]];
    // The tangent line at a touchpoint is the outer side through it.
    const tangentLinePairs = [[g.B, g.Ap], [g.C, g.Bp], [g.D, g.Cp], [g.A, g.Dp]];
    for (let i = 0; i < 4; i++) {
      if (outerPairs[i][0] && outerPairs[i][1]) {
        outerSegs[i].set(outerPairs[i][0], outerPairs[i][1]);
      }
      outerSegs[i].show(g.valid && !ext);
      if (tangentLinePairs[i][0] && tangentLinePairs[i][1]) {
        outerLines[i].set(tangentLinePairs[i][0], tangentLinePairs[i][1]);
      }
      outerLines[i].show(g.valid && ext);
      innerSegs[i].show(!ext).set(tangentPairs[i][0], tangentPairs[i][1]);
      innerLines[i].show(ext).set(tangentPairs[i][0], tangentPairs[i][1]);
    }

    if (g.Ap && g.Cp) outerDiags[0].set(g.Ap, g.Cp);
    if (g.Bp && g.Dp) outerDiags[1].set(g.Bp, g.Dp);
    outerDiags[0].show(state.options.diagonals && g.valid);
    outerDiags[1].show(state.options.diagonals && g.valid);
    innerDiags[0].show(state.options.diagonals).set(g.A, g.C);
    innerDiags[1].show(state.options.diagonals).set(g.B, g.D);

    const outerPts = [g.Ap, g.Bp, g.Cp, g.Dp];
    for (let i = 0; i < 4; i++) {
      if (outerPts[i]) outerDots[i].set(outerPts[i]);
      outerDots[i].show(g.valid && !!outerPts[i]);
    }
    mDot.show(ext && !!g.M); if (g.M) mDot.set(g.M);
    kDot.show(ext && !!g.K); if (g.K) kDot.set(g.K);
    pDot.show(state.options.diagonals && !!g.P); if (g.P) pDot.set(g.P);

    const named = state.options.names;
    labels.O.set(g.O); labels.O.show(named);
    labels.A.set(g.A); labels.A.show(named);
    labels.B.set(g.B); labels.B.show(named);
    labels.C.set(g.C); labels.C.show(named);
    labels.D.set(g.D); labels.D.show(named);
    for (const key of ["Ap", "Bp", "Cp", "Dp"]) {
      if (g[key]) labels[key].set(g[key]);
      labels[key].show(named && g.valid && !!g[key]);
    }
    if (g.M) labels.M.set(g.M);
    if (g.K) labels.K.set(g.K);
    if (g.P) labels.P.set(g.P);
    labels.M.show(named && ext && !!g.M);
    labels.K.show(named && ext && !!g.K);
    labels.P.show(named && state.options.diagonals && !!g.P);

    say(Core.describe(state), Core.result(state));

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        O: g.O, R: g.R, radius: g.radius, angles: state.angles,
        A: g.A, B: g.B, C: g.C, D: g.D,
        Ap: g.Ap, Bp: g.Bp, Cp: g.Cp, Dp: g.Dp,
        M: g.M, K: g.K, P: g.P, valid: g.valid,
        options: state.options, claims: g.claims,
      });
    }
  }

  for (const key of Object.keys(boxes)) {
    boxes[key].checked = state.options[key];
    boxes[key].addEventListener("change", () => {
      state = Core.setOption(state, key, boxes[key].checked);
      render();
    });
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
