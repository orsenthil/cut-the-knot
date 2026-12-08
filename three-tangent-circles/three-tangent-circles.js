"use strict";

/*
 * Three Tangent Circles: drawing and input only. The geometry lives in
 * three-tangent-circles-core.js. Centers O1, O2, O3 of three mutually
 * externally tangent circles are draggable, keyboard-accessible SVG handles.
 * Four checkboxes match ThreeTangentCirclesPanel: Show names, A1, A2, A3.
 * There is nothing to win or lose: the applet is an illustration.
 */

(() => {
  const Core = ThreeTangentCirclesCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board(document.getElementById("board"));

  let state = Core.start();

  const bigLayer = board.layer("big-circles");
  const rayLayer = board.layer("rays");
  const baseLayer = board.layer("base-circles");
  const triLayer = board.layer("triangle");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const zero = { x: 0, y: 0 };
  const one = { x: 1, y: 1 };

  const aClasses = ["a1", "a2", "a3"];
  const sub = ["\u2081", "\u2082", "\u2083"];

  const bigCircles = [0, 1, 2].map((k) =>
    board.circle(zero, 1, "circle-big circle-" + aClasses[k], bigLayer),
  );

  // Connecting segments matching ThreeTangentCirclesCanvas.Draw:
  // A_i A_j when both are shown; otherwise A_k Q_k and A_k R_k.
  const segAA = [
    board.segment(zero, one, "ray-line ray-aa", rayLayer), // A1-A2
    board.segment(zero, one, "ray-line ray-aa", rayLayer), // A2-A3
    board.segment(zero, one, "ray-line ray-aa", rayLayer), // A3-A1
  ];
  const segAQ = [0, 1, 2].map((k) =>
    board.segment(zero, one, "ray-line ray-" + aClasses[k], rayLayer),
  );
  const segAR = [0, 1, 2].map((k) =>
    board.segment(zero, one, "ray-line ray-" + aClasses[k], rayLayer),
  );
  const segQR = [0, 1, 2].map((k) =>
    board.segment(zero, one, "chord-line chord-" + aClasses[k], rayLayer),
  );

  const baseCircles = [0, 1, 2].map(() =>
    board.circle(zero, 1, "circle-base", baseLayer),
  );

  const triEdges = [0, 1, 2].map(() =>
    board.segment(zero, one, "tri-edge", triLayer),
  );

  const dotP = [0, 1, 2].map(() =>
    board.point(zero, "dot dot-p", 4.2, markLayer),
  );
  const dotQ = [0, 1, 2].map((k) =>
    board.point(zero, "dot dot-qr dot-" + aClasses[k], 4.2, markLayer),
  );
  const dotR = [0, 1, 2].map((k) =>
    board.point(zero, "dot dot-qr dot-" + aClasses[k], 4.2, markLayer),
  );
  const dotA = [0, 1, 2].map((k) =>
    board.point(zero, "dot dot-a dot-" + aClasses[k], 4.8, markLayer),
  );

  const labelO = [0, 1, 2].map((k) =>
    board.label(zero, "O" + sub[k], "pt-label label-o", 0, 0, labelLayer),
  );
  const labelP = [0, 1, 2].map((k) =>
    board.label(zero, "P" + sub[k], "pt-label label-p", 0, 0, labelLayer),
  );
  const labelA = [0, 1, 2].map((k) =>
    board.label(zero, "A" + sub[k], "pt-label label-" + aClasses[k], 0, 0, labelLayer),
  );
  const labelQ = [0, 1, 2].map((k) =>
    board.label(zero, "Q" + sub[k], "pt-label label-" + aClasses[k], 0, 0, labelLayer),
  );
  const labelR = [0, 1, 2].map((k) =>
    board.label(zero, "R" + sub[k], "pt-label label-" + aClasses[k], 0, 0, labelLayer),
  );

  /** A demo has no result: the status line only describes what is on screen. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const handles = [0, 1, 2].map((idx) => board.handle("O" + (idx + 1), state.O[idx], {
    r: 11,
    step: 4,
    shift: 12,
    cls: "geom-handle handle-o",
    layer: handleLayer,
    label: `Center O${idx + 1} of circle ${idx + 1}. Drag anywhere, or focus and use the arrow keys, to reshape the three tangent circles.`,
    describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y),
    onMove: (p) => {
      state = Core.withPoint(state, idx, p);
      render();
    },
  }));

  function clampX(x) {
    return Math.max(14, Math.min(Core.APPLET.width - 14, x));
  }

  function clampY(y) {
    return Math.max(16, Math.min(Core.APPLET.height - 8, y));
  }

  /**
   * Place a label pushed radially outward from `origin` (matching the applet's
   * DoubPointSubscriptNice centered at the centroid of O1, O2, O3).
   */
  function placeOutward(lbl, pt, origin, distPx, show) {
    if (!show) {
      lbl.show(false);
      return;
    }
    const dx = pt.x - origin.x;
    const dy = pt.y - origin.y;
    const len = Math.hypot(dx, dy);
    const ux = len > 1e-6 ? dx / len : 0;
    const uy = len > 1e-6 ? dy / len : -1;
    lbl.set(
      { x: clampX(pt.x + ux * distPx), y: clampY(pt.y + uy * distPx + 4) },
      undefined,
      0,
      0,
    ).show(true);
  }

  function render() {
    const g = Core.compute(state);
    const { O } = g;
    const centroid = {
      x: (O[0].x + O[1].x + O[2].x) / 3,
      y: (O[0].y + O[1].y + O[2].y) / 3,
    };

    handles.forEach((h, i) => h.set(O[i]));
    for (let i = 0; i < 3; i++) {
      triEdges[i].set(O[i], O[(i + 1) % 3]).show(true);
    }

    if (!g.valid) {
      bigCircles.forEach((c) => c.show(false));
      baseCircles.forEach((c) => c.show(false));
      segAA.forEach((s) => s.show(false));
      segAQ.forEach((s) => s.show(false));
      segAR.forEach((s) => s.show(false));
      segQR.forEach((s) => s.show(false));
      dotP.forEach((d) => d.show(false));
      dotQ.forEach((d) => d.show(false));
      dotR.forEach((d) => d.show(false));
      dotA.forEach((d) => d.show(false));
      labelP.forEach((l) => l.show(false));
      labelA.forEach((l) => l.show(false));
      labelQ.forEach((l) => l.show(false));
      labelR.forEach((l) => l.show(false));
      for (let i = 0; i < 3; i++) {
        placeOutward(labelO[i], O[i], centroid, 18, state.showNames);
      }
      say("Centers O\u2081, O\u2082, O\u2083 lie on a single line, so three externally tangent circles cannot form. Drag any center off the line.");
      if (window.Track) window.Track.state(state);
      return;
    }

    const showA = [state.showA1, state.showA2, state.showA3];

    for (let i = 0; i < 3; i++) {
      baseCircles[i].set(g.C[i].center, g.C[i].r).show(true);
      dotP[i].set(g.P[i]).show(true);
      placeOutward(labelO[i], O[i], centroid, 18, state.showNames);
      placeOutward(labelP[i], g.P[i], centroid, 14, state.showNames);
    }

    for (let k = 0; k < 3; k++) {
      const on = showA[k];
      bigCircles[k].set(g.A[k].center, g.A[k].r).show(on);
      segQR[k].set(g.Q[k], g.Rpts[k]).show(on);
      dotQ[k].set(g.Q[k]).show(on);
      dotR[k].set(g.Rpts[k]).show(on);
      dotA[k].set(g.A[k].center).show(on);

      placeOutward(labelA[k], g.A[k].center, centroid, 15, state.showNames && on);
      placeOutward(labelQ[k], g.Q[k], g.A[k].center, 15, state.showNames && on);
      placeOutward(labelR[k], g.Rpts[k], g.A[k].center, 15, state.showNames && on);
    }

    // Exact segment visibility from ThreeTangentCirclesCanvas.Draw:
    // A0-A1 when A1 & A2, A1-A2 when A2 & A3, A2-A0 when A3 & A1.
    segAA[0].set(g.A[0].center, g.A[1].center).show(showA[0] && showA[1]);
    segAA[1].set(g.A[1].center, g.A[2].center).show(showA[1] && showA[2]);
    segAA[2].set(g.A[2].center, g.A[0].center).show(showA[2] && showA[0]);

    // A0-Q0 when A1 & !A3; A0-R0 when A1 & !A2; etc.
    segAQ[0].set(g.A[0].center, g.Q[0]).show(showA[0] && !showA[2]);
    segAR[0].set(g.A[0].center, g.Rpts[0]).show(showA[0] && !showA[1]);
    segAQ[1].set(g.A[1].center, g.Q[1]).show(showA[1] && !showA[0]);
    segAR[1].set(g.A[1].center, g.Rpts[1]).show(showA[1] && !showA[2]);
    segAQ[2].set(g.A[2].center, g.Q[2]).show(showA[2] && !showA[1]);
    segAR[2].set(g.A[2].center, g.Rpts[2]).show(showA[2] && !showA[0]);

    const r1 = g.r[0].toFixed(1);
    const r2 = g.r[1].toFixed(1);
    const r3 = g.r[2].toFixed(1);
    const R = g.R.toFixed(1);
    const shown = [0, 1, 2].filter((k) => showA[k]).map((k) => "A" + sub[k]);
    let msg = `Radii r\u2081 = ${r1}, r\u2082 = ${r2}, r\u2083 = ${r3}; sum r\u2081 + r\u2082 + r\u2083 = ${R}.`;
    if (shown.length === 0) {
      msg += " Tick A\u2081, A\u2082, or A\u2083 to reveal the congruent tangent circles.";
    } else if (shown.length === 1) {
      msg += ` Circle (${shown[0]}) has radius ${R}. Tick the other circles to see all three match.`;
    } else {
      msg += ` Circles (${shown.join("), (")}) all share the exact same radius ${R}.`;
    }
    say(msg);

    if (window.Track) window.Track.state(state);
  }

  const boxes = [
    ["namesBox", "showNames"],
    ["a1Box", "showA1"],
    ["a2Box", "showA2"],
    ["a3Box", "showA3"],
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
    boxes.forEach(([id, flag]) => {
      document.getElementById(id).checked = state[flag];
    });
    render();
  });

  board.onTheme(render);
  render();
})();
