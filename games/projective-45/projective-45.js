"use strict";

/*
 * The page for Projective 45: drawing and input only; the geometry is in
 * projective-45-core.js. One focusable handle P rides on the circle whose
 * diameter is MN. The triangle, the two inner segments, the equal-length
 * marks, the angle marks and the hint's rotated triangle are all redrawn from
 * the saved position, so a keyboard nudge, a pointer drag and a fresh picture
 * go through exactly the same path. There is no win or loss: the picture
 * counts as explored after the first change.
 */

(function () {
  const Core = Projective45Core;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    guides: board.layer("guides"),
    triangle: board.layer("triangle"),
    marks: board.layer("marks"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();
  let note = "";
  // The applet keeps the grab offset between pointer and point while dragging.
  let defect = { x: 0, y: 0 };

  /** Status line and the "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const base = board.line({ x: 0, y: Core.CENTER.y }, { x: Core.WIDTH, y: Core.CENTER.y },
    "base-line", layers.guides);
  const circle = board.circle(Core.CENTER, Core.RADIUS, "diameter-circle", layers.guides);

  const sides = [
    board.segment(state.A, state.B, "side-line", layers.triangle),
    board.segment(state.A, state.C, "side-line", layers.triangle),
    board.segment(state.M, state.P, "inner-line", layers.triangle),
    board.segment(state.N, state.P, "inner-line", layers.triangle),
    board.segment(state.A, state.M, "inner-line dashed", layers.triangle),
    board.segment(state.A, state.N, "inner-line dashed", layers.triangle),
  ];
  const hintLines = [
    board.segment(state.Cp, state.C, "hint-line dashed", layers.triangle),
    board.segment(state.A, state.Mp, "hint-line dashed", layers.triangle),
    board.segment(state.A, state.Cp, "hint-line dashed", layers.triangle),
  ];
  const rightA = board.rightAngle(state.A, state.B, state.C, 13, "right-mark", layers.marks);
  const baseAngles = [
    board.angleArc(state.B, state.A, state.C, 18, "angle-mark", layers.marks),
    board.angleArc(state.C, state.A, state.B, 18, "angle-mark", layers.marks),
  ];
  const targetAngle = board.angleArc(state.A, state.M, state.N, 27,
    "target-angle", layers.marks);
  const hintRight = board.rightAngle(state.A, state.M, state.Mp, 18,
    "hint-right", layers.marks);

  // Equal-length marks: two on MP and MB, one on NP and NC, three on AB and AC.
  const tickSpec = [
    ["P", "M", 2], ["M", "B", 2],
    ["P", "N", 1], ["N", "C", 1],
    ["A", "B", 3], ["A", "C", 3],
  ];
  const ticks = [];
  for (const [a, b, count] of tickSpec) {
    for (let i = 0; i < count; i++) {
      ticks.push({ a, b, k: i, node: board.el("path", null, "tick-mark", layers.marks) });
    }
  }

  const dots = {};
  for (const name of ["A", "B", "C", "M", "N", "Cp", "Mp"]) {
    dots[name] = board.point(state[name] || Core.CENTER, "fixed-dot", 4.5, layers.dots);
  }
  const labelOffsets = {
    A: [-5, -12], B: [-16, -10], C: [7, -10], M: [-6, 19], N: [-6, 19],
    P: [10, -11], Cp: [9, -8], Mp: [9, 16],
  };
  const labels = {};
  for (const name of Object.keys(labelOffsets)) {
    const [dx, dy] = labelOffsets[name];
    labels[name] = board.label(state[name] || Core.CENTER,
      name === "Cp" ? "C'" : name === "Mp" ? "M'" : name,
      "point-label", dx, dy, layers.labels);
  }

  const handle = board.handle("P", state.P, {
    r: 13,
    step: 3,
    shift: 5,
    layer: layers.handles,
    label: "Point P on the circle. Drag it around the circle, or focus it and use the arrow keys; Shift makes bigger steps.",
    describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
    onMove: (p) => apply({ type: "point", name: "P", point: p, offset: defect }),
  });

  // Geom's own pointer listener is registered first, so the handle is active
  // by the time this one runs. Pointer drags keep the original grab offset;
  // arrow-key moves start fresh from the point itself.
  board.root.addEventListener("pointerdown", (e) => {
    if (e.target !== handle.node) return;
    const q = board.toLocal(e.clientX, e.clientY);
    defect = { x: state.P.x - q.x, y: state.P.y - q.y };
  });
  const clearDefect = () => { defect = { x: 0, y: 0 }; };
  board.root.addEventListener("pointerup", clearDefect);
  board.root.addEventListener("pointercancel", clearDefect);
  handle.node.addEventListener("keydown", clearDefect);

  const visible = (p) => Core.finite(p) &&
    p.x > -20 && p.x < Core.WIDTH + 20 && p.y > -20 && p.y < Core.HEIGHT + 20;

  function tickPath(p, q, k) {
    if (!visible(p) || !visible(q)) return "";
    const t = 0.48 + k * 0.055;
    const x = p.x + (q.x - p.x) * t, y = p.y + (q.y - p.y) * t;
    const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    const nx = (-(q.y - p.y) / len) * 4, ny = ((q.x - p.x) / len) * 4;
    return `M ${x - nx} ${y - ny} L ${x + nx} ${y + ny}`;
  }

  function draw() {
    const g = Core.compute(state);
    const m = Core.measures(g);
    const good = visible(g.A);
    base.set({ x: 0, y: g.M.y }, { x: Core.WIDTH, y: g.M.y });
    circle.set(g.center, g.radius);

    sides.forEach((shape, i) => shape.show(good));
    sides[0].set(g.A, g.B);
    sides[1].set(g.A, g.C);
    sides[2].set(g.M, g.P);
    sides[3].set(g.N, g.P);
    sides[4].set(g.A, g.M);
    sides[5].set(g.A, g.N);

    const showHint = !!state.hint && good;
    hintLines[0].set(g.Cp, g.C).show(showHint);
    hintLines[1].set(g.A, g.Mp).show(showHint);
    hintLines[2].set(g.A, g.Cp).show(showHint);
    hintRight.set(g.A, g.M, g.Mp, 18).show(showHint && Number.isFinite(m.angleMAMp));

    rightA.set(g.A, g.B, g.C, 13).show(good && state.premise);
    baseAngles[0].set(g.B, g.A, g.C, 18).show(good && state.premise);
    baseAngles[1].set(g.C, g.A, g.B, 18).show(good && state.premise);
    targetAngle.set(g.A, g.M, g.N, 27).show(good && state.statement);

    const end = { A: g.A, B: g.B, C: g.C, M: g.M, N: g.N };
    ticks.forEach((tick) => {
      const p = tick.a === "P" ? g.P : end[tick.a];
      const q = tick.b === "P" ? g.P : end[tick.b];
      tick.node.setAttribute("d", tickPath(p, q, tick.k));
      tick.node.style.display = state.premise && good ? "" : "none";
    });

    const spots = { A: g.A, B: g.B, C: g.C, M: g.M, N: g.N,
      Cp: g.Cp, Mp: g.Mp, P: g.P };
    for (const name of Object.keys(dots)) {
      const on = name === "Cp" || name === "Mp" ? showHint : visible(spots[name]);
      dots[name].set(spots[name]).show(on);
    }
    for (const name of Object.keys(labels)) {
      const on = state.names && (name === "Cp" || name === "Mp" ? showHint : visible(spots[name]));
      labels[name].set(spots[name]).show(on);
    }
    handle.set(g.P);
  }

  function statusText() {
    const m = Core.measures(Core.compute(state));
    const where = "P is at " + Math.round(state.P.x) + ", " + Math.round(state.P.y) + ".";
    if (!Number.isFinite(m.angleMAN)) {
      return (note ? note + " " : "") + where +
        " P is sitting on M or N; move it away to build the triangle again.";
    }
    return (note ? note + " " : "") + where +
      " Angle MAN is still " + deg(m.angleMAN) + "°.";
  }

  const deg = (r) => (Number.isFinite(r) ? ((r * 180) / Math.PI).toFixed(1) : "?");

  /** Redraw, speak what happened, and save the position for the record. */
  function render(message) {
    if (message !== undefined) note = message;
    draw();
    for (const name of Core.OPTIONS) {
      document.getElementById(name + "Chk").checked = state[name];
    }
    say(statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, message) {
    const next = Core.move(state, m);
    if (!next) {
      render("That spot makes P fall on the circle centre; keep dragging on the circle.");
      return false;
    }
    state = next;
    render(message);
    return true;
  }

  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "A fresh picture with a new spot for P."));
  for (const name of Core.OPTIONS) {
    document.getElementById(name + "Chk").addEventListener("change", (e) =>
      apply({ type: "option", name, value: e.target.checked },
        (e.target.checked ? "Shown: " : "Hidden: ") + name + "."));
  }

  board.onTheme(() => draw());
  render("");
})();
