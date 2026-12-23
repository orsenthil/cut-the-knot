"use strict";

/*
 * The page for Ortho Circum: drawing and input only; the geometry is in
 * ortho-circum-core.js. The SVG holds a triangle ABC and a free point P. The
 * circumcircle, the three pedal feet on the sides, and the three second
 * crossings of the cevians with the circle are drawn as reusable SVG shapes;
 * a redraw only updates their attributes, so a focused handle keeps focus.
 * The five checkboxes are the applet's "Show names / pedal / circumcevian /
 * Hint #1 / Hint #2" switches, and Reset restores the starting drawing.
 */

(function () {
  const Core = OrthoCircumCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const pedalBox = document.getElementById("pedalBox");
  const circumBox = document.getElementById("circumBox");
  const hint1Box = document.getElementById("hint1Box");
  const hint2Box = document.getElementById("hint2Box");
  const newBtn = document.getElementById("newBtn");

  const fmt = (v) => (Number.isFinite(v) ? v.toFixed(1) : "—");
  const finite = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);
  let state = Core.start();

  /* Paint order: guides first, objects next, labels and handles last. */
  const circleLayer = board.layer("circle");
  const hintCirclesLayer = board.layer("hint-circles");
  const sidesLayer = board.layer("sides");
  const ceviansLayer = board.layer("cevians");
  const pedalLayer = board.layer("pedal");
  const hintLinesLayer = board.layer("hint-lines");
  const arcsLayer = board.layer("arcs");
  const dotsLayer = board.layer("dots");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  const circumcircle = board.circle(state.circle, state.circle.r, "circum-circle", circleLayer);
  const sides = [0, 1, 2].map(() => board.segment(state.A, state.B, "tri-side", sidesLayer));
  const cevians = [0, 1, 2].map(() => board.line(state.A, state.P, "cevian", ceviansLayer));
  const circSides = [0, 1, 2].map(() => board.line(state.A, state.B, "circ-side", ceviansLayer));
  const pedalSegs = [0, 1, 2].map(() => board.segment(state.P, state.A, "pedal-seg", pedalLayer));
  const pedalSides = [0, 1, 2].map(() => board.segment(state.A, state.B, "pedal-side", pedalLayer));
  const hintCircles = [0, 1, 2].map(() => board.circle(state.circle, 1, "hint-circle", hintCirclesLayer));
  const hint1Lines = [0, 1, 2].map(() => board.segment(state.A, state.B, "hint1-line", hintLinesLayer));
  const hint2Lines = [0, 1, 2].map(() => board.line(state.A, state.B, "hint2-cevian", hintLinesLayer));
  const hint2Chords = [0, 1, 2].map(() => board.line(state.A, state.B, "hint2-chord", hintLinesLayer));
  const arcs1 = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
    .map(() => board.angleArc(state.A, state.B, state.C, 15, "angle-arc one", arcsLayer));
  const arcs2 = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
    .map(() => board.angleArc(state.A, state.B, state.C, 25, "angle-arc two", arcsLayer));
  const footDots = [0, 1, 2].map(() => board.point(state.A, "foot-dot", 4, dotsLayer));
  const crossDots = [0, 1, 2].map(() => board.point(state.A, "cross-dot", 4.5, dotsLayer));

  const vertexLabels = [
    board.label(state.A, "A", "glabel", -17, -9, labelsLayer),
    board.label(state.B, "B", "glabel", -17, -9, labelsLayer),
    board.label(state.C, "C", "glabel", -17, 18, labelsLayer),
    board.label(state.P, "P", "glabel point-label", 9, -10, labelsLayer),
  ];
  const footLabels = [0, 1, 2].map(() =>
    board.label(state.A, "A[P]", "glabel foot-label", -22, -8, labelsLayer));
  const crossLabels = [0, 1, 2].map(() =>
    board.label(state.A, "(P)", "glabel cross-label", 8, -8, labelsLayer));

  /**
   * The line under the picture. An illustration has no win or loss, so `kind`
   * is never "win" or "lose"; the record reads the position through
   * Track.state instead of through a result.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function arcVisible(a) {
    return finite(a.vertex) && finite(a.p) && finite(a.q) &&
      Math.hypot(a.p.x - a.vertex.x, a.p.y - a.vertex.y) > 1e-6 &&
      Math.hypot(a.q.x - a.vertex.x, a.q.y - a.vertex.y) > 1e-6;
  }

  function render() {
    const d = Core.compute(state);
    const V = d.V;
    const circleOK = finite(state.circle) && Number.isFinite(state.circle.r) &&
      state.circle.r > 1e-6 && state.circle.r < board.viewBox.width * 4;
    const shapesOK = V.every(finite) && finite(state.P);
    const pedalOK = shapesOK && d.feet.every(finite);
    const crossOK = shapesOK && circleOK && d.cross.every(finite);

    circumcircle.show(circleOK);
    if (circleOK) circumcircle.set(state.circle, state.circle.r);

    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3;
      sides[i].set(V[i], V[j]);
      sides[i].show(shapesOK);

      cevians[i].show(state.showCircum && crossOK);
      circSides[i].show(state.showCircum && crossOK);
      crossDots[i].show(state.showCircum && crossOK);
      crossLabels[i].show(state.showCircum && state.showNames && crossOK);
      if (state.showCircum && crossOK) {
        cevians[i].set(V[i], d.cross[i]);
        circSides[i].set(d.cross[i], d.cross[j]);
        crossDots[i].set(d.cross[i]);
        crossLabels[i].set(d.cross[i]);
      }

      pedalSegs[i].show(state.showPedal && pedalOK);
      pedalSides[i].show(state.showPedal && pedalOK);
      footDots[i].show(state.showPedal && pedalOK);
      footLabels[i].show(state.showPedal && state.showNames && pedalOK);
      if (state.showPedal && pedalOK) {
        pedalSegs[i].set(state.P, d.feet[i]);
        pedalSides[i].set(d.feet[i], d.feet[j]);
        footDots[i].set(d.feet[i]);
        footLabels[i].set(d.feet[i], ["A[P]", "B[P]", "C[P]"][i]);
      }

      const hc = d.hint1Circles[i];
      const circleFine = finite(hc) && Number.isFinite(hc.r) &&
        hc.r < board.viewBox.width * 4;
      hintCircles[i].show(state.hint1 && circleFine && pedalOK);
      if (state.hint1 && circleFine && pedalOK) hintCircles[i].set(hc, hc.r);
      hint1Lines[i].show(state.hint1 && pedalOK);
      if (state.hint1 && pedalOK) hint1Lines[i].set(d.feet[i], d.feet[j]);

      hint2Lines[i].show(state.hint2 && crossOK);
      hint2Chords[i].show(state.hint2 && crossOK);
      if (state.hint2 && crossOK) {
        hint2Lines[i].set(V[i], d.cross[i]);
        hint2Chords[i].set(d.cross[i], d.cross[j]);
      }
    }

    [arcs1, arcs2].forEach((group, g) => {
      const arcs = g === 0 ? d.hint1Arcs : d.hint2Arcs;
      const on = g === 0 ? state.hint1 : state.hint2;
      for (let i = 0; i < group.length; i++) {
        const good = on && arcVisible(arcs[i]);
        group[i].show(good);
        if (good) group[i].set(arcs[i].vertex, arcs[i].p, arcs[i].q, arcs[i].r);
      }
    });

    vertexLabels.forEach((lab, i) => {
      lab.set([state.A, state.B, state.C, state.P][i]);
      lab.show(state.showNames && shapesOK);
    });

    if (shapesOK) {
      hA.set(state.A); hB.set(state.B); hC.set(state.C); hP.set(state.P);
    }

    if (!circleOK || !shapesOK) {
      say("Move A, B and C so they are not in a straight line.", null);
    } else {
      const angle = Core.similarityError(state);
      const bisect = Core.bisectorError(state);
      let text = `Pedal and circumcevian corners differ by ${fmt(angle * 180 / Math.PI)}°.`;
      if (Number.isFinite(bisect)) {
        text += ` The cevians bisect the circumcevian angles to ${fmt(bisect * 180 / Math.PI)}°.`;
      }
      say(text, null);
    }

    // The position, for the player's record and the tutor, in board units.
    if (window.Track) window.Track.state(state);
  }

  const handleOptions = (name) => ({
    r: 9, step: 3, shift: 12, layer: handlesLayer,
    label: `Point ${name}. Drag it, or focus it and move it with the arrow keys`,
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p) => {
      state = Core.withPoint(state, name, p);
      render();
    },
  });
  const hA = board.handle("A", state.A, handleOptions("A"));
  const hB = board.handle("B", state.B, handleOptions("B"));
  const hC = board.handle("C", state.C, handleOptions("C"));
  const hP = board.handle("P", state.P, handleOptions("P"));

  function syncControls() {
    namesBox.checked = state.showNames;
    pedalBox.checked = state.showPedal;
    circumBox.checked = state.showCircum;
    hint1Box.checked = state.hint1;
    hint2Box.checked = state.hint2;
  }

  function newGame() {
    state = Core.start({
      showNames: state.showNames,
      showPedal: state.showPedal,
      showCircum: state.showCircum,
      hint1: state.hint1,
      hint2: state.hint2,
    });
    syncControls();
    render();
    hP.node.focus();
  }

  const optionId = {
    showNames: namesBox, showPedal: pedalBox, showCircum: circumBox,
    hint1: hint1Box, hint2: hint2Box,
  };
  for (const [name, input] of Object.entries(optionId)) {
    input.addEventListener("change", () => {
      state = Core.withOption(state, name, input.checked);
      syncControls();
      render();
    });
  }
  newBtn.addEventListener("click", newGame);
  document.addEventListener("keydown", (e) => {
    const tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    if (e.key === "r" || e.key === "R") newGame();
  });

  board.onTheme(render);
  syncControls();
  render();
})();
