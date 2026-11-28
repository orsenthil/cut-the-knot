"use strict";

/*
 * Projective Problem with Circles — drawing and input for the core.
 *
 * The stage is a 500 x 450 SVG board in board units. P is the one draggable
 * point; the circle glider in the applet keeps it on its circle. The DY
 * scrollbar and the four checkboxes come straight from the applet's control
 * panel. Every pressable thing is a real button, slider or focusable SVG
 * handle, and the whole picture is rebuilt from the core after each move.
 */

(function () {
  const Core = ProjectiveProblemWithCirclesCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const dyEl = document.getElementById("dy");
  const toggleEls = {
    showNames: document.getElementById("namesBtn"),
    premise: document.getElementById("premiseBtn"),
    statement: document.getElementById("statementBtn"),
    hint: document.getElementById("hintBtn"),
  };
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start({});
  let lastGeometry = null;

  /* Layers, back to front: circles, joins, arcs, marks, dots, labels, handle. */
  const guideLayer = board.layer("guides");
  const lineLayer = board.layer("lines");
  const arcLayer = board.layer("arcs");
  const markLayer = board.layer("marks");
  const dotLayer = board.layer("dots");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const seed = Core.geometry(state);
  const origin = seed.O;

  const pCircle = board.circle(origin, seed.R, "circle-p", guideLayer);
  const hintCircle = board.circle(origin, seed.R, "circle-hint", guideLayer);
  const apCircle = board.circle(origin, seed.R, "circle-hint ap-circle", guideLayer);
  const baseLine = board.line(seed.baseLine.a, seed.baseLine.b, "base-line", lineLayer);
  const joins = {
    mp: board.segment(seed.M, seed.P, "join", lineLayer),
    np: board.segment(seed.N, seed.P, "join", lineLayer),
    ab: board.segment(seed.A, seed.B, "join strong", lineLayer),
    ac: board.segment(seed.A, seed.C, "join strong", lineLayer),
    am: board.segment(seed.A, seed.M, "join thin", lineLayer),
    an: board.segment(seed.A, seed.N, "join thin", lineLayer),
    mbA: board.segment(seed.Mb, seed.A, "join thin", lineLayer),
    mcA: board.segment(seed.Mc, seed.A, "join thin", lineLayer),
    bP: board.segment(seed.B, seed.P, "join thin", lineLayer),
    cP: board.segment(seed.C, seed.P, "join thin", lineLayer),
    pA: board.segment(seed.P, seed.A, "join bisector", lineLayer),
  };
  const arcs = [
    board.arc(seed.arcs[0].c, seed.arcs[0].r, 0, 1, "big-arc", arcLayer),
    board.arc(seed.arcs[1].c, seed.arcs[1].r, 0, 1, "big-arc", arcLayer),
  ];
  const rights = {
    P: board.rightAngle(seed.P, seed.M, seed.N, 13, "right-mark", markLayer),
    A: board.rightAngle(seed.A, seed.B, seed.C, 13, "right-mark", markLayer),
  };
  const angleMarks = {
    P: board.angleArc(seed.P, seed.M, seed.N, 22, "angle-mark", markLayer),
    A: board.angleArc(seed.A, seed.M, seed.N, 30, "angle-mark statement-mark", markLayer),
    B: board.angleArc(seed.B, seed.C, seed.A, 20, "angle-mark", markLayer),
    C: board.angleArc(seed.C, seed.A, seed.B, 20, "angle-mark", markLayer),
  };
  const ticks = [];
  for (let i = 0; i < 6; i++) ticks.push(board.segment(seed.M, seed.N, "tick", markLayer));

  const dots = {};
  for (const name of ["A", "B", "C", "M", "N", "P", "Q", "Mb", "Mc"]) {
    dots[name] = board.point(seed[name] || origin, "dot dot-" + name,
      name === "P" ? 6 : 4.5, dotLayer);
  }
  const labels = {};
  for (const name of ["A", "B", "C", "M", "N", "P"]) {
    labels[name] = board.label(seed[name] || origin, name, "point-label", -5, -9, labelLayer);
  }
  labels.Q = board.label(seed.O, "Q", "point-label special-label", -5, -9, labelLayer);
  labels.Mb = board.label(seed.Mb, "B'", "point-label special-label", -10, -9, labelLayer);
  labels.Mc = board.label(seed.Mc, "C'", "point-label special-label", -10, -9, labelLayer);

  const pHandle = board.handle("P", seed.P, {
    r: 9, step: 2, shift: 10, layer: handleLayer,
    cls: "geom-handle p-handle",
    label: "Point P on the circle. Drag it, or focus it and use the arrow keys (Shift for bigger steps).",
    onMove: (p) => {
      const next = Core.moveP(state, p);
      if (next) { state = next; render(); }
    },
  });

  /** Shared status line; its classes are also how the record sees the end. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /** A short perpendicular tick across a segment, for equal-length marks. */
  function tick(at, from, to, shape, size) {
    const dx = to.x - from.x, dy = to.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * size, ny = (dx / len) * size;
    shape.set({ x: at.x - nx, y: at.y - ny }, { x: at.x + nx, y: at.y + ny });
    shape.show(true);
  }

  function showArc(shape, arc) {
    if (!arc || !Core.finite(arc.c)) { shape.show(false); return; }
    const a0 = Math.atan2(arc.from.y - arc.c.y, arc.from.x - arc.c.x);
    const a1 = Math.atan2(arc.to.y - arc.c.y, arc.to.x - arc.c.x);
    let sweep = a1 - a0;
    while (sweep > Math.PI) sweep -= 2 * Math.PI;
    while (sweep < -Math.PI) sweep += 2 * Math.PI;
    shape.set(arc.c, arc.r, a0, a0 + sweep);
    shape.show(true);
  }

  function render() {
    const g = Core.geometry(state);
    if (g) lastGeometry = g;
    const d = g || lastGeometry;

    // The slider and checkboxes always mirror the saved state (also after Reset).
    dyEl.value = String(state.dy);
    for (const key of Core.OPTIONS) {
      toggleEls[key].setAttribute("aria-pressed", state[key] ? "true" : "false");
    }

    if (!g) {
      pCircle.show(false);
      hintCircle.show(false);
      apCircle.show(false);
      baseLine.show(false);
      for (const key in joins) joins[key].show(false);
      for (const a of arcs) a.show(false);
      for (const key in rights) rights[key].show(false);
      for (const key in angleMarks) angleMarks[key].show(false);
      for (const t of ticks) t.show(false);
      for (const key in dots) dots[key].show(false);
      for (const key in labels) labels[key].show(false);
      pHandle.set(Core.base(state.dy, state.angle).P);
      say(Core.describe(state), Core.result(state));
      if (window.Track) window.Track.state({ dy: state.dy, angle: state.angle, degenerate: true });
      return;
    }

    pCircle.set(g.O, g.R);
    pCircle.show(!state.premise);
    hintCircle.set(g.circumcircle.c, g.circumcircle.r);
    hintCircle.show(state.hint);
    apCircle.set(g.circleAP.c, g.circleAP.r);
    apCircle.show(state.hint);
    baseLine.set(d.baseLine.a, d.baseLine.b);

    joins.mp.set(g.M, g.P);
    joins.np.set(g.N, g.P);
    joins.ab.set(g.A, g.B);
    joins.ac.set(g.A, g.C);
    joins.am.set(g.A, g.M);
    joins.an.set(g.A, g.N);
    joins.am.show(!state.hint);
    joins.an.show(!state.hint);
    joins.mbA.set(g.Mb, g.A);
    joins.mcA.set(g.Mc, g.A);
    joins.bP.set(g.B, g.P);
    joins.cP.set(g.C, g.P);
    joins.mbA.show(!!state.hint);
    joins.mcA.show(!!state.hint);
    joins.bP.show(!!state.hint);
    joins.cP.show(!!state.hint);
    joins.pA.set(g.P, g.A);
    joins.pA.show(!!state.hint);

    showArc(arcs[0], g.arcs[0]);
    showArc(arcs[1], g.arcs[1]);

    rights.P.set(g.P, g.M, g.N, 13);
    rights.A.set(g.A, g.B, g.C, 13);
    rights.P.show(!!state.premise);
    rights.A.show(!!state.premise);
    angleMarks.P.set(g.P, g.M, g.N, 22);
    angleMarks.A.set(g.A, g.M, g.N, 30);
    angleMarks.B.set(g.B, g.C, g.A, 20);
    angleMarks.C.set(g.C, g.A, g.B, 20);
    angleMarks.P.show(!!state.statement || !!state.premise);
    angleMarks.A.show(!!state.statement);
    angleMarks.B.show(!!state.premise);
    angleMarks.C.show(!!state.premise);

    // The premise gives MP = MB, NP = NC and AB = AC; show one tick per pair.
    tick(Core.midpoint(g.M, g.P), g.M, g.P, ticks[0], 4);
    tick(Core.midpoint(g.M, g.B), g.M, g.B, ticks[1], 4);
    tick(Core.midpoint(g.N, g.P), g.N, g.P, ticks[2], 4);
    tick(Core.midpoint(g.N, g.C), g.N, g.C, ticks[3], 4);
    tick(Core.midpoint(g.A, g.B), g.A, g.B, ticks[4], 4);
    tick(Core.midpoint(g.A, g.C), g.A, g.C, ticks[5], 4);
    for (const t of ticks) t.show(!!state.premise);

    for (const name of ["A", "B", "C", "M", "N", "P"]) dots[name].set(g[name]);
    dots.Q.set(g.Q);
    dots.Mb.set(g.Mb);
    dots.Mc.set(g.Mc);
    for (const name of ["Q", "Mb", "Mc"]) dots[name].show(!!state.hint);
    pHandle.set(g.P);

    for (const name of ["A", "B", "C", "M", "N", "P"]) {
      labels[name].set(g[name]);
      labels[name].show(!!state.showNames);
    }
    labels.Q.set(g.Q);
    labels.Mb.set(g.Mb);
    labels.Mc.set(g.Mc);
    for (const name of ["Q", "Mb", "Mc"]) {
      labels[name].show(!!state.hint && !!state.showNames);
    }

    say(Core.describe(state), Core.result(state));

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        dy: state.dy, angle: state.angle, options: {
          showNames: state.showNames, premise: state.premise,
          statement: state.statement, hint: state.hint,
        },
        points: {
          O: g.O, M: g.M, N: g.N, P: g.P, B: g.B, C: g.C, A: g.A, Q: g.Q,
          Mb: g.Mb, Mc: g.Mc,
        },
        circles: {
          p: { c: g.O, r: g.R }, abc: g.bigCircle,
          amn: g.circumcircle, ap: g.circleAP,
        },
        angles: { MPN: g.mpn, MAN: g.man, half: g.half },
      });
    }
  }

  dyEl.addEventListener("input", () => {
    const next = Core.setDy(state, Number(dyEl.value));
    if (next) { state = next; render(); }
  });
  for (const key of Core.OPTIONS) {
    toggleEls[key].addEventListener("click", () => {
      const next = Core.toggle(state, key);
      if (next) { state = next; render(); }
    });
  }
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    render();
  });

  board.onTheme(render);
  render();
})();
