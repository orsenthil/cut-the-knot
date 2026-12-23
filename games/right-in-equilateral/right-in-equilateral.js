"use strict";

/*
 * The page for Right Angle in an Equilateral Triangle. The core works out M,
 * D and E from the place of P on the line AB; this file draws the applet's
 * picture as SVG and passes on drags, arrow keys, the two checkboxes
 * ("names" and "hint") and Reset. The status line says where P is and leaves
 * the angles of ADE for the reader to find.
 */

(function () {
  const Core = RightInEquilateralCore;
  const board = Geom.board("board");
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const hintBox = document.getElementById("hintBox");
  const { A, B, C, E1, E2 } = Core;

  let state = Core.start();

  /* Layers, back to front. */
  const back = board.layer("back");
  const fill = board.layer("fill");
  const lines = board.layer("lines");
  const hint = board.layer("hint");
  const dots = board.layer("dots");
  const top = board.layer("handles");
  const names = board.layer("names");

  board.line(A, B, "long-line", back);
  const target = board.polygon([A, B, C], "target-fill", fill);

  board.polygon([A, B, C], "outer", lines);
  const small = {
    MB: board.segment(B, B, "small", lines),
    MC: board.segment(C, C, "small", lines),
    PM: board.segment(B, B, "small", lines),
    DP: board.segment(B, B, "small", lines),
    MD: board.segment(B, B, "small", lines),
    BD: board.segment(B, B, "small", lines),
  };
  const cp = board.segment(C, B, "cp", lines);
  const target3 = {
    ED: board.segment(B, B, "target", lines),
    EA: board.segment(B, A, "target", lines),
    DA: board.segment(B, A, "target", lines),
  };

  /* The hint: the midline, and two matching marks on each half of CP. */
  const midLong = board.line(E1, E2, "long-line", back);
  const mid = board.segment(E1, E2, "midline", hint);
  const marks = [0, 1, 2, 3].map(() => board.segment(C, C, "mark", hint));

  for (const p of [A, B, C]) board.point(p, "corner", 6, dots);
  const dot = {
    M: board.point(B, "key", 7, dots),
    D: board.point(B, "key", 7, dots),
    E: board.point(B, "key", 7, dots),
  };

  const handle = board.handle("P", state.P, {
    r: 36, step: 2, shift: 12, layer: top,
    label: "Point P. Drag it along the line AB, or use the left and right arrow keys; hold Shift for bigger steps.",
    describe: () => where(),
    clamp: (q) => Core.pointAt(Core.parameterOf(q)),
    onMove: (p) => apply({ type: "drag", point: p }),
  });
  const pDot = board.point(state.P, "p-dot", 9, top);

  const label = {};
  for (const [key, text] of [["A", "A"], ["B", "B"], ["C", "C"], ["P", "P"], ["M", "M"],
    ["D", "D"], ["E", "E"], ["E1", "E″"], ["E2", "E′"]]) {
    label[key] = board.label(B, text, "point-label", 0, 0, names);
  }

  /** Where P is, in words. */
  function where() {
    const pct = Math.round(state.t * 100);
    switch (Core.place(state)) {
      case "atB": return "P is at B: the small triangle has shrunk to a point.";
      case "atA": return "P is at A: M has reached C.";
      case "pastB": return "P is on the line AB, outside the side, past B.";
      case "pastA": return "P is on the line AB, outside the side, past A.";
      default: return "P is on side AB, " + pct + "% of the way from B to A.";
    }
  }

  function statusText() {
    return where() + (state.showHint
      ? " Hint shown: E sits on the line through E′ and E″, halfway between C and P."
      : " Do the corners of the blue triangle ADE change?");
  }

  /** `#status` is how the player's record sees an explored picture. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /** Two short strokes across the middle of the segment p-q. */
  function hatch(p, q, first) {
    const len = Core.dist(p, q) || 1;
    const ux = (q.x - p.x) / len, uy = (q.y - p.y) / len;
    const m = Core.midpoint(p, q);
    [-4, 4].forEach((shift, i) => {
      const x = m.x + ux * shift, y = m.y + uy * shift;
      marks[first + i].set({ x: x - uy * 8, y: y + ux * 8 }, { x: x + uy * 8, y: y - ux * 8 });
    });
  }

  function draw() {
    const g = Core.compute(state);
    const { P, M, D, E } = g;

    target.set([A, D, E]);
    small.MB.set(M, B);
    small.MC.set(M, C);
    small.PM.set(P, M);
    small.DP.set(D, P);
    small.MD.set(M, D);
    small.BD.set(B, D);
    cp.set(C, P);
    target3.ED.set(E, D);
    target3.EA.set(E, A);
    target3.DA.set(D, A);

    hatch(C, E, 0);
    hatch(E, P, 2);
    for (const item of [midLong, mid, ...marks]) item.show(state.showHint);

    dot.M.set(M);
    dot.D.set(D);
    dot.E.set(E);
    handle.set(P);
    pDot.set(P);

    const nearEnd = Math.abs(state.t) < 0.17 || Math.abs(state.t - 1) < 0.17;
    label.A.set(A, undefined, 6, 27);
    label.B.set(B, undefined, -22, 27);
    label.C.set(C, undefined, 7, -8);
    label.P.set(P, undefined, -7, nearEnd ? 52 : 31);
    label.M.set(M, undefined, -27, -7);
    if (state.t > 1.2) label.D.set(D, undefined, 8, -8);
    else label.D.set(D, undefined, 7, 22);
    label.E.set(E, undefined, 9, -9);
    label.E1.set(E1, undefined, 11, 17);
    label.E2.set(E2, undefined, -30, 21);
    for (const key of Object.keys(label)) {
      label[key].show(state.showNames && (state.showHint || (key !== "E1" && key !== "E2")));
    }
  }

  function render() {
    draw();
    namesBox.checked = state.showNames;
    hintBox.checked = state.showHint;
    say(statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m) {
    const next = Core.move(state, m);
    if (!next) return;
    state = next;
    render();
  }

  namesBox.addEventListener("change", () => apply({ type: "toggle", name: "names" }));
  hintBox.addEventListener("change", () => apply({ type: "toggle", name: "hint" }));
  document.getElementById("resetBtn").addEventListener("click", () => apply({ type: "reset" }));

  board.onTheme(draw);
  render();
})();
