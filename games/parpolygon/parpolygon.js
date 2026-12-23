"use strict";

/*
 * The page for Parpolygon: drawing and input only; the construction lives in
 * parpolygon-core.js. Six focusable corner handles drive the left hexagon;
 * the two translated copies and their alternate-corner triangles are redrawn
 * from the core's plain-data answer. Hint reproduces the applet's checkbox
 * (its dashed dissection lines) and Reset is a new convenience button. There
 * is no win or loss: the picture counts as explored after one change.
 */

(function () {
  const Core = ParpolygonCore;
  const statusEl = document.getElementById("status");
  const hintBtn = document.getElementById("hintBtn");
  const resetBtn = document.getElementById("resetBtn");
  const board = Geom.board("board");

  const layers = {
    guides: board.layer("guides"),
    left: board.layer("left"),
    copies: board.layer("copies"),
    triangles: board.layer("triangles"),
    cuts: board.layer("cuts"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };
  layers.guides.setAttribute("clip-path", "url(#left-half)");

  let state = Core.start();
  const indices = Array.from({ length: Core.N }, (_, i) => i);

  /** Status text and the record's 'done' marker, together. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Every SVG node is made once and only re-set on a redraw, so keyboard
   * focus stays on the handle the player is moving. */
  const guides = indices.map(() => board.line(state.P[0], state.P[1], "guide-line", layers.guides));
  const leftShape = board.polygon(state.P, "poly-shape", layers.left);
  const copies = [0, 1].map(() => board.polygon(state.P, "copy-shape", layers.copies));
  const triangles = [0, 1].map(() => board.polygon(state.P, "vertex-triangle", layers.triangles));
  const cuts = indices.map(() => board.segment(state.P[0], state.P[1], "cut-line", layers.cuts));
  const vertexDots = indices.concat(indices).map(() => board.point(state.P[0], "vertex-dot", 4, layers.dots));
  const cutDots = indices.map(() => board.point(state.P[0], "cut-dot", 4.5, layers.dots));
  const offsets = [[-16, -12], [-6, -16], [7, -12], [7, 21], [-3, 22], [-17, 20]];
  const labels = indices.map((i) => board.label(state.P[i], Core.NAMES[i],
    "corner-label", offsets[i][0], offsets[i][1], layers.labels));

  const handles = indices.map((i) => board.handle("P" + (i + 1), state.P[i], {
    r: 16,
    step: 4,
    shift: 5,
    layer: layers.handles,
    label: "Corner " + (i + 1) + ". Drag it, or focus it and use the arrow keys to move it",
    describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
    clamp: (p) => Core.clampPoint(p),
    onMove: (p) => apply({ type: "point", index: i, point: p },
      "Corner " + (i + 1) + " moved; the two yellow triangles still have equal area. {detail}"),
  }));

  function draw() {
    const g = Core.compute(state);
    const allDots = g.Qu.concat(g.Qd);

    guides.forEach((line, i) => line.set(g.P[i], g.P[(i + 1) % Core.N]));
    leftShape.set(g.P);
    copies[0].set(g.Qu);
    copies[1].set(g.Qd);
    g.triangles.forEach((t, i) => triangles[i].set(t.vertices));

    cuts.forEach((line, i) => {
      const cut = g.hintLines[i];
      const ok = Core.finite(cut.a) && Core.finite(cut.b);
      line.set(ok ? cut.a : g.P[0], ok ? cut.b : g.P[1]).show(state.hint && ok);
    });
    cutDots.forEach((dot, i) => {
      const p = g.T[i];
      const ok = Core.finite(p);
      dot.set(ok ? p : g.P[0]).show(state.hint && ok);
    });
    vertexDots.forEach((dot, i) => dot.set(allDots[i]));
    handles.forEach((h, i) => h.set(state.P[i]));
    labels.forEach((label, i) => label.set(state.P[i]));
  }

  function statusText(note) {
    if (note) {
      const c = Core.claims(state);
      const detail = "Triangle areas " + Math.round(c.even).toLocaleString() + " and " +
        Math.round(c.odd).toLocaleString() + " square units; the small triangle has sides " +
        c.smallSides.map((s) => Math.round(s)).join(", ") + ".";
      return note.replace("{detail}", detail);
    }
    if (state.hint) {
      const c = Core.claims(state);
      return "Hint on: dashed lines cut each yellow triangle into three parallelograms and a small triangle with sides " +
        c.smallSides.map((s) => Math.round(s)).join(", ") + ".";
    }
    return "Drag any numbered corner. The left hexagon keeps its opposite sides parallel; the two copies on the right show the triangles on alternating corners.";
  }

  function render(note) {
    draw();
    hintBtn.setAttribute("aria-pressed", String(state.hint));
    say(statusText(note), Core.result(state));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      say("That move was not possible. Try a point inside the board.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  hintBtn.addEventListener("click", () => apply({ type: "hint" },
    state.hint
      ? "Hint off: only the two copies and their yellow triangles are shown."
      : "Hint on: the dashed lines cut each yellow triangle into three parallelograms and a small triangle. {detail}"));

  resetBtn.addEventListener("click", () => apply({ type: "reset" },
    "New picture: a fresh six-sided parpolygon with parallel opposite sides. The Hint setting is kept. {detail}"));

  // Classes take their colours from the site's tokens; redrawing keeps the
  // saved position and the focused handle in sync after a theme flip.
  board.onTheme(() => draw());
  render();
})();
