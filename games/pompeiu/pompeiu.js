"use strict";

/*
 * The page for Pompeiu: drawing and input only; the geometry is in
 * pompeiu-core.js. A, B, C and the free point P are four focusable handles.
 * Every redraw rotates A and P by 60 degrees about B to draw A' and P', then
 * shows Pompeiu's triangle APP' and the fixed orange circumcircle. The three
 * checkboxes copy the applet's "names", "hint 1" and "hint 2" boxes; the new
 * picture button restores the opening positions without changing them.
 */

(function () {
  const Core = PompeiuCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    circle: board.layer("circle"),
    triangle: board.layer("triangle"),
    aux: board.layer("aux"),
    pompeiu: board.layer("pompeiu"),
    hints: board.layer("hints"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line and the "done" marker, in one place (assets/progress.js). */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const circle = board.circle(state.circle.center, state.circle.radius, "circumcircle", layers.circle);
  const styleOf = {
    tri: ["tri-edge", layers.triangle],
    spoke: ["spoke-edge", layers.aux],
    aux: ["aux-edge", layers.aux],
    pompeiu: ["pompeiu-edge", layers.pompeiu],
  };
  const segs = Core.segments(state).map(([cls]) => {
    const [css, layer] = styleOf[cls];
    return board.segment(state.A, state.B, css, layer);
  });
  const imageDots = [0, 1].map(() => board.point(state.A, "image-dot", 6, layers.pompeiu));
  const hintArcs = Array.from({ length: 8 }, () =>
    board.angleArc(state.A, state.B, state.C, 15, "hint-arc", layers.hints));
  const marks = Array.from({ length: 5 }, () =>
    board.label(state.A, "1", "mark-label", 3, -6, layers.hints));

  const offsets = { A: [-15, -9], B: [-16, 21], C: [-15, -9], P: [7, -10], "A'": [6, 17], "P'": [6, -9] };
  const pointLabels = {};
  for (const name of ["A", "B", "C", "P", "A'", "P'"]) {
    const [dx, dy] = offsets[name];
    pointLabels[name] = board.label(state.A, name, "point-label", dx, dy, layers.labels);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 11,
      step: 3,
      shift: 5,
      cls: "geom-handle " + (name === "P" ? "free-handle" : "corner-handle"),
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys to move it.",
      describe: (p) => "At board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => Core.clampPoint(q),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  function visible(p) {
    return Core.finite(p) && p.x >= 0 && p.x <= Core.WIDTH && p.y >= 0 && p.y <= Core.HEIGHT;
  }

  function draw() {
    const g = Core.compute(state);
    circle.set(state.circle.center, state.circle.radius)
      .show(g.circleOk && state.circle.radius < 5000);
    Core.segments(state).forEach(([, a, b], i) => segs[i].set(a, b));
    imageDots[0].set(g.Ap).show(visible(g.Ap));
    imageDots[1].set(g.Pp).show(visible(g.Pp));

    const arcs = Core.hintAngles(state, g);
    hintArcs.forEach((arc, i) => {
      const [v, p, q] = arcs[i];
      arc.set(v, p, q, 15).show(state.hint1 && visible(v));
    });
    Core.hintMarks(state, g).forEach((m, i) => {
      const at = { x: (m.a.x + m.b.x) / 2, y: (m.a.y + m.b.y) / 2 };
      marks[i].set(at, String(m.id)).show(state.hint2 && visible(at));
    });

    for (const name of ["A", "B", "C", "P"]) {
      handles[name].set(state[name]);
      pointLabels[name].set(state[name]).show(state.names);
    }
    pointLabels["A'"].set(g.Ap).show(state.names && visible(g.Ap));
    pointLabels["P'"].set(g.Pp).show(state.names && visible(g.Pp));
  }

  function statusText() {
    const g = Core.compute(state);
    if (!g.circleOk) {
      return "A, B and C line up, so there is no circumcircle to compare with. Move a corner aside.";
    }
    const len = (n) => Math.round(g.lengths[n]);
    const sizes = "AP " + len("AP") + ", BP " + len("BP") + ", CP " + len("CP") + ".";
    if (g.onCircle) {
      return "P is on the circumcircle: the longest of AP, BP and CP is the sum of the other two (van Schooten). " + sizes;
    }
    return "P is off the circle: AP, BP and CP are the sides of Pompeiu's triangle APP' (PP' = BP and AP' = CP). " + sizes;
  }

  function updateButtons() {
    for (const name of ["names", "hint1", "hint2"]) {
      const btn = document.getElementById(name + "Btn");
      if (btn) btn.setAttribute("aria-pressed", String(state[name]));
    }
  }

  /** Redraw, speak the picture and save the position for the record. */
  function render(note) {
    draw();
    updateButtons();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) return false;
    state = next;
    render(note);
    return true;
  }

  for (const name of ["names", "hint1", "hint2"]) {
    document.getElementById(name + "Btn").addEventListener("click", () =>
      apply({ type: "toggle", name }, null));
  }
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "A fresh picture: A, B, C and P are back at the start; the three boxes stay as you set them."));

  // Classes read the site's tokens; redrawing keeps positions and focus in sync.
  board.onTheme(() => draw());
  render();
})();
