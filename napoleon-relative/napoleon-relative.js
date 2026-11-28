"use strict";

/*
 * Napoleon's Relatives — drawing and input only. Every construction, option
 * and measured claim lives in napoleon-relative-core.js.
 *
 * The stage is one SVG in the applet's own 640 by 460 coordinates: ABC with
 * the three outer apexes A″B″C″, the midpoint triangle AₘBₘCₘ, the highlighted
 * relative triangle (one of ABₘCₘ, AₘBCₘ, AₘBₘC), and the red A*B*C*. Shapes
 * are created once and only updated on redraw, so a dragged corner keeps focus.
 */

(function () {
  const Core = NapoleonRelativeCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("names");
  const resetBtn = document.getElementById("resetBtn");
  const whichBtns = [0, 1, 2].map((i) => document.getElementById("which" + i));

  let state = Core.start();

  /* Back to front: translucent fills, construction lines, dots, names, handles. */
  const fills = board.layer("fills");
  const lines = board.layer("lines");
  const dots = board.layer("dots");
  const texts = board.layer("texts");
  const top = board.layer("handles");

  const specialFill = board.polygon([state.A, state.B, state.C], "special-fill", fills);
  const apexTri = board.polygon([state.A, state.B, state.C], "apex-tri", lines);
  const spokes = [0, 1, 2, 3, 4, 5].map(() => board.segment(state.A, state.B, "spoke", lines));
  const medians = [0, 1, 2].map(() => board.segment(state.A, state.B, "median", lines));
  const starLine = board.polygon([state.A, state.B, state.C], "star-line", lines);
  const abc = board.polygon([state.A, state.B, state.C], "abc", lines);
  const starFill = board.polygon([state.A, state.B, state.C], "star-fill", fills);

  const apexDots = [0, 1, 2].map(() => board.point(state.A, "apex-dot", 5, dots));
  const midDots = [0, 1, 2].map(() => board.point(state.A, "mid-dot", 5, dots));
  const starDots = [0, 1, 2].map(() => board.point(state.A, "star-dot", 5, dots));

  const labelKeys = ["A", "B", "C", "A\u2033", "B\u2033", "C\u2033", "A\u2098", "B\u2098", "C\u2098", "A*", "B*", "C*"];
  const labels = {};
  for (const key of labelKeys) labels[key] = board.label(state.A, key, "point-label", 10, -9, texts);

  const handle = (name) => board.handle(name, state[name], {
    r: 16, step: 5, shift: 15, layer: top,
    clamp: (p) => Core.clamp(p),
    label: `Corner ${name}. Drag it, or focus it and use the arrow keys to move the triangle.`,
    describe: (p) => `at ${Math.round(p.x)} across, ${Math.round(p.y)} down`,
    onMove: (p, which) => {
      state = Core.move(state, which, p);
      render();
    },
  });
  const handles = { A: handle("A"), B: handle("B"), C: handle("C") };

  /** The line under the picture. A demo has no win or loss to announce. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function away(from, p, size) {
    const dx = p.x - from.x, dy = p.y - from.y;
    const n = Math.hypot(dx, dy) || 1;
    return { dx: (dx / n) * size - 4, dy: (dy / n) * size - 4 };
  }

  function render() {
    for (const name of ["A", "B", "C"]) handles[name].set(state[name]);
    whichBtns.forEach((btn, i) => btn.setAttribute("aria-pressed", String(i === state.options.which)));
    namesBox.checked = state.options.names;

    const g = Core.geometry(state);
    if (!g) {
      for (const s of [specialFill, apexTri, starFill, starLine, abc]
        .concat(spokes, medians, apexDots, midDots, starDots)) s.show(false);
      for (const key of labelKeys) labels[key].show(false);
      say(Core.describe(state), state.explored ? "done" : null);
      if (window.Track) window.Track.state(state);
      return;
    }

    const which = state.options.which;
    const special = g.relatives[which];
    specialFill.show(true).set(special);
    apexTri.show(true).set(g.apexes);
    g.spokes.forEach((s, i) => spokes[i].show(true).set(s[0], s[1]));
    g.medians(which).forEach((m, i) => medians[i].show(true).set(m[0], m[1]));
    starFill.show(true).set(g.star);
    starLine.show(true).set(g.star);
    abc.show(true).set([g.A, g.B, g.C]);

    g.apexes.forEach((p, i) => apexDots[i].show(true).set(p));
    g.middles.forEach((p, i) => midDots[i].show(true).set(p));
    g.star.forEach((p, i) => starDots[i].show(true).set(p));

    const mid = Core.barycenter(g.A, g.B, g.C);
    const group = [
      [[g.A, g.B, g.C], 26], [[g.Ap, g.Bp, g.Cp], 27],
      [[g.Am, g.Bm, g.Cm], 25], [[g.Aq, g.Bq, g.Cq], 25],
    ];
    let n = 0;
    for (const [tri, size] of group) {
      for (const p of tri) {
        const key = labelKeys[n++];
        labels[key].show(state.options.names);
        const v = away(mid, p, size);
        labels[key].set(p, key, v.dx, v.dy);
      }
    }

    say(Core.describe(state), state.explored ? "done" : null);
    // Board units, not screen pixels, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: g.A, B: g.B, C: g.C,
        Ap: g.Ap, Bp: g.Bp, Cp: g.Cp,
        Am: g.Am, Bm: g.Bm, Cm: g.Cm,
        Aq: g.Aq, Bq: g.Bq, Cq: g.Cq,
        star: g.star, highlighted: special,
        options: state.options, claims: g.claims, measures: g.measures,
      });
    }
  }

  function newDiagram() {
    state = Core.reset(state);
    render();
  }

  whichBtns.forEach((btn, i) => btn.addEventListener("click", () => {
    state = Core.setOption(state, "which", i);
    render();
  }));
  namesBox.addEventListener("change", () => {
    state = Core.setOption(state, "names", namesBox.checked);
    render();
  });
  resetBtn.addEventListener("click", newDiagram);
  document.addEventListener("keydown", (e) => {
    if ((e.key === "r" || e.key === "R") && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) {
      newDiagram();
    }
  });

  board.onTheme(render);
  render();
})();
