"use strict";

/*
 * Napoleon Smyth — the drawing and input only. The applet's geometry, its
 * 0..30 degree scrollbar and the page's claims live in napoleon-smyth-core.js.
 *
 * The stage is one SVG in viewBox units: ABC in ink, the three equilateral
 * triangles dashed, the centres joined by a solid green Napoleon triangle,
 * and the two rotated copies of its sides in accent blue. P, Q, R, S and the
 * dashed CC'' guide appear only at the scrollbar's maximum, as in the applet.
 * Every object is created once and only updated on a redraw, so a corner
 * keeps keyboard focus when it is moved with the arrow keys.
 */

(function () {
  const Core = NapoleonSmythCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const slider = document.getElementById("turn");
  const output = document.getElementById("turnOut");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();

  /* Back to front: guides, the proof, dots, labels, then the drag handles. */
  const guides = board.layer("guides");
  const spans = board.layer("spans");
  const dots = board.layer("dots");
  const texts = board.layer("texts");
  const top = board.layer("handles");

  const abc = board.polygon([state.A, state.B, state.C], "abc", guides);
  const outerSides = [0, 1, 2].map(() => [
    board.segment(state.A, state.B, "outer-side", guides),
    board.segment(state.A, state.B, "outer-side", guides),
  ]);
  const spokes = [0, 1, 2].map(() => [
    board.segment(state.A, state.B, "spoke", guides),
    board.segment(state.A, state.B, "spoke", guides),
  ]);
  const centreTriangle = board.polygon([state.A, state.B, state.C], "napoleon", spans);
  const rotated = [
    board.segment(state.A, state.B, "rotated", spans),
    board.segment(state.A, state.B, "rotated", spans),
  ];
  const proofLine = board.segment(state.A, state.B, "proof-line", spans);
  const centreDots = [0, 1, 2].map(() => board.point(state.A, "centre-dot", 4.5, dots));
  const turnDots = [0, 1, 2, 3].map(() => board.point(state.A, "turn-dot", 4, dots));

  const labelKeys = ["A", "B", "C", "C′", "A′", "B′", "C″", "A″", "B″", "P", "Q", "R", "S"];
  const labels = {};
  for (const key of labelKeys) labels[key] = board.label(state.A, key, "point-label", 8, -8, texts);

  const handles = {};
  for (const name of ["A", "B", "C"]) {
    handles[name] = board.handle(name, state[name], {
      step: 4, shift: 12, r: 9, layer: top,
      clamp: (p) => Core.clamp(p),
      label: `Corner ${name}. Drag it, or focus it and use the arrow keys to move the triangle.`,
      onMove: (p, which) => {
        state = Core.move(state, which, p);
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

  /** A small nudge away from the middle of the picture, for readable names. */
  function nudge(p, from, size) {
    const dx = p.x - from.x, dy = p.y - from.y;
    const n = Math.hypot(dx, dy) || 1;
    return { dx: (dx / n) * size, dy: (dy / n) * size };
  }

  function labelPoint(g, key) {
    if (key === "A" || key === "B" || key === "C") return g[key];
    if (key === "C′") return g.Centers[0];
    if (key === "A′") return g.Centers[1];
    if (key === "B′") return g.Centers[2];
    if (key === "C″") return g.Napoleons[0];
    if (key === "A″") return g.Napoleons[1];
    if (key === "B″") return g.Napoleons[2];
    if (key === "P") return g.P;
    if (key === "Q") return g.Q;
    if (key === "R") return g.R;
    return g.S;
  }

  function render() {
    output.textContent = `${state.options.angle}°`;
    for (const name of ["A", "B", "C"]) handles[name].set(state[name]);

    const g = Core.compute(state.A, state.B, state.C, state.options.angle);
    abc.show(true).set([g.A, g.B, g.C]);
    for (let i = 0; i < 3; i++) {
      const next = (i + 1) % 3;
      const apex = g.Napoleons[i];
      outerSides[i][0].show(true).set(apex, g.V[i]);
      outerSides[i][1].show(true).set(apex, g.V[next]);
      spokes[i][0].show(true).set(g.V[i], g.Centers[i]);
      spokes[i][1].show(true).set(g.V[next], g.Centers[i]);
      centreDots[i].show(true).set(g.Centers[i]);
    }
    centreTriangle.show(true).set(g.Centers);

    rotated[0].show(g.showSegments).set(g.P, g.Q);
    rotated[1].show(g.showSegments).set(g.R, g.S);
    proofLine.show(g.showDashed).set(g.C, g.C2);
    const ends = [g.P, g.Q, g.R, g.S];
    for (let i = 0; i < 4; i++) turnDots[i].show(g.showSegments).set(ends[i]);

    for (const key of labelKeys) {
      const p = labelPoint(g, key);
      const isTurn = ["P", "Q", "R", "S"].includes(key);
      const size = /″/.test(key) ? 15 : isTurn ? 11 : 13;
      const away = nudge(p, g.centre, size);
      labels[key].show(!isTurn || g.showLabels).set(p, key, away.dx - 4, away.dy - 4);
    }

    say(Core.describe(state), state.explored ? "done" : null);
    // Board units, not screen pixels, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: g.A, B: g.B, C: g.C,
        centres: g.Centers, apexes: g.Napoleons,
        P: g.P, Q: g.Q, R: g.R, S: g.S, C2: g.C2,
        angle: state.options.angle, claims: g.claims, measures: g.measures,
      });
    }
  }

  function syncControls() {
    slider.value = String(state.options.angle);
    output.textContent = `${state.options.angle}°`;
  }

  slider.addEventListener("input", () => {
    state = Core.setOption(state, "angle", Number(slider.value));
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    syncControls();
    render();
  });

  board.onTheme(render);
  syncControls();
  render();
})();
