"use strict";

/*
 * The page for Mixtilinear Construction: drawing and input only. Every rule
 * and every geometric step is in mixtilinear-construction-core.js. The board
 * shows the triangle, its incircle and circumcircle, the small circle in
 * angle A, and (when asked) the two hint layers of the original applet.
 * A, B and C are focusable handles: drag them or nudge them with the arrow
 * keys. Shapes are made once and re-set on every redraw, so focus stays with
 * the handle the player is using.
 */

(function () {
  const Core = MixtilinearConstructionCore;
  const Geom = window.Geom;
  const statusEl = document.getElementById("status");
  const namesChk = document.getElementById("namesChk");
  const hint1Chk = document.getElementById("hint1Chk");
  const hint2Chk = document.getElementById("hint2Chk");
  const resetBtn = document.getElementById("resetBtn");
  const board = Geom.board(document.getElementById("board"));
  const { clamp } = Geom;

  let state = Core.start({});
  const seed = state.A;

  const layers = ["guides", "circles", "construction", "hint1", "hint2", "dots", "labels", "handles"]
    .map((name) => board.layer(name));
  const [guides, circles, construction, hint1Layer, hint2Layer, dots, labels, handleLayer] = layers;

  const tri = board.polygon([seed, seed, seed], "tri", guides);
  const circum = board.circle(seed, 1, "circum", guides);
  const incircle = board.circle(seed, 1, "incircle", circles);
  const mixtilinear = board.circle(seed, 1, "mixtilinear", circles);
  const bisector = board.segment(seed, seed, "bisector", construction);
  const perpendicular = board.segment(seed, seed, "perpendicular", construction);
  const radius1 = board.segment(seed, seed, "radius-line", construction);
  const radius2 = board.segment(seed, seed, "radius-line", construction);
  const radius3 = board.segment(seed, seed, "radius-line", construction);

  // Hint 1: the incircle's own spokes and the angle marks used by the applet.
  const h1 = ["IB", "IC", "IF", "IG"].map((n) => board.segment(seed, seed, "pink-line", hint1Layer));
  const h1Angles = ["atA", "atB", "atC", "atG", "atF", "atD", "atE"]
    .map((n) => board.angleArc(seed, seed, seed, 16, "angle-mark", hint1Layer));
  const rightAngles = Array.from({ length: 6 }, () =>
    board.rightAngle(seed, seed, seed, 9, "right-mark", hint1Layer));

  // Hint 2: the inversion-style guide through O, K, Ap, M and X.
  const h2 = ["OK", "KE", "EX", "OA", "OM", "OX"]
    .map((n) => board.segment(seed, seed, "dash-line", hint2Layer));

  const dotSpecs = [
    ["I", "dot-i", 4.5], ["Ap", "dot-touch", 4.5], ["D", "dot-touch", 3.5],
    ["E", "dot-touch", 3.5], ["K", "dot-centre", 5.5], ["F", "dot-hint", 3.5],
    ["G", "dot-hint", 3.5], ["O", "dot-hint", 4], ["M", "dot-hint", 3.5],
    ["X", "dot-hint", 3.5],
  ];
  const dotsById = {};
  dotSpecs.forEach(([key, cls, r]) => { dotsById[key] = board.point(seed, cls, r, dots); });

  const labelSpecs = [
    ["A", "A", 8, -8], ["B", "B", -15, 15], ["C", "C", 8, 15],
    ["I", "I", 8, -8], ["K", "K", 8, 14], ["D", "D", -16, 14],
    ["E", "E", 8, -8], ["Ap", "A'", 8, -8], ["F", "F", -15, 14],
    ["G", "G", 8, -8], ["O", "O", 8, -8], ["M", "M", 8, -8], ["X", "X", 8, -8],
  ];
  const labelsById = {};
  labelSpecs.forEach(([key, text, dx, dy]) => {
    labelsById[key] = board.label(seed, text, "point-label", dx, dy, labels);
  });

  /**
   * The shared status line. There is no win, loss or ending in this applet,
   * so `kind` is unused here; the illustration counts as explored once seen.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function place(key, point, on) {
    const shape = labelsById[key];
    if (on && point && Number.isFinite(point.x) && Number.isFinite(point.y)) shape.show(true).set(point);
    else shape.show(false);
  }

  function render() {
    const f = Core.figure(state);
    const ok = f.valid;
    const at = (p) => (ok && p && Number.isFinite(p.x) && Number.isFinite(p.y) ? p : seed);

    tri.set([state.A, state.B, state.C]);
    if (ok) circum.show(true).set(f.O, f.circumcircle.radius); else circum.show(false);
    if (ok) incircle.show(true).set(f.I, f.r); else incircle.show(false);
    if (ok) mixtilinear.show(true).set(f.K, f.rA); else mixtilinear.show(false);

    bisector.show(ok).set(at(state.A), at(f.K));
    perpendicular.show(ok).set(at(f.I), at(f.throughI));
    radius1.show(ok).set(at(f.K), at(f.Ap));
    radius2.show(ok).set(at(f.K), at(f.D));
    radius3.show(ok).set(at(f.K), at(f.E));

    const h1On = ok && !!state.hint1;
    const spokePairs = [[f.I, state.B], [f.I, state.C], [f.I, f.F], [f.I, f.G]];
    h1.forEach((shape, i) => {
      shape.show(h1On);
      if (h1On) shape.set(at(spokePairs[i][0]), at(spokePairs[i][1]));
    });
    const angleTriples = [
      [state.B, state.A, state.C], [state.C, state.B, state.A], [state.A, state.C, state.B],
      [f.G, f.I, f.E], [f.F, f.I, f.D], [f.K, f.D, f.I], [f.K, f.E, f.I],
    ];
    h1Angles.forEach((shape, i) => {
      shape.show(h1On);
      if (h1On) shape.set(at(angleTriples[i][0]), at(angleTriples[i][1]), at(angleTriples[i][2]), 16);
    });
    const rightTriples = [
      [f.D, state.B, f.K], [f.E, state.C, f.K], [f.I, f.D, f.K],
      [f.I, f.E, f.K], [f.F, f.I, state.B], [f.G, f.I, state.C],
    ];
    rightAngles.forEach((shape, i) => {
      shape.show(h1On);
      if (h1On) shape.set(at(rightTriples[i][0]), at(rightTriples[i][1]), at(rightTriples[i][2]), 9);
    });

    const h2On = ok && !!state.hint2;
    const dashPairs = [[f.O, f.Ap], [f.K, f.E], [f.X, f.E], [f.O, state.A], [f.O, f.M], [f.O, f.X]];
    h2.forEach((shape, i) => {
      shape.show(h2On);
      if (h2On) shape.set(at(dashPairs[i][0]), at(dashPairs[i][1]));
    });

    dotSpecs.forEach(([key]) => {
      const hinted = ["F", "G"].includes(key) ? state.hint1 :
        ["O", "M", "X"].includes(key) ? state.hint2 : true;
      dotsById[key].show(ok && hinted).set(at(f[key]));
    });

    const names = !!state.showNames;
    place("A", state.A, names);
    place("B", state.B, names);
    place("C", state.C, names);
    place("I", f.I, names && ok);
    place("K", f.K, names && ok);
    place("D", f.D, names && ok);
    place("E", f.E, names && ok);
    place("Ap", f.Ap, names && ok);
    place("F", f.F, names && ok && state.hint1);
    place("G", f.G, names && ok && state.hint1);
    place("O", f.O, names && ok && state.hint2);
    place("M", f.M, names && ok && state.hint2);
    place("X", f.X, names && ok && state.hint2);

    handles[0].set(state.A);
    handles[1].set(state.B);
    handles[2].set(state.C);

    if (ok) {
      const expected = f.rA * f.cos2;
      say(`Incircle radius ${f.r.toFixed(1)}. Mixtilinear radius ${f.rA.toFixed(1)}. ` +
        `r_A × cos²(A/2) = ${expected.toFixed(1)} — the page's formula holds.`, null);
    } else {
      say("Those points do not leave room for the construction. Move A, B or C apart a little.", null);
    }

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(Core.position(state));
  }

  function update(point, q) {
    const next = Core.move(state, { point, x: q.x, y: q.y });
    if (next) {
      state = next;
      render();
    }
  }

  const clampToBoard = (q) => ({ x: clamp(q.x, 10, 490), y: clamp(q.y, 12, 388) });
  const handles = ["A", "B", "C"].map((name, i) =>
    board.handle(name, [state.A, state.B, state.C][i], {
      r: 10, step: 3, shift: 12, layer: handleLayer,
      label: "Point " + name + " of the triangle. Drag it, or focus it and use the arrow keys to move it.",
      clamp: clampToBoard,
      onMove: (p) => update(name, p),
    }));

  namesChk.addEventListener("change", () => {
    state = { ...state, showNames: namesChk.checked };
    render();
  });
  hint1Chk.addEventListener("change", () => {
    state = { ...state, hint1: hint1Chk.checked };
    render();
  });
  hint2Chk.addEventListener("change", () => {
    state = { ...state, hint2: hint2Chk.checked };
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.start({ showNames: namesChk.checked, hint1: hint1Chk.checked, hint2: hint2Chk.checked });
    render();
  });

  board.onTheme(() => render());
  render();
})();
