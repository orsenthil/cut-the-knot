"use strict";

/*
 * The page for Plain Butterfly: drawing and input only. The circle, the
 * quadrangle ACBD, the forced crossing M, the line PQ and the wing tips X, Y
 * all come from plain-butterfly-core.js. The SVG holds four draggable points
 * on the circle; everything else is rebuilt from the core's plain data.
 */

(function () {
  const Core = PlainButterflyCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("showNames");
  const axisBox = document.getElementById("showAxis");
  const statementBox = document.getElementById("showStatement");
  const colourBox = document.getElementById("addColor");
  const checkBtn = document.getElementById("checkBtn");
  const resetBtn = document.getElementById("resetBtn");

  const view = board.viewBox;
  const inside = (p) => ({
    x: Geom.clamp(p.x, view.x + 8, view.x + view.width - 8),
    y: Geom.clamp(p.y, view.y + 8, view.y + view.height - 8),
  });
  const fmt = (v) => (Number.isFinite(v) ? v.toFixed(3) : "—");

  let state = Core.start();
  let explored = false;

  const fillLayer = board.layer("fill");
  const guideLayer = board.layer("guides");
  const edgeLayer = board.layer("edges");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const fills = [
    board.polygon([state.A, state.D, state.M], "pb-fill", fillLayer),
    board.polygon([state.B, state.C, state.M], "pb-fill", fillLayer),
  ];
  const circle = board.circle(state.center, state.radius, "pb-circle", guideLayer);
  const axis = board.line({ x: state.center.x, y: 0 },
                          { x: state.center.x, y: view.height }, "pb-axis", guideLayer);
  const pq = board.line(state.M, { x: state.M.x + 200, y: state.M.y }, "pb-pq", guideLayer);
  const diagonals = [
    board.line(state.A, state.B, "pb-diagonal", edgeLayer),
    board.line(state.C, state.D, "pb-diagonal", edgeLayer),
  ];
  const sides = [
    board.line(state.A, state.D, "pb-side", edgeLayer),
    board.line(state.B, state.C, "pb-side", edgeLayer),
  ];
  /* The applet marks MX and MY with the same two little strokes. */
  const ticks = Array.from({ length: 4 }, () =>
    board.segment(state.M, state.M, "pb-tick", markLayer));
  const dotM = board.point(state.M, "pb-nexus", 5, markLayer);
  const dotX = board.point(state.M, "pb-tip", 4.5, markLayer);
  const dotY = board.point(state.M, "pb-tip", 4.5, markLayer);
  const dotO = board.point(state.center, "pb-centre", 4, markLayer);
  const labels = [
    board.label(state.A, "A", "pb-label", 9, -9, labelLayer),
    board.label(state.B, "B", "pb-label", 9, 18, labelLayer),
    board.label(state.C, "C", "pb-label", 9, -9, labelLayer),
    board.label(state.D, "D", "pb-label", 9, 18, labelLayer),
    board.label(state.M, "M", "pb-label", -20, -10, labelLayer),
    board.label(state.M, "X", "pb-label", 8, 18, labelLayer),
    board.label(state.M, "Y", "pb-label", -20, 18, labelLayer),
    board.label(state.center, "O", "pb-label", 9, -9, labelLayer),
  ];

  /** The one place that writes the shared status line. "done" is how the
   * player's record learns that this illustration has been explored. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function tickAt(from, to, shape, along) {
    const dx = to.x - from.x, dy = to.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const centre = { x: from.x + dx * along, y: from.y + dy * along };
    const a = { x: centre.x - dx / len * 3, y: centre.y - dy / len * 3 };
    const b = { x: centre.x + dx / len * 3, y: centre.y + dy / len * 3 };
    shape.set(
      { x: a.x + nx * 6, y: a.y + ny * 6 },
      { x: b.x + nx * 6, y: b.y + ny * 6 });
  }

  function render() {
    const claim = Core.plainClaim(state);
    const m = claim.measurements;
    const known = Core.finite(state.M);
    const ends = state.PQ || { p: state.M, q: { x: state.M.x + 200, y: state.M.y } };

    circle.show(state.radius > 0);
    if (state.radius > 0) circle.set(state.center, state.radius);
    axis.show(state.flags.showAxis);
    if (state.flags.showAxis) axis.set(state.center, { x: state.center.x, y: view.height });
    pq.show(Boolean(state.PQ) && known);
    if (known) pq.set(ends.p, ends.q);

    diagonals[0].set(state.A, state.B);
    diagonals[1].set(state.C, state.D);
    sides[0].show(Core.finite(state.X));
    sides[1].show(Core.finite(state.Y));
    if (Core.finite(state.X)) sides[0].set(state.A, state.D);
    if (Core.finite(state.Y)) sides[1].set(state.B, state.C);

    const wingPoints = [[state.A, state.D, state.M], [state.B, state.C, state.M]];
    fills.forEach((shape, i) => {
      shape.show(state.flags.addColor && Core.finite(state.X) && Core.finite(state.Y));
      if (state.flags.addColor) shape.set(wingPoints[i]);
    });

    dotM.show(known);
    dotX.show(Core.finite(state.X));
    dotY.show(Core.finite(state.Y));
    dotO.show(state.flags.showAxis && state.radius > 0);
    if (known) dotM.set(state.M);
    if (Core.finite(state.X)) dotX.set(state.X);
    if (Core.finite(state.Y)) dotY.set(state.Y);
    if (state.radius > 0) dotO.set(state.center);

    const marksOn = state.flags.showStatement && claim.equal;
    ticks.forEach((shape) => shape.show(marksOn));
    if (marksOn) {
      tickAt(state.M, m.X, ticks[0], 0.46);
      tickAt(state.M, m.X, ticks[1], 0.54);
      tickAt(state.M, m.Y, ticks[2], 0.46);
      tickAt(state.M, m.Y, ticks[3], 0.54);
    }

    const shown = [state.A, state.B, state.C, state.D, state.M, m.X, m.Y, state.center];
    const visible = [
      state.flags.showNames, state.flags.showNames, state.flags.showNames, state.flags.showNames,
      state.flags.showNames, state.flags.showNames && Core.finite(m.X),
      state.flags.showNames && Core.finite(m.Y), state.flags.showNames && state.flags.showAxis,
    ];
    labels.forEach((lab, i) => {
      lab.show(visible[i] && Core.finite(shown[i]));
      if (Core.finite(shown[i])) lab.set(shown[i]);
    });

    hA.set(state.A);
    hB.set(state.B);
    hC.set(state.C);
    hD.set(state.D);

    const kind = explored ? "done" : null;
    if (!claim.defined) {
      say("Drag a point around the circle until both wings meet the grey line.", null);
    } else if (claim.equal) {
      say(`MX = MY = ${fmt(claim.mx)}. Both wing tips are the same distance from M.`, kind);
    } else {
      say(`MX = ${fmt(claim.mx)} and MY = ${fmt(claim.my)}. Drag a point to move the wings.`, kind);
    }

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function move(name, p) {
    state = Core.withPoint(state, name, p);
    explored = true;
    render();
  }

  const clampToCircle = (p) => Core.onCircle(state.circle, inside(p));
  const handleOpts = (name, label) => ({
    r: 14, step: 3, shift: 12, layer: handleLayer,
    label: label + ". Drag it, or focus it and use the arrow keys to move it along the circle",
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    clamp: clampToCircle,
    onMove: (p) => move(name, p),
  });
  const hA = board.handle("A", state.A, handleOpts("A", "Point A on the circle"));
  const hB = board.handle("B", state.B, handleOpts("B", "Point B on the circle"));
  const hC = board.handle("C", state.C, handleOpts("C", "Point C on the circle"));
  const hD = board.handle("D", state.D, handleOpts("D", "Point D on the circle"));

  function checkClaim() {
    explored = true;
    render();
  }

  function newFigure() {
    state = Core.reset(state);
    explored = false;
    render();
    hA.node.focus();
  }

  checkBtn.addEventListener("click", checkClaim);
  resetBtn.addEventListener("click", newFigure);
  namesBox.addEventListener("change", () => {
    state = Core.withOption(state, "showNames", namesBox.checked);
    explored = true;
    render();
  });
  axisBox.addEventListener("change", () => {
    state = Core.withOption(state, "showAxis", axisBox.checked);
    explored = true;
    render();
  });
  statementBox.addEventListener("change", () => {
    state = Core.withOption(state, "showStatement", statementBox.checked);
    explored = true;
    render();
  });
  colourBox.addEventListener("change", () => {
    state = Core.withOption(state, "addColor", colourBox.checked);
    explored = true;
    render();
  });
  document.addEventListener("keydown", (e) => {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.key === "c" || e.key === "C") checkClaim();
    if (e.key === "r" || e.key === "R") newFigure();
  });

  board.onTheme(render);
  render();
})();
