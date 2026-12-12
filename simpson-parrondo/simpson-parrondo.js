"use strict";

/*
 * The page for Simpson Parrondo: drawing and input only. The curve, the
 * counter's wrap and the perpendicular arithmetic live in
 * simpson-parrondo-core.js. The board is the applet's 400x300 canvas with its
 * plotting rectangle m_Rect = (50, 19, 300, 262), so the y axis runs 0 at the
 * bottom to 1 at the top. A and B and the probe are draggable handles (arrow
 * keys work too); a click anywhere on the board moves the probe there. The two
 * numbers beside the line are the weights alpha, beta with
 * foot = alpha*A + beta*B, exactly as DrawRatio prints them.
 */

(() => {
  const C = SimpsonParrondoCore;
  const svg = document.getElementById("board");
  const statusEl = document.getElementById("status");
  const modValue = document.getElementById("modValue");
  const powValue = document.getElementById("powValue");
  const diagonalBox = document.getElementById("diagonalBox");
  const tangentBox = document.getElementById("tangentBox");
  const resetBtn = document.getElementById("resetBtn");
  const modDown = document.getElementById("modDown");
  const modUp = document.getElementById("modUp");

  const PROBE0 = { x: 0.2, y: 0.8 };
  const R = C.RECT;
  const inRect = (p) => ({
    x: C.clamp(p.x, R.x, R.x + R.width),
    y: C.clamp(p.y, R.y, R.y + R.height),
  });
  const px = (p) => C.toPixel(p);
  const asData = (p) => `p1 ${C.format2(C.toData(p).x)}, p2 ${C.format2(C.toData(p).y)}`;

  let state = C.start({ probe: PROBE0 });

  /** The line under the game. A demo reports "done" once it is explored. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Layers are created in paint order: axes, guide lines, shapes, text, handles. */
  const board = Geom.board(svg);
  const grid = board.layer("grid");
  const guides = board.layer("guides");
  const shapes = board.layer("shapes");
  const text = board.layer("text");
  const tops = board.layer("handles");

  /* ------------------------------------------------------------- the axes */

  const bottom = C.fixY(0);
  const left = C.fixX(0);
  board.line({ x: left, y: bottom }, { x: C.fixX(1), y: bottom }, "axis", grid);
  board.line({ x: left, y: bottom }, { x: left, y: C.fixY(1) }, "axis", grid);
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const x = C.fixX(t);
    const y = C.fixY(t);
    board.line({ x, y: bottom }, { x, y: bottom + 4 }, "tick-mark", grid);
    board.line({ x: left - 4, y }, { x: left, y }, "tick-mark", grid);
    board.label({ x, y: bottom }, t.toFixed(1), "tick tick-x", 0, 15, grid);
    board.label({ x: left, y }, t.toFixed(1), "tick tick-y", -7, 4, grid);
  }

  /* -------------------------------------------------------- the drawing */

  const curve = board.el("polyline", { points: "" }, "curve", shapes);
  const diagonalLine = board.line(px({ x: 0, y: 1 }), px({ x: 1, y: 0 }), "diagonal", guides);
  const tangentLine = board.line(px({ x: 0, y: 1 }), px({ x: 1, y: 0 }), "tangent", guides);
  const abLine = board.segment(px(state.A), px(state.B), "ab-line", shapes);
  const perpLine = board.segment(px(PROBE0), px(PROBE0), "perp", shapes);
  const footDot = board.point(px(PROBE0), "foot", 4, text);
  const probeDot = board.circle(px(PROBE0), 5, "probe", text);
  const aName = board.label(px(state.A), "A", "point-label", 9, -9, text);
  const bName = board.label(px(state.B), "B", "point-label", 9, -9, text);
  const alphaLabel = board.label({ x: 0, y: 0 }, "", "ratio-label", 0, 0, text);
  const betaLabel = board.label({ x: 0, y: 0 }, "", "ratio-label", 0, 0, text);

  /* ------------------------------------------------------- the handles */

  const aHandle = board.handle("A", px(state.A), {
    r: 10, step: 4, layer: tops,
    label: "Point A. Drag it, or focus it and use the arrow keys.",
    describe: asData,
    clamp: inRect,
    onMove: (p) => { state = C.withPoint(state, "A", C.toData(p)); render(); },
  });
  const bHandle = board.handle("B", px(state.B), {
    r: 10, step: 4, layer: tops,
    label: "Point B. Drag it, or focus it and use the arrow keys.",
    describe: asData,
    clamp: inRect,
    onMove: (p) => { state = C.withPoint(state, "B", C.toData(p)); render(); },
  });
  const probeHandle = board.handle("probe", px(state.probe), {
    r: 8, step: 4, layer: tops, cls: "geom-handle probe-handle",
    label: "Probe. Drag it, or focus it and use the arrow keys: the line and the two numbers follow.",
    describe: asData,
    clamp: inRect,
    onMove: (p) => { state = C.measure(state, C.toData(p)); render(); },
  });

  svg.addEventListener("click", (event) => {
    if (event.target.closest && event.target.closest(".geom-handle")) return;
    const local = board.toLocal(event.clientX, event.clientY);
    state = C.measure(state, C.toData(inRect(local)));
    render();
  });

  /* ------------------------------------------------------------ render */

  function curveSentence() {
    if (state.pow === state.modulus - 1) {
      return `P = ${state.pow}: the fair curve for modulus ${state.modulus}.`;
    }
    return `P = ${state.pow}: the fair curve for modulus ${state.pow + 1}, though the counter reads ${state.modulus}.`;
  }

  function ratioSentence(r) {
    if (!state.measured) return "";
    if (!r) return "No perpendicular here: move A and B apart, or away from the corner line.";
    return `Foot (${C.format2(r.footData.x)}, ${C.format2(r.footData.y)}) = ` +
      `${C.format2(r.alpha)}\u00b7A + ${C.format2(r.beta)}\u00b7B.`;
  }

  function render() {
    const a = px(state.A);
    const b = px(state.B);
    const m = px(state.probe);

    curve.setAttribute("points", C.graphPoints(state.pow)
      .map((p) => { const q = px(p); return `${q.x},${q.y}`; }).join(" "));

    diagonalLine.show(state.diagonal);
    if (state.diagonal) {
      const [d0, d1] = C.diagonal();
      diagonalLine.set(px(d0), px(d1));
    }
    tangentLine.show(state.tangent);
    if (state.tangent) {
      const [t0, t1] = C.tangent(state.pow);
      tangentLine.set(px(t0), px(t1));
    }

    abLine.set(a, b);
    aHandle.set(a);
    bHandle.set(b);
    probeHandle.set(m);
    probeDot.set(m, 5);
    aName.set(a, "A");
    bName.set(b, "B");

    const r = C.ratio(state);
    perpLine.show(!!r);
    footDot.show(!!r);
    alphaLabel.show(!!r);
    betaLabel.show(!!r);
    if (r) {
      perpLine.set(m, r.foot);
      footDot.set(r.foot, 4);
      alphaLabel.set({ x: (a.x + r.foot.x) / 2, y: (a.y + r.foot.y) / 2 }, C.format2(r.alpha));
      betaLabel.set({ x: (b.x + r.foot.x) / 2, y: (b.y + r.foot.y) / 2 }, C.format2(r.beta));
    }

    modValue.textContent = String(state.modulus);
    powValue.textContent = String(state.pow);
    diagonalBox.checked = state.diagonal;
    tangentBox.checked = state.tangent;
    say([curveSentence(), ratioSentence(r)].filter(Boolean).join(" "),
      state.measured ? "done" : undefined);

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  /* ----------------------------------------------------------- controls */

  modUp.addEventListener("click", () => { state = C.stepCounter(state, +1); render(); });
  modDown.addEventListener("click", () => { state = C.stepCounter(state, -1); render(); });
  diagonalBox.addEventListener("change", () => {
    state = C.withOption(state, "diagonal", diagonalBox.checked);
    render();
  });
  tangentBox.addEventListener("change", () => {
    state = C.withOption(state, "tangent", tangentBox.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = C.start({ probe: PROBE0 });
    render();
  });

  render();
})();
