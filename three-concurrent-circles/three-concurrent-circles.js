"use strict";

/*
 * Three Concurrent Circles: drawing and input only. The geometry lives in
 * three-concurrent-circles-core.js.
 *
 * Four draggable, keyboard-accessible SVG handles control the common point A
 * and the three collinear intersections B, C, D on a horizontal line. Three
 * checkboxes match the original applet's panel: names, hint, and midpoints
 * (enabled only while hint is checked). There is nothing to win or lose.
 */

(() => {
  const Core = ThreeConcurrentCirclesCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board(document.getElementById("board"));

  let state = Core.start();

  const circleLayer = board.layer("circles");
  const guideLayer = board.layer("guides");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const givenCircles = [0, 1, 2].map(() => board.circle({ x: 0, y: 0 }, 1, "given-circle", circleLayer));
  const centerCircle = board.circle({ x: 0, y: 0 }, 1, "center-circle", circleLayer);

  const baseLine = board.segment({ x: 0, y: 240 }, { x: 400, y: 240 }, "base-line", guideLayer);

  // Hint segments: chords AB, AC, AD; radii AO1, AO2, AO3; perpendicular bisector spans.
  const hintChords = [0, 1, 2].map(() => board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "hint-line", guideLayer));
  const hintRadii = [0, 1, 2].map(() => board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "hint-line", guideLayer));
  const hintBisectors = [0, 1, 2].map(() => board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "hint-bisector", guideLayer));

  // Double angle arcs matching ShowAngle(..., 2) in the applet: at D, O2, O3.
  const angleArcs = [0, 1, 2].map(() => [
    board.angleArc({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, 15, "angle-arc", guideLayer),
    board.angleArc({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, 19, "angle-arc", guideLayer),
  ]);

  // Dots for centers O1, O2, O3 and midpoints Mb, Mc, Md.
  const centerDots = [0, 1, 2].map(() => board.point({ x: 0, y: 0 }, "dot dot-center", 4.5, markLayer));
  const midDots = [0, 1, 2].map(() => board.point({ x: 0, y: 0 }, "dot dot-midpoint", 4.5, markLayer));

  // Labels for A, B, C, D and O1, O2, O3.
  const ptLabels = {
    A: board.label({ x: 0, y: 0 }, "A", "pt-label point-label", 9, -10, labelLayer),
    B: board.label({ x: 0, y: 0 }, "B", "pt-label point-label", -16, 20, labelLayer),
    C: board.label({ x: 0, y: 0 }, "C", "pt-label point-label", 7, 20, labelLayer),
    D: board.label({ x: 0, y: 0 }, "D", "pt-label point-label", 9, 20, labelLayer),
  };
  const centerLabels = ["O\u2081", "O\u2082", "O\u2083"].map((text) =>
    board.label({ x: 0, y: 0 }, text, "pt-label center-label", 8, -8, labelLayer));

  const fmtDeg = (rad) => ((rad * 180) / Math.PI).toFixed(1);
  const fmt = (n) => (Math.abs(n) < 0.05 ? "0" : n.toFixed(1));

  /** A demo has no win or loss: the status line describes what is on screen. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const handleMeta = [
    ["A", "Common point A. Drag it, or focus it and use the arrow keys, to move it anywhere."],
    ["B", "Point B on the line. Drag horizontally to slide it, or vertically to move the whole line BCD."],
    ["C", "Point C on the line. Drag horizontally to slide it, or vertically to move the whole line BCD."],
    ["D", "Point D on the line. Drag horizontally to slide it, or vertically to move the whole line BCD."],
  ];

  const handles = handleMeta.map(([name, label]) => board.handle(name, state[name], {
    r: 12, step: 4, shift: 10,
    cls: "geom-handle " + (name === "A" ? "handle-a" : "handle-line"),
    layer: handleLayer,
    label,
    describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y),
    onMove: (p, ptName) => {
      state = Core.withPoint(state, ptName, p);
      render();
    },
  }));

  const nameBox = document.getElementById("nameBox");
  const hintBox = document.getElementById("hintBox");
  const midpointBox = document.getElementById("midpointBox");

  function syncControls() {
    nameBox.checked = state.showNames;
    hintBox.checked = state.showHint;
    midpointBox.disabled = !state.showHint;
    midpointBox.checked = state.showHint && state.showMidpoints;
  }

  function render() {
    const g = Core.compute(state);
    const valid = !g.noDraw;
    const showHint = valid && state.showHint;
    const showMid = showHint && state.showMidpoints;

    baseLine.set({ x: 0, y: g.lineY }, { x: Core.APPLET.width, y: g.lineY });

    const circles = valid ? [g.circleABC, g.circleABD, g.circleACD] : [null, null, null];
    givenCircles.forEach((shape, k) => {
      const c = circles[k];
      shape.set(c ? c.center : { x: 0, y: 0 }, c ? c.radius : 1).show(Boolean(c));
    });
    centerCircle
      .set(valid ? g.circleO.center : { x: 0, y: 0 }, valid ? g.circleO.radius : 1)
      .show(valid);

    const centers = valid ? [g.O1, g.O2, g.O3] : [null, null, null];
    centerDots.forEach((dot, k) => {
      dot.set(centers[k] || { x: 0, y: 0 }).show(valid);
    });

    if (showHint) {
      hintChords[0].set(g.A, g.B).show(true);
      hintChords[1].set(g.A, g.C).show(true);
      hintChords[2].set(g.A, g.D).show(true);
      hintRadii[0].set(g.A, g.O1).show(true);
      hintRadii[1].set(g.A, g.O2).show(true);
      hintRadii[2].set(g.A, g.O3).show(true);
      hintBisectors[0].set(g.hintSpans.ab.p, g.hintSpans.ab.q).show(true);
      hintBisectors[1].set(g.hintSpans.ac.p, g.hintSpans.ac.q).show(true);
      hintBisectors[2].set(g.hintSpans.ad.p, g.hintSpans.ad.q).show(true);

      const arcSpecs = [
        [g.D, g.A, g.B],
        [g.O2, g.A, g.O1],
        [g.O3, g.A, g.O1],
      ];
      arcSpecs.forEach(([v, p, q], k) => {
        angleArcs[k][0].set(v, p, q, 15).show(true);
        angleArcs[k][1].set(v, p, q, 19).show(true);
      });
    } else {
      hintChords.forEach((s) => s.show(false));
      hintRadii.forEach((s) => s.show(false));
      hintBisectors.forEach((s) => s.show(false));
      angleArcs.forEach(([a0, a1]) => { a0.show(false); a1.show(false); });
    }

    const mids = showMid ? [g.Mb, g.Mc, g.Md] : [null, null, null];
    midDots.forEach((dot, k) => {
      dot.set(mids[k] || { x: 0, y: 0 }).show(showMid);
    });

    // Labels follow the applet's ShowNames() distance guard (> 10 units).
    const showNames = state.showNames;
    ptLabels.A.set(g.A).show(showNames);
    ptLabels.B.set(g.B).show(showNames && Core.distance(g.B, g.A) > 10);
    ptLabels.C.set(g.C).show(showNames && Core.distance(g.C, g.A) > 10 && Core.distance(g.C, g.B) > 10);
    ptLabels.D.set(g.D).show(
      showNames && Core.distance(g.D, g.A) > 10 && Core.distance(g.D, g.B) > 10 && Core.distance(g.D, g.C) > 10
    );
    centerLabels.forEach((lbl, k) => {
      lbl.set(centers[k] || { x: 0, y: 0 }).show(showNames && valid);
    });

    handles.forEach((h) => h.set(state[h.name]));
    syncControls();

    if (!valid) {
      say("A lies on the line BCD, or two points on the line coincide, so the circles collapse. Move a point slightly.");
    } else {
      let msg = "The three circles meet at A, and their centers O\u2081, O\u2082, O\u2083 lie on one circle through A.";
      if (state.showHint && g.angles) {
        const adb = fmtDeg(g.angles.ADB);
        const ao2 = fmtDeg(g.angles.AO2O1);
        const ao3 = fmtDeg(g.angles.AO3O1);
        const rel = Math.abs(g.angles.AO2O1 - g.angles.ADB) < 1e-4 ? "equal" : "supplementary";
        msg += ` \u2220ADB = ${adb}\u00b0, \u2220AO\u2083O\u2081 = ${ao3}\u00b0, \u2220AO\u2082O\u2081 = ${ao2}\u00b0 (${rel} to \u2220ADB).`;
      }
      if (showMid) {
        msg += ` The midpoints of AB, AC and AD lie on a parallel line at y = ${fmt(g.Mb.y)}.`;
      }
      say(msg);
    }

    if (window.Track) window.Track.state(state);
  }

  nameBox.addEventListener("change", () => {
    state = Core.withFlag(state, "showNames", nameBox.checked);
    render();
  });
  hintBox.addEventListener("change", () => {
    state = Core.withFlag(state, "showHint", hintBox.checked);
    render();
  });
  midpointBox.addEventListener("change", () => {
    state = Core.withFlag(state, "showMidpoints", midpointBox.checked);
    render();
  });

  document.getElementById("resetBtn").addEventListener("click", () => {
    state = Core.start();
    render();
  });

  board.onTheme(render);
  render();
})();
