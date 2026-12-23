"use strict";

/*
 * Through Orthocenter (Reflections of a Point on the Circumcircle): drawing
 * and input only. The geometry lives in through-orthocenter-core.js.
 *
 * Four draggable, keyboard-accessible SVG handles (triangle corners A, B, C
 * and point P) slide along the fixed circumcircle. Five checkboxes match
 * ThroughOrthocenterPanel: names, altitudes, simson, halved segment, and hint.
 * There is nothing to win or lose: the applet is an illustration.
 */

(() => {
  const Core = ThroughOrthocenterCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board(document.getElementById("board"));

  let state = Core.start();

  const circleLayer = board.layer("circles");
  const lineLayer = board.layer("lines");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  // Circumcircle
  const circumcircle = board.circle(Core.CENTER, Core.RADIUS, "circumcircle", circleLayer);

  // Side extensions from feet Ta, Tb, Tc to triangle vertices
  const extSegs = [0, 1, 2, 3, 4, 5].map(() =>
    board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "ext-seg", lineLayer));

  // Altitudes A-Ha, B-Hb, C-Hc and vertex-to-orthocenter A-H, B-H, C-H
  const altSegs = [0, 1, 2, 3, 4, 5].map(() =>
    board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "altitude-seg", lineLayer));

  // Perpendiculars P-Pa, P-Pb, P-Pc
  const perpSegs = [0, 1, 2].map(() =>
    board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "perp-seg", lineLayer));

  // Hint segments: B-Kb, H-Pb, P-Kb, Ta-Tb, C-P
  const hintSegs = [0, 1, 2, 3, 4].map(() =>
    board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "hint-seg", lineLayer));

  // Hint double-arc equal-angle markers at Kb, H, Tb, C (matching Draw() angle arcs)
  const hintArcs = [0, 1, 2, 3].map(() => [
    board.angleArc({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, 11, "hint-arc", lineLayer),
    board.angleArc({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, 15, "hint-arc", lineLayer),
  ]);

  // Triangle ABC edges
  const triangleEdges = [0, 1, 2].map(() =>
    board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "triangle-edge", lineLayer));

  // Halved segment P-H and equal-half tick marks on PT and TH
  const segPH = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "halved-seg", lineLayer);
  const halfTicks = [0, 1].map(() =>
    board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "tick-mark", lineLayer));

  // Simson line (Ta-Tb-Tc-T) and reflection line (Pa-Pb-Pc-H)
  const simsonLine = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "simson-line", lineLayer);
  const reflectionLine = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "reflection-line", lineLayer);

  // Constructed point dots
  const dotTa = board.point({ x: 0, y: 0 }, "dot dot-foot", 3.5, markLayer);
  const dotTb = board.point({ x: 0, y: 0 }, "dot dot-foot", 3.5, markLayer);
  const dotTc = board.point({ x: 0, y: 0 }, "dot dot-foot", 3.5, markLayer);
  const dotPa = board.point({ x: 0, y: 0 }, "dot dot-refl", 4.2, markLayer);
  const dotPb = board.point({ x: 0, y: 0 }, "dot dot-refl", 4.2, markLayer);
  const dotPc = board.point({ x: 0, y: 0 }, "dot dot-refl", 4.2, markLayer);
  const dotH = board.point({ x: 0, y: 0 }, "dot dot-ortho", 4.8, markLayer);
  const dotT = board.point({ x: 0, y: 0 }, "dot dot-mid", 4.5, markLayer);
  const dotKb = board.point({ x: 0, y: 0 }, "dot dot-hint", 3.8, markLayer);
  const dotHb = board.point({ x: 0, y: 0 }, "dot dot-hint", 3.5, markLayer);

  // Labels
  const labelA = board.label({ x: 0, y: 0 }, "A", "pt-label vertex-label", 0, 0, labelLayer);
  const labelB = board.label({ x: 0, y: 0 }, "B", "pt-label vertex-label", 0, 0, labelLayer);
  const labelC = board.label({ x: 0, y: 0 }, "C", "pt-label vertex-label", 0, 0, labelLayer);
  const labelP = board.label({ x: 0, y: 0 }, "P", "pt-label p-label", 0, 0, labelLayer);
  const labelH = board.label({ x: 0, y: 0 }, "H", "pt-label ortho-label", 0, 0, labelLayer);
  const labelT = board.label({ x: 0, y: 0 }, "T", "pt-label mid-label", 0, 0, labelLayer);
  const labelTa = board.label({ x: 0, y: 0 }, "Ta", "pt-label aux-label", 0, 0, labelLayer);
  const labelTb = board.label({ x: 0, y: 0 }, "Tb", "pt-label aux-label", 0, 0, labelLayer);
  const labelTc = board.label({ x: 0, y: 0 }, "Tc", "pt-label aux-label", 0, 0, labelLayer);
  const labelPa = board.label({ x: 0, y: 0 }, "Pa", "pt-label refl-label", 0, 0, labelLayer);
  const labelPb = board.label({ x: 0, y: 0 }, "Pb", "pt-label refl-label", 0, 0, labelLayer);
  const labelPc = board.label({ x: 0, y: 0 }, "Pc", "pt-label refl-label", 0, 0, labelLayer);
  const labelKb = board.label({ x: 0, y: 0 }, "Kb", "pt-label hint-label", 0, 0, labelLayer);
  const labelHb = board.label({ x: 0, y: 0 }, "Hb", "pt-label hint-label", 0, 0, labelLayer);

  const fmt = (n) => (Math.abs(n) < 0.05 ? "0" : n.toFixed(1));

  /** Place a label slightly outward from a reference point. */
  function outwardOffset(pt, from, dist) {
    const dx = pt.x - from.x;
    const dy = pt.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    return [Math.round((dx / len) * dist), Math.round((dy / len) * dist) + 4];
  }

  /** Position a single tick mark perpendicular to segment pq at its midpoint. */
  function setSingleTick(seg, p, q, visible) {
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const len = Math.hypot(dx, dy);
    if (!visible || len < 14) {
      seg.show(false);
      return;
    }
    const ux = dx / len, uy = dy / len;
    const nx = -uy * 4.5, ny = ux * 4.5;
    const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
    seg.set({ x: mx - nx, y: my - ny }, { x: mx + nx, y: my + ny }).show(true);
  }

  /** Set a pair of concentric angle arcs when both rays are long enough. */
  function setDoubleArc(pair, v, p, q, visible) {
    if (!visible || Core.dist(v, p) < 8 || Core.dist(v, q) < 8) {
      pair[0].show(false);
      pair[1].show(false);
      return;
    }
    pair[0].set(v, p, q, 11).show(true);
    pair[1].set(v, p, q, 15).show(true);
  }

  /** A demo has no result: the status line only describes what is on screen. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  // Draggable handles constrained to the circumcircle (A, B, C, P).
  const handleSpec = [
    { name: "A", cls: "geom-handle vertex-handle", desc: "Corner A on the circle. Drag it, or focus it and use the arrow keys." },
    { name: "B", cls: "geom-handle vertex-handle", desc: "Corner B on the circle. Drag it, or focus it and use the arrow keys." },
    { name: "C", cls: "geom-handle vertex-handle", desc: "Corner C on the circle. Drag it, or focus it and use the arrow keys." },
    { name: "P", cls: "geom-handle p-handle", desc: "Point P on the circle. Drag it, or focus it and use the arrow keys." },
  ];

  const handles = handleSpec.map((spec) =>
    board.handle(spec.name, Core.pointAt(state.angles[spec.name]), {
      r: 10,
      step: 10,
      shift: 24,
      cls: spec.cls,
      layer: handleLayer,
      label: spec.desc,
      clamp: (p) => Core.projectToCircle(p),
      describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y),
      onMove: (p, name) => {
        state = Core.withPoint(state, name, p);
        render();
      },
    }));

  function render() {
    const g = Core.compute(state);

    circumcircle.set(g.circle.center, g.circle.radius);
    handles[0].set(g.A);
    handles[1].set(g.B);
    handles[2].set(g.C);
    handles[3].set(g.P);

    if (!g.valid) {
      extSegs.forEach((s) => s.show(false));
      altSegs.forEach((s) => s.show(false));
      perpSegs.forEach((s) => s.show(false));
      hintSegs.forEach((s) => s.show(false));
      hintArcs.forEach((pair) => { pair[0].show(false); pair[1].show(false); });
      triangleEdges.forEach((s) => s.show(false));
      segPH.show(false);
      halfTicks.forEach((s) => s.show(false));
      simsonLine.show(false);
      reflectionLine.show(false);
      [dotTa, dotTb, dotTc, dotPa, dotPb, dotPc, dotH, dotT, dotKb, dotHb].forEach((d) => d.show(false));
      [labelH, labelT, labelTa, labelTb, labelTc, labelPa, labelPb, labelPc, labelKb, labelHb].forEach((l) => l.show(false));

      const verts = [g.A, g.B, g.C, g.P];
      [labelA, labelB, labelC, labelP].forEach((lbl, idx) => {
        const [dx, dy] = outwardOffset(verts[idx], Core.CENTER, 16);
        lbl.set(verts[idx], "ABCP"[idx], dx, dy).show(state.showNames);
      });

      say("Two corners of the triangle coincide, so there is no orthocenter. Move a corner along the circle.");
      if (window.Track) window.Track.state(state);
      return;
    }

    // Triangle edges
    triangleEdges[0].set(g.A, g.B).show(true);
    triangleEdges[1].set(g.B, g.C).show(true);
    triangleEdges[2].set(g.C, g.A).show(true);

    // Side extensions to the feet Ta, Tb, Tc
    extSegs[0].set(g.Ta, g.B).show(true);
    extSegs[1].set(g.Ta, g.C).show(true);
    extSegs[2].set(g.Tb, g.A).show(true);
    extSegs[3].set(g.Tb, g.C).show(true);
    extSegs[4].set(g.Tc, g.A).show(true);
    extSegs[5].set(g.Tc, g.B).show(true);

    // Perpendiculars P-Pa, P-Pb, P-Pc
    perpSegs[0].set(g.P, g.Pa).show(true);
    perpSegs[1].set(g.P, g.Pb).show(true);
    perpSegs[2].set(g.P, g.Pc).show(true);

    const showH = state.showAltitudes || state.showHalvedSegment || state.showHint;

    // Reflection line (Pa, Pb, Pc, and H)
    const reflEnds = showH ? g.reflectionSpan : g.reflectionSpanP;
    reflectionLine.set(reflEnds[0], reflEnds[1]).show(true);

    // Altitudes
    altSegs[0].set(g.A, g.Ha).show(state.showAltitudes);
    altSegs[1].set(g.B, g.Hb).show(state.showAltitudes);
    altSegs[2].set(g.C, g.Hc).show(state.showAltitudes);
    altSegs[3].set(g.A, g.H).show(state.showAltitudes);
    altSegs[4].set(g.B, g.H).show(state.showAltitudes);
    altSegs[5].set(g.C, g.H).show(state.showAltitudes);

    // Simson line (Ta, Tb, Tc, T)
    simsonLine.set(g.simsonSpan[0], g.simsonSpan[1]).show(state.showSimson);

    // Halved segment P-H
    segPH.set(g.P, g.H).show(state.showHalvedSegment);
    setSingleTick(halfTicks[0], g.P, g.T, state.showHalvedSegment);
    setSingleTick(halfTicks[1], g.T, g.H, state.showHalvedSegment);

    // Hint segments and equal-angle arcs (matching ThroughOrthocenterCanvas.Draw)
    hintSegs[0].set(g.B, g.Kb).show(state.showHint);
    hintSegs[1].set(g.H, g.Pb).show(state.showHint);
    hintSegs[2].set(g.P, g.Kb).show(state.showHint);
    hintSegs[3].set(g.Ta, g.Tb).show(state.showHint);
    hintSegs[4].set(g.C, g.P).show(state.showHint);

    setDoubleArc(hintArcs[0], g.Kb, g.H, g.P, state.showHint);
    setDoubleArc(hintArcs[1], g.H, g.Pb, g.Kb, state.showHint);
    setDoubleArc(hintArcs[2], g.Tb, g.Ta, g.P, state.showHint);
    setDoubleArc(hintArcs[3], g.C, g.Ta, g.P, state.showHint);

    // Dots
    dotTa.set(g.Ta).show(true);
    dotTb.set(g.Tb).show(true);
    dotTc.set(g.Tc).show(true);
    dotPa.set(g.Pa).show(true);
    dotPb.set(g.Pb).show(true);
    dotPc.set(g.Pc).show(true);
    dotH.set(g.H).show(showH);
    dotT.set(g.T).show(state.showHalvedSegment);
    dotKb.set(g.Kb).show(state.showHint);
    dotHb.set(g.Hb).show(state.showHint);

    // Labels
    const [dxA, dyA] = outwardOffset(g.A, Core.CENTER, 17);
    const [dxB, dyB] = outwardOffset(g.B, Core.CENTER, 17);
    const [dxC, dyC] = outwardOffset(g.C, Core.CENTER, 17);
    const [dxP, dyP] = outwardOffset(g.P, Core.CENTER, 17);
    labelA.set(g.A, "A", dxA, dyA).show(state.showNames);
    labelB.set(g.B, "B", dxB, dyB).show(state.showNames);
    labelC.set(g.C, "C", dxC, dyC).show(state.showNames);
    labelP.set(g.P, "P", dxP, dyP).show(state.showNames);

    const [dxTa, dyTa] = outwardOffset(g.Ta, g.P, 13);
    const [dxTb, dyTb] = outwardOffset(g.Tb, g.P, 13);
    const [dxTc, dyTc] = outwardOffset(g.Tc, g.P, 13);
    const [dxPa, dyPa] = outwardOffset(g.Pa, g.P, 14);
    const [dxPb, dyPb] = outwardOffset(g.Pb, g.P, 14);
    const [dxPc, dyPc] = outwardOffset(g.Pc, g.P, 14);
    labelTa.set(g.Ta, "Ta", dxTa, dyTa).show(state.showNames);
    labelTb.set(g.Tb, "Tb", dxTb, dyTb).show(state.showNames);
    labelTc.set(g.Tc, "Tc", dxTc, dyTc).show(state.showNames);
    labelPa.set(g.Pa, "Pa", dxPa, dyPa).show(state.showNames);
    labelPb.set(g.Pb, "Pb", dxPb, dyPb).show(state.showNames);
    labelPc.set(g.Pc, "Pc", dxPc, dyPc).show(state.showNames);

    labelH.set(g.H, "H", 12, -8).show(state.showNames && showH);
    labelT.set(g.T, "T", 12, -8).show(state.showNames && state.showHalvedSegment);
    const [dxKb, dyKb] = outwardOffset(g.Kb, Core.CENTER, 15);
    labelKb.set(g.Kb, "Kb", dxKb, dyKb).show(state.showNames && state.showHint);
    labelHb.set(g.Hb, "Hb", 12, 10).show(state.showNames && state.showHint);

    // Status line
    let message = `Triangle angles A = ${fmt(g.angles.alpha)}°, B = ${fmt(g.angles.beta)}°, C = ${fmt(g.angles.gamma)}°.`;
    if (state.showHint) {
      message += " Equal angles at Kb, H, Tb, and C show HPb is parallel to the Simson line TaTb, so H lies on PaPbPc.";
    } else if (state.showHalvedSegment) {
      message += ` Segment PH (${fmt(g.distances.ph)}) is halved at T (PT = TH = ${fmt(g.distances.pt)}), right on the Simson line.`;
    } else if (state.showSimson) {
      message += " The blue Simson line through Ta, Tb, Tc is parallel to the green reflection line through Pa, Pb, Pc and H.";
    } else if (state.showAltitudes) {
      message += " All three altitudes meet at the orthocenter H, right on the green line through Pa, Pb, and Pc.";
    } else {
      message += " The three reflections of P across the sides lie on one green line. Tick altitudes, simson, halved segment, or hint to see why.";
    }
    say(message);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  const boxes = [
    ["nameBox", "showNames"],
    ["altitudesBox", "showAltitudes"],
    ["simsonBox", "showSimson"],
    ["halvedBox", "showHalvedSegment"],
    ["hintBox", "showHint"],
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
    boxes.forEach(([id, flag]) => { document.getElementById(id).checked = state[flag]; });
    render();
  });

  board.onTheme(render);
  render();
})();
