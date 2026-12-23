"use strict";

/*
 * Orthologic Quadri — drawing and input only.  The geometry lives in
 * orthologic-quadri-core.js: four draggable corners A,B,C,D, the orthocentres
 * H of ABC and S of ACD, the parallels through H that cut the sides at P and
 * Q, and the line HS that meets PQ at right angles.  The Hint and Statement
 * boxes show the applet's right-angle marks; names and reset are modern
 * conveniences.  Every shape is made once and only updated on a redraw, so a
 * handle keeps keyboard focus.
 */

(function () {
  const Core = OrthologicQuadriCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("names");
  const hintBox = document.getElementById("hint");
  const statementBox = document.getElementById("statement");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();

  /* Layers, back to front. */
  const guides = board.layer("guides");
  const altitudes = board.layer("altitudes");
  const parallels = board.layer("parallels");
  const hsLayer = board.layer("hs");
  const hintLayer = board.layer("hint");
  const statementLayer = board.layer("statement");
  const dots = board.layer("dots");
  const labels = board.layer("labels");
  const top = board.layer("handles");

  const quad = board.polygon([state.A, state.B, state.C, state.D], "quad", guides);
  const diagonal = board.segment(state.A, state.C, "diagonal", guides);

  /* The six altitude lines (H with the feet in ABC and S in ACD), their
   * pieces inside the triangles, and the two lines through H parallel to
   * AD and CD.  board.line clips the infinite lines to the viewBox, as the
   * applet's DoubLine.Draw does with its canvas bounds. */
  const altitudeLines = [
    board.line(state.A, state.B, "altitude", altitudes),
    board.line(state.A, state.B, "altitude", altitudes),
    board.line(state.A, state.B, "altitude", altitudes),
    board.line(state.A, state.B, "altitude", altitudes),
    board.line(state.A, state.B, "altitude", altitudes),
    board.line(state.A, state.B, "altitude", altitudes),
  ];
  const altitudeParts = [
    board.segment(state.A, state.B, "altitude-part", altitudes),
    board.segment(state.A, state.B, "altitude-part", altitudes),
    board.segment(state.A, state.B, "altitude-part", altitudes),
    board.segment(state.A, state.B, "altitude-part", altitudes),
  ];
  const parallelLines = [
    board.line(state.A, state.B, "parallel", parallels),
    board.line(state.A, state.B, "parallel", parallels),
    board.segment(state.A, state.B, "pq", parallels),
  ];
  const hsLine = board.line(state.A, state.B, "hs-line", hsLayer);

  /* Hint: the two original sides AD and CD, and the right-angle marks at
   * each altitude foot.  Statement: the two marks at T on PQ. */
  const hintSides = [
    board.line(state.A, state.B, "hint-side", hintLayer),
    board.line(state.A, state.B, "hint-side", hintLayer),
  ];
  const hintMarks = [];
  for (let i = 0; i < 12; i++) {
    hintMarks.push(board.rightAngle(state.A, state.B, state.C, 10,
      i < 6 ? "hint-mark" : "hint-mark-blue", hintLayer));
  }
  const statementMarks = [
    board.rightAngle(state.A, state.B, state.C, 10, "statement-mark", statementLayer),
    board.rightAngle(state.A, state.B, state.C, 10, "statement-mark", statementLayer),
  ];

  const dotKeys = ["Ah", "Bh", "Ch", "As", "Cs", "Ds", "P", "Q", "H", "S", "T"];
  const dotsFor = {};
  for (const key of dotKeys) {
    dotsFor[key] = board.point(state.A, key === "H" || key === "S" ? "centre-dot" : "foot-dot",
      key === "H" || key === "S" ? 5 : 4, dots);
  }

  const labelKeys = ["A", "B", "C", "D", "P", "Q", "H", "S", "T"];
  const labelOffset = {
    A: [-16, -9], B: [8, -9], C: [8, 17], D: [-16, 17],
    P: [-18, -8], Q: [8, -8], H: [8, 15], S: [8, -8], T: [-18, 15],
  };
  const labelsFor = {};
  for (const key of labelKeys) {
    const off = labelOffset[key];
    labelsFor[key] = board.label(state.A, key, "point-label", off[0], off[1], labels);
  }

  const corners = ["A", "B", "C", "D"];
  const handles = {};
  for (const key of corners) {
    handles[key] = board.handle(key, state[key], {
      r: 9, step: 5, shift: 15, layer: top,
      clamp: (p) => Core.clamp(p),
      label: `Corner ${key}. Drag it, or focus it and use the arrow keys to move the quadrilateral.`,
      onMove: (p, name) => {
        state = Core.move(state, name, p);
        render();
      },
    });
  }

  /** #status is how the player's record sees an explored illustration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function hideConstruction() {
    quad.show(false);
    diagonal.show(false);
    for (const s of altitudeLines.concat(altitudeParts, parallelLines, [hsLine],
      hintSides, hintMarks, statementMarks)) s.show(false);
    for (const key of dotKeys) dotsFor[key].show(false);
    for (const key of labelKeys) labelsFor[key].show(false);
  }

  function render() {
    const g = Core.geometry(state);
    for (const key of corners) handles[key].set(state[key]);

    if (!g || g.noDraw || !Core.finite(g.P) || !Core.finite(g.Q) || !Core.finite(g.T)) {
      hideConstruction();
      say(Core.describe(state), state.explored ? "done" : null);
      if (window.Track) {
        window.Track.state({
          A: state.A, B: state.B, C: state.C, D: state.D,
          options: state.options, drawn: false,
        });
      }
      return;
    }

    quad.show(true).set([g.A, g.B, g.C, g.D]);
    diagonal.show(true).set(g.A, g.C);

    const linePoints = [
      [g.A, g.Ah], [g.B, g.Bh], [g.C, g.Ch],
      [g.A, g.As], [g.C, g.Cs], [g.D, g.Ds],
    ];
    for (let i = 0; i < altitudeLines.length; i++) {
      altitudeLines[i].show(true).set(linePoints[i][0], linePoints[i][1]);
    }
    const parts = [
      [g.Ah, g.B], [g.Bh, g.C], [g.Ch, g.A], [g.Ds, g.A],
    ];
    for (let i = 0; i < altitudeParts.length; i++) {
      altitudeParts[i].show(true).set(parts[i][0], parts[i][1]);
    }

    parallelLines[0].show(true).set(g.lineAD[0], g.lineAD[1]);
    parallelLines[1].show(true).set(g.lineCD[0], g.lineCD[1]);
    parallelLines[2].show(true).set(g.P, g.Q);
    hsLine.show(true).set(g.H, g.S);

    hintSides[0].show(state.options.hint).set(g.A, g.D);
    hintSides[1].show(state.options.hint).set(g.C, g.D);
    const marks = [
      [g.Ah, g.H, g.C], [g.Ah, g.H, g.B],
      [g.Ch, g.H, g.B], [g.Ch, g.H, g.A],
      [g.Bh, g.H, g.A], [g.Bh, g.H, g.C],
      [g.As, g.S, g.C], [g.As, g.S, g.D],
      [g.Cs, g.S, g.D], [g.Cs, g.S, g.A],
      [g.Ds, g.S, g.A], [g.Ds, g.S, g.C],
    ];
    for (let i = 0; i < hintMarks.length; i++) {
      hintMarks[i].show(state.options.hint).set(marks[i][0], marks[i][1], marks[i][2], 10);
    }
    statementMarks[0].show(state.options.statement).set(g.T, g.H, g.P, 10);
    statementMarks[1].show(state.options.statement).set(g.T, g.H, g.Q, 10);

    for (const key of dotKeys) dotsFor[key].show(true).set(g[key]);
    for (const key of labelKeys) {
      labelsFor[key].show(state.options.names || (key === "T" && state.options.statement));
      labelsFor[key].set(g[key]);
    }
    for (const key of corners) labelsFor[key].show(true);

    say(Core.describe(state), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: g.A, B: g.B, C: g.C, D: g.D,
        H: g.H, S: g.S, P: g.P, Q: g.Q, T: g.T,
        options: state.options, drawn: true,
        claims: g.claims, measures: g.measures,
      });
    }
  }

  namesBox.checked = state.options.names;
  hintBox.checked = state.options.hint;
  statementBox.checked = state.options.statement;
  namesBox.addEventListener("change", () => {
    state = Core.setOption(state, "names", namesBox.checked);
    render();
  });
  hintBox.addEventListener("change", () => {
    state = Core.setOption(state, "hint", hintBox.checked);
    render();
  });
  statementBox.addEventListener("change", () => {
    state = Core.setOption(state, "statement", statementBox.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    render();
  });

  // SVG colours are CSS classes, so a theme flip needs no recompute; redraw
  // anyway to keep the hook the shared Geom helper provides.
  board.onTheme(render);
  render();
})();
