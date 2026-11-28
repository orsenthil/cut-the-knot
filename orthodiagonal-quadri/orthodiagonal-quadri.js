"use strict";

/*
 * The page for Orthodiagonal Quadri: drawing and input only. The geometry is
 * in orthodiagonal-quadri-core.js. Four handles slide along the two crossing
 * lines through P; their feet on the sides and the circle through the feet
 * follow at once. The five checkboxes are the applet's own "Show" options.
 * Nothing is won or lost: this is an illustration.
 */

(function () {
  const Core = OrthodiagonalQuadriCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board(document.getElementById("board"));

  const fills = board.layer("fills");
  const guides = board.layer("guides");
  const circles = board.layer("circles");
  const dots = board.layer("dots");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  let state = Core.start();

  // Every object is built once and re-set on each redraw, so a handle that
  // has keyboard focus survives it.
  const quad = board.polygon([], "quad", fills);
  const diagAC = board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "diagonal", guides);
  const diagBD = board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "diagonal", guides);
  const cornerP = board.rightAngle({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, 12,
    "corner-mark", guides);

  const feetCircle = board.circle({ x: 0, y: 0 }, 1, "feet-circle", circles);
  const reflectionCircle = board.circle({ x: 0, y: 0 }, 1, "reflection-circle", circles);
  const feetQuad = board.polygon([], "feet-quad", circles);
  const hintCircles = [];
  for (let i = 0; i < 4; i++) hintCircles.push(board.circle({ x: 0, y: 0 }, 1, "hint-circle", circles));
  const hintAngles = [
    board.angleArc({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, 17, "angle-mark", circles),
    board.angleArc({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, 17, "angle-mark", circles),
  ];

  const premiseMarks = [];
  for (let i = 0; i < 12; i++) {
    premiseMarks.push(board.rightAngle({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 },
      8, "premise-mark", guides));
  }

  const footDots = [];
  for (let i = 0; i < 4; i++) footDots.push(board.point({ x: 0, y: 0 }, "foot-dot", 3, dots));
  const reflectionDots = [];
  for (let i = 0; i < 4; i++) {
    reflectionDots.push(board.point({ x: 0, y: 0 }, "reflection-dot", 4, dots));
  }
  const pDot = board.point(state.P, "p-dot", 4, dots);

  const labelSpecs = [
    ["A", "A", -16, -10], ["B", "B", 10, 4], ["C", "C", 8, -10], ["D", "D", 10, 4],
    ["P", "P", 10, 20], ["X", "X", -18, 4], ["Y", "Y", 8, -8],
    ["Z", "Z", 8, 4], ["W", "W", -18, 0],
  ];
  const labels = labelSpecs.map((s) =>
    board.label({ x: 0, y: 0 }, s[1], "point-label", s[2], s[3], labelsLayer));

  const circleOk = (c) => Number.isFinite(c.center.x) && Number.isFinite(c.center.y) &&
    Number.isFinite(c.radius) && c.radius > 0;

  /** Show a line below the board. There is no win or loss in this picture. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /**
   * CTKMoveableDoub.Fix keeps A and C on the horizontal through P and B and D
   * on the vertical through P. The margin keeps every handle on the board.
   */
  function clampHandle(q, name) {
    if (name === "A" || name === "C") {
      return { x: Geom.clamp(q.x, 25, Core.BOARD.width - 25), y: state.P.y };
    }
    return { x: state.P.x, y: Geom.clamp(q.y, 25, Core.BOARD.height - 25) };
  }

  function render() {
    const g = Core.config(state);
    const vertices = [g.A, g.B, g.C, g.D];
    const feet = [g.X, g.Y, g.Z, g.W];
    const reflected = [g.reflections.A, g.reflections.B, g.reflections.C, g.reflections.D];

    quad.set(vertices);
    diagAC.set(g.A, g.C);
    diagBD.set(g.B, g.D);
    cornerP.set(g.P, g.A, g.B, 12);

    const feetFinite = circleOk(g.circle);
    const reflectionFinite = circleOk(g.reflectionCircle);
    if (feetFinite) feetCircle.set(g.circle.center, g.circle.radius).show(true);
    else feetCircle.show(false);
    if (reflectionFinite) reflectionCircle.set(g.reflectionCircle.center, g.reflectionCircle.radius);
    reflectionCircle.show(reflectionFinite && state.showStatement);
    feetQuad.set(feet).show(state.showHint2);

    const vertexFoot = [[g.A, g.X], [g.B, g.Y], [g.C, g.Z], [g.D, g.W]];
    hintCircles.forEach((shape, i) => {
      const c = Core.circleFrom3(vertexFoot[i][0], vertexFoot[i][1], g.P);
      if (circleOk(c)) shape.set(c.center, c.radius).show(state.showHint1);
      else shape.show(false);
    });
    hintAngles[0].set(g.X, g.W, g.Y, 17).show(state.showHint2);
    hintAngles[1].set(g.Z, g.W, g.Y, 17).show(state.showHint2);

    const rightAngles = [
      [g.X, g.P, g.A], [g.X, g.P, g.B], [g.Y, g.P, g.B], [g.Y, g.P, g.C],
      [g.Z, g.P, g.C], [g.Z, g.P, g.D], [g.W, g.P, g.D], [g.W, g.P, g.A],
      [g.P, g.A, g.B], [g.P, g.B, g.C], [g.P, g.C, g.D], [g.P, g.D, g.A],
    ];
    premiseMarks.forEach((mark, i) => {
      const [v, p, q] = rightAngles[i];
      mark.set(v, p, q, 8).show(state.showPremise);
    });

    footDots.forEach((dot, i) => dot.set(feet[i], state.showStatement ? 5 : 3));
    reflectionDots.forEach((dot, i) => dot.set(reflected[i]).show(state.showStatement));
    pDot.set(g.P);

    const named = { A: g.A, B: g.B, C: g.C, D: g.D, P: g.P, X: g.X, Y: g.Y, Z: g.Z, W: g.W };
    labels.forEach((label, i) => label.set(named[labelSpecs[i][0]]).show(state.showNames));

    ["A", "B", "C", "D"].forEach((name) => handles[name].set(state[name]));

    if (!feetFinite) {
      say("The feet line up here, so there is no circle to draw. Move a corner.");
    } else if (state.showStatement && !reflectionFinite) {
      say("The feet still lie on a circle, but their doubled circle is undefined at this instant.");
    } else if (state.showStatement) {
      say("The four reflections lie on the green circle: it is the amber circle doubled from P.");
    } else {
      say("The feet X, Y, Z and W lie on one circle. Turn on Statement to see the reflections of P in the four sides.");
    }

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  const handles = {};
  ["A", "B", "C", "D"].forEach((name) => {
    handles[name] = board.handle(name, state[name], {
      r: 12, step: 5, shift: 4, layer: handlesLayer,
      label: "Point " + name + ". Drag it along its line, or focus it and use the arrow keys, to change the quadrilateral.",
      describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y),
      clamp: clampHandle,
      onMove: (p) => { state = Core.withPoint(state, name, p); render(); },
    });
  });

  const buttonSpecs = [
    ["namesBtn", "showNames", "names"],
    ["statementBtn", "showStatement", "statement"],
    ["premiseBtn", "showPremise", "premise"],
    ["hint1Btn", "showHint1", "hint 1"],
    ["hint2Btn", "showHint2", "hint 2"],
  ];
  buttonSpecs.forEach(([id, flag, words]) => {
    const btn = document.getElementById(id);
    btn.addEventListener("click", () => {
      state = Core.withFlag(state, flag, !state[flag]);
      btn.setAttribute("aria-pressed", String(state[flag]));
      btn.textContent = (state[flag] ? "Hide " : "Show ") + words;
      render();
    });
  });

  document.getElementById("resetBtn").addEventListener("click", () => {
    state = Core.start();
    buttonSpecs.forEach(([id, flag, words]) => {
      const btn = document.getElementById(id);
      btn.setAttribute("aria-pressed", "false");
      btn.textContent = "Show " + words;
    });
    render();
  });

  board.onTheme(render);
  render();
})();
