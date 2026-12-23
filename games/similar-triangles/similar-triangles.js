"use strict";

/*
 * The page for Three Similar Triangles: drawing and input only. The geometry
 * is in similar-triangles-core.js. The stage shows the two given triangles,
 * the three joining lines, and the divided (red) triangle. Six focusable Geom
 * handles move the corners, a slider chooses the fraction, and a Hint box shows
 * the matching angle marks. Nothing is won or lost: exploring the picture
 * finishes a play (the shared #status gets the "done" class).
 */

(function () {
  const Core = SimilarTrianglesCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const lambdaInput = document.getElementById("lambdaInput");
  const lambdaOut = document.getElementById("lambdaOut");
  const hintCheck = document.getElementById("hintCheck");
  const newBtn = document.getElementById("newBtn");

  let state = Core.start();
  let explored = false;
  const handles = [[], []];

  const guidesLayer = board.layer("guides");
  const givenLayer = board.layer("given");
  const dividedLayer = board.layer("divided");
  const anglesLayer = board.layer("angles");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  /* Every SVG object is made once; render() only calls .set() and .show(). */
  const given = [
    board.polygon([state.points[0][0], state.points[0][0], state.points[0][0]], "given", givenLayer),
    board.polygon([state.points[1][0], state.points[1][0], state.points[1][0]], "given", givenLayer),
  ];
  const divided = board.polygon(
    [state.points[0][0], state.points[0][0], state.points[0][0]], "divided", dividedLayer);
  const joins = [0, 1, 2].map((k) =>
    board.segment(state.points[0][k], state.points[1][k], "join", guidesLayer));

  const NAMES = [["A1", "B1", "C1"], ["A2", "B2", "C2"]];
  const OFFSETS = [[-16, -10], [-16, -10], [-16, -10], [10, 20], [10, 20], [10, 20]];
  const labels = [];
  for (let tri = 0; tri < 2; tri++) for (let k = 0; k < 3; k++) {
    const i = tri * 3 + k;
    labels.push(board.label(state.points[tri][k], NAMES[tri][k], "point-label",
      OFFSETS[i][0], OFFSETS[i][1], labelsLayer));
  }
  /* Angle arcs at the three corners of the red triangle, shown with Hint. */
  const arcs = [0, 1, 2].map(() =>
    board.angleArc(state.points[0][0], state.points[0][1], state.points[0][2],
      18, "angle-mark", anglesLayer));

  /** A status line: "done" marks the illustration as explored, never a win. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* A drag that would send a rebuilt partner off the board is declined, so
     the whole illustration stays visible at every setting. */
  const inBoard = (row) => row.every((p) =>
    Number.isFinite(p.x) && Number.isFinite(p.y) &&
    p.x >= 0 && p.x <= 480 && p.y >= 0 && p.y <= 360);
  const clampPoint = (p) => ({
    x: Math.max(20, Math.min(460, p.x)),
    y: Math.max(20, Math.min(340, p.y)),
  });

  function render() {
    const p = state.points;
    const mid = Core.midpoints(state);

    given[0].set(p[0]);
    given[1].set(p[1]);
    divided.set(mid);
    for (let k = 0; k < 3; k++) joins[k].set(p[0][k], p[1][k]);

    const labelPoints = [p[0][0], p[0][1], p[0][2], p[1][0], p[1][1], p[1][2]];
    for (let i = 0; i < labels.length; i++) labels[i].set(labelPoints[i]);
    for (let k = 0; k < 3; k++) {
      arcs[k].set(mid[k], mid[(k + 1) % 3], mid[(k + 2) % 3], 18);
      arcs[k].show(state.hint);
    }

    for (let tri = 0; tri < 2; tri++) for (let k = 0; k < 3; k++) {
      handles[tri][k].set(p[tri][k]);
    }

    if (String(lambdaInput.value) !== String(Math.round(state.lambda * 200))) {
      lambdaInput.value = String(Math.round(state.lambda * 200));
    }
    lambdaOut.textContent = state.lambda.toFixed(2);
    if (hintCheck.checked !== state.hint) hintCheck.checked = state.hint;

    say((explored ? "Explored. " : "") + Core.describe(state), explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  for (let tri = 0; tri < 2; tri++) for (let k = 0; k < 3; k++) {
    const name = NAMES[tri][k];
    handles[tri][k] = board.handle(name, state.points[tri][k], {
      r: 9, step: 4, shift: 16, layer: handlesLayer, clamp: clampPoint,
      label: `Point ${name} of the ${tri === 0 ? "first" : "second"} triangle. ` +
        "Drag it, or focus it and use the arrow keys.",
      describe: (q) => `at ${Math.round(q.x)}, ${Math.round(q.y)}`,
      onMove: (q) => {
        const next = Core.setVertex(state, tri, k, q);
        if (inBoard(next.points[0]) && inBoard(next.points[1])) state = next;
        explored = true;
        render();
      },
    });
  }

  lambdaInput.addEventListener("input", () => {
    state = Core.option(state, "lambda", Number(lambdaInput.value));
    explored = true;
    render();
  });
  hintCheck.addEventListener("change", () => {
    state = Core.option(state, "hint", hintCheck.checked);
    explored = true;
    render();
  });
  newBtn.addEventListener("click", () => {
    state = Core.start();
    explored = false;
    render();
  });

  board.onTheme(render);
  render();
})();
