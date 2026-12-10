"use strict";

/*
 * The page for Vecten: drawing and input only; all the geometry is in
 * vecten-core.js. A 360 by 280 SVG board holds triangle ABC and the three
 * outward squares. Drag A, B or C with a pointer, or focus a handle and
 * move it with the arrow keys (Shift for a bigger step). The property
 * picker mirrors the panel's four properties (Overview is the plain
 * configuration), with "Show names", "Extra info" and the rotation slider
 * that only works for Property 1 and Property 2.
 */

(function () {
  const Core = VectenCore;
  const statusEl = document.getElementById("status");
  const modeSel = document.getElementById("modeSel");
  const namesBox = document.getElementById("namesBox");
  const hintBox = document.getElementById("hintBox");
  const rotateRange = document.getElementById("rotateRange");
  const rotateOut = document.getElementById("rotateOut");
  const checkBtn = document.getElementById("checkBtn");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  const squaresL = board.layer("squares");
  const guidesL = board.layer("guides");
  const linesL = board.layer("lines");
  const marksL = board.layer("marks");
  const labelsL = board.layer("labels");
  const handlesL = board.layer("handles");

  let state = Core.start();
  let confirmed = false;

  /**
   * Shows a line under the game. `kind` is "win", "lose", "done" or nothing;
   * those three classes are also how the player's record learns that a play
   * has ended (assets/progress.js), so use them for that and nothing else.
   * This is an illustration; only the Check button ends a play, as "done".
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Every object is made once and only its geometry changes on a redraw,
     so a focused handle keeps its focus. */
  const squarePolys = [0, 1, 2].map(() => board.polygon([state.A, state.B, state.C, state.A], "square-face", squaresL));
  const triEdges = [
    board.segment(state.A, state.B, "tri-edge", squaresL),
    board.segment(state.B, state.C, "tri-edge", squaresL),
    board.segment(state.C, state.A, "tri-edge", squaresL),
  ];
  const segOn = (cls, layer) => board.segment(state.A, state.B, cls, layer || linesL);
  const lineOn = (cls, layer) => board.line(state.A, state.B, cls, layer || linesL);

  const overview = [segOn("prop-line"), segOn("prop-line"), segOn("prop-line"),
    segOn("prop-line"), segOn("guide-line", guidesL), segOn("guide-line", guidesL)];
  const m1 = { a: segOn("prop-line"), b: segOn("prop-line"), alt: lineOn("alt-line", guidesL),
    aAlt: segOn("guide-line", guidesL), bAlt: segOn("guide-line", guidesL) };
  const m1Rights = [0, 1, 2].map(() => board.rightAngle(state.A, state.B, state.C, 10, "right-mark", marksL));
  const m2 = { a: segOn("prop-line"), b: segOn("prop-line") };
  const m2Right = board.rightAngle(state.A, state.B, state.C, 12, "right-mark", marksL);
  const m3 = [segOn("prop-line"), segOn("prop-line"), segOn("prop-line")];
  const m3Arcs = [
    board.angleArc(state.A, state.B, state.C, 16, "angle-arc", marksL),
    board.angleArc(state.A, state.B, state.C, 16, "angle-arc", marksL),
  ];
  const m4 = [lineOn("prop-line"), lineOn("prop-line"), lineOn("prop-line")];
  const centreTri = [segOn("guide-line", guidesL), segOn("guide-line", guidesL), segOn("guide-line", guidesL)];
  const m1Guides = [0, 1, 2, 3].map(() => segOn("guide-line", guidesL));
  const rot1Segs = [0, 1, 2, 3, 4, 5].map(() => segOn("rot-line"));
  const rot2Segs = [0, 1, 2].map(() => segOn("rot-line"));

  const outerDots = [0, 1, 2, 3, 4, 5].map(() => board.point(state.A, "outer-dot", 3, marksL));
  const centreDots = [0, 1, 2].map(() => board.point(state.A, "centre-dot", 3.5, marksL));
  const sDots = [0, 1, 2].map(() => board.point(state.A, "s-dot", 3.5, marksL));
  const joinDot = board.point(state.A, "join-dot", 4, marksL);
  const ambDot = board.point(state.A, "join-dot", 3.5, marksL);
  const footDots = [0, 1, 2].map(() => board.point(state.A, "foot-dot", 3, marksL));

  const labelDefs = [
    ["A", "A", -16, 18], ["B", "B", 8, 18], ["C", "C", -6, -10],
    ["Ca", "C_a", -22, -8], ["Cb", "C_b", 8, -8],
    ["Ab", "A_b", 8, -8], ["Ac", "A_c", 8, -8],
    ["Bc", "B_c", -26, -8], ["Ba", "B_a", -30, -8],
    ["Sa", "S_a", 8, -8], ["Sb", "S_b", 8, 16], ["Sc", "S_c", -28, -8],
    ["Ta", "T_a", 8, 16], ["Tb", "T_b", -26, 16], ["Tc", "T_c", 8, 18],
    ["Mc", "P", 8, -8],
  ];
  const labels = {};
  for (const [key, words, dx, dy] of labelDefs) {
    labels[key] = board.label(state.A, words, "point-label", dx, dy, labelsL);
  }

  const handles = {};
  for (const name of ["A", "B", "C"]) {
    handles[name] = board.handle(name, state[name], {
      r: 8, step: 3, shift: 15, layer: handlesL,
      label: `Point ${name} of the triangle. Drag it, or focus it and use the arrow keys.`,
      clamp: (q) => Core.clampPoint(q),
      describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
      onMove: (p) => {
        state = Core.move(state, name, p);
        confirmed = false;
        render();
      },
    });
  }

  function showSeg(el, p, q, on) {
    el.show(!!on && !!p && !!q);
    if (p && q) el.set(p, q);
  }
  function showLine(el, p, q, on) {
    el.show(!!on && !!p && !!q);
    if (p && q) el.set(p, q);
  }
  function showDot(el, p, on) {
    el.show(!!on && !!p);
    if (p) el.set(p);
  }

  function render() {
    const f = Core.compute(state);
    const mode = state.mode;
    const rot = state.rotateDeg > 0;

    squarePolys[0].set([f.A, f.Ca, f.Cb, f.B]);
    squarePolys[1].set([f.B, f.Ab, f.Ac, f.C]);
    squarePolys[2].set([f.C, f.Bc, f.Ba, f.A]);
    triEdges[0].set(f.A, f.B);
    triEdges[1].set(f.B, f.C);
    triEdges[2].set(f.C, f.A);

    // Overview: AA_b, CC_b, the line A_c C_a, BS_b, and two guide lines.
    showSeg(overview[0], f.A, f.Ab, mode === 0);
    showSeg(overview[1], f.C, f.Cb, mode === 0);
    showSeg(overview[2], f.Ac, f.Ca, mode === 0);
    showSeg(overview[3], f.B, f.Sb, mode === 0);
    showSeg(overview[4], f.A, f.Bc, mode === 0);
    showSeg(overview[5], f.C, f.Ba, mode === 0);

    // Property 1: AA_b and BB_a meet on the C-altitude.
    showSeg(m1.a, f.A, f.Ab, mode === 1);
    showSeg(m1.b, f.B, f.Ba, mode === 1);
    showLine(m1.alt, f.C, f.Hc, mode === 1);
    showLine(m1.aAlt, f.A, f.Ha, mode === 1 && state.hint);
    showLine(m1.bAlt, f.B, f.Hb, mode === 1 && state.hint);
    m1Rights[0].set(f.Ha, f.A, f.B, 10);
    m1Rights[1].set(f.Hb, f.B, f.C, 10);
    m1Rights[2].set(f.Hc, f.C, f.A, 10);
    m1Rights[0].show(mode === 1 && state.hint);
    m1Rights[1].show(mode === 1 && state.hint);
    m1Rights[2].show(mode === 1);

    // Property 2: AA_b and CC_b, equal and perpendicular.
    showSeg(m2.a, f.A, f.Ab, mode === 2);
    showSeg(m2.b, f.C, f.Cb, mode === 2);
    if (f.Sb) m2Right.set(f.Sb, f.A, f.C, 12);
    m2Right.show(mode === 2 && !!f.Sb);

    // Property 3: the three lines A_c C_a, B_a A_b, B_c C_b through S points.
    showSeg(m3[0], f.Ac, f.Ca, mode === 3);
    showSeg(m3[1], f.Ba, f.Ab, mode === 3);
    showSeg(m3[2], f.Bc, f.Cb, mode === 3);
    if (f.Sb) {
      // The two 45-degree ray angles at S_b: which end of the line A_c C_a
      // pairs with A varies with the triangle, so pick the nearer ray.
      const nearCa = Core.angle(f.Sb, f.A, f.Ca) <= Core.angle(f.Sb, f.A, f.Ac);
      m3Arcs[0].set(f.Sb, f.A, nearCa ? f.Ca : f.Ac, 16);
      m3Arcs[1].set(f.Sb, f.C, nearCa ? f.Ac : f.Ca, 22);
    }
    m3Arcs[0].show(mode === 3 && !!f.Sb);
    m3Arcs[1].show(mode === 3 && !!f.Sb);

    // Property 4: AS_a, BS_b, CS_c through the square centres.
    showLine(m4[0], f.A, f.Ta, mode === 4);
    showLine(m4[1], f.B, f.Tb, mode === 4);
    showLine(m4[2], f.C, f.Tc, mode === 4);
    showSeg(centreTri[0], f.Ta, f.Tb, mode === 4 && state.hint);
    showSeg(centreTri[1], f.Tb, f.Tc, mode === 4 && state.hint);
    showSeg(centreTri[2], f.Tc, f.Ta, mode === 4 && state.hint);

    // The rotated copies for Property 1 (two triangles) and Property 2.
    showSeg(m1Guides[0], f.A, f.Bc, mode === 1);
    showSeg(m1Guides[1], f.C, f.Ba, mode === 1);
    showSeg(m1Guides[2], f.B, f.Ac, mode === 1);
    showSeg(m1Guides[3], f.C, f.Ab, mode === 1);
    const r1 = f.rot1;
    const r1pairs = [[0, 1], [1, 2], [2, 0], [3, 4], [4, 5], [5, 3]];
    r1pairs.forEach(([i, j], k) => showSeg(rot1Segs[k], r1[i], r1[j], mode === 1 && rot));
    showSeg(rot2Segs[0], f.B, f.rot2[0], mode === 2 && rot);
    showSeg(rot2Segs[1], f.B, f.rot2[1], mode === 2 && rot);
    showSeg(rot2Segs[2], f.rot2[0], f.rot2[1], mode === 2 && rot);

    const outerPts = [f.Ca, f.Cb, f.Ab, f.Ac, f.Bc, f.Ba];
    outerPts.forEach((p, i) => showDot(outerDots[i], p, true));
    const centrePts = [f.Ta, f.Tb, f.Tc];
    centrePts.forEach((p, i) => showDot(centreDots[i], p, mode === 4));
    const sPts = [f.Sa, f.Sb, f.Sc];
    const sShown = sPts.map((p, i) => !!p && (mode === 3 || mode === 4 || (mode === 2 && i === 1)));
    sPts.forEach((p, i) => showDot(sDots[i], p, sShown[i]));
    showDot(joinDot, mode === 1 ? f.Mc : f.V, mode === 1 || mode === 4);
    showDot(ambDot, f.Ma, mode === 1 && state.hint);
    const footPts = [f.Ha, f.Hb, f.Hc];
    footPts.forEach((p, i) => showDot(footDots[i], p, mode === 1 && (i === 2 || state.hint)));

    const labelPts = {
      A: f.A, B: f.B, C: f.C, Ca: f.Ca, Cb: f.Cb, Ab: f.Ab, Ac: f.Ac,
      Bc: f.Bc, Ba: f.Ba, Mc: f.Mc,
      Sa: f.Sa, Sb: f.Sb, Sc: f.Sc, Ta: f.Ta, Tb: f.Tb, Tc: f.Tc,
    };
    const sLabel = { Sa: sShown[0], Sb: sShown[1], Sc: sShown[2] };
    const tLabel = { Ta: mode === 4, Tb: mode === 4, Tc: mode === 4 };
    for (const key in labels) {
      const p = labelPts[key];
      const relevant = key === "Mc" ? mode === 1
        : key in sLabel ? sLabel[key]
        : key in tLabel ? tLabel[key] : true;
      labels[key].show(!!state.showNames && relevant && !!p);
      if (p) labels[key].set(p);
    }

    for (const name of ["A", "B", "C"]) handles[name].set(state[name]);
    modeSel.value = String(mode);
    namesBox.checked = state.showNames;
    hintBox.checked = state.hint;
    rotateRange.disabled = !(mode === 1 || mode === 2);
    rotateRange.value = String(state.rotateDeg);
    rotateOut.textContent = state.rotateDeg + "\u00b0";

    if (confirmed) {
      say("Checked: all six properties hold for this triangle.", "done");
    } else {
      say(Core.describe(f));
    }

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  modeSel.addEventListener("change", () => {
    state = Core.option(state, "mode", modeSel.value);
    confirmed = false;
    render();
  });
  namesBox.addEventListener("change", () => {
    state = Core.option(state, "showNames", namesBox.checked);
    confirmed = false;
    render();
  });
  hintBox.addEventListener("change", () => {
    state = Core.option(state, "hint", hintBox.checked);
    confirmed = false;
    render();
  });
  rotateRange.addEventListener("input", () => {
    state = Core.setRotate(state, rotateRange.value);
    confirmed = false;
    render();
  });
  checkBtn.addEventListener("click", () => {
    confirmed = Object.values(Core.claims(Core.compute(state))).every(Boolean);
    render();
    if (!confirmed) say("Move the points apart, then check again.");
  });
  resetBtn.addEventListener("click", () => {
    state = Core.start();
    confirmed = false;
    render();
  });

  board.onTheme(render);
  render();
})();
