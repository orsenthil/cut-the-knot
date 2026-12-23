"use strict";

/*
 * The page for Circum Reflection: drawing and input only; every construction
 * is in circum-reflection-core.js. The 480 by 360 SVG board holds triangle
 * ABC, the point P, its reflections K_a, K_b and K_c in the side lines, the
 * four circles through (A,B,C) and the (vertex, two reflections) triples,
 * and the point Q where they meet. Drag A, B, C or P, or focus a dot and
 * use the arrow keys (Shift for a bigger step). The four checkboxes are the
 * applet's switches: perpendiculars, circles, cross points and names.
 */

(function () {
  const Core = CircumReflectionCore;
  const statusEl = document.getElementById("status");
  const perpBox = document.getElementById("perpBox");
  const circlesBox = document.getElementById("circlesBox");
  const crossBox = document.getElementById("crossBox");
  const namesBox = document.getElementById("namesBox");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  const back = board.layer("back");
  const guides = board.layer("guides");
  const sidesLayer = board.layer("sides");
  const linesLayer = board.layer("lines");
  const dotsLayer = board.layer("dots");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  let state = Core.start();

  /**
   * Shows a line under the game. `kind` is "win", "lose", "done" or nothing;
   * those three classes are how the player's record learns that a play has
   * ended. This is a drawing, so only "done" is used once it has been explored.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function finitePoint(p) {
    return !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  }

  /* The objects are created once and then only updated, so a focused handle
     keeps its keyboard focus across a redraw. */
  const circumCircle = board.circle(state.A, 50, "circum", back);
  const refCircles = ["a", "b", "c"].map((key) =>
    board.circle(state.A, 50, "ref-circle ref-" + key, back));
  const sideSegments = [
    board.segment(state.A, state.B, "side", sidesLayer),
    board.segment(state.B, state.C, "side", sidesLayer),
    board.segment(state.C, state.A, "side", sidesLayer),
  ];
  const pkSegments = ["a", "b", "c"].map(() => board.segment(state.P, state.A, "perp-line", linesLayer));
  const footSegments = [];
  for (let i = 0; i < 6; i++) footSegments.push(board.segment(state.A, state.B, "foot-line", linesLayer));
  const crossSegments = [];
  for (let i = 0; i < 12; i++) crossSegments.push(board.segment(state.A, state.B, "cross-line", guides));
  const crossRays = [];
  for (let i = 0; i < 6; i++) crossRays.push(board.segment(state.P, state.A, "cross-ray", guides));

  const kDots = ["a", "b", "c"].map(() => board.point(state.A, "k-dot", 4.5, dotsLayer));
  const footDots = ["a", "b", "c"].map(() => board.point(state.A, "foot-dot", 3.5, dotsLayer));
  const crossDots = [];
  for (let i = 0; i < 6; i++) crossDots.push(board.point(state.A, "cross-dot", 3, dotsLayer));
  const qDot = board.point(state.A, "q-dot", 6, dotsLayer);

  const labelText = {
    A: "A", B: "B", C: "C", P: "P", Q: "Q",
    Ka: "Kₐ", Kb: "K_b", Kc: "K_c", Pa: "Pₐ", Pb: "P_b", Pc: "P_c",
  };
  const offsets = {
    A: [-14, -9], B: [-15, 17], C: [8, -7], P: [8, -9], Q: [9, 18],
    Ka: [7, 17], Kb: [-26, -8], Kc: [7, -8], Pa: [7, -9], Pb: [-25, 17], Pc: [7, 17],
  };
  const labels = {};
  for (const key of Object.keys(labelText)) {
    labels[key] = board.label(state.A, labelText[key], "point-label",
      offsets[key][0], offsets[key][1], labelsLayer);
  }

  const clamp = (p) => Core.clampPoint(p);
  const onMove = (name) => (p) => {
    const next = Core.move(state, { type: "point", name, point: p });
    if (next) state = next;
    render();
  };
  const handles = {};
  for (const name of ["A", "B", "C", "P"]) {
    handles[name] = board.handle(name, state[name], {
      step: 3, shift: 12, r: 9, layer: handlesLayer, clamp,
      cls: name === "P" ? "geom-handle p-handle" : "geom-handle",
      label: name === "P"
        ? "Point P. Drag it, or focus it and use the arrow keys to move it."
        : `Point ${name} of the triangle. Drag it, or focus it and use the arrow keys to move it.`,
      onMove: onMove(name),
    });
  }

  const shapes = [circumCircle, ...refCircles, ...sideSegments, ...pkSegments,
    ...footSegments, ...crossSegments, ...crossRays,
    ...kDots, ...footDots, ...crossDots, qDot];

  const cleanPoint = (p) => (finitePoint(p) ? { x: p.x, y: p.y } : null);
  const cleanCircle = (c) => (c && c.valid
    ? { center: cleanPoint(c.center), radius: c.radius, valid: true }
    : { center: null, radius: null, valid: false });

  function render() {
    const g = Core.compute(state);
    if (g.degenerate) {
      for (const s of shapes) s.show(false);
      for (const key of Object.keys(labels)) labels[key].show(false);
      say(Core.describe(state), state.explored ? "done" : null);
      if (window.Track) window.Track.state(Core.position(state));
      return;
    }

    // Never hand a missing point (a parallel cross point, a missing
    // circle) to the SVG: park the shape on A and hide it instead.
    const seg = (shape, p, q, on) => {
      if (finitePoint(p) && finitePoint(q)) shape.set(p, q); else shape.set(g.A, g.A);
      shape.show(on);
    };
    const dot = (shape, p, on) => {
      shape.set(finitePoint(p) ? p : g.A);
      shape.show(on);
    };
    const circ = (shape, c, on) => {
      if (c.valid && finitePoint(c.center)) shape.set(c.center, c.radius); else shape.set(g.A, 1);
      shape.show(on);
    };
    circ(circumCircle, g.circles.circum, state.circles && g.circles.circum.valid);
    ["a", "b", "c"].forEach((key, i) => {
      circ(refCircles[i], g.circles[key], state.circles && g.circles[key].valid);
    });

    seg(sideSegments[0], g.A, g.B, true);
    seg(sideSegments[1], g.B, g.C, true);
    seg(sideSegments[2], g.C, g.A, true);

    const at = { A: g.A, B: g.B, C: g.C, P: g.P, Q: g.Q };
    ["a", "b", "c"].forEach((key, i) => {
      at["K" + key] = g.K[key];
      at["P" + key] = g.feet[key];
      seg(pkSegments[i], g.P, g.K[key], state.perpendiculars && finitePoint(g.K[key]));
      dot(kDots[i], g.K[key], state.circles && finitePoint(g.K[key]));
      dot(footDots[i], g.feet[key], state.perpendiculars && finitePoint(g.feet[key]));
    });
    // Each foot joined to both ends of its own side.
    const footEnds = [
      [g.feet.a, g.B], [g.feet.a, g.C],
      [g.feet.b, g.C], [g.feet.b, g.A],
      [g.feet.c, g.A], [g.feet.c, g.B],
    ];
    footEnds.forEach(([p, q], i) => {
      seg(footSegments[i], p, q, state.perpendiculars && finitePoint(p));
    });

    // Cross points: the line P-K meets each sideline, joined back to P and
    // to the two ends of that sideline.
    const crossEnds = [
      [g.A, g.B], [g.A, g.C], [g.A, g.B],
      [g.B, g.C], [g.A, g.C], [g.B, g.C],
    ];
    for (let i = 0; i < 6; i++) {
      const on = state.crossPoints && finitePoint(g.cross[i]);
      seg(crossRays[i], g.P, g.cross[i], on);
      dot(crossDots[i], g.cross[i], on);
      seg(crossSegments[2 * i], crossEnds[i][0], g.cross[i], on);
      seg(crossSegments[2 * i + 1], crossEnds[i][1], g.cross[i], on);
    }

    dot(qDot, g.Q, state.circles && finitePoint(g.Q));

    for (const key of Object.keys(labels)) {
      const p = at[key];
      const base = ["A", "B", "C", "P"].includes(key);
      let visible = finitePoint(p) && (base || state.names);
      if (key === "Q") visible = visible && state.circles;
      if (key.startsWith("K")) visible = visible && (state.circles || state.perpendiculars);
      if (key.startsWith("P") && key.length === 2) visible = visible && state.perpendiculars;
      labels[key].show(!!visible);
      if (visible) labels[key].set(p, labelText[key], offsets[key][0], offsets[key][1]);
    }

    for (const name of ["A", "B", "C", "P"]) handles[name].set(state[name]);
    perpBox.checked = state.perpendiculars;
    circlesBox.checked = state.circles;
    crossBox.checked = state.crossPoints;
    namesBox.checked = state.names;

    say(Core.describe(state), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state({
      ...Core.position(state),
      K: { a: cleanPoint(g.K.a), b: cleanPoint(g.K.b), c: cleanPoint(g.K.c) },
      feet: { a: cleanPoint(g.feet.a), b: cleanPoint(g.feet.b), c: cleanPoint(g.feet.c) },
      H: cleanPoint(g.H),
      Q: cleanPoint(g.Q),
      qState: g.qState,
      circles: {
        circum: cleanCircle(g.circles.circum),
        a: cleanCircle(g.circles.a),
        b: cleanCircle(g.circles.b),
        c: cleanCircle(g.circles.c),
      },
    });
  }

  for (const [box, key] of [
    [perpBox, "perpendiculars"], [circlesBox, "circles"],
    [crossBox, "crossPoints"], [namesBox, "names"],
  ]) {
    box.addEventListener("change", () => {
      state = Core.move(state, { type: "option", key, value: box.checked }) || state;
      render();
    });
  }

  resetBtn.addEventListener("click", () => {
    state = Core.move(state, { type: "reset" }) || state;
    render();
  });

  board.onTheme(render);
  render();
})();
