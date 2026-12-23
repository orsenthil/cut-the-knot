"use strict";

/*
 * The page for Projected Poly: drawing and input only. All of the geometry is
 * in projected-poly-core.js. The SVG has the applet's 500 by 500 board: one
 * circle, N radii OA_i, N slants through P, their N feet M_i and the polygon
 * they form. When N is 2 the applet also draws the circle through P, M1, O and
 * M2 and names the four points. P and every A_i are focusable handles; arrows
 * (Shift for bigger steps) and pointer dragging slide them along the circle.
 * The two controls keep the applet's ranges. There is no win or loss: the
 * picture is marked done once it has been explored.
 */

(function () {
  const Core = ProjectedPolyCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");
  const MAX_N = Core.N.max;

  const layers = {
    guides: board.layer("guides"),
    polygon: board.layer("polygon"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start({});
  let handles = {};

  /** Shows a line under the board; only these classes end the play. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const circle = board.circle(Core.circle(state), Core.circle(state).r, "main-circle", layers.guides);
  const auxCircle = board.circle(Core.circle(state), 1, "aux-circle", layers.guides);
  const poly = board.polygon([], "projected", layers.polygon);
  const centreDot = board.point(Core.circle(state), "centre-dot", 3.2, layers.labels);
  const radii = [], slants = [], footDots = [], arcs = [];
  for (let i = 0; i < MAX_N; i++) {
    radii.push(board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "radius", layers.guides));
    slants.push(board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "slant", layers.guides));
    footDots.push(board.point({ x: 0, y: 0 }, "foot-dot", 2.6, layers.labels));
    arcs.push(board.angleArc({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, 20, "incline-arc", layers.guides));
  }
  const labels = {
    p: board.label(state.p, "P", "pt-label", -13, -9, layers.labels),
    o: board.label(Core.circle(state), "O", "pt-label", 7, 18, layers.labels),
    m0: board.label({ x: 0, y: 0 }, "M1", "pt-label", 7, -8, layers.labels),
    m1: board.label({ x: 0, y: 0 }, "M2", "pt-label", 7, -8, layers.labels),
  };

  /** The draggable dots are rebuilt only when the number of A_i changes. */
  function buildHandles() {
    board.clear(layers.handles);
    handles = {};
    const clamp = (q) => Core.projectToCircle(q, Core.circle(state)) || state.p;
    const claim = (name, label, point) => {
      handles[name] = board.handle(name, point, {
        r: 9,
        step: 3,
        shift: 5,
        cls: "geom-handle " + (name === "p" ? "p-handle" : "a-handle"),
        layer: layers.handles,
        label,
        clamp,
        describe: (p) => "at " + Math.round(p.x) + ", " + Math.round(p.y) + " on the circle.",
        onMove: (at, which) => apply({ type: "handle", name: which, point: at },
          `You moved ${which === "p" ? "P" : "A" + (Number(which.slice(1)) + 1)}.`),
      });
    };
    claim("p", "P on the circle. Drag it, or focus it and use the arrow keys to slide it round", state.p);
    state.a.forEach((a, i) => claim("a" + i,
      "A" + (i + 1) + " on the circle. Drag it, or focus it and use the arrow keys to slide it round", a));
  }

  function draw() {
    const g = Core.compute(state);
    circle.set(g.circle, g.circle.r);
    centreDot.set(g.circle);
    poly.set(g.feet.filter(Core.finite));
    g.radii.forEach((seg, i) => {
      radii[i].set(seg.from, seg.to);
      radii[i].show(true);
    });
    radii.slice(g.radii.length).forEach((r) => r.show(false));
    g.slants.forEach((seg, i) => {
      slants[i].set(seg.from, seg.to);
      slants[i].show(true);
    });
    slants.slice(g.slants.length).forEach((s) => s.show(false));
    g.feet.forEach((m, i) => {
      footDots[i].set(m);
      footDots[i].show(Core.finite(m));
      arcs[i].set(m, g.a[i], g.p, 19);
      arcs[i].show(state.showAngles && Core.finite(m));
    });
    footDots.slice(g.feet.length).forEach((f) => f.show(false));
    arcs.slice(g.feet.length).forEach((a) => a.show(false));
    Object.values(handles).forEach((h, i) => h.set(i === 0 ? state.p : state.a[i - 1]));

    labels.p.set(state.p);
    labels.o.set(g.circle);
    labels.m0.set(g.feet[0]);
    labels.m1.set(g.feet[1]);
    labels.m0.show(state.n === 2 && Core.finite(g.feet[0]));
    labels.m1.show(state.n === 2 && Core.finite(g.feet[1]));
    if (g.aux && Number.isFinite(g.aux.r)) {
      auxCircle.set({ x: g.aux.x, y: g.aux.y }, g.aux.r);
      auxCircle.show(state.n === 2);
    } else auxCircle.show(false);
    poly.node.classList.toggle("angles-on", state.showAngles);
  }

  function statusText(note) {
    const g = Core.compute(state);
    const shape = `The ${state.n} projected points form a polygon whose side lengths do not change when P moves.`;
    const marks = state.showAngles ? " Angle marks are on." : " Angle marks are off.";
    const detail = state.n === 2 && g.aux
      ? " Two points give a circle through P, M1, O and M2."
      : "";
    return (note ? note + " " : "") + shape + detail + marks;
  }

  function syncControls() {
    const angle = document.getElementById("opt-angle");
    const n = document.getElementById("opt-n");
    const flag = document.getElementById("opt-showAngles");
    angle.value = String(state.angle);
    n.value = String(state.n);
    flag.checked = state.showAngles;
    document.getElementById("val-angle").textContent = state.angle + "°";
    document.getElementById("val-n").textContent = String(state.n);
  }

  /** Redraw, speak what is on screen, save the position for the record. */
  function render(note) {
    draw();
    syncControls();
    say(statusText(note), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That move was outside the applet's range.");
      return false;
    }
    const needHandles = next.n !== state.n;
    state = next;
    if (needHandles) buildHandles();
    render(note);
    return true;
  }

  document.getElementById("opt-angle").addEventListener("input", (e) => {
    apply({ type: "option", name: "angle", value: Number(e.target.value) },
      `Inclination set to ${e.target.value} degrees.`);
  });
  document.getElementById("opt-n").addEventListener("input", (e) => {
    apply({ type: "option", name: "n", value: Number(e.target.value) },
      `Now ${e.target.value} points on the circle; the applet chose fresh positions for them.`);
  });
  document.getElementById("opt-showAngles").addEventListener("change", (e) => {
    apply({ type: "option", name: "showAngles", value: e.target.checked },
      e.target.checked ? "Angle marks switched on." : "Angle marks switched off.");
  });
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Fresh points placed on the circle."));

  board.onTheme(() => draw());
  buildHandles();
  render();
})();
