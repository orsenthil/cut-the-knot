"use strict";

/*
 * The page for Zaslavsky: drawing and input only; all the geometry is in
 * zaslavsky-core.js. A 400 by 250 SVG board holds triangle ABC, its half-turn
 * image A'B'C' about P, the three parallels through A', B', C' in the
 * direction chosen by the dot R on its small circle, and the line through
 * the meeting points X, Y and Z. Drag A, B, C, P or R with a pointer, or
 * focus a handle and move it with the arrow keys (Shift for a bigger step).
 * The four checkboxes are the applet's "parallels", "line", "names" and
 * "extras". This is an illustration with nothing to win or lose, so the
 * status line never carries a win, loss or done class.
 */

(function () {
  const Core = ZaslavskyCore;
  const statusEl = document.getElementById("status");
  const parallelsBox = document.getElementById("parallelsBox");
  const lineBox = document.getElementById("lineBox");
  const namesBox = document.getElementById("namesBox");
  const extrasBox = document.getElementById("extrasBox");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  const guides = board.layer("guides");
  const shapes = board.layer("shapes");
  const dots = board.layer("dots");
  const labels = board.layer("labels");
  const handlesLayer = board.layer("handles");

  let state = Core.start();

  /**
   * Shows a line under the game. `kind` is "win", "lose", "done" or nothing;
   * those three classes are also how the player's record learns that a play
   * has ended. This is an illustration, so no kind is ever used here.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* All the objects are made once and only their attributes change, so a
     focused handle keeps its focus across a redraw. */
  const f0 = Core.compute(state);
  const far = (p) => Core.throughPoint(p, f0.dir);

  const triABC = board.polygon([f0.A, f0.B, f0.C], "tri-edge", shapes);
  const triRefl = board.polygon([f0.Ap, f0.Bp, f0.Cp], "refl-edge", shapes);
  const linkA = board.segment(f0.A, f0.Ap, "link", shapes);
  const linkB = board.segment(f0.B, f0.Bp, "link", shapes);
  const linkC = board.segment(f0.C, f0.Cp, "link", shapes);

  const parA = board.line(f0.Ap, far(f0.Ap), "parallel", guides);
  const parB = board.line(f0.Bp, far(f0.Bp), "parallel", guides);
  const parC = board.line(f0.Cp, far(f0.Cp), "parallel", guides);
  const goodLine = board.line(f0.X, f0.Y, "good-line", guides);

  const extraLineC = board.line(f0.C, far(f0.C), "extra-line", guides);
  const extraBA = board.segment(f0.B, f0.Ap, "extra-seg", guides);
  const extraAB = board.segment(f0.A, f0.Bp, "extra-seg", guides);
  const extraZZp = board.segment(f0.Z, f0.Zp, "extra-seg", guides);
  const extraZpN = board.segment(f0.Zp, f0.N, "extra-seg", guides);
  const extraZpK = board.segment(f0.Zp, f0.K, "extra-seg", guides);

  const dirCircle = board.circle(state.dirCentre, Core.DIR_RADIUS, "dir-circle", guides);
  const dirRadius = board.segment(state.dirCentre, state.R, "dir-radius", guides);
  const dirCentreDot = board.point(state.dirCentre, "centre-dot", 3, dots);

  const dotAp = board.point(f0.Ap, "refl-dot", 4, dots);
  const dotBp = board.point(f0.Bp, "refl-dot", 4, dots);
  const dotCp = board.point(f0.Cp, "refl-dot", 4, dots);
  const dotX = board.point(f0.X, "xyz-dot", 5, dots);
  const dotY = board.point(f0.Y, "xyz-dot", 5, dots);
  const dotZ = board.point(f0.Z, "xyz-dot", 5, dots);
  const dotN = board.point(f0.N, "extra-dot", 4, dots);
  const dotK = board.point(f0.K, "extra-dot", 4, dots);
  const dotZp = board.point(f0.Zp, "extra-dot", 4, dots);

  const labelWords = {
    A: "A", B: "B", C: "C", P: "P",
    Ap: "A′", Bp: "B′", Cp: "C′",
    X: "X", Y: "Y", Z: "Z", N: "N", K: "K", Zp: "Z′", R: "R",
  };
  const text = {};
  for (const name of Object.keys(labelWords)) {
    text[name] = board.label(f0.A, labelWords[name], "point-label", 7, -7, labels);
  }

  const clamp = (name) => (q) => Core.clampPoint(state, name, q);
  const onMove = (name) => (p) => {
    state = Core.move(state, name, p);
    render();
  };
  const handleNames = ["A", "B", "C", "P", "R"];
  const handles = {};
  for (const name of handleNames) {
    const isCentre = name === "P";
    const isDir = name === "R";
    handles[name] = board.handle(name, state[name], {
      r: isDir ? 7 : 8,
      step: 2,
      shift: 10,
      cls: isCentre ? "geom-handle centre-handle"
        : isDir ? "geom-handle dir-handle" : "geom-handle vertex-handle",
      label: isDir
        ? "Direction point R on the small circle. Drag it round the circle to turn the three parallel lines, or focus it and use the arrow keys."
        : isCentre
          ? "Centre point P. Drag it, or focus it and use the arrow keys to move it."
          : "Point " + name + " of the triangle. Drag it, or focus it and use the arrow keys to move it.",
      clamp: clamp(name),
      onMove: onMove(name),
      layer: handlesLayer,
    });
  }

  function render() {
    const f = Core.compute(state);
    const { A, B, C, P, Ap, Bp, Cp, X, Y, Z, N, K, Zp } = f;
    const at = (p, d) => Core.throughPoint(p, d);

    triABC.set([A, B, C]);
    triRefl.set([Ap, Bp, Cp]);
    linkA.set(A, Ap);
    linkB.set(B, Bp);
    linkC.set(C, Cp);

    parA.set(Ap, at(Ap, f.dir));
    parB.set(Bp, at(Bp, f.dir));
    parC.set(Cp, at(Cp, f.dir));
    const pair = Core.goodPair(f);
    if (pair) goodLine.set(pair[0], pair[1]);
    goodLine.show(state.showLine && !!pair);

    parA.show(state.showParallels);
    parB.show(state.showParallels);
    parC.show(state.showParallels);

    const showExtras = state.showExtras;
    extraLineC.set(C, at(C, f.dir));
    extraBA.set(B, Ap);
    extraAB.set(A, Bp);
    extraZZp.set(Z || C, Zp || C);
    extraZpN.set(Zp || C, N || C);
    extraZpK.set(Zp || C, K || C);
    extraLineC.show(showExtras);
    extraBA.show(showExtras);
    extraAB.show(showExtras);
    extraZZp.show(showExtras && !!Z && !!Zp);
    extraZpN.show(showExtras && !!Zp && !!N);
    extraZpK.show(showExtras && !!Zp && !!K);

    dirCircle.set(state.dirCentre, Core.DIR_RADIUS);
    dirRadius.set(state.dirCentre, state.R);
    dirCentreDot.set(state.dirCentre);

    dotAp.set(Ap); dotBp.set(Bp); dotCp.set(Cp);
    dotX.show(!!X).set(X || A);
    dotY.show(!!Y).set(Y || A);
    dotZ.show(!!Z).set(Z || A);
    dotN.show(showExtras && !!N).set(N || A);
    dotK.show(showExtras && !!K).set(K || A);
    dotZp.show(showExtras && !!Zp).set(Zp || A);

    const labelAt = {
      A: [A, -12, -10], B: [B, -14, 17], C: [C, 7, 17], P: [P, 9, -8],
      Ap: [Ap, 7, -8], Bp: [Bp, -16, -8], Cp: [Cp, 7, -8],
      X: [X, 7, 17], Y: [Y, 7, -8], Z: [Z, -14, 17],
      N: [N, -14, -8], K: [K, 7, -8], Zp: [Zp, 7, -8],
      R: [state.R, -24, -8],
    };
    for (const name in labelAt) {
      const [p, dx, dy] = labelAt[name];
      const isExtra = name === "N" || name === "K" || name === "Zp";
      const pointMissing = (name === "X" || name === "Y" || name === "Z" || isExtra) && !p;
      text[name].show(state.showNames && !pointMissing && (!isExtra || showExtras))
        .set(p || A, labelWords[name], dx, dy);
    }

    for (const name of handleNames) handles[name].set(state[name]);

    parallelsBox.checked = state.showParallels;
    lineBox.checked = state.showLine;
    namesBox.checked = state.showNames;
    extrasBox.checked = state.showExtras;

    say(Core.describe(f));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  for (const [box, key] of [
    [parallelsBox, "showParallels"], [lineBox, "showLine"],
    [namesBox, "showNames"], [extrasBox, "showExtras"],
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
