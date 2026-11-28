"use strict";

/*
 * The web page for PowerAndAltitudes: drawing and input only. The construction
 * lives in power-and-altitudes-core.js. C and D are focusable handles glued to
 * the circle; every line, point, right-angle mark and crossbar is redrawn from
 * the core's plain-data answer on each move. Dragging the points until E is
 * halfway between G and H is the exploration target; there is no win or loss.
 */

(function () {
  const Core = PowerAndAltitudesCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board(document.getElementById("board"));

  const layers = {
    arc: board.layer("arc"),
    base: board.layer("base"),
    dashed: board.layer("dashed"),
    marks: board.layer("marks"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function fmt(n) { return n.toFixed(1); }

  /* --------------------------------------------------- elements, created once */

  const semicircle = board.arc(state.A, 1, Math.PI, 2 * Math.PI, "semicircle", layers.arc);
  const diameter = board.segment(state.A, state.B, "diameter", layers.base);
  const chords = [0, 1, 2, 3].map(() => board.segment(state.A, state.B, "quad-side", layers.base));
  const efLine = board.line(state.A, state.B, "ef-line", layers.dashed);
  const rightMarks = [0, 1].map(() =>
    board.rightAngle(state.C, state.A, state.B, 13, "right-mark", layers.marks));
  const ticks = Array.from({ length: 8 }, () => board.segment(state.A, state.B, "equal-mark", layers.marks));

  const dotNames = ["E", "F", "G", "H"];
  const dots = {};
  for (const name of dotNames) dots[name] = board.point(state.A, "aux-dot", 5, layers.dots);
  const dotG = board.point(state.A, "goal-dot", 6, layers.dots);

  const labelOffsets = {
    A: [-13, -9], B: [7, -9], C: [-6, -13], D: [-6, -13],
    E: [7, -8], F: [7, -8], G: [7, -8], H: [7, -8],
  };
  const labels = {};
  for (const name of Core.POINTS) {
    labels[name] = board.label(state.A, name, "point-label",
      labelOffsets[name][0], labelOffsets[name][1], layers.labels);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 11, step: 3, shift: 5,
      layer: layers.handles,
      label: "Point " + name + ". Drag it along the arc, or focus it and use the arrow keys; Shift moves further.",
      describe: (q) => "at board position " + Math.round(q.x) + ", " + Math.round(q.y) + ".",
      clamp: (q) => Core.onCircle(q, Core.circleOf(state)),
      onMove: (q, which) => apply({ type: "point", name: which, point: q }),
    });
  }

  /** Two little crossbars at the same fraction of a segment. */
  function tickPair(index, a, b, show, at) {
    if (!show || !Core.finite(a) || !Core.finite(b)) {
      ticks[index].show(false);
      ticks[index + 1].show(false);
      return;
    }
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) {
      ticks[index].show(false);
      ticks[index + 1].show(false);
      return;
    }
    const nx = (-dy / len) * 5, ny = (dx / len) * 5;
    for (let k = 0; k < 2; k++) {
      const t = at + k * 0.12;
      const x = a.x + dx * t, y = a.y + dy * t;
      ticks[index + k].set({ x: x - nx, y: y - ny }, { x: x + nx, y: y + ny }).show(true);
    }
  }

  function draw(g) {
    const c = g.circle;
    semicircle.set(c, c.r, Math.PI, 2 * Math.PI).show(true);
    diameter.set(state.A, state.B).show(true);
    const sides = [[state.A, state.C], [state.B, state.D], [state.A, state.D], [state.B, state.C]];
    for (let i = 0; i < 4; i++) chords[i].set(sides[i][0], sides[i][1]).show(true);
    efLine.set(g.E || state.A, g.F || state.B).show(g.ok);

    rightMarks[0].show(state.hint && g.ok);
    if (rightMarks[0].node.style.display !== "none") rightMarks[0].set(state.C, state.A, state.B, 13);
    rightMarks[1].show(state.hint && g.ok);
    if (rightMarks[1].node.style.display !== "none") rightMarks[1].set(state.D, state.A, state.B, 13);

    // The statement is FG = GH; the premise is GE = EH.
    tickPair(0, g.F, g.G, state.statement && g.found, 0.44);
    tickPair(2, g.G, g.H, state.statement && g.found, 0.44);
    tickPair(4, g.G, g.E, state.premise && g.found, 0.44);
    tickPair(6, g.E, g.H, state.premise && g.found, 0.44);

    for (const name of ["E", "F", "H"]) {
      dots[name].show(g.ok && Core.finite(g[name]));
      if (dots[name].node.style.display !== "none") dots[name].set(g[name]);
    }
    dotG.show(g.ok && Core.finite(g.G));
    if (dotG.node.style.display !== "none") dotG.set(g.G);

    for (const name of Core.POINTS) {
      const q = Core.finite(g[name]) ? g[name] : state[name];
      labels[name].set(q).show(state.names && (Core.finite(g[name]) || name === "C" || name === "D"));
    }
    for (const name of Core.HANDLES) handles[name].set(state[name]);
  }

  function statusText(g) {
    if (!g.ok) return "The crossings are too close together now. Drag C or D farther along the arc.";
    const d = g.lengths;
    let text = g.found
      ? "Midpoint found! E is halfway from G to H, and G is halfway from F to H. "
      : "E is " + fmt(d.GE) + " from G and " + fmt(d.EH) + " from H. ";
    text += "GH² is " + fmt(g.gh2) + " and EH·FH is " + fmt(g.ehfh) + ", the same number every time.";
    if (state.names) text += " Names A to H are shown.";
    if (state.hint) text += " Hint: AB is a diameter, so the angles at C and D are right angles.";
    if (state.statement) text += g.found ? " The double crossbars mark FG and GH." : " The statement crossbars appear once a midpoint is found.";
    if (state.premise) text += g.found ? " The single crossbars mark GE and EH." : " The premise crossbars appear once a midpoint is found.";
    return text;
  }

  /** Redraw, speak the picture and save the plain-data position for the tutor. */
  function render() {
    const g = Core.compute(state);
    draw(g);
    say(statusText(g), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m) {
    const next = Core.move(state, m);
    if (!next) {
      say("That move could not be drawn. Try another spot on the arc.", Core.result(state));
      return false;
    }
    state = next;
    render();
    return true;
  }

  for (const key of Core.OPTIONS) {
    document.getElementById(key).addEventListener("change", (e) =>
      apply({ type: "option", key: key, value: e.target.checked }));
  }
  document.getElementById("resetBtn").addEventListener("click", () => {
    apply({ type: "reset" });
    say("New picture: C and D are back where they started. The switches are kept.", Core.result(state));
  });

  // The SVG classes use the site's colour tokens, so a theme flip needs no new
  // colours; compute() is called again so the score line stays in step.
  board.onTheme(() => render());
  render();
})();
