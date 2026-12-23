"use strict";

/*
 * Three Pieces Dissection: drawing and input only. The geometry lives in
 * three-pieces-dissection-core.js. Three draggable, keyboard-accessible SVG
 * handles control the triangle's corners. Two sliders control piece rotation
 * (Angle, 0..180) and cut slant (Slant, -30..180); Rotate vertices cycles
 * which corner is A; three checkboxes toggle names, info and hint circles.
 * There is nothing to win or lose: the applet is an illustration.
 */

(() => {
  const Core = ThreePiecesDissectionCore;
  const statusEl = document.getElementById("status");
  const infoPanel = document.getElementById("infoPanel");
  const angleRange = document.getElementById("angleRange");
  const angleVal = document.getElementById("angleVal");
  const slantRange = document.getElementById("slantRange");
  const slantVal = document.getElementById("slantVal");
  const board = Geom.board(document.getElementById("board"));

  let state = Core.start();

  // Drawing layers from back to front.
  const fillLayer = board.layer("fills");
  const hintLayer = board.layer("hints");
  const lineLayer = board.layer("lines");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const pentagonPoly = board.polygon([{ x: 0, y: 0 }], "piece piece-pentagon", fillLayer);
  const bMovingPoly = board.polygon([{ x: 0, y: 0 }], "piece piece-b", fillLayer);
  const cMovingPoly = board.polygon([{ x: 0, y: 0 }], "piece piece-c", fillLayer);

  const circleE = board.circle({ x: 0, y: 0 }, 1, "hint-circle", hintLayer);
  const circleF = board.circle({ x: 0, y: 0 }, 1, "hint-circle", hintLayer);

  const bMovingOutline = board.polygon([{ x: 0, y: 0 }], "piece-outline", lineLayer);
  const cMovingOutline = board.polygon([{ x: 0, y: 0 }], "piece-outline", lineLayer);

  const proofGE = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "proof-line", lineLayer);
  const proofGF = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "proof-line", lineLayer);

  const cutE = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "cut-line", lineLayer);
  const cutF = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "cut-line", lineLayer);

  const diag1 = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "diag-line", lineLayer);
  const diag2 = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "diag-line", lineLayer);

  const resultEdges = [0, 1, 2, 3].map(() =>
    board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "result-edge", lineLayer));

  const triEdges = [0, 1, 2].map(() =>
    board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "triangle-edge", lineLayer));

  const rightAngle1 = board.rightAngle({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, 12, "right-angle", lineLayer);
  const rightAngle2 = board.rightAngle({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, 12, "right-angle", lineLayer);

  const dotE = board.point({ x: 0, y: 0 }, "dot dot-mid", 3.8, markLayer);
  const dotF = board.point({ x: 0, y: 0 }, "dot dot-mid", 3.8, markLayer);
  const dotEs = board.point({ x: 0, y: 0 }, "dot dot-cut", 3.5, markLayer);
  const dotFs = board.point({ x: 0, y: 0 }, "dot dot-cut", 3.5, markLayer);

  const lblA = board.label({ x: 0, y: 0 }, "A", "pt-label vertex-label active-label", 0, 0, labelLayer);
  const lblB = board.label({ x: 0, y: 0 }, "B", "pt-label vertex-label", 0, 0, labelLayer);
  const lblC = board.label({ x: 0, y: 0 }, "C", "pt-label vertex-label", 0, 0, labelLayer);
  const lblE = board.label({ x: 0, y: 0 }, "E", "pt-label mid-label", 0, 0, labelLayer);
  const lblF = board.label({ x: 0, y: 0 }, "F", "pt-label mid-label", 0, 0, labelLayer);
  const lblEs = board.label({ x: 0, y: 0 }, "E'", "pt-label cut-label", 0, 0, labelLayer);
  const lblFs = board.label({ x: 0, y: 0 }, "F'", "pt-label cut-label", 0, 0, labelLayer);
  const lblEm = board.label({ x: 0, y: 0 }, "E''", "pt-label moved-label", 0, 0, labelLayer);
  const lblFm = board.label({ x: 0, y: 0 }, "F''", "pt-label moved-label", 0, 0, labelLayer);
  const lblBm = board.label({ x: 0, y: 0 }, "B''", "pt-label moved-label", 0, 0, labelLayer);
  const lblCm = board.label({ x: 0, y: 0 }, "C''", "pt-label moved-label", 0, 0, labelLayer);

  const fmt = (n) => (Number.isFinite(n) ? n.toFixed(1) : "—");
  const fmt2 = (n) => (Number.isFinite(n) ? n.toFixed(2) : "—");
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  function outwardOffset(pt, from, len) {
    const dx = pt.x - from.x;
    const dy = pt.y - from.y;
    const d = Math.hypot(dx, dy) || 1;
    return [Math.round((dx / d) * len), Math.round((dy / d) * len) + 4];
  }

  /** A demo has no result: the status line only describes what is on screen. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const handles = [0, 1, 2].map((k) => board.handle("V" + k, state.V[k], {
    r: 12, step: 4, shift: 10, cls: "geom-handle vertex-handle", layer: handleLayer,
    label: "Corner " + (k + 1) + ". Drag it, or focus it and use the arrow keys, to reshape the triangle.",
    describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y),
    onMove: (p) => {
      state = Core.withVertex(state, k, p);
      render();
    },
  }));

  function syncControls() {
    angleRange.value = String(state.angle);
    angleVal.textContent = state.angle + "°";
    slantRange.value = String(state.slant);
    slantVal.textContent = state.slant + "°";
    document.getElementById("nameBox").checked = state.showNames;
    document.getElementById("infoBox").checked = state.showInfo;
    document.getElementById("hintBox").checked = state.showHint;
  }

  function renderInfo(g) {
    if (!state.showInfo || !g.valid) {
      infoPanel.hidden = true;
      return;
    }
    infoPanel.hidden = false;
    const mark = (ok) => (ok ? "✓" : "✗");
    const hOk = g.h <= g.halfA + 1e-6;
    infoPanel.textContent = "";

    const row1 = document.createElement("div");
    row1.className = "info-row";
    row1.textContent =
      `Angles: A = ${fmt2(g.angles.A)}°, B = ${fmt2(g.angles.B)}°, C = ${fmt2(g.angles.C)}°`;

    const row2 = document.createElement("div");
    row2.className = "info-row";
    row2.textContent =
      `Median > side: A ${mark(g.medianOk.A)} · B ${mark(g.medianOk.B)} · C ${mark(g.medianOk.C)}`;

    const row3 = document.createElement("div");
    row3.className = "info-row";
    row3.textContent =
      `Altitude h = ${fmt2(g.h)}, half-base a/2 = ${fmt2(g.halfA)} (${hOk ? "h ≤ a/2: circles reach BC" : "h > a/2: circles miss BC"})`;

    infoPanel.appendChild(row1);
    infoPanel.appendChild(row2);
    infoPanel.appendChild(row3);
  }

  function hideAllDerived() {
    pentagonPoly.show(false);
    bMovingPoly.show(false);
    cMovingPoly.show(false);
    bMovingOutline.show(false);
    cMovingOutline.show(false);
    circleE.show(false);
    circleF.show(false);
    proofGE.show(false);
    proofGF.show(false);
    cutE.show(false);
    cutF.show(false);
    diag1.show(false);
    diag2.show(false);
    resultEdges.forEach((e) => e.show(false));
    rightAngle1.show(false);
    rightAngle2.show(false);
    dotE.show(false);
    dotF.show(false);
    dotEs.show(false);
    dotFs.show(false);
    [lblE, lblF, lblEs, lblFs, lblEm, lblFm, lblBm, lblCm].forEach((l) => l.show(false));
  }

  function render() {
    const g = Core.compute(state);

    // Update handles and highlight the active vertex A.
    const roleOf = (idx) => ["A", "B", "C"][((idx - state.rotation) % 3 + 3) % 3];
    handles.forEach((h, k) => {
      h.set(state.V[k]);
      const role = roleOf(k);
      h.node.classList.toggle("active-handle", role === "A");
      h.node.setAttribute(
        "aria-label",
        `Corner ${role}. Drag it, or focus it and use the arrow keys, to reshape the triangle.`
      );
    });

    triEdges[0].set(g.A, g.B);
    triEdges[1].set(g.B, g.C);
    triEdges[2].set(g.C, g.A);

    if (!g.valid) {
      hideAllDerived();
      lblA.set(g.A, "A", 10, -10).show(state.showNames);
      lblB.set(g.B, "B", 10, -10).show(state.showNames);
      lblC.set(g.C, "C", 10, -10).show(state.showNames);
      renderInfo(g);
      say("These three corners lie on one line, so there is no triangle to dissect. Move a corner slightly.");
      if (window.Track) window.Track.state(state);
      return;
    }

    const centroid = {
      x: (g.A.x + g.B.x + g.C.x) / 3,
      y: (g.A.y + g.B.y + g.C.y) / 3,
    };

    // Filled pieces when E' and F' both lie on segment BC.
    const showPieces = g.doFill && Boolean(g.pentagon && g.bMoving && g.cMoving);
    if (showPieces) {
      pentagonPoly.set(g.pentagon).show(true);
      bMovingPoly.set(g.bMoving).show(true);
      cMovingPoly.set(g.cMoving).show(true);
    } else {
      pentagonPoly.show(false);
      bMovingPoly.show(false);
      cMovingPoly.show(false);
    }

    // Moving piece outlines when rotated away from 0.
    const showMovedOutlines = showPieces && state.angle > 0;
    if (showMovedOutlines) {
      bMovingOutline.set(g.bMoving).show(true);
      cMovingOutline.set(g.cMoving).show(true);
    } else {
      bMovingOutline.show(false);
      cMovingOutline.show(false);
    }

    // Proof lines G-E and G-F when Angle=0 and Good.
    const showProof = showPieces && state.angle === 0 && g.good && Boolean(g.G);
    if (showProof) {
      proofGE.set(g.G, g.E).show(true);
      proofGF.set(g.G, g.F).show(true);
    } else {
      proofGE.show(false);
      proofGF.show(false);
    }

    // Reassembled quadrilateral border & diagonals at Angle=180.
    const atFull = showPieces && state.angle === 180;
    if (atFull) {
      diag1.set(g.Fm, g.Es).show(true);
      diag2.set(g.Em, g.Fs).show(true);
      const quadSegs = [
        [g.Fm, g.Fs],
        [g.Em, g.Es],
        [g.Fs, g.Es],
        [g.Fm, g.Em],
      ];
      resultEdges.forEach((seg, i) => {
        seg.set(quadSegs[i][0], quadSegs[i][1]).show(true);
        seg.node.classList.toggle("result-rhombus", g.finished);
      });
    } else {
      diag1.show(false);
      diag2.show(false);
      resultEdges.forEach((seg) => seg.show(false));
    }

    // Right-angle markers on the diagonals when a rhombus is assembled.
    if (atFull && g.finished) {
      rightAngle1.set(g.X, g.Fm, g.Fs, 11).show(true);
      rightAngle2.set(g.X, g.Es, g.Em, 11).show(true);
    } else {
      rightAngle1.show(false);
      rightAngle2.show(false);
    }

    // Dashed cut lines when not fully assembled (or when cuts miss BC).
    const showCuts = Boolean(g.Es && g.Fs) && !(state.angle === 180 && g.doFill);
    if (showCuts) {
      cutE.set(g.E, g.Es).show(true);
      cutF.set(g.F, g.Fs).show(true);
    } else {
      cutE.show(false);
      cutF.show(false);
    }

    // Hint circles centered at E and F with radius EF/2.
    circleE.set(g.circleE.center, g.circleE.radius).show(state.showHint);
    circleF.set(g.circleF.center, g.circleF.radius).show(state.showHint);

    // Midpoint and cut-foot dots.
    dotE.set(g.E).show(true);
    dotF.set(g.F).show(true);
    if (g.Es && g.Fs) {
      dotEs.set(g.Es).show(true);
      dotFs.set(g.Fs).show(true);
    } else {
      dotEs.show(false);
      dotFs.show(false);
    }

    // Labels matching ShowNames() in the applet.
    const names = state.showNames;
    const [ax, ay] = outwardOffset(g.A, centroid, 18);
    const [bx, by] = outwardOffset(g.B, centroid, 18);
    const [cx, cy] = outwardOffset(g.C, centroid, 18);
    const [ex, ey] = outwardOffset(g.E, centroid, 15);
    const [fx, fy] = outwardOffset(g.F, centroid, 15);
    lblA.set(g.A, "A", ax, ay).show(names);
    lblB.set(g.B, "B", bx, by).show(names);
    lblC.set(g.C, "C", cx, cy).show(names);
    lblE.set(g.E, "E", ex, ey).show(names);
    lblF.set(g.F, "F", fx, fy).show(names);

    const showFs = names && Boolean(g.Fs) && dist(g.C, g.Fs) > 10;
    const showEs = names && Boolean(g.Es) && dist(g.B, g.Es) > 10;
    if (showFs) {
      const [dx, dy] = outwardOffset(g.Fs, g.F, 15);
      lblFs.set(g.Fs, "F'", dx, dy).show(true);
    } else {
      lblFs.show(false);
    }
    if (showEs) {
      const [dx, dy] = outwardOffset(g.Es, g.E, 15);
      lblEs.set(g.Es, "E'", dx, dy).show(true);
    } else {
      lblEs.show(false);
    }

    const showFm = names && showPieces && Boolean(g.Fm) && dist(g.Fs, g.Fm) > 10 && dist(g.A, g.Fm) > 10;
    const showEm = names && showPieces && Boolean(g.Em) && dist(g.Es, g.Em) > 10 && dist(g.A, g.Em) > 10;
    if (showFm) {
      const [dx, dy] = outwardOffset(g.Fm, g.F, 15);
      lblFm.set(g.Fm, "F''", dx, dy).show(true);
    } else {
      lblFm.show(false);
    }
    if (showEm) {
      const [dx, dy] = outwardOffset(g.Em, g.E, 15);
      lblEm.set(g.Em, "E''", dx, dy).show(true);
    } else {
      lblEm.show(false);
    }

    const showBm = names && dist(g.Bm, g.B) > 10 && dist(g.Bm, g.A) > 10;
    const showCm = names && dist(g.Cm, g.C) > 10 && dist(g.Cm, g.A) > 10;
    if (showBm) {
      const [dx, dy] = outwardOffset(g.Bm, g.E, 15);
      lblBm.set(g.Bm, "B''", dx, dy).show(true);
    } else {
      lblBm.show(false);
    }
    if (showCm) {
      const [dx, dy] = outwardOffset(g.Cm, g.F, 15);
      lblCm.set(g.Cm, "C''", dx, dy).show(true);
    } else {
      lblCm.show(false);
    }

    renderInfo(g);

    // Clear, plain-English status line describing the current configuration.
    let msg = "";
    if (g.finished && state.angle === 180) {
      msg = `Rhombus formed! All four sides equal EF = ${fmt(g.halfA)} and the diagonals meet at right angles.`;
    } else if (g.finished) {
      msg = `Rhombus cut found (cut length ${fmt(g.dEEs)} = EF/2). Slide Rotate pieces to 180° to form the rhombus.`;
    } else if (!g.doFill) {
      msg = "The two cuts do not both land on side BC. Adjust Cut slant or move a corner.";
    } else if (state.angle === 180) {
      msg = `Parallelogram formed (sides ${fmt(g.halfA)} and ${fmt(2 * g.dEEs)}), not a rhombus.`;
      if (g.validSolutions.length === 0) {
        msg += ` Here h = ${fmt(g.h)} > a/2 = ${fmt(g.halfA)}, so no slant works from this corner.`;
      } else {
        msg += " Adjust Cut slant (tick hint to see target circles) to make all four sides equal.";
      }
    } else if (g.validSolutions.length === 0) {
      msg = `From corner A, altitude h = ${fmt(g.h)} exceeds a/2 = ${fmt(g.halfA)}, so the hint circles do not reach BC. Drag A lower or try Rotate vertices.`;
    } else {
      const n = g.validSolutions.length;
      msg = `${n === 1 ? "1 rhombus cut exists" : "2 rhombus cuts exist"} from corner A (h = ${fmt(g.h)} ≤ a/2 = ${fmt(g.halfA)}). Adjust Cut slant to hit the hint circles, then slide Rotate pieces to 180°.`;
    }
    say(msg);

    if (window.Track) window.Track.state(state);
  }

  angleRange.addEventListener("input", () => {
    state = Core.withAngle(state, Number(angleRange.value));
    angleVal.textContent = state.angle + "°";
    render();
  });

  slantRange.addEventListener("input", () => {
    state = Core.withSlant(state, Number(slantRange.value));
    slantVal.textContent = state.slant + "°";
    render();
  });

  document.getElementById("rotateBtn").addEventListener("click", () => {
    state = Core.rotateVertices(state);
    render();
  });

  [
    ["nameBox", "showNames"],
    ["infoBox", "showInfo"],
    ["hintBox", "showHint"],
  ].forEach(([id, flag]) => {
    const box = document.getElementById(id);
    box.addEventListener("change", () => {
      state = Core.withFlag(state, flag, box.checked);
      render();
    });
  });

  document.getElementById("resetBtn").addEventListener("click", () => {
    state = Core.start();
    syncControls();
    render();
  });

  syncControls();
  board.onTheme(render);
  render();
})();
