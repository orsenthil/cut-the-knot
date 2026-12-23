"use strict";

/*
 * Three Concurrent Perpendiculars ("Simson Line in Disguise"): SVG drawing
 * and input only. All geometry lives in three-concurrent-perpendiculars-core.js.
 * Four handles (corners A, B, C and free point D) can be dragged or moved
 * with the arrow keys. Four checkboxes toggle the applet's overlays:
 * names, premise (the three right-angle marks at D), statement (the dashed
 * line through E, F, G) and hint (the three circumcircles, their centers
 * A', B', C', the Simson line through Em, Fm, Gm, and the Maxwell point D').
 */

(() => {
  const Core = ThreeConcurrentPerpendicularsCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board(document.getElementById("board"));

  let state = Core.start();

  const circleLayer = board.layer("circles");
  const guideLayer = board.layer("guides");
  const lineLayer = board.layer("lines");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const Z = { x: 0, y: 0 };
  const Z1 = { x: 1, y: 1 };

  // Hint circles (outer circumcircle of A'B'C', plus C(DFG), C(DGE), C(DEF))
  const outerCircle = board.circle(Z, 1, "outer-circle", circleLayer);
  const circleA = board.circle(Z, 1, "hint-circle pair-a", circleLayer);
  const circleB = board.circle(Z, 1, "hint-circle pair-b", circleLayer);
  const circleC = board.circle(Z, 1, "hint-circle pair-c", circleLayer);

  // Guides: Simson line (Em-Fm-Gm), radical-axis center lines, Maxwell cevians,
  // triangle side extensions, and the three right-angle premise marks.
  const simsonLine = board.line(Z, Z1, "simson-line", guideLayer);
  const centerLineA = board.segment(Z, Z1, "center-line pair-a", guideLayer);
  const centerLineB = board.segment(Z, Z1, "center-line pair-b", guideLayer);
  const centerLineC = board.segment(Z, Z1, "center-line pair-c", guideLayer);
  const maxwellA = board.segment(Z, Z1, "maxwell-line pair-a", guideLayer);
  const maxwellB = board.segment(Z, Z1, "maxwell-line pair-b", guideLayer);
  const maxwellC = board.segment(Z, Z1, "maxwell-line pair-c", guideLayer);

  const extAB = board.segment(Z, Z1, "side-ext", guideLayer);
  const extBC = board.segment(Z, Z1, "side-ext", guideLayer);
  const extCA = board.segment(Z, Z1, "side-ext", guideLayer);

  const rightA = board.rightAngle(Z, Z1, Z1, 22, "right-angle pair-a", guideLayer);
  const rightB = board.rightAngle(Z, Z1, Z1, 17, "right-angle pair-b", guideLayer);
  const rightC = board.rightAngle(Z, Z1, Z1, 27, "right-angle pair-c", guideLayer);

  // Main lines: statement line EFG, triangle ABC, and the 3 perpendicular pairs
  const statementLine = board.segment(Z, Z1, "statement-line", lineLayer);
  const triAB = board.segment(Z, Z1, "triangle-edge", lineLayer);
  const triBC = board.segment(Z, Z1, "triangle-edge", lineLayer);
  const triCA = board.segment(Z, Z1, "triangle-edge", lineLayer);

  const segDA = board.segment(Z, Z1, "perp-seg pair-a", lineLayer);
  const segDE = board.segment(Z, Z1, "perp-seg pair-a", lineLayer);
  const segDB = board.segment(Z, Z1, "perp-seg pair-b", lineLayer);
  const segDF = board.segment(Z, Z1, "perp-seg pair-b", lineLayer);
  const segDC = board.segment(Z, Z1, "perp-seg pair-c", lineLayer);
  const segDG = board.segment(Z, Z1, "perp-seg pair-c", lineLayer);

  // Dots
  const dotE = board.point(Z, "dot dot-efg", 5.5, markLayer);
  const dotF = board.point(Z, "dot dot-efg", 5.5, markLayer);
  const dotG = board.point(Z, "dot dot-efg", 5.5, markLayer);

  const dotAp = board.point(Z, "dot dot-center pair-a", 5, markLayer);
  const dotBp = board.point(Z, "dot dot-center pair-b", 5, markLayer);
  const dotCp = board.point(Z, "dot dot-center pair-c", 5, markLayer);

  const dotEm = board.point(Z, "dot dot-mid pair-a", 3.5, markLayer);
  const dotFm = board.point(Z, "dot dot-mid pair-b", 3.5, markLayer);
  const dotGm = board.point(Z, "dot dot-mid pair-c", 3.5, markLayer);
  const dotDp = board.point(Z, "dot dot-dp", 5.5, markLayer);

  // Labels
  const lblA = board.label(Z, "A", "pt-label vertex-label", 11, -11, labelLayer);
  const lblB = board.label(Z, "B", "pt-label vertex-label", -22, 16, labelLayer);
  const lblC = board.label(Z, "C", "pt-label vertex-label", 11, 18, labelLayer);
  const lblD = board.label(Z, "D", "pt-label vertex-label", -22, -10, labelLayer);
  const lblE = board.label(Z, "E", "pt-label efg-label", 9, -9, labelLayer);
  const lblF = board.label(Z, "F", "pt-label efg-label", 9, -9, labelLayer);
  const lblG = board.label(Z, "G", "pt-label efg-label", -20, -9, labelLayer);

  const lblAp = board.label(Z, "A'", "pt-label hint-label pair-a", 9, -8, labelLayer);
  const lblBp = board.label(Z, "B'", "pt-label hint-label pair-b", 9, -8, labelLayer);
  const lblCp = board.label(Z, "C'", "pt-label hint-label pair-c", 9, -8, labelLayer);
  const lblEm = board.label(Z, "E\u2098", "pt-label hint-label pair-a", 8, -8, labelLayer);
  const lblFm = board.label(Z, "F\u2098", "pt-label hint-label pair-b", 8, -8, labelLayer);
  const lblGm = board.label(Z, "G\u2098", "pt-label hint-label pair-c", 8, -8, labelLayer);
  const lblDp = board.label(Z, "D'", "pt-label dp-label", 9, 17, labelLayer);

  const fmt = (n) => (Math.abs(n) < 0.05 ? "0" : n.toFixed(1));

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const handleMeta = [
    ["A", "Corner A of triangle ABC", "geom-handle vertex-handle"],
    ["B", "Corner B of triangle ABC", "geom-handle vertex-handle"],
    ["C", "Corner C of triangle ABC", "geom-handle vertex-handle"],
    ["D", "Point D where the three perpendiculars meet", "geom-handle point-d-handle"],
  ];

  const handles = handleMeta.map(([name, desc, cls]) => board.handle(name, state[name], {
    r: 13, step: 5, shift: 15, cls, layer: handleLayer,
    label: desc + ". Drag it, or focus it and use the arrow keys to move it.",
    describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y),
    onMove: (p, n) => {
      state = Core.withPoint(state, n, p);
      render();
    },
  }));

  function setSpan(seg, p, q, r, visible) {
    const span = Core.segmentSpan(p, q, r);
    if (visible && span) seg.set(span[0], span[1]).show(true);
    else seg.show(false);
  }

  function render() {
    const g = Core.compute(state);
    const { A, B, C, D, E, F, G, Em, Fm, Gm, Ap, Bp, Cp, AA, BB, CC, Dp } = g;
    const hint = state.showHint;
    const names = state.showNames;

    // Triangle sides and side extensions
    triAB.set(A, B);
    triBC.set(B, C);
    triCA.set(C, A);
    setSpan(extAB, A, B, G, Boolean(G));
    setSpan(extBC, B, C, E, Boolean(E));
    setSpan(extCA, C, A, F, Boolean(F));

    // Three perpendicular pairs from D
    segDA.set(D, A).show(true);
    segDE.set(D, E || D).show(Boolean(E));
    segDB.set(D, B).show(true);
    segDF.set(D, F || D).show(Boolean(F));
    segDC.set(D, C).show(true);
    segDG.set(D, G || D).show(Boolean(G));

    // Premise right-angle marks at D
    rightA.set(D, A, E || A, 22).show(state.showPremise && Boolean(E));
    rightB.set(D, B, F || B, 17).show(state.showPremise && Boolean(F));
    rightC.set(D, C, G || C, 27).show(state.showPremise && Boolean(G));

    // Statement: dashed line through E, F, G
    if (state.showStatement && g.efgSpan) {
      statementLine.set(g.efgSpan[0], g.efgSpan[1]).show(true);
    } else {
      statementLine.show(false);
    }

    // Hint circles (skip huge radii that blow up SVG rendering)
    const okCircle = (c) => Boolean(c && c.radius > 0.5 && c.radius < 20000);
    outerCircle.set(g.outerCircle ? g.outerCircle.center : Z, g.outerCircle ? g.outerCircle.radius : 1)
      .show(hint && okCircle(g.outerCircle));
    circleA.set(g.circleA ? g.circleA.center : Z, g.circleA ? g.circleA.radius : 1)
      .show(hint && okCircle(g.circleA));
    circleB.set(g.circleB ? g.circleB.center : Z, g.circleB ? g.circleB.radius : 1)
      .show(hint && okCircle(g.circleB));
    circleC.set(g.circleC ? g.circleC.center : Z, g.circleC ? g.circleC.radius : 1)
      .show(hint && okCircle(g.circleC));

    // Hint lines: Simson line, radical axes (center lines), Maxwell cevians
    if (hint && g.midLine) simsonLine.set(g.midLine[0], g.midLine[1]).show(true);
    else simsonLine.show(false);

    setSpan(centerLineA, Bp, Cp, AA, hint && Boolean(Bp && Cp));
    setSpan(centerLineB, Cp, Ap, BB, hint && Boolean(Cp && Ap));
    setSpan(centerLineC, Ap, Bp, CC, hint && Boolean(Ap && Bp));

    maxwellA.set(Ap || Z, Dp || Z).show(hint && Boolean(Ap && Dp));
    maxwellB.set(Bp || Z, Dp || Z).show(hint && Boolean(Bp && Dp));
    maxwellC.set(Cp || Z, Dp || Z).show(hint && Boolean(Cp && Dp));

    // Dots
    dotE.set(E || Z).show(Boolean(E));
    dotF.set(F || Z).show(Boolean(F));
    dotG.set(G || Z).show(Boolean(G));

    dotAp.set(Ap || Z).show(hint && Boolean(Ap));
    dotBp.set(Bp || Z).show(hint && Boolean(Bp));
    dotCp.set(Cp || Z).show(hint && Boolean(Cp));
    dotEm.set(Em || Z).show(hint && Boolean(Em));
    dotFm.set(Fm || Z).show(hint && Boolean(Fm));
    dotGm.set(Gm || Z).show(hint && Boolean(Gm));
    dotDp.set(Dp || Z).show(hint && Boolean(Dp));

    // Labels (with the applet's 10px clutter guard on A, B, C, D)
    lblA.set(A).show(names);
    lblB.set(B).show(names && Core.distance(B, A) > 10);
    lblC.set(C).show(names && Core.distance(C, A) > 10 && Core.distance(C, B) > 10);
    lblD.set(D).show(names && Core.distance(D, A) > 10 && Core.distance(D, B) > 10 && Core.distance(D, C) > 10);
    lblE.set(E || Z).show(names && Boolean(E));
    lblF.set(F || Z).show(names && Boolean(F));
    lblG.set(G || Z).show(names && Boolean(G));

    lblAp.set(Ap || Z).show(names && hint && Boolean(Ap));
    lblBp.set(Bp || Z).show(names && hint && Boolean(Bp));
    lblCp.set(Cp || Z).show(names && hint && Boolean(Cp));
    lblEm.set(Em || Z).show(names && hint && Boolean(Em));
    lblFm.set(Fm || Z).show(names && hint && Boolean(Fm));
    lblGm.set(Gm || Z).show(names && hint && Boolean(Gm));
    lblDp.set(Dp || Z).show(names && hint && Boolean(Dp));

    // Sync handles
    handles[0].set(A);
    handles[1].set(B);
    handles[2].set(C);
    handles[3].set(D);

    // Status message
    if (g.degenerate) {
      say("A, B and C lie on one line, so there is no triangle to construct perpendiculars on. Move a corner a little.");
    } else if (!E || !F || !G) {
      say("One of the perpendiculars is parallel to its opposite side, sending that intersection off to infinity. Move D or a corner.");
    } else {
      let msg = `E (${fmt(E.x)}, ${fmt(E.y)}), F (${fmt(F.x)}, ${fmt(F.y)}) and G (${fmt(G.x)}, ${fmt(G.y)}) lie on one straight line.`;
      if (state.showPremise) msg += " The corner marks at D show the three right angles.";
      if (state.showStatement) msg += " The dashed line joins E, F and G.";
      if (hint && Dp) msg += ` In the hint, D lies on the circle through A', B', C', and the Maxwell point D' (${fmt(Dp.x)}, ${fmt(Dp.y)}) sits on line EFG too.`;
      say(msg);
    }

    if (window.Track) window.Track.state(state);
  }

  const boxes = [
    ["nameBox", "showNames"],
    ["premiseBox", "showPremise"],
    ["statementBox", "showStatement"],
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
