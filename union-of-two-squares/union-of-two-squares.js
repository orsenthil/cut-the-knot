"use strict";

/*
 * The page for Union of Two Squares: drawing and input only; the geometry is
 * in union-of-two-squares-core.js. One SVG shows the fixed square ABCD
 * (side 10, centre O) in red wash and the square MNOP, with a corner at O
 * and M opposite, in blue wash; their overlap is washed green. M is the one
 * draggable point. The checkboxes show the point names and the two extended
 * side lines ON and OP, as the applet's panel does.
 */

(function () {
  const Core = UnionOfTwoSquaresCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const areasEl = document.getElementById("areas");
  const namesBox = document.getElementById("namesBox");
  const hintBox = document.getElementById("hintBox");
  const mxIn = document.getElementById("mx");
  const myIn = document.getElementById("my");
  const resetBtn = document.getElementById("resetBtn");
  const sameBtn = document.getElementById("sameBtn");

  const fmt = (v) => Core.fmt(v);
  const O = Core.O;

  let state = Core.start({});

  const fills = board.layer("fills");
  const hints = board.layer("hints");
  const marks = board.layer("marks");
  const handlesLayer = board.layer("handles");

  const squareA = board.polygon([], "square-a", fills);
  const squareB = board.polygon([], "square-b", fills);
  const overlap = board.polygon([], "overlap", fills);

  const hintON = board.line(O, state.M, "hint-line", hints);
  const hintOP = board.line(O, state.M, "hint-line", hints);

  const dots = {
    A: board.point(O, "dot", 0.45, marks),
    B: board.point(O, "dot", 0.45, marks),
    C: board.point(O, "dot", 0.45, marks),
    D: board.point(O, "dot", 0.45, marks),
    N: board.point(O, "dot", 0.45, marks),
    P: board.point(O, "dot", 0.45, marks),
    O: board.point(O, "centre-dot", 0.55, marks),
  };
  const labelOffsets = {
    A: [-1.4, 0.7], B: [0.7, 0.7], C: [0.7, -0.5], D: [-1.4, -0.5],
    M: [0.8, -0.8], N: [0.8, -0.8], O: [-1.8, 1.7], P: [0.8, 0.9],
  };
  const labels = {};
  for (const name of ["A", "B", "C", "D", "M", "N", "O", "P"]) {
    const off = labelOffsets[name];
    labels[name] = board.label(O, name, "glabel", off[0], off[1], marks);
  }

  /**
   * Shows a line under the game. `kind` is "done" once the player has moved
   * something (this is a demonstration, so nothing is won or lost); that is
   * also how the player's record learns the picture was explored.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const m = Core.measurements(state);
    const cs = m.corners;

    squareA.set(m.abcd);
    squareB.set(m.degenerate ? [] : m.mnop);
    overlap.set(m.intersectionPolygon);
    overlap.show(m.intersectionPolygon.length >= 3);

    const showHint = state.showHint && !m.degenerate;
    hintON.show(showHint);
    hintOP.show(showHint);
    if (showHint) {
      hintON.set(O, cs.N);
      hintOP.set(O, cs.P);
    }

    for (const name of ["A", "B", "C", "D", "N", "P"]) dots[name].set(cs[name]);
    dots.O.set(cs.O);
    for (const name of Object.keys(labels)) {
      labels[name].set(cs[name]);
      labels[name].show(state.showNames);
    }

    handleM.set(state.M);

    namesBox.checked = state.showNames;
    hintBox.checked = state.showHint;
    if (document.activeElement !== mxIn) mxIn.value = String(Math.round(state.M.x * 10) / 10);
    if (document.activeElement !== myIn) myIn.value = String(Math.round(state.M.y * 10) / 10);

    areasEl.textContent = m.degenerate
      ? "MNOP has side 0 · overlap 0 · union 100"
      : `Side of MNOP ${fmt(m.side)} · overlap ${fmt(m.intersectionArea)} · union ${fmt(m.unionArea)}`;

    say(Core.describe(state), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m) {
    const next = Core.move(state, m);
    if (!next) return false;
    state = next;
    render();
    return true;
  }

  const handleM = board.handle("M", state.M, {
    r: 1.05, step: 0.5, shift: 2, layer: handlesLayer,
    clamp: (p) => Core.clampPoint(p),
    label: "Point M, the far corner of the blue square. Drag it, or focus it and use the arrow keys to move it.",
    describe: (p) => `at ${fmt(p.x)}, ${fmt(p.y)}`,
    onMove: (p) => { apply({ type: "M", x: p.x, y: p.y }); },
  });

  function readCoord(which, el) {
    const v = Number(el.value);
    if (!Number.isFinite(v)) {
      say("Type a number for M.", null);
      el.value = String(Math.round(state.M[which] * 10) / 10);
      return;
    }
    const cur = { x: state.M.x, y: state.M.y };
    cur[which] = v;
    apply({ type: "M", x: cur.x, y: cur.y });
  }
  mxIn.addEventListener("change", () => readCoord("x", mxIn));
  myIn.addEventListener("change", () => readCoord("y", myIn));

  namesBox.addEventListener("change", () => apply({ type: "showNames", value: namesBox.checked }));
  hintBox.addEventListener("change", () => apply({ type: "showHint", value: hintBox.checked }));

  sameBtn.addEventListener("click", () => {
    apply({ type: "sameSize" });
    handleM.node.focus();
  });
  resetBtn.addEventListener("click", () => {
    apply({ type: "reset" });
    handleM.node.focus();
  });

  board.onTheme(render);
  render();
})();
