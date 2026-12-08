"use strict";

/*
 * The page for Thebault 3 Proof: drawing and input only. All the geometry is
 * in thebault-3proof-core.js. The 400x300 SVG shows triangle ABC with D on BC,
 * its circumcircle and incenter I, and two circles fitted into the angles at D.
 * Drag A, B, C or D with a pointer, or focus a handle and use the arrow keys
 * (Shift makes a bigger step). The two checkboxes are the applet's "statement"
 * and "names" boxes; Reset restores the opening figure. This is an illustration,
 * so there is no win or loss: showing the proof marks the demo as explored.
 */

(function () {
  const Core = Thebault3ProofCore;
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const statementBox = document.getElementById("statementBox");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  const baseLayer = board.layer("base");
  const circleLayer = board.layer("circles");
  const helperLayer = board.layer("helpers");
  const proofLayer = board.layer("proof");
  const dotLayer = board.layer("dots");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  let state = Core.start({
    showNames: namesBox.checked,
    showStatement: statementBox.checked,
  });

  /**
   * A line under the board. "win", "lose" and "done" are also how the player's
   * record hears that a play ended; only revealing the statement uses "done".
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const initial = Core.compute(state);
  const nowhere = { x: 0, y: 0 };
  const sideAB = board.segment(nowhere, nowhere, "side", baseLayer);
  const sideAC = board.segment(nowhere, nowhere, "side", baseLayer);
  const sideBC = board.segment(nowhere, nowhere, "base", baseLayer);
  const sideAD = board.segment(nowhere, nowhere, "cevian", baseLayer);
  const circum = board.circle(nowhere, 1, "circumcircle", circleLayer);
  const pCircle = board.circle(nowhere, 1, "small-circle", circleLayer);
  const qCircle = board.circle(nowhere, 1, "small-circle", circleLayer);
  const incircle = board.circle(nowhere, 1, "incircle", circleLayer);
  const pe = board.segment(nowhere, nowhere, "radius-line", helperLayer);
  const pf = board.segment(nowhere, nowhere, "radius-line", helperLayer);
  const qg = board.segment(nowhere, nowhere, "radius-line", helperLayer);
  const qh = board.segment(nowhere, nowhere, "radius-line", helperLayer);
  const dp = board.segment(nowhere, nowhere, "bisector", helperLayer);
  const dq = board.segment(nowhere, nowhere, "bisector", helperLayer);
  const ef = board.line(nowhere, nowhere, "sawayama", proofLayer);
  const gh = board.line(nowhere, nowhere, "sawayama", proofLayer);
  const pq = board.line(nowhere, nowhere, "statement-line", proofLayer);

  const dots = {};
  for (const key of ["E", "F", "G", "H", "I", "P", "Q"]) {
    dots[key] = board.point(nowhere, "point-dot " + (key === "I" ? "incenter-dot" : ""), 3.3, dotLayer);
  }
  const labels = {};
  function label(key, text) {
    labels[key] = board.label(nowhere, text, "point-label", 6, -7, labelLayer);
  }
  for (const key of ["A", "B", "C", "D", "E", "F", "G", "H", "I", "P", "Q"]) label(key, key);

  const handles = Core.HANDLES.map((name) => board.handle(name, state[name], {
    r: 22,
    step: 3,
    shift: 15,
    cls: "geom-handle vertex-handle",
    label: `Point ${name}. Drag it, or focus it and use the arrow keys to move it.`,
    clamp: (q) => Core.clampPoint(state, name, q),
    onMove: (q) => {
      state = Core.move(state, name, q);
      render();
    },
    layer: handleLayer,
  }));

  function showSegment(shape, a, b) {
    shape.show(!!a && !!b);
    if (a && b) shape.set(a, b);
  }

  function showCircle(shape, c) {
    shape.show(!!c);
    if (c) shape.set(c.center, c.r);
  }

  function render() {
    const f = Core.compute(state);
    const valid = f.valid;
    const { A, B, C, D } = f;

    sideAB.set(A, B);
    sideAC.set(A, C);
    sideBC.set(B, C);
    sideAD.set(A, D);
    showCircle(circum, f.circum);
    showCircle(pCircle, f.P);
    showCircle(qCircle, f.Q);
    showCircle(incircle, f.inc);

    showSegment(pe, f.P && f.P.center, f.E);
    showSegment(pf, f.P && f.P.center, f.F);
    showSegment(qg, f.Q && f.Q.center, f.G);
    showSegment(qh, f.Q && f.Q.center, f.H);
    showSegment(dp, D, f.P && f.P.center);
    showSegment(dq, D, f.Q && f.Q.center);
    showSegment(ef, f.E, f.F);
    showSegment(gh, f.G, f.H);
    showSegment(pq, state.showStatement && f.P && f.P.center, state.showStatement && f.Q && f.Q.center);

    const spots = {
      E: f.E, F: f.F, G: f.G, H: f.H,
      I: f.inc && f.inc.center, P: f.P && f.P.center, Q: f.Q && f.Q.center,
    };
    const offsets = {
      E: [7, 14], F: [7, -9], G: [-16, 14], H: [-17, -8],
      I: [7, -8], P: [8, -8], Q: [-18, -8],
    };
    for (const key in dots) {
      const p = spots[key];
      dots[key].show(valid && !!p && Number.isFinite(p.x) && Number.isFinite(p.y));
      if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) dots[key].set(p);
    }
    const handleSpots = { A, B, C, D };
    const handleOffsets = { A: [-12, -11], B: [-13, 19], C: [9, 19], D: [-5, 19] };
    for (const key in labels) {
      const p = key in handleSpots ? handleSpots[key] : spots[key];
      const [dx, dy] = key in handleSpots ? handleOffsets[key] : offsets[key];
      const show = state.showNames && !!p && (!valid || key in handleSpots ||
        (Number.isFinite(p.x) && Number.isFinite(p.y)));
      labels[key].show(show);
      if (show) labels[key].set(p, key, dx, dy);
    }

    for (let i = 0; i < handles.length; i++) handles[i].set(state[Core.HANDLES[i]]);
    namesBox.checked = state.showNames;
    statementBox.checked = state.showStatement;

    say(Core.describe(f, state), Core.result(state));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  for (const [box, key] of [[namesBox, "showNames"], [statementBox, "showStatement"]]) {
    box.addEventListener("change", () => {
      state = Core.option(state, key, box.checked);
      render();
    });
  }

  resetBtn.addEventListener("click", () => {
    state = Core.start({ showNames: state.showNames, showStatement: false });
    render();
  });

  render();
})();
