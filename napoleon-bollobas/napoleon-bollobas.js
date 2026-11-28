"use strict";

/*
 * Napoleon Bollobas — the drawing and input only.  All the geometry, the
 * applet's two checkboxes and its frozen-diagram quirk live in
 * napoleon-bollobas-core.js.
 *
 * The stage is one SVG: triangle ABC, the three equilateral triangles on its
 * sides (dashed), the six vectors a, ja, b, jb, c, jc from the page's proof,
 * and the three arrows around Napoleon's triangle A'B'C'.  "emphasis" swaps
 * which of the last two sets is drawn bright, exactly as the Java checkboxes
 * do.  Every shape is created once and only updated on a redraw, so a dragged
 * corner keeps keyboard focus.
 */

(function () {
  const Core = NapoleonBollobasCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("names");
  const emphasisBox = document.getElementById("emphasis");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.refresh(Core.start({}));

  /* Back to front: guides, the given triangle, vectors, A'B'C', dots, text. */
  const guides = board.layer("guides");
  const body = board.layer("body");
  const vectors = board.layer("vectors");
  const napoleon = board.layer("napoleon");
  const dots = board.layer("dots");
  const texts = board.layer("texts");
  const top = board.layer("handles");

  const triangle = board.polygon([state.A, state.B, state.C], "abc", body);
  const equiSides = [0, 1, 2].map(() => [
    board.segment(state.A, state.B, "equi", guides),
    board.segment(state.A, state.B, "equi", guides),
  ]);
  const apexDots = [0, 1, 2].map(() => board.point(state.A, "apex-dot", 3.5, dots));
  const centerDots = [0, 1, 2].map(() => board.point(state.A, "center-dot", 4, dots));

  /** An arrow is a line plus a small solid head at its end. */
  function arrow(cls, layer) {
    return {
      line: board.segment(state.A, state.B, cls, layer),
      head: board.polygon([state.A, state.A, state.A], cls + "-head", layer),
      set(p, q) {
        this.line.set(p, q);
        const dx = q.x - p.x, dy = q.y - p.y;
        const n = Math.hypot(dx, dy) || 1;
        const ux = dx / n, uy = dy / n;
        const base = { x: q.x - 9 * ux, y: q.y - 9 * uy };
        this.head.set([
          q,
          { x: base.x - 3.5 * uy, y: base.y + 3.5 * ux },
          { x: base.x + 3.5 * uy, y: base.y - 3.5 * ux },
        ]);
      },
      show(on) { this.line.show(on); this.head.show(on); return this; },
    };
  }

  /* The page's six vectors, in the order A'B = ja, B'C = jb, C'A = jc and
   * their partners CA' = a, AB' = b, BC' = c. */
  const vec = [0, 1, 2, 3, 4, 5].map(() => arrow("vec", vectors));
  const nap = [0, 1, 2].map(() => arrow("nap", napoleon));

  const labelKeys = ["A", "B", "C", "A\u2033", "B\u2033", "C\u2033", "A\u2031", "B\u2031", "C\u2031"];
  const labels = {};
  for (const key of labelKeys) labels[key] = board.label(state.A, key, "point-label", 7, -7, texts);

  function outward(from, p, size) {
    const dx = p.x - from.x, dy = p.y - from.y;
    const n = Math.hypot(dx, dy) || 1;
    return { x: (dx / n) * size, y: (dy / n) * size };
  }

  /** #status is how the player's record sees an explored illustration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function handle(name) {
    return board.handle(name, state[name], {
      step: 5, shift: 15, r: 9, layer: top,
      clamp: (p) => Core.clamp(p),
      label: `Corner ${name}. Drag it, or focus it and use the arrow keys to move the triangle.`,
      describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)} in the drawing`,
      onMove: (p, which) => {
        state = Core.refresh(Core.move(state, which, p));
        render();
      },
    });
  }
  const handles = { A: handle("A"), B: handle("B"), C: handle("C") };

  function render() {
    const g = Core.geometry(state);
    if (!g) {
      say("Move A, B or C.", null);
      if (window.Track) window.Track.state(state);
      return;
    }
    for (const name of ["A", "B", "C"]) handles[name].set(state[name]);

    triangle.set([g.A, g.B, g.C]);
    const sides = [[g.apex[0], g.B, g.C], [g.apex[1], g.C, g.A], [g.apex[2], g.A, g.B]];
    for (let i = 0; i < 3; i++) {
      equiSides[i][0].set(sides[i][0], sides[i][1]);
      equiSides[i][1].set(sides[i][0], sides[i][2]);
      apexDots[i].set(g.apex[i]);
      centerDots[i].set(g.centers[i]);
    }

    /* The six arrows close into the three small parallelograms of the proof. */
    const v = g.vectors;
    const pairs = [
      [g.centers[2], g.A], [g.B, g.centers[2]],
      [g.centers[0], g.B], [g.C, g.centers[0]],
      [g.centers[1], g.C], [g.A, g.centers[1]],
    ];
    for (let i = 0; i < 6; i++) vec[i].set(pairs[i][0], pairs[i][1]);
    for (let i = 0; i < 3; i++) {
      nap[i].set(g.centers[i], g.centers[(i + 1) % 3]);
    }
    /* "emphasis" swaps the bright and the grey sets, as in the Java panel. */
    vectors.setAttribute("data-emphasis", state.options.emphasis ? "off" : "on");
    napoleon.setAttribute("data-emphasis", state.options.emphasis ? "on" : "off");

    const mid = Core.barycenter(g.A, g.B, g.C);
    const points = [g.A, g.B, g.C, g.apex[0], g.apex[1], g.apex[2],
      g.centers[0], g.centers[1], g.centers[2]];
    for (let i = 0; i < labelKeys.length; i++) {
      const away = outward(mid, points[i], 13);
      labels[labelKeys[i]].set(points[i], labelKeys[i], away.x - 4, away.y - 4);
      labels[labelKeys[i]].show(state.options.names);
    }

    say(Core.describe(state), state.explored ? "done" : null);
    // Board units, not screen pixels, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: g.A, B: g.B, C: g.C,
        apex: g.apex, centers: g.centers,
        vectors: v, options: state.options, frozen: g.frozen,
      });
    }
  }

  for (const [id, key] of [["names", "names"], ["emphasis", "emphasis"]]) {
    document.getElementById(id).addEventListener("change", (e) => {
      state = Core.setOption(state, key, e.target.checked);
      render();
    });
  }
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    namesBox.checked = state.options.names;
    emphasisBox.checked = state.options.emphasis;
    render();
  });

  // SVG colours are CSS classes, but keep the shared redraw hook alive.
  board.onTheme(render);
  namesBox.checked = state.options.names;
  emphasisBox.checked = state.options.emphasis;
  render();
})();
