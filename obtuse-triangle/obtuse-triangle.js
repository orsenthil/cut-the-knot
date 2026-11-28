"use strict";

/*
 * Obtuse Triangle — the drawing and input, with all the geometry in
 * obtuse-triangle-core.js. The circle, the three diameters AA', BB', CC', the
 * antipode dots and the six names are redrawn from the core. Choosing a triple
 * in the Choice highlights it, and the old applet's Show-hint checkbox shades
 * each chosen vertex's semicircle (drawn around its antipode) and shows its
 * diameter. A, B and C are draggable handles kept on the circle by the core;
 * Geom gives them pointer dragging, focus and arrow-key movement.
 */

(function () {
  const Core = ObtuseTriangleCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const tripleEl = document.getElementById("triple");
  const hintEl = document.getElementById("hint");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start({});

  /* Back to front: the shaded semicircles, the circle and diameters, the
   * highlighted triple, the fixed dots and names, then the draggable handles. */
  const shading = board.layer("shading");
  const guides = board.layer("guides");
  const shapes = board.layer("shapes");
  const marks = board.layer("marks");
  const names = board.layer("names");
  const handlesLayer = board.layer("handles");

  const circum = board.circle(Core.CIRCLE.c, Core.RADIUS, "circum", guides);
  const diameters = ["A", "B", "C"].map(() => board.segment(Core.CENTER, Core.CENTER, "diameter", guides));
  const chosen = board.polygon([Core.CENTER, Core.CENTER, Core.CENTER], "chosen-triangle", shapes);

  // FillSemicircle() draws one translucent half-disc and returns the two ends
  // of its diameter; ShowHint() draws those three diameters.
  const halfDiscs = [0, 1, 2].map(() => board.el("path", { d: "" }, "half-disc", shading));
  const hintLines = [0, 1, 2].map(() => board.segment(Core.CENTER, Core.CENTER, "hint-diameter", shading));

  const antiDots = ["Ap", "Bp", "Cp"].map(() => board.point(Core.CENTER, "anti-dot", 4, marks));
  const labelText = {
    A: "A", B: "B", C: "C", Ap: "A'", Bp: "B'", Cp: "C'",
  };
  const labels = {};
  for (const key of Object.keys(labelText)) {
    const primed = key.length > 1;
    labels[key] = board.label(Core.CENTER, labelText[key], "point-label",
      primed ? 6 : -14, primed ? 17 : -12, names);
  }

  /** A half-disc path: the arc from `from` to `to` through the antipode,
   *  closed by a straight line back through the circle's centre. */
  function discPath(half) {
    const c = Core.CENTER;
    return `M ${half.from.x} ${half.from.y} A ${Core.RADIUS} ${Core.RADIUS} 0 0 0 ${half.to.x} ${half.to.y} L ${c.x} ${c.y} Z`;
  }

  /**
   * `#status` is how the player's record sees an explored picture. The applet
   * wrote one word (obtuse, acute, right) for the chosen triangle; the line
   * here also gives the count behind the page's 6/8 claim.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const g = Core.geometry(state);
    const on = g.selection >= 0 && state.hint;
    const showHint = !!on;

    circum.set(g.circle.c, g.circle.r);
    const keys = ["A", "B", "C"];
    for (let i = 0; i < 3; i++) handles[i].set(state[keys[i]]);
    const originals = [g.A, g.B, g.C];
    const antipodes = [g.Ap, g.Bp, g.Cp];
    for (let i = 0; i < 3; i++) {
      diameters[i].set(originals[i], antipodes[i]);
      antiDots[i].set(antipodes[i]);
    }

    chosen.set(g.selection < 0 ? [g.A, g.A, g.A] : g.selected.points);
    chosen.show(g.selection >= 0);

    for (let i = 0; i < 3; i++) {
      if (showHint) {
        const half = Core.semicircle(g.selected.points[i], g.circle);
        halfDiscs[i].setAttribute("d", discPath(half));
        halfDiscs[i].style.display = "";
        hintLines[i].set(half.from, half.to);
        hintLines[i].show(true);
      } else {
        halfDiscs[i].style.display = "none";
        hintLines[i].show(false);
      }
    }

    labels.A.set(g.A);
    labels.B.set(g.B);
    labels.C.set(g.C);
    labels.Ap.set(g.Ap);
    labels.Bp.set(g.Bp);
    labels.Cp.set(g.Cp);

    say(Core.describe(state), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: g.A, B: g.B, C: g.C, Ap: g.Ap, Bp: g.Bp, Cp: g.Cp,
        circle: g.circle, selection: g.selection,
        triple: g.selected ? g.selected.name : null,
        verdict: g.selected ? g.selected.word : null,
        counts: g.counts, hint: state.hint,
      });
    }
  }

  const handles = ["A", "B", "C"].map((name) => board.handle(name, state[name], {
    step: 4,
    shift: 12,
    r: 10,
    layer: handlesLayer,
    clamp: (p) => Core.project(p),
    label: `Point ${name} on the circle. Drag it, or focus it and move it with the arrow keys.`,
    describe: (p) => `at (${Math.round(p.x)}, ${Math.round(p.y)}). ${Core.describe(state)}`,
    onMove: (p, which) => {
      state = Core.move(state, which, p);
      render();
    },
  }));

  tripleEl.addEventListener("change", () => {
    state = Core.setSelection(state, Number(tripleEl.value));
    // The applet enables "Show hint" only when a named triple is selected.
    hintEl.disabled = state.selection < 0;
    render();
  });
  hintEl.addEventListener("change", () => {
    state = Core.setHint(state, hintEl.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    tripleEl.value = String(state.selection + 1);
    hintEl.checked = state.hint;
    hintEl.disabled = state.selection < 0;
    render();
  });

  board.onTheme(render);
  render();
})();
