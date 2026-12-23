"use strict";

/*
 * The page for Pentagon in a Semicircle: drawing and input only; every
 * perpendicular foot, intersection and angle comes from the core. Three
 * focusable handles X, Y and Z slide along the circle by pointer or arrow keys
 * (Shift for bigger steps); the two Simson lines, their crossing I, the
 * diameter and the central angle are redrawn from that plain-data state.
 * The three checkboxes are the applet's "names", "premises" and "hint".
 * There is no win or loss: the first change marks the picture as explored.
 */

(function () {
  const Core = PentagonInSemicircleCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    hint: board.layer("hint"),
    guides: board.layer("guides"),
    pentagon: board.layer("pentagon"),
    feet: board.layer("feet"),
    simson: board.layer("simson"),
    marks: board.layer("marks"),
    arcs: board.layer("arcs"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.atAngles();

  /** Status line and the "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const semicircle = board.arc(Core.O, Core.RADIUS, -Math.PI, 0, "semicircle", layers.guides);
  const diameter = board.segment(Core.A, Core.B, "diameter", layers.guides);
  const radii = [
    board.segment(Core.O, state.X, "central-radius", layers.guides),
    board.segment(Core.O, state.Z, "central-radius", layers.guides),
  ];
  const pentagonEdges = Array.from({ length: 4 }, () =>
    board.segment(Core.A, Core.B, "pentagon-edge", layers.pentagon));
  const feetLines = Array.from({ length: 4 }, () =>
    board.segment(state.Y, Core.A, "foot-line", layers.feet));
  const simsonLines = [
    board.line(Core.A, Core.B, "simson-line", layers.simson),
    board.line(Core.A, Core.B, "simson-line", layers.simson),
  ];
  const rightMarks = Array.from({ length: 4 }, () =>
    board.rightAngle(Core.A, Core.B, state.Y, 15, "right-mark", layers.marks));
  const centralArc = board.angleArc(Core.O, state.X, state.Z, 42, "central-arc", layers.arcs);
  const simsonArc = board.angleArc(Core.A, Core.B, Core.B, 27, "simson-arc", layers.arcs);
  const footDots = ["P", "Q", "R", "S"].map(() => board.point(Core.A, "foot-dot", 4.5, layers.dots));
  const crossDot = board.point(Core.A, "cross-dot", 5.5, layers.dots);
  const centerDot = board.point(Core.O, "center-dot", 4, layers.dots);
  const hintCircles = ["YX", "YZ", "YA", "YB"].map(() =>
    board.circle(Core.O, Core.RADIUS, "hint-circle", layers.hint));

  const labelOffsets = {
    A: [-18, 22], B: [8, 22], O: [-10, 22],
    X: [-13, -11], Y: [-5, -14], Z: [6, -11],
    P: [-14, -9], Q: [6, -9], R: [-14, 19], S: [6, 19],
    I: [-15, 20], C: [7, -9],
  };
  const labelNames = ["A", "B", "O", "X", "Y", "Z", "P", "Q", "R", "S", "I", "C"];
  const labels = {};
  for (const name of labelNames) {
    const [dx, dy] = labelOffsets[name];
    labels[name] = board.label(Core.A, name, "point-label", dx, dy, layers.labels);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 15,
      step: 4,
      shift: 5,
      cls: "geom-handle arc-handle",
      layer: layers.handles,
      label: "Point " + name + ". Drag along the circle, or focus it and use the arrow keys; Shift takes bigger steps.",
      describe: (p) => "at " + Math.round((Core.polarAngle(p) * 180) / Math.PI) +
        " degrees around the circle, board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => Core.projectToCircle(q) || state[name],
      onMove: (p, which) => {
        const next = Core.movePoint(state, which, p);
        if (next) { state = next; render(); }
      },
    });
  }

  function visible(p) {
    return Core.finite(p) && p.x >= 0 && p.x <= Core.WIDTH && p.y >= 80 && p.y <= Core.HEIGHT;
  }

  function draw() {
    const g = Core.compute(state);
    const points = {
      A: Core.A, B: Core.B, O: Core.O, X: state.X, Y: state.Y, Z: state.Z,
      P: g.P, Q: g.Q, R: g.R, S: g.S, I: g.I, C: g.C,
    };

    radii[0].set(Core.O, state.X);
    radii[1].set(Core.O, state.Z);
    const pentagon = [Core.A, state.X, state.Y, state.Z, Core.B];
    pentagonEdges.forEach((edge, i) => edge.set(pentagon[i], pentagon[i + 1]));
    const feet = [[state.Y, g.P], [state.Y, g.Q], [state.Y, g.R], [state.Y, g.S]];
    feetLines.forEach((line, i) => line.set(feet[i][0], feet[i][1]));
    simsonLines[0].set(g.P, g.Q);
    simsonLines[1].set(g.R, g.S);
    rightMarks[0].set(g.P, Core.A, state.Y, 15);
    rightMarks[1].set(g.Q, Core.B, state.Y, 15);
    rightMarks[2].set(g.R, Core.A, state.Y, 15);
    rightMarks[3].set(g.S, Core.B, state.Y, 15);
    rightMarks.forEach((mark, i) => mark.show(state.showPremise && Core.finite([g.P, g.Q, g.R, g.S][i])));

    centralArc.set(Core.O, state.X, state.Z, 42);
    simsonArc.set(g.I, g.P, g.S, 27).show(state.showNames && Core.finite(g.I));
    ["P", "Q", "R", "S"].forEach((name, i) => footDots[i].set(points[name]));
    crossDot.set(g.I).show(Core.finite(g.I));
    centerDot.set(Core.O);

    ["YX", "YZ", "YA", "YB"].forEach((name, i) => {
      const c = g.circles[name];
      hintCircles[i].set(c.center, c.radius).show(state.showHint);
    });

    for (const name of labelNames) {
      const p = points[name];
      labels[name].set(p).show(state.showNames && visible(p));
    }
    for (const name of Core.HANDLES) handles[name].set(state[name]);
  }

  function updateCheckboxes() {
    document.getElementById("namesChk").checked = state.showNames;
    document.getElementById("premiseChk").checked = state.showPremise;
    document.getElementById("hintChk").checked = state.showHint;
  }

  /** Redraw, speak the angle on screen, and save the position for the tutor. */
  function render() {
    draw();
    updateCheckboxes();
    say(Core.describe(state), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  for (const [id, key, note] of [
    ["namesChk", "showNames", "Names shown: the feet, crossing and center are labelled."],
    ["premiseChk", "showPremise", "Right-angle marks show the four perpendiculars from Y."],
    ["hintChk", "showHint", "The four circles on diameters through Y are the hint."],
  ]) {
    document.getElementById(id).addEventListener("change", (e) => {
      const next = Core.setOption(state, key, e.target.checked);
      if (next) { state = next; render(); say(note + " " + Core.describe(state), Core.result(state)); }
    });
  }

  document.getElementById("newBtn").addEventListener("click", () => {
    state = Core.reset(state);
    render();
  });

  board.onTheme(() => draw());
  render();
})();
