"use strict";

/*
 * The page for the SaRD construction: drawing and input only; the geometry is
 * in sard-construction-core.js. The board shows the lines AB and BC, the
 * parallel through C with N copies of AB ending at Q, and the line AQ that
 * cuts BC at M. A, B and C are draggable handles; B and C stay level, as in
 * the original applet. "Show names" and "Show hint" are the applet's two boxes.
 */

(function () {
  const Core = SardConstructionCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const nOut = document.getElementById("nOut");
  const minusBtn = document.getElementById("minusBtn");
  const plusBtn = document.getElementById("plusBtn");
  const namesBox = document.getElementById("namesBox");
  const hintBox = document.getElementById("hintBox");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();

  /** The line under the board. "done" is how a demo tells the record it was explored. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  // Paint order: guides, construction, ticks and dots, handles, then M and the names.
  const guides = board.layer("guides");
  const lines = board.layer("lines");
  const dots = board.layer("dots");
  const handleLayer = board.layer("handles");
  const over = board.layer("over");
  over.classList.add("over");

  const origin = { x: 0, y: 0 };
  const lineAB = board.line(origin, origin, "guide", guides);
  const lineBC = board.line(origin, origin, "guide", guides);
  const lineCQ = board.line(origin, origin, "guide", guides);
  const segBC = board.segment(origin, origin, "segment", lines);
  const segAB = board.segment(origin, origin, "step", lines);
  const segCQ = board.segment(origin, origin, "step", lines);
  const segAQ = board.segment(origin, origin, "cutter", lines);

  const copies = [], parts = [];
  for (let i = 0; i < Core.MAX_N; i++) {
    copies.push(board.point(origin, "copy", 3, dots));
    parts.push(board.point(origin, "part", 3, over));
  }
  const dotM = board.point(origin, "cut", 4.5, over);
  const tickGroup = board.el("g", null, "ticks", dots);
  const names = {};
  for (const n of ["A", "B", "C", "M", "Q"]) names[n] = board.label(origin, n, "pt-label", 0, 0, over);

  const describe = (p) => `at ${Math.round(p.x)} across, ${Math.round(p.y)} down`;
  const handles = {};
  for (const name of ["A", "B", "C"]) {
    handles[name] = board.handle(name, state[name], {
      r: 11, step: 2, shift: 12, clamp: Core.clampPoint, describe, layer: handleLayer,
      onMove: (p) => apply({ type: "point", name, x: p.x, y: p.y }),
    });
  }

  function drawTicks(g) {
    board.clear(tickGroup);
    if (!state.hint) return;
    const t = Core.hintTicks(g);
    for (const [list, count] of [[t.two, 2], [t.three, 3]]) {
      for (const [p, q] of list) {
        for (const [a, b] of Core.ticks(p, q, count)) board.segment(a, b, "tick", tickGroup);
      }
    }
  }

  /** A name beside its point, on the side away from the middle of the picture. */
  function placeName(label, p, middle, shown) {
    if (!shown || !p || !Core.onBoard(p)) { label.show(false); return; }
    const dx = p.x - middle.x, dy = p.y - middle.y, d = Math.hypot(dx, dy) || 1;
    label.set({
      x: Geom.clamp(p.x + (dx / d) * 19, 9, Core.WIDTH - 9),
      y: Geom.clamp(p.y + (d > 1 ? dy / d : -1) * 19, 10, Core.HEIGHT - 10),
    }).show(true);
  }

  function statusText(g) {
    if (g.problem === "no-segment") {
      return "B and C are on the same spot, so there is no segment to divide. Drag them apart.";
    }
    if (g.problem === "level") {
      return "A is level with B and C, so the line AQ runs along BC and there is no single crossing point M. Move A up or down.";
    }
    let text = `N = ${g.n}: AB is copied ${g.n === 1 ? "once" : g.n + " times"} from C, ending at Q. ` +
      `The line AQ crosses BC at M (red), and BM is exactly 1/${g.parts} of BC.`;
    if (state.hint) text += ` Pieces the size of BM split BC into ${g.parts} equal parts.`;
    if (g.offBoard === 1) text += " The last copy, with Q, is off the board.";
    else if (g.offBoard > 1) text += ` The last ${g.offBoard} copies, with Q, are off the board.`;
    return text;
  }

  const round = (p) => (p ? { x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 } : null);

  function render(note) {
    const g = Core.construct(state);
    const hasBC = g.problem !== "no-segment";
    const hasAB = g.A.x !== g.B.x || g.A.y !== g.B.y;
    lineAB.set(g.A, g.B).show(hasAB);
    lineBC.set(g.B, g.C).show(hasBC);
    lineCQ.set(g.C, g.Q).show(hasAB);
    segBC.set(g.B, g.C);
    segAB.set(g.A, g.B);
    segCQ.set(g.C, g.Q);
    segAQ.set(g.A, g.Q);

    for (let i = 0; i < Core.MAX_N; i++) {
      if (i < g.n) copies[i].set(g.chain[i + 1]).show(true);
      else copies[i].show(false);
      if (state.hint && i < g.marks.length) parts[i].set(g.marks[i]).show(true);
      else parts[i].show(false);
    }
    if (g.M) dotM.set(g.M).show(true);
    else dotM.show(false);
    drawTicks(g);

    for (const name of ["A", "B", "C"]) handles[name].set(g[name]);
    const middle = { x: (g.B.x + (g.M ? g.M.x : g.C.x)) / 2, y: Core.HEIGHT / 2 };
    for (const name of ["A", "B", "C", "M", "Q"]) placeName(names[name], g[name], middle, state.names);
    // With A level, Q lies on BC too: put its name above the line, clear of the others.
    if (g.problem === "level" && state.names && Core.onBoard(g.Q)) {
      names.Q.set({ x: Geom.clamp(g.Q.x, 9, Core.WIDTH - 9), y: g.Q.y - 22 });
    }

    nOut.value = `N = ${state.n}`;
    namesBox.checked = state.names;
    hintBox.checked = state.hint;
    say(note || statusText(g), Core.result(state));
    // The position, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: g.A, B: g.B, C: g.C, n: g.n, parts: g.parts, M: round(g.M), Q: g.Q,
        copiesOffBoard: g.offBoard, problem: g.problem, names: state.names, hint: state.hint,
      });
    }
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) return false;
    state = next;
    render(note);
    return true;
  }

  function stepN(by) {
    if (!apply({ type: "n", value: state.n + by })) {
      say(`N goes from ${Core.MIN_N} to ${Core.MAX_N}.`, Core.result(state));
    }
  }
  minusBtn.addEventListener("click", () => stepN(-1));
  plusBtn.addEventListener("click", () => stepN(1));
  namesBox.addEventListener("change", () => apply({ type: "names", value: namesBox.checked }));
  hintBox.addEventListener("change", () => apply({ type: "hint", value: hintBox.checked }));
  resetBtn.addEventListener("click", () => {
    apply({ type: "reset" }, "Back to the opening points, with N = 3.");
  });

  render();
})();
