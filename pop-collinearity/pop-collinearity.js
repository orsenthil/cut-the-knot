"use strict";

/*
 * The drawing and input for PoPCollinearity. The construction itself lives in
 * pop-collinearity-core.js: six handles A, B, C, D, E and P; F and G are the
 * crossings of BP and CP with DE; the two grey circles meet again at Q and
 * cut AB and AC again at M and N. This file just draws that state and takes
 * pointer, touch and keyboard input through Geom.
 *
 * The four buttons are the applet's four "Show" checkboxes, with the same
 * defaults (names on, the rest off). Nothing can be won or lost: the first
 * change marks the picture explored, which the shared record reads as done.
 */

(function () {
  const Core = PoPCollinearityCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    guides: board.layer("guides"),
    circles: board.layer("circles"),
    axis: board.layer("axis"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();
  let shown = Core.compute(state); // the applet keeps its last drawn picture

  /** Status line and the record's result marker, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const sideAB = board.segment(state.A, state.B, "side side-ab", layers.guides);
  const sideAC = board.segment(state.A, state.C, "side side-ac", layers.guides);
  const sideBC = board.segment(state.B, state.C, "premise-line", layers.guides);
  const deLine = board.line(state.D, state.E, "premise-line", layers.guides);
  const deSegment = board.segment(state.D, state.E, "de-segment", layers.guides);
  const secantB = board.segment(state.B, state.P, "secant", layers.guides);
  const secantC = board.segment(state.C, state.P, "secant", layers.guides);
  const circlePDG = board.circle(state.A, 1, "aux-circle circle-one", layers.circles);
  const circlePFE = board.circle(state.A, 1, "aux-circle circle-two", layers.circles);
  const hintCircle = board.circle(state.A, 1, "hint-circle", layers.circles);
  const apq = board.line(state.A, state.P, "apq-line", layers.axis);

  const dots = {};
  for (const name of ["F", "G", "Q", "M", "N"]) {
    dots[name] = board.point(state.A, "built-dot dot-" + name, name === "Q" ? 6 : 5, layers.dots);
  }

  const labelOffsets = {
    A: [-18, -13], B: [-18, 20], C: [8, 20], D: [-20, -10], E: [8, -10],
    P: [-7, -14], F: [-17, -9], G: [7, -9], Q: [8, -8], M: [-19, 20], N: [8, 20],
  };
  const labels = {};
  for (const name of Object.keys(labelOffsets)) {
    const [dx, dy] = labelOffsets[name];
    labels[name] = board.label(state.A, name, "point-label label-" + name, dx, dy, layers.labels);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 13,
      step: 4,
      shift: 5,
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys to move it",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => Core.clampPoint(q),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  const buttons = {
    names: document.getElementById("namesBtn"),
    premises: document.getElementById("premisesBtn"),
    statement: document.getElementById("statementBtn"),
    hint: document.getElementById("hintBtn"),
  };
  const labelFor = { names: "Names", premises: "Premises", statement: "Statement", hint: "Hint" };

  function onBoard(p) {
    return Core.finite(p) && p.x >= -15 && p.x <= Core.WIDTH + 15 &&
      p.y >= -15 && p.y <= Core.HEIGHT + 15;
  }

  function updateButtons() {
    for (const [key, node] of Object.entries(buttons)) {
      node.setAttribute("aria-pressed", String(state.show[key]));
      node.textContent = labelFor[key] + ": " + (state.show[key] ? "on" : "off");
    }
  }

  function draw() {
    const g = shown.ok ? shown : Core.compute(state);
    if (!g || !g.ok) return;

    sideAB.set(state.A, state.B).show(true);
    sideAC.set(state.A, state.C).show(true);
    sideBC.set(state.B, state.C).show(state.show.premises);
    deLine.set(state.D, state.E).show(state.show.premises);
    deSegment.set(state.D, state.E).show(true);
    secantB.set(state.B, g.F).show(true);
    secantC.set(state.C, g.G).show(true);

    circlePDG.set(g.circlePDG.center, g.circlePDG.r).show(true);
    circlePFE.set(g.circlePFE.center, g.circlePFE.r).show(true);
    hintCircle.set(g.hintCircle.center, g.hintCircle.r).show(state.show.hint);
    apq.set(g.Q, state.A).show(state.show.statement);

    for (const name of ["F", "G", "Q", "M", "N"]) {
      dots[name].set(g[name]).show(onBoard(g[name]) &&
        ((name === "M" || name === "N") ? state.show.hint : true));
    }
    for (const name of Object.keys(labels)) {
      const p = Core.HANDLES.includes(name) ? state[name] : g[name];
      const withHint = name !== "M" && name !== "N" || state.show.hint;
      labels[name].set(p).show(state.show.names && onBoard(p) && withHint);
    }
    for (const name of Core.HANDLES) handles[name].set(state[name]);
  }

  function statusText() {
    const g = shown.ok ? shown : Core.compute(state);
    if (!g || !g.ok) {
      return "P is on a line that makes the circles impossible to draw. Move P off that line to see the construction again.";
    }
    const d = Math.hypot(g.circlePDG.center.x - g.circlePFE.center.x,
      g.circlePDG.center.y - g.circlePFE.center.y);
    if (d <= 1.4) {
      return "Here the two circles almost coincide, so the applet reports their shared centre as Q; A, P and Q can drift off one line in this one-pixel case.";
    }
    const overlays = [];
    if (state.show.premises) overlays.push("the parallel lines BC and DE");
    if (state.show.statement) overlays.push("the line through A, P and Q");
    if (state.show.hint) overlays.push("the circle through B, C and P with points M and N");
    return "BP and CP cross DE at F and G; the two circles meet again at Q, and A, P and Q lie on one line." +
      (overlays.length ? " Shown: " + overlays.join(", ") + "." : " Press Statement to draw that line.");
  }

  /** Redraw, speak the construction in words, and save the position. */
  function render(note) {
    const fresh = Core.compute(state);
    if (fresh.ok) shown = fresh; // a degenerate P keeps the previous picture
    draw();
    updateButtons();
    say(note ? note + " " + statusText() : statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That move is not possible here; try a different point.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  for (const [key, node] of Object.entries(buttons)) {
    node.addEventListener("click", () =>
      apply({ type: "toggle", key, value: !state.show[key] },
        (labelFor[key] + " turned " + (!state.show[key] ? "on" : "off") + ".")));
  }
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "The original triangle, parallel segment and point P are back; your Show choices stay."));

  board.onTheme(() => draw());
  render();
})();
