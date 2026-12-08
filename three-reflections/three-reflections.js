"use strict";

/*
 * Three Reflections (Antiparallel via Three Reflections): drawing and input
 * only. The geometry is in three-reflections-core.js. The three corners of
 * triangle ABC are draggable, keyboard-accessible SVG handles. Four checkboxes
 * match ThreeReflectionsPanel: names, construction, statement, and hint.
 * There is nothing to win or lose: the applet is an illustration.
 */

(() => {
  const Core = ThreeReflectionsCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board(document.getElementById("board"));

  let state = Core.start();

  const circleLayer = board.layer("circles");
  const lineLayer = board.layer("lines");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  // Circles
  const inCircle = board.circle({ x: 0, y: 0 }, 1, "in-circle", circleLayer);
  const eCircle = board.circle({ x: 0, y: 0 }, 1, "hint-circle", circleLayer);
  const mainCircle = board.circle({ x: 0, y: 0 }, 1, "statement-circle", circleLayer);

  // Angle bisector lines (clipped to viewBox)
  const bisectors = [0, 1, 2].map(() =>
    board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "bisector-line", lineLayer));

  // Auxiliary segments matching Draw() and ShowHint()
  const segAL = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "aux-seg", lineLayer);
  const segIX = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "aux-seg", lineLayer);
  const segID = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "eq-seg", lineLayer);
  const segIBp = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "eq-seg", lineLayer);
  const segICp = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "eq-seg", lineLayer);
  const segBpCp = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "antiparallel-seg", lineLayer);
  const segBBp = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "ext-seg", lineLayer);
  const segCCp = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "ext-seg", lineLayer);
  const segDBp = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "reflect-seg", lineLayer);
  const segDCp = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "reflect-seg", lineLayer);

  // Double tick marks on ID, IB', IC' (matching LineID(2, 4, 4) in ShowHint)
  const ticks = [0, 1, 2].map(() => [
    board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "tick-mark", lineLayer),
    board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "tick-mark", lineLayer),
  ]);

  // Triangle edges
  const triangleEdges = [0, 1, 2].map(() =>
    board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "triangle-edge", lineLayer));

  // Constructed point dots
  const dotL = board.point({ x: 0, y: 0 }, "dot dot-base", 3.5, markLayer);
  const dotX = board.point({ x: 0, y: 0 }, "dot dot-base", 3.5, markLayer);
  const dotD = board.point({ x: 0, y: 0 }, "dot dot-base", 4, markLayer);
  const dotBp = board.point({ x: 0, y: 0 }, "dot dot-cyclic", 4.5, markLayer);
  const dotCp = board.point({ x: 0, y: 0 }, "dot dot-cyclic", 4.5, markLayer);
  const dotBq = board.point({ x: 0, y: 0 }, "dot dot-foot", 3, markLayer);
  const dotCq = board.point({ x: 0, y: 0 }, "dot dot-foot", 3, markLayer);
  const dotI = board.point({ x: 0, y: 0 }, "dot dot-incenter", 4, markLayer);

  // Labels
  const vertexLabels = [0, 1, 2].map((k) =>
    board.label({ x: 0, y: 0 }, "ABC"[k], "pt-label vertex-label", 0, 0, labelLayer));
  const labelL = board.label({ x: 0, y: 0 }, "L", "pt-label aux-label", 0, 0, labelLayer);
  const labelX = board.label({ x: 0, y: 0 }, "X", "pt-label aux-label", 0, 0, labelLayer);
  const labelD = board.label({ x: 0, y: 0 }, "D", "pt-label aux-label", 0, 0, labelLayer);
  const labelBp = board.label({ x: 0, y: 0 }, "B'", "pt-label cyclic-label", 0, 0, labelLayer);
  const labelCp = board.label({ x: 0, y: 0 }, "C'", "pt-label cyclic-label", 0, 0, labelLayer);
  const labelI = board.label({ x: 0, y: 0 }, "I", "pt-label incenter-label", 0, 0, labelLayer);

  const fmt = (n) => (Math.abs(n) < 0.05 ? "0" : n.toFixed(1));

  /** Place a label slightly outward from a reference point. */
  function outwardOffset(pt, from, dist) {
    const dx = pt.x - from.x;
    const dy = pt.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    return [Math.round((dx / len) * dist), Math.round((dy / len) * dist) + 4];
  }

  /** Position a double tick mark perpendicular to segment pq at its midpoint. */
  function setDoubleTick(pair, p, q, visible) {
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const len = Math.hypot(dx, dy);
    if (!visible || len < 14) {
      pair[0].show(false);
      pair[1].show(false);
      return;
    }
    const ux = dx / len, uy = dy / len;
    const nx = -uy * 4.5, ny = ux * 4.5;
    const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
    [-2.2, 2.2].forEach((shift, idx) => {
      const cx = mx + ux * shift;
      const cy = my + uy * shift;
      pair[idx].set({ x: cx - nx, y: cy - ny }, { x: cx + nx, y: cy + ny }).show(true);
    });
  }

  /** A demo has no result: the status line only describes what is on screen. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const handles = [0, 1, 2].map((k) => board.handle("ABC"[k], state.V[k], {
    r: 12, step: 4, shift: 10, cls: "geom-handle vertex-handle", layer: handleLayer,
    label: "Corner " + "ABC"[k] + ". Drag it, or focus it and use the arrow keys, to reshape the triangle.",
    describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y),
    onMove: (p, name) => {
      state = Core.withPoint(state, name, p);
      render();
    },
  }));

  function render() {
    const g = Core.compute(state);

    triangleEdges.forEach((seg, k) => seg.set(state.V[k], state.V[(k + 1) % 3]));
    handles.forEach((h, k) => h.set(state.V[k]));

    const centroid = {
      x: (state.V[0].x + state.V[1].x + state.V[2].x) / 3,
      y: (state.V[0].y + state.V[1].y + state.V[2].y) / 3,
    };

    if (!g.valid) {
      inCircle.show(false);
      eCircle.show(false);
      mainCircle.show(false);
      bisectors.forEach((l) => l.show(false));
      [segAL, segIX, segID, segIBp, segICp, segBpCp, segBBp, segCCp, segDBp, segDCp].forEach((s) => s.show(false));
      ticks.forEach((pair) => { pair[0].show(false); pair[1].show(false); });
      [dotL, dotX, dotD, dotBp, dotCp, dotBq, dotCq, dotI].forEach((d) => d.show(false));
      [labelL, labelX, labelD, labelBp, labelCp, labelI].forEach((l) => l.show(false));
      vertexLabels.forEach((l, k) => l.set(state.V[k], "ABC"[k], 10, -10).show(state.showNames));

      say("These three corners lie on one line, so there is no incenter or incircle. Move a corner a little.");
      if (window.Track) window.Track.state(state);
      return;
    }

    const droodleBase = !state.showStatement && !state.showConstruction;
    const showI = state.showHint || state.showConstruction || !state.showStatement;
    const showRefl = state.showConstruction || state.showHint;

    // Circles
    inCircle.set(g.incircle.center, g.incircle.radius).show(state.showConstruction);
    mainCircle
      .set(g.circle ? g.circle.center : { x: 0, y: 0 }, g.circle ? g.circle.radius : 1)
      .show(state.showStatement && Boolean(g.circle));
    eCircle
      .set(g.eCircle ? g.eCircle.center : { x: 0, y: 0 }, g.eCircle ? g.eCircle.radius : 1)
      .show(state.showHint && Boolean(g.eCircle));

    // Angle bisectors (clipped to viewBox)
    bisectors[0].set(g.A, g.I).show(state.showConstruction);
    bisectors[1].set(g.B, g.I).show(state.showConstruction);
    bisectors[2].set(g.C, g.I).show(state.showConstruction);

    // Segments
    segAL.set(g.A, g.L).show(droodleBase);
    segIX.set(g.I, g.X).show(droodleBase);
    segID.set(g.I, g.D).show(droodleBase || state.showHint);
    segIBp.set(g.I, g.Bp).show(state.showHint);
    segICp.set(g.I, g.Cp).show(state.showHint);
    segBpCp.set(g.Bp, g.Cp).show(state.showHint);
    segBBp.set(g.B, g.Bp).show(showRefl);
    segCCp.set(g.C, g.Cp).show(showRefl);
    segDBp.set(g.D, g.Bp).show(showRefl);
    segDCp.set(g.D, g.Cp).show(showRefl);

    setDoubleTick(ticks[0], g.I, g.D, state.showHint);
    setDoubleTick(ticks[1], g.I, g.Bp, state.showHint);
    setDoubleTick(ticks[2], g.I, g.Cp, state.showHint);

    // Dots
    dotL.set(g.L).show(true);
    dotX.set(g.X).show(true);
    dotD.set(g.D).show(true);
    dotBp.set(g.Bp).show(true);
    dotCp.set(g.Cp).show(true);
    dotBq.set(g.Bq).show(state.showConstruction);
    dotCq.set(g.Cq).show(state.showConstruction);
    dotI.set(g.I).show(showI);

    // Labels
    vertexLabels.forEach((label, k) => {
      const [dx, dy] = outwardOffset(state.V[k], centroid, 18);
      label.set(state.V[k], "ABC"[k], dx, dy).show(state.showNames);
    });
    const [dxL, dyL] = outwardOffset(g.L, g.I, 16);
    const [dxX, dyX] = outwardOffset(g.X, g.I, 16);
    const [dxD, dyD] = outwardOffset(g.D, g.I, 16);
    const [dxBp, dyBp] = outwardOffset(g.Bp, g.I, 16);
    const [dxCp, dyCp] = outwardOffset(g.Cp, g.I, 16);
    labelL.set(g.L, "L", dxL, dyL).show(state.showNames);
    labelX.set(g.X, "X", dxX, dyX).show(state.showNames);
    labelD.set(g.D, "D", dxD, dyD).show(state.showNames);
    labelBp.set(g.Bp, "B'", dxBp, dyBp).show(state.showNames);
    labelCp.set(g.Cp, "C'", dxCp, dyCp).show(state.showNames);
    labelI.set(g.I, "I", 10, -10).show(state.showNames && showI);

    // Status message
    const { alpha, beta, gamma } = g.angles;
    const eqLen = fmt(g.lengths.id);
    let message = `Angles A = ${fmt(alpha)}°, B = ${fmt(beta)}°, C = ${fmt(gamma)}°.`;
    if (state.showHint) {
      message += ` ID = IB' = IC' = ${eqLen}, and AB'IC' lies on the dashed red circle, making B'C' antiparallel to BC.`;
    } else if (state.showStatement) {
      message += ` B, C, C' and B' all lie on one green circle (radius ${g.circle ? fmt(g.circle.radius) : "—"}).`;
    } else if (state.showConstruction) {
      message += " Reflect L in X to get D, then reflect D in BI and CI to get B' and C'.";
    } else {
      message += " Tick construction, statement, or hint to reveal the circle through B, C, C' and B'.";
    }
    say(message);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  const boxes = [
    ["nameBox", "showNames"],
    ["constructionBox", "showConstruction"],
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
