"use strict";

/*
 * Touch Point: drawing and input only; the geometry is in touch-point-core.js.
 * An SVG board (Geom) shows triangle ABC, the dashed line AP, one circle in
 * each half, the dot where each circle touches AP, and, when P is on the
 * touch point of ABC's own circle, that circle too. A, B, C and P are
 * draggable, keyboard-reachable handles; P is held on BC. The radio buttons
 * choose incircles or excircles, as in the applet. It is an illustration:
 * nothing is won or lost.
 */

(() => {
  const Core = TouchPointCore;
  const statusEl = document.getElementById("status");
  const modeIn = document.getElementById("modeIn");
  const modeEx = document.getElementById("modeEx");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  let state = Core.start();

  const circleLayer = board.layer("circles");
  const lineLayer = board.layer("lines");
  const markLayer = board.layer("marks");
  const handleLayer = board.layer("handles");

  const zero = { x: 0, y: 0 };
  const circAll = board.circle(zero, 1, "circ-all", circleLayer);
  const circB = board.circle(zero, 1, "circ-b", circleLayer);
  const circC = board.circle(zero, 1, "circ-c", circleLayer);
  const edges = [
    board.line(zero, { x: 1, y: 0 }, "tri", lineLayer),
    board.line(zero, { x: 1, y: 0 }, "tri", lineLayer),
    board.line(zero, { x: 1, y: 0 }, "tri", lineLayer),
  ];
  const cevian = board.line(zero, { x: 1, y: 0 }, "cevian", lineLayer);
  const dotAll = board.point(zero, "dot-all", 5, markLayer);
  const dotB = board.point(zero, "dot-b", 4.5, markLayer);
  const dotC = board.point(zero, "dot-c", 4.5, markLayer);
  const names = { A: board.label(zero, "A", "name", 0, 0), B: board.label(zero, "B", "name", 0, 0),
    C: board.label(zero, "C", "name", 0, 0), P: board.label(zero, "P", "name", 0, 0) };

  const describe = (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y);
  function corner(name) {
    return board.handle(name, state[name], {
      r: 9, step: 4, shift: 14, layer: handleLayer, cls: "geom-handle",
      label: "Corner " + name + ". Drag it, or focus it and use the arrow keys",
      describe,
      onMove: (p) => { state = Core.withCorner(state, name, p); render(); },
    });
  }
  const hA = corner("A"), hB = corner("B"), hC = corner("C");
  const hP = board.handle("P", Core.pOf(state), {
    r: 9, step: 1, shift: 6, layer: handleLayer, cls: "geom-handle p-handle",
    label: "Point P on side BC. Drag it, or focus it and use the left and right arrow keys",
    describe: () => Math.round(state.t * 100) + " percent of the way from B to C",
    clamp: (q) => Core.pOf(Core.withP(state, q)),
    onMove: (p) => { state = Core.withP(state, p); render(); },
  });

  const fmt = (n) => n.toFixed(1);

  function render() {
    const g = Core.compute(state);
    const { A, B, C } = state;
    const P = g.P;
    hA.set(A); hB.set(B); hC.set(C);
    hP.set(P);
    edges[0].set(A, B); edges[1].set(B, C); edges[2].set(C, A);
    // as in the applet, the three sides and AP are whole lines (clipped to the board)
    cevian.set(A, P);
    const place = (name, p, dx, dy) => names[name].set(p, undefined, dx, dy);
    place("A", A, 12, -10);
    place("B", B, -20, 18);
    place("C", C, 10, 18);
    place("P", P, -4, 26);

    const showC = (el, c) => { if (c) el.set(c.center, c.radius).show(true); else el.show(false); };
    showC(circB, g.circleB);
    showC(circC, g.circleC);
    if (g.whole) circAll.set(g.whole.center, g.whole.radius).show(true); else circAll.show(false);
    if (g.touchB) dotB.set(g.touchB).show(true); else dotB.show(false);
    if (g.touchC) dotC.set(g.touchC).show(true); else dotC.show(false);
    if (g.touchBC) dotAll.set(g.touchBC).show(true); else dotAll.show(false);

    const ex = state.mode === "ex";
    modeIn.checked = !ex;
    modeEx.checked = ex;
    document.getElementById("keyB").textContent = ex ? "circle outside ABP" : "circle in ABP";
    document.getElementById("keyC").textContent = ex ? "circle outside ACP" : "circle in ACP";
    document.getElementById("keyA").textContent = ex ? "circle of ABC opposite A" : "circle of ABC";

    const kind = ex ? "excircles" : "incircles";
    let message;
    if (g.finished) {
      message = "P is on the touch point of the " + (ex ? "excircle opposite A" : "incircle") + " of ABC (green). The two " + kind + " touch AP at the same point.";
    } else if (g.touchGap === undefined) {
      message = "P has reached a corner, or the corners are in a line: one of the two triangles is flat, so it has no circle. Move a point.";
    } else {
      message = "The " + kind + " touch AP " + fmt(g.touchGap) + " apart: the same as the distance from P to where the " + (ex ? "excircle opposite A" : "incircle") + " of ABC touches BC.";
    }
    statusEl.textContent = message;

    if (window.Track) window.Track.state(state);
  }

  function setMode(mode) {
    state = Core.withMode(state, mode);
    render();
  }
  modeIn.addEventListener("change", () => modeIn.checked && setMode("in"));
  modeEx.addEventListener("change", () => modeEx.checked && setMode("ex"));
  resetBtn.addEventListener("click", () => {
    state = Object.assign(Core.start(), { mode: state.mode });
    render();
  });

  board.onTheme(render);
  render();
})();
