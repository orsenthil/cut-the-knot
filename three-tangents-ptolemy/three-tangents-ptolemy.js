"use strict";

/*
 * Three Tangents Ptolemy (Three Points Casey's Theorem): drawing and input
 * only. The geometry lives in three-tangents-ptolemy-core.js. Points A, B, C
 * (defining the circumcircle) and S (center of the tangent circle) are
 * draggable, keyboard-accessible SVG handles. Two checkboxes match
 * ThreeTangentsPtolemyPanel: names and extra. There is nothing to win or lose.
 */

(() => {
  const Core = ThreeTangentsPtolemyCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board(document.getElementById("board"));

  let state = Core.start();

  const circleLayer = board.layer("circles");
  const extraLayer = board.layer("extra");
  const lineLayer = board.layer("lines");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  // Circles: circumcircle (ABC) dashed, tangent circle (S) solid.
  const abcCircle = board.circle({ x: 0, y: 0 }, 1, "abc-circle", circleLayer);
  const sCircle = board.circle({ x: 0, y: 0 }, 1, "s-circle", circleLayer);

  // Extra proof elements (ShowExtra): triangle ABC and similitude lines AM-A', BM-B', CM-C'.
  const triEdges = [0, 1, 2].map(() =>
    board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "tri-edge", extraLayer));
  const simLines = [0, 1, 2].map(() =>
    board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "sim-line", extraLayer));

  // Main tangent segments: A-Ta, B-Tb, C-Tc.
  const segATa = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "tangent-seg", lineLayer);
  const segBTb = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "tangent-seg", lineLayer);
  const segCTc = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "tangent-seg", lineLayer);

  // Constructed point dots.
  const dotM = board.point({ x: 0, y: 0 }, "dot dot-m", 5, markLayer);
  const dotTa = board.point({ x: 0, y: 0 }, "dot dot-t", 4.5, markLayer);
  const dotTb = board.point({ x: 0, y: 0 }, "dot dot-t", 4.5, markLayer);
  const dotTc = board.point({ x: 0, y: 0 }, "dot dot-t", 4.5, markLayer);
  const dotAp = board.point({ x: 0, y: 0 }, "dot dot-extra", 4, markLayer);
  const dotBp = board.point({ x: 0, y: 0 }, "dot dot-extra", 4, markLayer);
  const dotCp = board.point({ x: 0, y: 0 }, "dot dot-extra", 4, markLayer);

  // Labels.
  const labelA = board.label({ x: 0, y: 0 }, "A", "pt-label vertex-label", 0, 0, labelLayer);
  const labelB = board.label({ x: 0, y: 0 }, "B", "pt-label vertex-label", 0, 0, labelLayer);
  const labelC = board.label({ x: 0, y: 0 }, "C", "pt-label vertex-label", 0, 0, labelLayer);
  const labelS = board.label({ x: 0, y: 0 }, "S", "pt-label center-label", 0, 0, labelLayer);
  const labelM = board.label({ x: 0, y: 0 }, "M", "pt-label tangency-label", 0, 0, labelLayer);
  const labelTa = board.label({ x: 0, y: 0 }, "Ta", "pt-label tangent-label", 0, 0, labelLayer);
  const labelTb = board.label({ x: 0, y: 0 }, "Tb", "pt-label tangent-label", 0, 0, labelLayer);
  const labelTc = board.label({ x: 0, y: 0 }, "Tc", "pt-label tangent-label", 0, 0, labelLayer);
  const labelAp = board.label({ x: 0, y: 0 }, "A'", "pt-label extra-label", 0, 0, labelLayer);
  const labelBp = board.label({ x: 0, y: 0 }, "B'", "pt-label extra-label", 0, 0, labelLayer);
  const labelCp = board.label({ x: 0, y: 0 }, "C'", "pt-label extra-label", 0, 0, labelLayer);

  const fmt = (n) => (Math.abs(n) < 0.05 ? "0" : n.toFixed(1));

  /** Place a label slightly outward from a reference point. */
  function outwardOffset(pt, from, dist) {
    const dx = pt.x - from.x;
    const dy = pt.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    return [Math.round((dx / len) * dist), Math.round((dy / len) * dist) + 4];
  }

  /** Return the two extreme endpoints among three collinear points (P, M, P'). */
  function collinearSpan(p, m, pp) {
    const dPM = Core.distance(p, m);
    const dPPp = Core.distance(p, pp);
    const dMPp = Core.distance(m, pp);
    if (dPPp >= dPM && dPPp >= dMPp) return [p, pp];
    if (dPM >= dPPp && dPM >= dMPp) return [p, m];
    return [m, pp];
  }

  /** A demo has no result: the status line only describes what is on screen. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const handleMeta = [
    ["A", "vertex-handle", "Point A on the circumcircle. Drag it, or focus it and use the arrow keys."],
    ["B", "vertex-handle", "Point B on the circumcircle. Drag it, or focus it and use the arrow keys."],
    ["C", "vertex-handle", "Point C on the circumcircle. Drag it, or focus it and use the arrow keys."],
    ["S", "center-handle", "Center S of the tangent circle. Drag it inside or outside the circumcircle, or use the arrow keys."],
  ];

  const handles = Object.fromEntries(handleMeta.map(([name, extraCls, label]) => [
    name,
    board.handle(name, state[name], {
      r: 13, step: 5, shift: 12,
      cls: "geom-handle " + extraCls,
      layer: handleLayer,
      label,
      describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y),
      onMove: (p, key) => {
        state = Core.withPoint(state, key, p);
        render();
      },
    }),
  ]));

  function render() {
    const g = Core.compute(state);

    handles.A.set(state.A);
    handles.B.set(state.B);
    handles.C.set(state.C);
    handles.S.set(state.S);

    if (!g.valid) {
      abcCircle.show(Boolean(g.abcCircle));
      if (g.abcCircle) abcCircle.set(g.abcCircle.center, g.abcCircle.radius);
      sCircle.show(false);
      triEdges.forEach((s) => s.show(false));
      simLines.forEach((s) => s.show(false));
      [segATa, segBTb, segCTc].forEach((s) => s.show(false));
      [dotM, dotTa, dotTb, dotTc, dotAp, dotBp, dotCp].forEach((d) => d.show(false));
      [labelM, labelTa, labelTb, labelTc, labelAp, labelBp, labelCp].forEach((l) => l.show(false));
      labelA.set(state.A, "A", 14, -10).show(state.showNames);
      labelB.set(state.B, "B", 14, -10).show(state.showNames);
      labelC.set(state.C, "C", 14, -10).show(state.showNames);
      labelS.set(state.S, "S", 14, -10).show(state.showNames);

      if (g.reason === "concentric") {
        say("S sits at the center of circle (ABC), so the two circles coincide with no unique tangency point M. Move S slightly.");
      } else {
        say("Points A, B, and C lie on one line, so there is no circumcircle. Move a point slightly.");
      }
      if (window.Track) window.Track.state(state);
      return;
    }

    const O = g.abcCircle.center;
    const S = state.S;

    // Circles.
    abcCircle.set(O, g.abcCircle.radius).show(true);
    sCircle.set(S, g.sCircle.radius).show(g.sCircle.radius > 0.5);

    // Tangent segments.
    segATa.set(g.A, g.Ta).show(true);
    segBTb.set(g.B, g.Tb).show(true);
    segCTc.set(g.C, g.Tc).show(true);

    // Extra layer: triangle ABC and similitude lines through M.
    triEdges[0].set(g.A, g.B).show(state.showExtra);
    triEdges[1].set(g.B, g.C).show(state.showExtra);
    triEdges[2].set(g.C, g.A).show(state.showExtra);
    const [a0, a1] = collinearSpan(g.A, g.M, g.Ap);
    const [b0, b1] = collinearSpan(g.B, g.M, g.Bp);
    const [c0, c1] = collinearSpan(g.C, g.M, g.Cp);
    simLines[0].set(a0, a1).show(state.showExtra);
    simLines[1].set(b0, b1).show(state.showExtra);
    simLines[2].set(c0, c1).show(state.showExtra);

    // Dots.
    dotM.set(g.M).show(true);
    dotTa.set(g.Ta).show(true);
    dotTb.set(g.Tb).show(true);
    dotTc.set(g.Tc).show(true);
    dotAp.set(g.Ap).show(state.showExtra);
    dotBp.set(g.Bp).show(state.showExtra);
    dotCp.set(g.Cp).show(state.showExtra);

    // Labels.
    const [dxA, dyA] = outwardOffset(g.A, O, 20);
    const [dxB, dyB] = outwardOffset(g.B, O, 20);
    const [dxC, dyC] = outwardOffset(g.C, O, 20);
    const [dxS, dyS] = outwardOffset(S, O, 18);
    const [dxM, dyM] = outwardOffset(g.M, O, g.tangency === "internal" ? 18 : -18);
    const [dxTa, dyTa] = outwardOffset(g.Ta, S, 16);
    const [dxTb, dyTb] = outwardOffset(g.Tb, S, 16);
    const [dxTc, dyTc] = outwardOffset(g.Tc, S, 16);
    const [dxAp, dyAp] = outwardOffset(g.Ap, S, 16);
    const [dxBp, dyBp] = outwardOffset(g.Bp, S, 16);
    const [dxCp, dyCp] = outwardOffset(g.Cp, S, 16);

    labelA.set(g.A, "A", dxA, dyA).show(state.showNames);
    labelB.set(g.B, "B", dxB, dyB).show(state.showNames);
    labelC.set(g.C, "C", dxC, dyC).show(state.showNames);
    labelS.set(S, "S", dxS, dyS).show(state.showNames);
    labelM.set(g.M, "M", dxM, dyM).show(state.showNames);
    labelTa.set(g.Ta, "Ta", dxTa, dyTa).show(state.showNames);
    labelTb.set(g.Tb, "Tb", dxTb, dyTb).show(state.showNames);
    labelTc.set(g.Tc, "Tc", dxTc, dyTc).show(state.showNames);
    labelAp.set(g.Ap, "A'", dxAp, dyAp).show(state.showNames && state.showExtra);
    labelBp.set(g.Bp, "B'", dxBp, dyBp).show(state.showNames && state.showExtra);
    labelCp.set(g.Cp, "C'", dxCp, dyCp).show(state.showNames && state.showExtra);

    // Status message.
    const kindWord = g.tangency === "external"
      ? "external tangency"
      : (g.tangency === "internal" ? "internal tangency" : "point circle");
    const [lhsExpr, rhsExpr] = g.casey.formula.split(" = ");
    let msg = `M is on arc ${g.arc} (${kindWord}). ${lhsExpr} = ${fmt(g.casey.lhs)}, ${rhsExpr} = ${fmt(g.casey.rhs)}.`;
    if (state.showExtra) {
      msg += ` Ratio AM/ATa = BM/BTb = CM/CTc = ${g.ratios.tangent.toFixed(3)} (from r = ${fmt(g.lengths.r)}, ρ = ${fmt(g.lengths.rho)}).`;
    }
    say(msg);

    if (window.Track) window.Track.state(state);
  }

  const boxes = [
    ["nameBox", "showNames"],
    ["extraBox", "showExtra"],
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
