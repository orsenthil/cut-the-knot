"use strict";

/*
 * Three Similar Triangles: drawing and input only. The geometry lives in
 * three-similar-triangles-core.js. Points A, B, C (on a shared horizontal line)
 * and X (off the line) are draggable, keyboard-accessible SVG handles. Two
 * checkboxes match ThreeSimilarTrianglesPanel: Show names and Show hint.
 * There is nothing to win or lose: the applet is an illustration.
 */

(() => {
  const Core = ThreeSimilarTrianglesCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board(document.getElementById("board"));

  let state = Core.start();

  const fillLayer = board.layer("fills");
  const hintLayer = board.layer("hint");
  const lineLayer = board.layer("lines");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const polyABX = board.polygon([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }], "tri-fill tri-abx", fillLayer);
  const polyBCY = board.polygon([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }], "tri-fill tri-bcy", fillLayer);
  const polyXYZ = board.polygon([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }], "tri-fill tri-xyz", fillLayer);

  const cyclicCircle = board.circle({ x: 0, y: 0 }, 1, "cyclic-circle", hintLayer);

  /** Build a group of `count` concentric angle arcs for Show hint. */
  function makeAngleMark(count, cls) {
    const arcs = [];
    for (let i = 0; i < count; i++) {
      arcs.push(board.angleArc({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, 12, "angle-arc " + cls, hintLayer));
    }
    return {
      set(v, p, q, visible) {
        if (!visible) {
          arcs.forEach((a) => a.show(false));
          return;
        }
        const d1 = Core.distance(v, p);
        const d2 = Core.distance(v, q);
        const maxR = Math.min(d1, d2) * 0.38;
        if (!(maxR >= 4)) {
          arcs.forEach((a) => a.show(false));
          return;
        }
        const base = Math.min(13, maxR - (count - 1) * 3.5);
        const step = Math.min(4, Math.max(2, (maxR - Math.max(4, base)) / Math.max(1, count - 1)));
        const r0 = Math.max(4, base);
        arcs.forEach((a, i) => {
          a.set(v, p, q, r0 + i * step).show(true);
        });
      },
      show(on) {
        arcs.forEach((a) => a.show(on));
      },
    };
  }

  // Exact 10 angle marks from ThreeSimilarTrianglesCanvas.Draw:
  // 1 arc: BAX, CBY, YXZ; 2 arcs: AXB, BYC, XBY, XZY; 3 arcs: ABX, BCY, XYZ.
  const angleMarks = {
    BAX: makeAngleMark(1, "angle-1"),
    CBY: makeAngleMark(1, "angle-1"),
    YXZ: makeAngleMark(1, "angle-1"),
    AXB: makeAngleMark(2, "angle-2"),
    BYC: makeAngleMark(2, "angle-2"),
    XBY: makeAngleMark(2, "angle-2"),
    XZY: makeAngleMark(2, "angle-2"),
    ABX: makeAngleMark(3, "angle-3"),
    BCY: makeAngleMark(3, "angle-3"),
    XYZ: makeAngleMark(3, "angle-3"),
  };

  const baseLine = board.segment({ x: 0, y: 0 }, { x: Core.APPLET.width, y: 0 }, "base-line", lineLayer);
  const segXA = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "edge-abx", lineLayer);
  const segXB = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "edge-abx", lineLayer);
  const segYB = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "edge-bcy", lineLayer);
  const segYC = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "edge-bcy", lineLayer);
  const segXY = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "edge-xyz", lineLayer);
  const segZX = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "edge-xyz", lineLayer);
  const segZY = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "edge-xyz", lineLayer);

  const dotY = board.point({ x: 0, y: 0 }, "dot dot-y", 4.5, markLayer);
  const dotZ = board.point({ x: 0, y: 0 }, "dot dot-z", 5.5, markLayer);

  const labels = {
    A: board.label({ x: 0, y: 0 }, "A", "pt-label label-base", 0, 0, labelLayer),
    B: board.label({ x: 0, y: 0 }, "B", "pt-label label-base", 0, 0, labelLayer),
    C: board.label({ x: 0, y: 0 }, "C", "pt-label label-base", 0, 0, labelLayer),
    X: board.label({ x: 0, y: 0 }, "X", "pt-label label-x", 0, 0, labelLayer),
    Y: board.label({ x: 0, y: 0 }, "Y", "pt-label label-y", 0, 0, labelLayer),
    Z: board.label({ x: 0, y: 0 }, "Z", "pt-label label-z", 0, 0, labelLayer),
  };

  const deg = (rad) => Math.round((rad * 180) / Math.PI);

  /** A demo has no result: the status line only describes what is on screen. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const handleDescriptions = {
    A: "Point A on the line. Drag it left or right along the line, or up and down to move the whole line. Arrow keys also work.",
    B: "Point B on the line. Drag it left or right along the line, or up and down to move the whole line. Arrow keys also work.",
    C: "Point C on the line. Drag it left or right along the line, or up and down to move the whole line. Arrow keys also work.",
    X: "Point X off the line. Drag it anywhere, or focus it and use the arrow keys, to reshape all three triangles.",
  };

  const handles = ["A", "B", "C", "X"].map((name) => board.handle(name, state[name], {
    r: 12, step: 4, shift: 10,
    cls: name === "X" ? "geom-handle handle-x" : "geom-handle handle-base",
    layer: handleLayer,
    label: handleDescriptions[name],
    describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y),
    onMove: (p, ptName) => {
      state = Core.withPoint(state, ptName, p);
      render();
    },
  }));

  function clampLabelY(y) {
    return Math.max(14, Math.min(Core.APPLET.height - 6, y));
  }

  function clampLabelX(x) {
    return Math.max(10, Math.min(Core.APPLET.width - 10, x));
  }

  function placeLabel(lbl, pt, dx, dy, show) {
    const lx = clampLabelX(pt.x + dx);
    const ly = clampLabelY(pt.y + dy);
    lbl.set({ x: lx, y: ly }, undefined, 0, 0).show(show);
  }

  function render() {
    const g = Core.compute(state);
    const { A, B, C, X, Y, Z } = g;

    handles.forEach((h) => h.set(state[h.name]));
    baseLine.set({ x: 0, y: g.lineY }, { x: Core.APPLET.width, y: g.lineY });
    segXA.set(X, A);
    segXB.set(X, B);

    const xAbove = X.y < g.lineY;
    const baseOffY = xAbove ? 22 : -14;
    const apexOffY = xAbove ? -14 : 22;

    if (!g.valid) {
      polyABX.show(false);
      polyBCY.show(false);
      polyXYZ.show(false);
      cyclicCircle.show(false);
      Object.values(angleMarks).forEach((m) => m.show(false));
      segYB.show(false);
      segYC.show(false);
      segXY.show(false);
      segZX.show(false);
      segZY.show(false);
      dotY.show(false);
      dotZ.show(false);

      placeLabel(labels.A, A, 0, 22, state.showNames);
      placeLabel(labels.B, B, 0, 22, state.showNames);
      placeLabel(labels.C, C, 0, 22, state.showNames);
      placeLabel(labels.X, X, 0, -14, state.showNames);
      labels.Y.show(false);
      labels.Z.show(false);

      if (g.reason === "AB-coincident") {
        say("Points A and B are on top of each other, so triangle ABX has no base. Slide A or B apart.");
      } else {
        say("Point X lies on line ABC, so triangle ABX is flat. Drag X above or below the line.");
      }
      if (window.Track) window.Track.state(state);
      return;
    }

    polyABX.set([A, B, X]).show(true);
    polyBCY.set([B, C, Y]).show(true);
    polyXYZ.set([X, Y, Z]).show(true);

    segYB.set(Y, B).show(true);
    segYC.set(Y, C).show(true);
    segXY.set(X, Y).show(true);
    segZX.set(Z, X).show(true);
    segZY.set(Z, Y).show(true);

    dotY.set(Y).show(true);
    dotZ.set(Z).show(true);

    const showHint = state.showHint;
    if (showHint && g.cyclicCircle) {
      cyclicCircle.set(g.cyclicCircle.center, g.cyclicCircle.radius).show(true);
    } else {
      cyclicCircle.show(false);
    }

    angleMarks.BAX.set(A, B, X, showHint);
    angleMarks.ABX.set(B, A, X, showHint);
    angleMarks.AXB.set(X, A, B, showHint);
    angleMarks.CBY.set(B, C, Y, showHint);
    angleMarks.BCY.set(C, B, Y, showHint);
    angleMarks.BYC.set(Y, B, C, showHint);
    angleMarks.XBY.set(B, X, Y, showHint && g.bBetweenAC);
    angleMarks.YXZ.set(X, Y, Z, showHint);
    angleMarks.XYZ.set(Y, X, Z, showHint);
    angleMarks.XZY.set(Z, X, Y, showHint);

    const yAbove = Y.y < g.lineY;
    placeLabel(labels.A, A, 0, baseOffY, state.showNames);
    placeLabel(labels.B, B, 0, baseOffY, state.showNames);
    placeLabel(labels.C, C, 0, baseOffY, state.showNames);
    placeLabel(labels.X, X, 0, apexOffY, state.showNames);
    placeLabel(labels.Y, Y, 0, yAbove ? -14 : 22, state.showNames);
    // Offset Z slightly opposite if it sits very close to A, B, or C.
    const nearBase = [A, B, C].some((p) => Math.abs(p.x - Z.x) < 16);
    placeLabel(labels.Z, Z, nearBase ? 12 : 0, baseOffY, state.showNames);

    const [a1, a2, a3] = g.angles.ABX.map(deg);
    let msg = `All three triangles share angles ${a1}°, ${a2}°, ${a3}°, and Z stays right on line ABC.`;
    if (showHint) {
      msg += g.bBetweenAC
        ? " Equal angle arcs show ∠XBY = ∠XZY, so B, X, Y, Z lie on the dashed circle."
        : " B lies outside AC, so ∠XBY + ∠XZY = 180°, keeping B, X, Y, Z on the dashed circle.";
    }
    say(msg);

    if (window.Track) window.Track.state(state);
  }

  const boxes = [
    ["namesBox", "showNames"],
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
