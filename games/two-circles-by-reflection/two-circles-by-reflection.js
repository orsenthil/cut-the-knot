"use strict";

/*
 * The page for Two Circles By Reflection: drawing and input only. The
 * geometry is in two-circles-by-reflection-core.js. The board holds the
 * triangle ABC, the arbitrary point X and the two mirror lines AI and AX;
 * every reflected point and both circumcircles are redrawn in place so a
 * handle keeps keyboard focus while its mirrors move.
 */

(function () {
  const Core = TwoCirclesByReflectionCore;
  const Geom = window.Geom;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const namesChk = document.getElementById("namesChk");
  const bisectorsChk = document.getElementById("bisectorsChk");
  const reflectionsChk = document.getElementById("reflectionsChk");
  const extraChk = document.getElementById("extraChk");
  const bigCirclesChk = document.getElementById("bigCirclesChk");

  const guides = board.layer("guides");
  const bigLayer = board.layer("big");
  const circlesLayer = board.layer("circles");
  const linesLayer = board.layer("lines");
  const dotsLayer = board.layer("dots");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  let state = Core.start({});

  /** `kind` is "done" once the player has moved a point or ticked a box. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Shapes are created once; render() only moves them. */
  const A0 = state.A;
  const lineAI = board.line(A0, A0, "axis-ai", guides);
  const lineAX = board.line(A0, A0, "axis-ax", guides);
  const bisectorB = board.segment(A0, A0, "bisector", guides);
  const bisectorC = board.segment(A0, A0, "bisector", guides);
  const bigLineBC = board.line(A0, A0, "big-line", bigLayer);
  const bigLineCB = board.line(A0, A0, "big-line", bigLayer);
  const bigCircleB = board.circle(A0, 1, "big-circle", bigLayer);
  const bigCircleC = board.circle(A0, 1, "big-circle", bigLayer);

  const circleB = board.circle(A0, 1, "circle-b", circlesLayer);
  const circleC = board.circle(A0, 1, "circle-c", circlesLayer);

  const sideAB = board.segment(A0, A0, "tri-side", linesLayer);
  const sideBC = board.segment(A0, A0, "tri-side", linesLayer);
  const sideCA = board.segment(A0, A0, "tri-side", linesLayer);
  const segBiBx = board.segment(A0, A0, "base-seg", linesLayer);
  const segCiCx = board.segment(A0, A0, "base-seg", linesLayer);
  const segBBi = board.segment(A0, A0, "reflection-seg", linesLayer);
  const segBBx = board.segment(A0, A0, "reflection-seg", linesLayer);
  const segCCi = board.segment(A0, A0, "reflection-seg", linesLayer);
  const segCCx = board.segment(A0, A0, "reflection-seg", linesLayer);
  const segBiBj = board.segment(A0, A0, "extra-seg", linesLayer);

  const dotI = board.point(A0, "dot dot-i", 4, dotsLayer);
  const dotBi = board.point(A0, "dot", 3.5, dotsLayer);
  const dotBx = board.point(A0, "dot", 3.5, dotsLayer);
  const dotCi = board.point(A0, "dot", 3.5, dotsLayer);
  const dotCx = board.point(A0, "dot", 3.5, dotsLayer);
  const dotBj = board.point(A0, "dot dot-bj", 3.5, dotsLayer);

  const labelDefs = [
    ["A", 10, -10], ["B", -18, 18], ["C", 10, 18], ["X", 10, 18], ["I", 8, -8],
    ["B\u1D62", 8, -8], ["B\u2093", 8, -8], ["C\u1D62", 8, -8], ["C\u2093", 8, -8], ["B\u2C7C", 8, -8],
  ];
  const labels = labelDefs.map((def) =>
    board.label(A0, def[0], "point-label", def[1], def[2], labelsLayer));
  const labelOf = {
    A: labels[0], B: labels[1], C: labels[2], X: labels[3], I: labels[4],
    Bi: labels[5], Bx: labels[6], Ci: labels[7], Cx: labels[8], Bj: labels[9],
  };

  const inside = (p) => ({
    x: Geom.clamp(p.x, Core.PAD, Core.WIDTH - Core.PAD),
    y: Geom.clamp(p.y, Core.PAD, Core.HEIGHT - Core.PAD),
  });

  function movePoint(name, p) {
    state = Core.move(state, name, p);
    render();
  }

  const handleDefs = [
    ["A", "Point A, a corner of the triangle. Drag it, or focus it and use the arrow keys to move it", "geom-handle"],
    ["B", "Point B, a corner of the triangle. Drag it, or focus it and use the arrow keys to move it", "geom-handle"],
    ["C", "Point C, a corner of the triangle. Drag it, or focus it and use the arrow keys to move it", "geom-handle"],
    ["X", "Point X, the arbitrary point. Drag it, or focus it and use the arrow keys to move it", "geom-handle x-handle"],
  ];
  const handles = {};
  for (const def of handleDefs) {
    const name = def[0];
    handles[name] = board.handle(name, state[name], {
      r: 9, step: 3, shift: 12, cls: def[2], layer: handlesLayer,
      label: def[1],
      clamp: inside,
      describe: (p) => "at " + Math.round(p.x) + ", " + Math.round(p.y),
      onMove: (p) => movePoint(name, p),
    });
  }

  function render() {
    const g = Core.compute(state);
    const opts = state.options;

    handles.A.set(state.A);
    handles.B.set(state.B);
    handles.C.set(state.C);
    handles.X.set(state.X);

    labelOf.A.set(state.A);
    labelOf.B.set(state.B);
    labelOf.C.set(state.C);
    labelOf.X.set(state.X);

    sideAB.set(state.A, state.B);
    sideBC.set(state.B, state.C);
    sideCA.set(state.C, state.A);

    const showComputed = !!g;
    lineAI.show(showComputed);
    lineAX.show(true);
    bisectorB.show(showComputed && opts.bisectors);
    bisectorC.show(showComputed && opts.bisectors);
    bigCircleB.show(showComputed && opts.bigCircles);
    bigCircleC.show(showComputed && opts.bigCircles);
    bigLineBC.show(showComputed && opts.bigCircles);
    bigLineCB.show(showComputed && opts.bigCircles);
    circleB.show(showComputed && !!g.circleB);
    circleC.show(showComputed && !!g.circleC);
    segBiBx.show(showComputed);
    segCiCx.show(showComputed);
    segBBi.show(showComputed && opts.reflections);
    segBBx.show(showComputed && opts.reflections);
    segCCi.show(showComputed && opts.reflections);
    segCCx.show(showComputed && opts.reflections);
    segBiBj.show(showComputed && opts.reflections && opts.extra);
    dotI.show(showComputed);
    dotBi.show(showComputed);
    dotBx.show(showComputed);
    dotCi.show(showComputed);
    dotCx.show(showComputed);
    dotBj.show(showComputed && opts.extra);

    labelOf.I.show(showComputed && opts.names);
    labelOf.Bi.show(showComputed && opts.names);
    labelOf.Bx.show(showComputed && opts.names);
    labelOf.Ci.show(showComputed && opts.names);
    labelOf.Cx.show(showComputed && opts.names);
    labelOf.Bj.show(showComputed && opts.names && opts.extra);
    labelOf.A.show(opts.names);
    labelOf.B.show(opts.names);
    labelOf.C.show(opts.names);
    labelOf.X.show(opts.names);

    if (showComputed) {
      lineAI.set(state.A, g.I);
      bisectorB.set(state.B, g.Lb);
      bisectorC.set(state.C, g.Lc);
      bigCircleB.set(g.bigCircleB.center, g.bigCircleB.radius);
      bigCircleC.set(g.bigCircleC.center, g.bigCircleC.radius);
      bigLineBC.set(g.Bj, g.Cx);
      bigLineCB.set(state.A, g.Bx);
      if (g.circleB) circleB.set(g.circleB.center, g.circleB.radius);
      if (g.circleC) circleC.set(g.circleC.center, g.circleC.radius);
      segBiBx.set(g.Bi, g.Bx);
      segCiCx.set(g.Ci, g.Cx);
      segBBi.set(state.B, g.Bi);
      segBBx.set(state.B, g.Bx);
      segCCi.set(state.C, g.Ci);
      segCCx.set(state.C, g.Cx);
      segBiBj.set(g.Bi, g.Bj);
      dotI.set(g.I);
      dotBi.set(g.Bi);
      dotBx.set(g.Bx);
      dotCi.set(g.Ci);
      dotCx.set(g.Cx);
      dotBj.set(g.Bj);
      labelOf.I.set(g.I);
      labelOf.Bi.set(g.Bi);
      labelOf.Bx.set(g.Bx);
      labelOf.Ci.set(g.Ci);
      labelOf.Cx.set(g.Cx);
      labelOf.Bj.set(g.Bj);
    }
    lineAX.set(state.A, state.X);

    if (!g) {
      say("Move the points apart so A, B and C make a triangle and X is away from A.", null);
    } else if (!g.circleB || !g.circleC) {
      say("One of the two circles is not defined here — move X off the line through A and I.",
        state.explored ? "done" : null);
    } else {
      say("Both circles have radius " + g.circleB.radius.toFixed(1)
        + " — they are the same size. Drag a point to try another position.",
        state.explored ? "done" : null);
    }

    if (window.Track) window.Track.state(Core.position(state));
  }

  function syncCheckboxes() {
    namesChk.checked = state.options.names;
    bisectorsChk.checked = state.options.bisectors;
    reflectionsChk.checked = state.options.reflections;
    extraChk.checked = state.options.extra;
    bigCirclesChk.checked = state.options.bigCircles;
  }

  function bindOption(el, key) {
    el.addEventListener("change", () => {
      state = Core.setOption(state, key, el.checked);
      render();
    });
  }
  bindOption(namesChk, "names");
  bindOption(bisectorsChk, "bisectors");
  bindOption(reflectionsChk, "reflections");
  bindOption(extraChk, "extra");
  bindOption(bigCirclesChk, "bigCircles");

  newBtn.addEventListener("click", () => {
    state = Core.reset(state);
    syncCheckboxes();
    render();
  });

  board.onTheme(() => render());
  syncCheckboxes();
  render();
})();
