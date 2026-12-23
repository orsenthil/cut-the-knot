"use strict";

/*
 * The page for Mixtilinear Like: drawing and input only. The rules and the
 * construction live in mixtilinear-like-core.js.
 *
 * The SVG holds the given circle with its diameter CP, the two perpendicular
 * chords KN and ST, the secant SV, and the small circle tangent to QV and to
 * the big circle. O, P, Q and R are focusable handles; every redraw follows
 * the core's Compute, including its exchange of Q and R. The hint adds the
 * proof aids (the tangent radius MG, OM, the tangent point W and the angle at
 * Q), as the applet's "hint" checkbox does.
 */

(function () {
  const Core = MixtilinearLikeCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const namesBtn = document.getElementById("namesBtn");
  const hintBtn = document.getElementById("hintBtn");
  const checkBtn = document.getElementById("checkBtn");

  const view = board.viewBox;
  const inside = (p) => ({
    x: Geom.clamp(p.x, view.x + 8, view.x + view.width - 8),
    y: Geom.clamp(p.y, view.y + 8, view.y + view.height - 8),
  });
  const fmt = (v) => (Number.isFinite(v) ? (Math.round(v * 10) / 10).toFixed(1) : "—");
  const precise = (v) => (Number.isFinite(v) ? v.toFixed(4) : "—");

  let state = Core.start({ width: view.width, height: view.height });

  /* z-order: guides below the circles, labels below the handles. */
  const guidesLayer = board.layer("guides");
  const shapesLayer = board.layer("shapes");
  const marksLayer = board.layer("marks");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  const diameter = board.line(state.P, state.geo.C, "diameter", guidesLayer);
  const chordST = board.segment(state.geo.S, state.geo.T, "chord", guidesLayer);
  const chordKN = board.segment(state.geo.K, state.geo.N, "chord", guidesLayer);
  const secant = board.line(state.geo.S, state.geo.V, "secant", guidesLayer);
  const bigCircle = board.circle(state.geo.circle, state.geo.circle.r, "big-circle", shapesLayer);
  const smallCircle = board.circle(state.geo.M, state.geo.q, "small-circle", shapesLayer);
  const tangentRadius = board.segment(state.geo.M, state.geo.G, "tangent-radius", shapesLayer);
  const centreLine = board.segment(state.geo.O, state.geo.M, "centre-line", guidesLayer);
  const touchLine = board.segment(state.geo.O, state.geo.W, "touch-line", guidesLayer);
  const angleMark = board.angleArc(state.Q, state.geo.V, state.geo.N, 26, "angle-mark", marksLayer);
  const rightAngle = board.rightAngle(state.geo.G, state.Q, state.geo.M, 10, "right-angle", marksLayer);

  const baseDots = [
    { key: "S", dx: -18, dy: 22 }, { key: "T", dx: 8, dy: 22 },
    { key: "U", dx: -26, dy: -8 }, { key: "V", dx: 8, dy: -10 },
    { key: "C", dx: 8, dy: -8 },
  ].map((o) => ({ ...o, dot: board.point(state.geo[o.key], "aux-dot", 4, marksLayer) }));
  const hintDots = [
    { key: "K", dx: -24, dy: -10 }, { key: "N", dx: 8, dy: -10 },
    { key: "M", dx: 8, dy: -10 }, { key: "G", dx: 8, dy: -8 },
    { key: "W", dx: 8, dy: 14 },
  ].map((o) => ({ ...o, dot: board.point(state.geo[o.key], "hint-dot", 4, marksLayer) }));

  const baseLabels = ["O", "P", "Q", "R", ...baseDots.map((o) => o.key)].map((key, i) => ({
    key,
    dx: key === "O" || key === "P" || key === "Q" || key === "R" ? -18 : 0,
    dy: -10,
    node: board.label({ x: 0, y: 0 }, key, "glabel", 0, 0, labelsLayer),
  }));
  const hintLabels = hintDots.map((o) => ({
    key: o.key, dx: o.dx, dy: o.dy,
    node: board.label({ x: 0, y: 0 }, o.key, "glabel hint-label", 0, 0, labelsLayer),
  }));
  function place(labels, offsets) {
    for (const o of labels) {
      const p = offsets[o.key];
      o.node.set(p, o.key, o.dx, o.dy);
    }
  }

  /**
   * Shows the line under the diagram. A demonstration has no win or loss;
   * "done" is used once the player has checked the identity, so the shared
   * record knows the illustration has been explored.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const g = state.geo;
    const m = Core.measure(state);
    const show = m.valid;
    const hint = show && state.showHint && !g.noDraw;

    diameter.set(state.P, g.C);
    bigCircle.set(g.circle, g.circle.r);

    for (const [shape, on] of [
      [chordST, show], [chordKN, show], [secant, show], [smallCircle, show],
      [tangentRadius, hint], [centreLine, hint], [touchLine, hint],
      [angleMark, hint], [rightAngle, hint],
    ]) shape.show(on);
    if (show) {
      chordST.set(g.S, g.T);
      chordKN.set(g.K, g.N);
      secant.set(g.S, g.V);
      smallCircle.set(g.M, g.q);
    }
    if (hint) {
      tangentRadius.set(g.M, g.G);
      centreLine.set(g.O, g.M);
      touchLine.set(g.O, g.W);
      angleMark.set(state.Q, g.V, g.N, 26);
      rightAngle.set(g.G, state.Q, g.M, 10);
    }

    const offsets = {
      O: state.O, P: state.P, Q: state.Q, R: state.R,
      S: g.S, T: g.T, U: g.U, V: g.V, C: g.C,
      K: g.K, N: g.N, M: g.M, G: g.G, W: g.W,
    };
    for (const o of baseDots) {
      o.dot.show(show);
      if (show) o.dot.set(g[o.key]);
    }
    for (const o of hintDots) {
      o.dot.show(hint);
      if (hint) o.dot.set(g[o.key]);
    }
    place(baseLabels.filter((o) => ["O", "P", "Q", "R"].includes(o.key)), offsets);
    for (const o of baseLabels) {
      const basic = ["O", "P", "Q", "R"].includes(o.key);
      o.node.show(state.showNames && (basic || show));
      if (state.showNames) o.node.set(offsets[o.key], o.key, o.dx, o.dy);
    }
    for (const o of hintLabels) {
      o.node.show(hint && state.showNames);
      if (hint && state.showNames) o.node.set(offsets[o.key], o.key, o.dx, o.dy);
    }

    for (const name of Core.legalMoves(state)) handles[name].set(state[name]);

    if (g.noDraw || !m.valid) {
      say("Move Q and R apart along the diameter, with R between P and the bottom of the circle.", null);
    } else if (state.checked) {
      say(`Checked: PQ = ${fmt(m.pq)}, QR = ${fmt(m.qr)}, q = ${fmt(m.q)}. 1/q = ${precise(m.reciprocal)} = 1/PQ + 1/QR; moving S leaves q alone.`, "done");
    } else {
      say(`PQ = ${fmt(m.pq)}, QR = ${fmt(m.qr)}, so q = ${fmt(m.q)} and 1/q = ${precise(m.reciprocal)}. The small circle touches QV and the big circle.`, null);
    }

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  const handleOptions = {
    r: 13, step: 4, shift: 16, layer: handlesLayer, clamp: inside,
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
  };
  function setPoint(name, p) {
    state = Core.withPoint(state, name, inside(p));
    render();
  }
  const handles = {
    O: board.handle("O", state.O, {
      ...handleOptions,
      label: "O, the centre of the big circle. Drag, or focus and use the arrow keys to move it.",
      onMove: (p) => setPoint("O", p),
    }),
    P: board.handle("P", state.P, {
      ...handleOptions,
      label: "P, the top of the big circle. Drag, or focus and use the arrow keys to move it.",
      onMove: (p) => setPoint("P", p),
    }),
    Q: board.handle("Q", state.Q, {
      ...handleOptions,
      label: "Q, where the upper chord crosses the diameter. Drag, or focus and use the arrow keys to move it.",
      onMove: (p) => setPoint("Q", p),
    }),
    R: board.handle("R", state.R, {
      ...handleOptions,
      label: "R, where the lower chord crosses the diameter. Drag, or focus and use the arrow keys to move it.",
      onMove: (p) => setPoint("R", p),
    }),
  };

  function newGame() {
    state = Core.start({
      width: view.width, height: view.height,
      showNames: state.showNames, showHint: state.showHint,
    });
    render();
  }

  function toggle(name, btn, onText, offText) {
    state = { ...state, [name]: !state[name] };
    btn.setAttribute("aria-pressed", String(state[name]));
    btn.textContent = state[name] ? onText : offText;
    render();
  }

  function check() {
    state = Core.checkClaim(state);
    render();
    if (!state.checked) say("This is not a valid sangaku diagram yet; move Q and R onto the diameter.", null);
  }

  newBtn.addEventListener("click", newGame);
  namesBtn.addEventListener("click", () => toggle("showNames", namesBtn, "Hide names", "Show names"));
  hintBtn.addEventListener("click", () => toggle("showHint", hintBtn, "Hide hint", "Show hint"));
  checkBtn.addEventListener("click", check);
  document.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key.toLowerCase();
    if (k === "r") newGame();
    else if (k === "n") namesBtn.click();
    else if (k === "h") hintBtn.click();
    else if (k === "c") check();
  });

  board.onTheme(render);
  render();
})();
