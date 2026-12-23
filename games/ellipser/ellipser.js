"use strict";

/*
 * The page for Ellipser: drawing and input only; the rod's motion is in
 * ellipser-core.js. A 400 by 350 SVG board holds the two crossing tracks,
 * the sliding rod with an end on each track, the drawing point P on the
 * rod, the line P leaves behind as the rod slides, and three pairs of
 * eyes that follow the pointer. Drag an end along its track, or drag P
 * along the rod to change the curve, with a pointer or the arrow keys.
 * This is a demonstration, so there is no win or loss; the picture counts
 * as done once both an end and P have been moved.
 */

(function () {
  const Core = EllipserCore;
  const statusEl = document.getElementById("status");
  const clearBtn = document.getElementById("clearBtn");
  const guideBtn = document.getElementById("guideBtn");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  const eyesLayer = board.layer("eyes");
  eyesLayer.setAttribute("aria-hidden", "true");
  const tracksLayer = board.layer("tracks");
  const guideLayer = board.layer("guide");
  const trailLayer = board.layer("trail");
  const shapesLayer = board.layer("shapes");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  let state = Core.start();
  let showGuide = false;
  let pointer = { x: 0, y: 0 };

  const startMeasure = Core.measure(state);
  const CX = startMeasure.center.x;
  const CY = startMeasure.center.y;
  const LEN = state.len;

  /**
   * Shows a line under the board. "done" tells the player's record that an
   * exploration finished; there is no win or loss in this demonstration.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* The crossing tracks, the centre dot and a right-angle corner. The
     tracks run one rod length plus a margin each way from the centre. */
  const trackH = board.segment(
    { x: CX - startMeasure.halfTrack, y: CY },
    { x: CX + startMeasure.halfTrack, y: CY }, "track", tracksLayer);
  const trackV = board.segment(
    { x: CX, y: CY - startMeasure.halfTrack },
    { x: CX, y: CY + startMeasure.halfTrack }, "track", tracksLayer);
  board.rightAngle({ x: CX, y: CY }, { x: CX + 18, y: CY }, { x: CX, y: CY - 18 },
    14, "corner-mark", tracksLayer);
  const centreDot = board.point({ x: CX, y: CY }, "centre-dot", 3.5, tracksLayer);

  /* The ideal curve for the current fraction, hidden until asked for. */
  const guideEl = board.el("ellipse", null, "ideal-guide", guideLayer);

  /* The line the drawing point leaves behind. */
  const trailEl = board.el("polyline", null, "trail", trailLayer);

  /* The rod and its labels. */
  const ladder = board.segment(startMeasure.A, startMeasure.B, "ladder", shapesLayer);
  const labelA = board.label(startMeasure.A, "A", "point-label", 12, 18, labelsLayer);
  const labelB = board.label(startMeasure.B, "B", "point-label", 12, -8, labelsLayer);
  const labelP = board.label(startMeasure.P, "P", "point-label", 12, -10, labelsLayer);

  /* Three pairs of eyes that watch the pointer, fully open while a new
     curve has just been started by moving P. Their boxes are the ones
     the picture has always used. */
  const TRACKERS = [
    { x: 30, y: 20, w: 40, h: 20 },
    { x: 350, y: 80, w: 40, h: 20 },
    { x: 200, y: 10, w: 60, h: 30 },
  ];
  const eyes = [];
  for (const t of TRACKERS) {
    const eyeR = Math.min(t.w, t.h) / 2;
    const irisR = eyeR / 2;
    for (const cx of [t.x + eyeR, t.x + t.w - eyeR]) {
      const centre = { x: cx, y: t.y + eyeR };
      const white = board.circle(centre, eyeR, "eye-white", eyesLayer);
      const iris = board.point(centre, "eye-iris", irisR, eyesLayer);
      const pupil = board.point(centre, "eye-pupil", Math.max(2, irisR / 3), eyesLayer);
      const lid = board.el("ellipse", null, "eye-lid", eyesLayer);
      eyes.push({ centre, eyeR, irisR, white, iris, pupil, lid });
    }
  }

  function updateEyes() {
    const full = state.bNewEllipse;
    for (const e of eyes) {
      e.white.set(e.centre, e.eyeR);
      let irisAt = e.centre;
      if (!full) {
        const dx = pointer.x - e.centre.x, dy = pointer.y - e.centre.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.001) {
          const s = Math.min(d, e.eyeR - e.irisR) / d;
          irisAt = { x: e.centre.x + dx * s, y: e.centre.y + dy * s };
        }
      }
      e.iris.set(irisAt, e.irisR);
      e.pupil.set(irisAt, Math.max(2, e.irisR / 3));
      e.lid.style.display = full ? "none" : "";
      if (!full) {
        e.lid.setAttribute("cx", e.centre.x);
        e.lid.setAttribute("cy", e.centre.y - e.eyeR / 2);
        e.lid.setAttribute("rx", e.eyeR);
        e.lid.setAttribute("ry", e.eyeR / 2);
      }
    }
  }

  /* Handles stay within reach of the board and on their own track: A on
     the sideways track, B on the up-and-down track, each stopping a unit
     short of the track's ends, and P projected onto the rod itself. */
  const clampA = (q) => ({
    x: Geom.clamp(q.x, CX - LEN + 1, CX + LEN - 1),
    y: CY,
  });
  const clampB = (q) => ({
    x: CX,
    y: Geom.clamp(q.y, CY - LEN + 1, CY + LEN - 1),
  });
  function clampP(q) {
    const m = Core.measure(state);
    const dx = m.B.x - m.A.x, dy = m.B.y - m.A.y;
    const len2 = dx * dx + dy * dy || 1;
    const t = Geom.clamp(((q.x - m.A.x) * dx + (q.y - m.A.y) * dy) / len2, 0, 1);
    return { x: m.A.x + dx * t, y: m.A.y + dy * t };
  }

  function applyHandle(name, p) {
    state = Core.moveHandle(state, name, p);
    pointer = { x: p.x, y: p.y };
    render();
  }

  const handleOpts = (name, label, clamp, describe) => ({
    r: 10,
    step: 3,
    shift: 15,
    cls: "geom-handle handle-" + name,
    label,
    describe,
    clamp,
    layer: handlesLayer,
    onMove: (p, which) => applyHandle(which, p),
  });

  const hA = board.handle("A", startMeasure.A, handleOpts("A",
    "End A on the sideways track. Drag it along the track, or focus it and use the left and right arrow keys.",
    clampA,
    (p) => {
      const dx = Math.round(p.x - CX);
      return `It is ${Math.abs(dx)} units ${dx >= 0 ? "right" : "left"} of the centre.`;
    }));
  const hB = board.handle("B", startMeasure.B, handleOpts("B",
    "End B on the up-and-down track. Drag it along the track, or focus it and use the up and down arrow keys.",
    clampB,
    (p) => {
      const dy = Math.round(p.y - CY);
      return `It is ${Math.abs(dy)} units ${dy <= 0 ? "above" : "below"} the centre.`;
    }));
  const hP = board.handle("P", startMeasure.P, handleOpts("P",
    "Drawing point P on the rod. Drag it along the rod, or focus it and use the arrow keys, to change the curve.",
    clampP,
    (p) => `It is ${Math.round(Math.hypot(p.x - state.x0, p.y - state.y0))} units along the rod from A.`));

  function render() {
    const m = Core.measure(state);

    ladder.set(m.A, m.B);
    labelA.set(m.A);
    labelB.set(m.B);
    // Keep the P label clear of A when the drawing point is near that end.
    labelP.set(m.P, "P", m.P.x > m.A.x - 26 ? -22 : 12, -10);
    hA.set(m.A);
    hB.set(m.B);
    hP.set(m.P);

    const guideOn = showGuide && m.semiX > 0.5 && m.semiY > 0.5;
    guideEl.style.display = guideOn ? "" : "none";
    if (guideOn) {
      guideEl.setAttribute("cx", m.center.x);
      guideEl.setAttribute("cy", m.center.y);
      guideEl.setAttribute("rx", m.semiX);
      guideEl.setAttribute("ry", m.semiY);
    }

    trailEl.style.display = state.trail.length > 1 ? "" : "none";
    if (state.trail.length > 1) {
      trailEl.setAttribute("points",
        state.trail.map((p) => p.x + "," + p.y).join(" "));
    }

    updateEyes();

    let text;
    if (m.semiY < 1) {
      text = "P has slid to end A, so it runs back and forth along the sideways track instead of round a curve. Drag P back along the rod.";
    } else if (m.semiX < 1) {
      text = "P has slid to end B, so it runs back and forth along the up-and-down track instead of round a curve. Drag P back along the rod.";
    } else {
      text = "P is " + Math.round(m.distFrom0) + " units from A and " + Math.round(m.distTo1) +
        " from B, so the curve is " + Math.round(m.semiX) + " units sideways and " +
        Math.round(m.semiY) + " units up and down.";
      if (state.bNewEllipse) text = "A new curve starts now. " + text;
      if (!state.explored) text += " Drag an end to slide the rod, or drag P along it.";
    }
    say(text, Core.result(state));

    if (window.Track) window.Track.state(state);
  }

  /* The eyes follow the pointer wherever it moves over the board. */
  board.root.addEventListener("pointermove", (e) => {
    pointer = board.toLocal(e.clientX, e.clientY);
    updateEyes();
  });
  board.root.addEventListener("pointerdown", (e) => {
    pointer = board.toLocal(e.clientX, e.clientY);
    updateEyes();
  });

  /* Letting go finishes a drag: a P drag started with the drawing point
     now counts as a new curve, and the eyes open fully. */
  function finishDrag() {
    if (state.its !== 3) {
      state = Core.release(state);
      render();
    }
  }
  board.root.addEventListener("pointerup", finishDrag);
  board.root.addEventListener("pointercancel", finishDrag);
  for (const h of [hA, hB, hP]) h.node.addEventListener("blur", finishDrag);

  clearBtn.addEventListener("click", () => {
    state = Core.clearTrail(state);
    render();
    say("Trail cleared. The rod stayed where it was.", Core.result(state));
  });

  guideBtn.addEventListener("click", () => {
    showGuide = !showGuide;
    guideBtn.setAttribute("aria-pressed", String(showGuide));
    render();
  });

  resetBtn.addEventListener("click", () => {
    state = Core.start();
    pointer = { x: 0, y: 0 };
    render();
    say("A fresh rod, with P in the middle: the curve is a circle. Drag an end to trace it, or drag P to change the curve.", null);
  });

  render();
})();
