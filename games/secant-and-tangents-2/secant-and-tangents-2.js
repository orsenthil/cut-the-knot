"use strict";

/*
 * The page for Secant, Tangents and Orthogonality: drawing and input only. The
 * geometry is in secant-and-tangents-2-core.js. One SVG board, the applet's 500
 * by 450, holds the circle through A, B and C, six full lines, the small points
 * O, P, X and the crossing of AX with OP, and three handles. Everything is
 * created once and moved with .set(), so a handle keeps keyboard focus.
 */

(() => {
  const C = SecantAndTangents2Core;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesChk = document.getElementById("namesChk");
  const hintChk = document.getElementById("hintChk");
  const resetBtn = document.getElementById("newBtn");
  const { width, height } = C.VIEW;

  let state = C.start();

  /** The line under the picture. A demonstration has no win or loss. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const lines = board.layer("lines");
  const marks = board.layer("marks");
  const dots = board.layer("dots");
  const tops = board.layer("handles");
  const labels = board.layer("labels");
  const origin = { x: 0, y: 0 };
  const one = { x: 1, y: 1 };
  const lineOf = (cls) => board.line(origin, one, cls, lines);

  const circle = board.circle(origin, 1, "main-circle", lines);
  const shapes = {
    tangentB: lineOf("side-tangent"),
    tangentC: lineOf("side-tangent"),
    tangentA: lineOf("first-line"),
    BC: lineOf("first-line"),
    OP: lineOf("cross-line"),
    AX: lineOf("cross-line"),
  };
  const hint = board.el("path", { d: "" }, "hint-mark", marks);
  const small = {};
  for (const n of ["O", "P", "X", "D"]) small[n] = board.point(origin, "small-dot", 5, dots);

  const clampPoint = (q) => ({ x: Geom.clamp(q.x, 0, width), y: Geom.clamp(q.y, 0, height) });
  const describe = (p) => `At ${Math.round(p.x)} across, ${Math.round(p.y)} down`;
  const handles = {};
  for (const n of C.NAMES) {
    handles[n] = board.handle(n, state[n], {
      r: 12, step: 2, shift: 12, layer: tops, clamp: clampPoint, describe,
      label: `Point ${n} on the circle. Drag it, or use the arrow keys; Shift takes bigger steps`,
      onMove: (p) => { state = C.move(state, n, p); render(); },
    });
  }

  const names = {};
  for (const n of ["A", "B", "C", "O", "P", "X"]) names[n] = board.label(origin, n, "pt-label", 0, 0, labels);

  const inside = (p) => p.x >= 0 && p.x <= width && p.y >= 0 && p.y <= height;

  function render() {
    const g = C.geometry(state);

    circle.show(Boolean(g.circle));
    if (g.circle) circle.set(g.circle, g.circle.r);
    for (const key of Object.keys(shapes)) {
      shapes[key].show(Boolean(g[key]));
      if (g[key]) shapes[key].set(g[key][0], g[key][1]);
    }

    const where = { A: state.A, B: state.B, C: state.C, O: g.circle, P: g.P, X: g.X, D: g.D };
    for (const n of ["O", "P", "X", "D"]) {
      const on = Boolean(where[n]) && inside(where[n]);
      small[n].show(on);
      if (on) small[n].set(where[n]);
    }

    for (const n of C.NAMES) handles[n].set(state[n]);

    /* Names sit on the far side of each point from the middle of ABC. */
    const middle = { x: (state.A.x + state.B.x + state.C.x) / 3, y: (state.A.y + state.B.y + state.C.y) / 3 };
    for (const n of Object.keys(names)) {
      const p = where[n];
      const on = state.showNames && Boolean(p) && inside(p);
      names[n].show(on);
      if (!on) continue;
      const d = Math.hypot(p.x - middle.x, p.y - middle.y);
      const u = d > 1 ? { x: (p.x - middle.x) / d, y: (p.y - middle.y) / d } : { x: 0.7, y: -0.7 };
      names[n].set({
        x: Geom.clamp(p.x + u.x * 28, 12, width - 12),
        y: Geom.clamp(p.y + u.y * 28, 14, height - 14),
      });
    }

    const corners = state.showHint ? C.hintMarks(g) : [];
    hint.setAttribute("d", corners.map((m) => "M " + m.map((p) => `${p.x} ${p.y}`).join(" L ")).join(" "));

    let text = C.status(g);
    if (state.showHint && corners.length) text += " The hint marks the right angles where they cross.";
    say(text);

    // The position, for the player's record and the tutor (board units).
    if (window.Track) window.Track.state(state);
  }

  namesChk.addEventListener("change", () => {
    state = C.setOption(state, "showNames", namesChk.checked);
    render();
  });
  hintChk.addEventListener("change", () => {
    state = C.setOption(state, "showHint", hintChk.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = C.start();
    namesChk.checked = state.showNames;
    hintChk.checked = state.showHint;
    render();
  });

  namesChk.checked = state.showNames;
  hintChk.checked = state.showHint;
  render();
})();
