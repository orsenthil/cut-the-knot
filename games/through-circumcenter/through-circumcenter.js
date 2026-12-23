"use strict";

/*
 * A Line in a Triangle Through the Circumcenter: drawing and input only.
 * The geometry is in through-circumcenter-core.js. Five handles are draggable
 * and keyboard-accessible: triangle corners A, B, C (free) and points M on
 * line AB and N on line AC (kept collinear with circumcenter O). Four
 * checkboxes match ThroughCircumcenterPanel: premises, statement, hint, and
 * names. There is nothing to win or lose: the applet is an illustration.
 */

(() => {
  const Core = ThroughCircumcenterCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board(document.getElementById("board"));

  let state = Core.start();

  const circleLayer = board.layer("circles");
  const angleLayer = board.layer("angles");
  const lineLayer = board.layer("lines");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const Z = { x: 0, y: 0 };
  const Z1 = { x: 1, y: 1 };

  // Circumcircle
  const circumcircle = board.circle(Z, 1, "circum-circle", circleLayer);

  // Double angle arcs for ShowStatement: ∠BAC and ∠ROS
  const arcBAC1 = board.angleArc(Z, Z1, Z1, 20, "angle-arc", angleLayer);
  const arcBAC2 = board.angleArc(Z, Z1, Z1, 25, "angle-arc", angleLayer);
  const arcROS1 = board.angleArc(Z, Z1, Z1, 20, "angle-arc", angleLayer);
  const arcROS2 = board.angleArc(Z, Z1, Z1, 25, "angle-arc", angleLayer);

  // Premise dashed segments: OA, OB, OC, OA', OB', OC', medial triangle A'B'C'
  const premiseSegs = Array.from({ length: 9 }, () =>
    board.segment(Z, Z1, "premise-seg", lineLayer));

  // Hint dashed segments: BB_t, CC_t, KB_t, KC_t, M_tN_t, and 4 extensions
  const hintSegs = Array.from({ length: 9 }, () =>
    board.segment(Z, Z1, "hint-seg", lineLayer));

  // Main construction segments (shown when showMain is true)
  const segBC = board.segment(Z, Z1, "triangle-edge", lineLayer);
  const segMN = board.segment(Z, Z1, "through-line", lineLayer);
  const segBN = board.segment(Z, Z1, "chord-seg", lineLayer);
  const segCM = board.segment(Z, Z1, "chord-seg", lineLayer);
  const segOR = board.segment(Z, Z1, "ray-seg", lineLayer);
  const segOS = board.segment(Z, Z1, "ray-seg", lineLayer);

  // Always-shown sides AB, AC and dashed extensions when M, N lie outside
  const segAB = board.segment(Z, Z1, "triangle-edge", lineLayer);
  const segAC = board.segment(Z, Z1, "triangle-edge", lineLayer);
  const extAB = board.segment(Z, Z1, "ext-seg", lineLayer);
  const extAC = board.segment(Z, Z1, "ext-seg", lineLayer);
  const extMN = board.segment(Z, Z1, "ext-seg", lineLayer);

  // Tick marks for ShowPremise: 3 ticks on OA, OB, OC; 1 on BR, NR; 2 on CS, MS
  const makeTicks = (n) => Array.from({ length: n }, () =>
    board.segment(Z, Z1, "tick-mark", lineLayer));
  const ticksOA = makeTicks(3);
  const ticksOB = makeTicks(3);
  const ticksOC = makeTicks(3);
  const ticksBR = makeTicks(1);
  const ticksNR = makeTicks(1);
  const ticksCS = makeTicks(2);
  const ticksMS = makeTicks(2);
  const allTickGroups = [ticksOA, ticksOB, ticksOC, ticksBR, ticksNR, ticksCS, ticksMS];

  // Constructed point dots
  const dotO = board.point(Z, "dot dot-center", 4.5, markLayer);
  const dotR = board.point(Z, "dot dot-mid", 4, markLayer);
  const dotS = board.point(Z, "dot dot-mid", 4, markLayer);
  const dotAp = board.point(Z, "dot dot-premise", 3.5, markLayer);
  const dotBp = board.point(Z, "dot dot-premise", 3.5, markLayer);
  const dotCp = board.point(Z, "dot dot-premise", 3.5, markLayer);
  const dotBt = board.point(Z, "dot dot-hint", 4, markLayer);
  const dotCt = board.point(Z, "dot dot-hint", 4, markLayer);
  const dotK = board.point(Z, "dot dot-pascal", 4.5, markLayer);

  // Labels
  const vertexLabels = [0, 1, 2].map((k) =>
    board.label(Z, "ABC"[k], "pt-label vertex-label", 0, 0, labelLayer));
  const labelO = board.label(Z, "O", "pt-label center-label", 0, 0, labelLayer);
  const labelM = board.label(Z, "M", "pt-label line-label", 0, 0, labelLayer);
  const labelN = board.label(Z, "N", "pt-label line-label", 0, 0, labelLayer);
  const labelR = board.label(Z, "R", "pt-label mid-label", 0, 0, labelLayer);
  const labelS = board.label(Z, "S", "pt-label mid-label", 0, 0, labelLayer);
  const labelAp = board.label(Z, "A'", "pt-label premise-label", 0, 0, labelLayer);
  const labelBp = board.label(Z, "B'", "pt-label premise-label", 0, 0, labelLayer);
  const labelCp = board.label(Z, "C'", "pt-label premise-label", 0, 0, labelLayer);
  const labelBt = board.label(Z, "B\u209C", "pt-label hint-label", 0, 0, labelLayer);
  const labelCt = board.label(Z, "C\u209C", "pt-label hint-label", 0, 0, labelLayer);
  const labelK = board.label(Z, "K", "pt-label pascal-label", 0, 0, labelLayer);

  const fmt = (n) => (Math.abs(n) < 0.05 ? "0.0" : n.toFixed(1));

  /** Place a label slightly outward from a reference point. */
  function outwardOffset(pt, from, dist) {
    const dx = pt.x - from.x;
    const dy = pt.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    return [Math.round((dx / len) * dist), Math.round((dy / len) * dist) + 4];
  }

  /** Draw n evenly spaced tick marks perpendicular to segment pq at its midpoint. */
  function setTicks(group, p, q, visible) {
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const len = Math.hypot(dx, dy);
    if (!visible || len < 16) {
      group.forEach((t) => t.show(false));
      return;
    }
    const ux = dx / len, uy = dy / len;
    const nx = -uy * 4.2, ny = ux * 4.2;
    const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
    const count = group.length;
    const spacing = 3.6;
    group.forEach((seg, idx) => {
      const shift = (idx - (count - 1) / 2) * spacing;
      const cx = mx + ux * shift;
      const cy = my + uy * shift;
      seg.set({ x: cx - nx, y: cy - ny }, { x: cx + nx, y: cy + ny }).show(true);
    });
  }

  /** Set an optional extension segment returned by Core.extensionSegment. */
  function setExt(seg, ext, visible) {
    if (visible && ext) {
      seg.set(ext[0], ext[1]).show(true);
    } else {
      seg.show(false);
    }
  }

  /** A demo has no result: the status line only describes what is on screen. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  // Draggable handles: A, B, C (corners) and M, N (points on lines AB, AC)
  const vertexHandles = [0, 1, 2].map((k) => board.handle("ABC"[k], state.V[k], {
    r: 11, step: 4, shift: 10, cls: "geom-handle vertex-handle", layer: handleLayer,
    label: "Corner " + "ABC"[k] + ". Drag it, or focus it and use the arrow keys, to reshape the triangle.",
    describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y),
    onMove: (p, name) => {
      state = Core.withPoint(state, name, p);
      render();
    },
  }));

  const initG = Core.compute(state);
  const handleM = board.handle("M", initG.M, {
    r: 10, step: 6, shift: 14, cls: "geom-handle line-handle", layer: handleLayer,
    label: "Point M on line AB. Drag it, or focus it and use the arrow keys, to turn the line through O.",
    describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y),
    onMove: (p) => {
      state = Core.withPoint(state, "M", p);
      render();
    },
  });

  const handleN = board.handle("N", initG.N, {
    r: 10, step: 6, shift: 14, cls: "geom-handle line-handle", layer: handleLayer,
    label: "Point N on line AC. Drag it, or focus it and use the arrow keys, to turn the line through O.",
    describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y),
    onMove: (p) => {
      state = Core.withPoint(state, "N", p);
      render();
    },
  });

  function hideAllDerived() {
    circumcircle.show(false);
    [arcBAC1, arcBAC2, arcROS1, arcROS2].forEach((a) => a.show(false));
    premiseSegs.forEach((s) => s.show(false));
    hintSegs.forEach((s) => s.show(false));
    [segBC, segMN, segBN, segCM, segOR, segOS, extAB, extAC, extMN].forEach((s) => s.show(false));
    allTickGroups.forEach((grp) => grp.forEach((t) => t.show(false)));
    [dotO, dotR, dotS, dotAp, dotBp, dotCp, dotBt, dotCt, dotK].forEach((d) => d.show(false));
    [labelO, labelM, labelN, labelR, labelS, labelAp, labelBp, labelCp, labelBt, labelCt, labelK]
      .forEach((l) => l.show(false));
    handleM.show(false);
    handleN.show(false);
  }

  function render() {
    const g = Core.compute(state);

    segAB.set(state.V[0], state.V[1]).show(true);
    segAC.set(state.V[0], state.V[2]).show(true);
    vertexHandles.forEach((h, k) => h.set(state.V[k]));

    const centroid = {
      x: (state.V[0].x + state.V[1].x + state.V[2].x) / 3,
      y: (state.V[0].y + state.V[1].y + state.V[2].y) / 3,
    };

    if (!g.valid) {
      hideAllDerived();
      segBC.set(state.V[1], state.V[2]).show(true);
      vertexLabels.forEach((l, k) => l.set(state.V[k], "ABC"[k], 10, -10).show(state.showNames));
      say("These three corners lie on one line, so there is no circumcenter. Move a corner a little.");
      if (window.Track) window.Track.state(state);
      return;
    }

    if (!g.lineValid) {
      hideAllDerived();
      circumcircle.set(g.O, g.circle.radius).show(true);
      segBC.set(g.B, g.C).show(true);
      dotO.set(g.O).show(true);
      handleM.set(g.M).show(true);
      handleN.set(g.N).show(true);
      vertexLabels.forEach((l, k) => {
        const [dx, dy] = outwardOffset(state.V[k], centroid, 18);
        l.set(state.V[k], "ABC"[k], dx, dy).show(state.showNames);
      });
      labelO.set(g.O, "O", 12, -8).show(state.showNames);
      say("The line through O is parallel to a side, so M or N goes off to infinity. Move M, N, or a corner a little.");
      if (window.Track) window.Track.state(state);
      return;
    }

    const showMain = g.showMain;

    // Circumcircle
    circumcircle.set(g.O, g.circle.radius).show(true);

    // Main segments
    segBC.set(g.B, g.C).show(showMain);
    segMN.set(g.M, g.N).show(showMain);
    segBN.set(g.B, g.N).show(showMain);
    segCM.set(g.C, g.M).show(showMain);
    segOR.set(g.O, g.R).show(showMain);
    segOS.set(g.O, g.S).show(showMain);

    // Extensions of AB to M, AC to N, and MN to O
    setExt(extAB, Core.extensionSegment(g.M, g.A, g.B), true);
    setExt(extAC, Core.extensionSegment(g.N, g.A, g.C), true);
    setExt(extMN, Core.extensionSegment(g.O, g.M, g.N), showMain);

    // ShowStatement: double arcs at ∠BAC and ∠ROS
    const showAngles = state.showStatement;
    const radA = Math.min(22, Core.distance(g.A, g.B) * 0.35, Core.distance(g.A, g.C) * 0.35);
    const radO = Math.min(22, Core.distance(g.O, g.R) * 0.45, Core.distance(g.O, g.S) * 0.45);
    const okA = showAngles && radA >= 8;
    const okO = showAngles && radO >= 8;
    arcBAC1.set(g.A, g.B, g.C, radA).show(okA);
    arcBAC2.set(g.A, g.B, g.C, radA + 4.5).show(okA);
    arcROS1.set(g.O, g.R, g.S, radO).show(okO);
    arcROS2.set(g.O, g.R, g.S, radO + 4.5).show(okO);

    // ShowPremise: radii, perpendicular bisectors, medial triangle, tick marks
    const premPairs = [
      [g.O, g.A], [g.O, g.B], [g.O, g.C],
      [g.O, g.Ap], [g.O, g.Bp], [g.O, g.Cp],
      [g.Ap, g.Cp], [g.Cp, g.Bp], [g.Bp, g.Ap],
    ];
    premiseSegs.forEach((seg, i) => seg.set(premPairs[i][0], premPairs[i][1]).show(state.showPremise));
    setTicks(ticksOA, g.O, g.A, state.showPremise);
    setTicks(ticksOB, g.O, g.B, state.showPremise);
    setTicks(ticksOC, g.O, g.C, state.showPremise);
    setTicks(ticksBR, g.B, g.R, state.showPremise && showMain);
    setTicks(ticksNR, g.N, g.R, state.showPremise && showMain);
    setTicks(ticksCS, g.C, g.S, state.showPremise && showMain);
    setTicks(ticksMS, g.M, g.S, state.showPremise && showMain);

    // ShowHint: diameters BB_t, CC_t, M_tN_t, lines KB_t, KC_t, and extensions
    const hasK = Boolean(g.K);
    const hasDiam = Boolean(g.Mt && g.Nt);
    hintSegs[0].set(g.B, g.Bt).show(state.showHint);
    hintSegs[1].set(g.C, g.Ct).show(state.showHint);
    hintSegs[2].set(hasK ? g.K : Z, g.Bt).show(state.showHint && hasK);
    hintSegs[3].set(hasK ? g.K : Z, g.Ct).show(state.showHint && hasK);
    hintSegs[4].set(hasDiam ? g.Mt : Z, hasDiam ? g.Nt : Z1).show(state.showHint && hasDiam);
    setExt(hintSegs[5], hasK ? Core.extensionSegment(g.M, g.K, g.Ct) : null, state.showHint && hasK);
    setExt(hintSegs[6], hasK ? Core.extensionSegment(g.N, g.K, g.Bt) : null, state.showHint && hasK);
    setExt(hintSegs[7], hasDiam ? Core.extensionSegment(g.M, g.Mt, g.Nt) : null, state.showHint && hasDiam);
    setExt(hintSegs[8], hasDiam ? Core.extensionSegment(g.N, g.Mt, g.Nt) : null, state.showHint && hasDiam);

    // Dots & handles
    dotO.set(g.O).show(true);
    dotR.set(g.R).show(showMain);
    dotS.set(g.S).show(showMain);
    dotAp.set(g.Ap).show(state.showPremise);
    dotBp.set(g.Bp).show(state.showPremise);
    dotCp.set(g.Cp).show(state.showPremise);
    dotBt.set(g.Bt).show(state.showHint);
    dotCt.set(g.Ct).show(state.showHint);
    dotK.set(hasK ? g.K : Z).show(state.showHint && hasK);
    handleM.set(g.M).show(true);
    handleN.set(g.N).show(true);

    // Labels
    vertexLabels.forEach((label, k) => {
      const [dx, dy] = outwardOffset(state.V[k], centroid, 18);
      label.set(state.V[k], "ABC"[k], dx, dy).show(state.showNames);
    });
    const [dxO, dyO] = outwardOffset(g.O, g.A, 15);
    labelO.set(g.O, "O", dxO, dyO).show(state.showNames);

    const [dxM, dyM] = outwardOffset(g.M, g.O, 16);
    labelM.set(g.M, "M", dxM, dyM).show(state.showNames && g.showLabelM);

    const [dxN, dyN] = outwardOffset(g.N, g.O, 16);
    labelN.set(g.N, "N", dxN, dyN).show(state.showNames && g.showLabelN);

    const [dxR, dyR] = outwardOffset(g.R, g.O, 15);
    labelR.set(g.R, "R", dxR, dyR).show(state.showNames && showMain);

    const [dxS, dyS] = outwardOffset(g.S, g.O, 15);
    labelS.set(g.S, "S", dxS, dyS).show(state.showNames && showMain);

    const [dxAp, dyAp] = outwardOffset(g.Ap, centroid, 15);
    const [dxBp, dyBp] = outwardOffset(g.Bp, centroid, 15);
    const [dxCp, dyCp] = outwardOffset(g.Cp, centroid, 15);
    labelAp.set(g.Ap, "A'", dxAp, dyAp).show(state.showNames && state.showPremise);
    labelBp.set(g.Bp, "B'", dxBp, dyBp).show(state.showNames && state.showPremise);
    labelCp.set(g.Cp, "C'", dxCp, dyCp).show(state.showNames && state.showPremise);

    const [dxBt, dyBt] = outwardOffset(g.Bt, g.O, 16);
    const [dxCt, dyCt] = outwardOffset(g.Ct, g.O, 16);
    labelBt.set(g.Bt, "B\u209C", dxBt, dyBt).show(state.showNames && state.showHint);
    labelCt.set(g.Ct, "C\u209C", dxCt, dyCt).show(state.showNames && state.showHint);
    if (hasK) {
      const [dxK, dyK] = outwardOffset(g.K, g.O, 16);
      labelK.set(g.K, "K", dxK, dyK).show(state.showNames && state.showHint);
    } else {
      labelK.show(false);
    }

    // Status message
    let msg;
    if (g.equalAngles) {
      msg = `\u2220BAC = ${fmt(g.angleBAC)}\u00B0 and \u2220ROS = ${fmt(g.angleROS)}\u00B0 \u2014 equal.`;
    } else if (g.supplementaryAngles) {
      const reason = g.angleBAC > 90 ? "angle A is obtuse" : "M or N lies past A";
      msg = `\u2220BAC = ${fmt(g.angleBAC)}\u00B0 and \u2220ROS = ${fmt(g.angleROS)}\u00B0 \u2014 supplementary (sum 180\u00B0) because ${reason}.`;
    } else {
      msg = `\u2220BAC = ${fmt(g.angleBAC)}\u00B0, \u2220ROS = ${fmt(g.angleROS)}\u00B0.`;
    }
    if (state.showHint && hasK) {
      msg += " Point K sits right on the circumcircle.";
    }
    say(msg);
    if (window.Track) window.Track.state(state);
  }

  // Controls matching ThroughCircumcenterPanel
  const boxes = {
    showPremise: document.getElementById("premiseBox"),
    showStatement: document.getElementById("statementBox"),
    showHint: document.getElementById("hintBox"),
    showNames: document.getElementById("nameBox"),
  };

  function syncBoxes() {
    for (const key in boxes) boxes[key].checked = Boolean(state[key]);
  }

  for (const key in boxes) {
    boxes[key].addEventListener("change", () => {
      state = Core.withFlag(state, key, boxes[key].checked);
      render();
    });
  }

  document.getElementById("resetBtn").addEventListener("click", () => {
    state = Core.start();
    syncBoxes();
    render();
  });

  board.onTheme(render);

  syncBoxes();
  render();
})();
