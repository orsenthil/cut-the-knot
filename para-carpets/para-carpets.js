"use strict";

/*
 * The page for Para Carpets: drawing and input only. All the geometry and all
 * the drags live in para-carpets-core.js. Five focusable handles move the four
 * corners (sideways, as the applet's Fix(2) does) and M along the diagonal;
 * the two "carpet" colours are redrawn from the position after every change.
 * The "names" and "hint" checkboxes match the applet's two checkboxes. There
 * is no win or loss: the picture counts as explored after the first change.
 */

(function () {
  const Core = ParaCarpetsCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    carpets: board.layer("carpets"),
    outline: board.layer("outline"),
    hints: board.layer("hints"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line and "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const first = Core.compute(state);
  const carpets = first.triangles.map((t) =>
    board.polygon(t.points, "carpet carpet-" + t.color, layers.carpets));
  const outline = ["AB", "BC", "CD", "DA"].map(() =>
    board.segment(state.A, state.B, "outline", layers.outline));
  const diagonal = board.segment(state.B, state.D, "diagonal", layers.outline);
  const joinAM = board.segment(state.A, state.M, "join-line", layers.outline);
  const joinCM = board.segment(state.C, state.M, "join-line", layers.outline);
  const hintAE = board.segment(state.A, first.E, "hint-line", layers.hints);
  const hintCF = board.segment(state.C, first.F, "hint-line", layers.hints);
  const hintDots = [board.point(first.E, "hint-dot", 4, layers.hints),
    board.point(first.F, "hint-dot", 4, layers.hints)];

  const offsets = { A: [-17, -10], B: [7, -10], C: [7, 20], D: [-17, 20], M: [9, -9], E: [7, -8], F: [7, -8] };
  const labels = {};
  for (const name of Object.keys(offsets)) {
    const [dx, dy] = offsets[name];
    labels[name] = board.label(state.A, name, "point-label", dx, dy, layers.labels);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: name === "M" ? 13 : 12,
      step: 4,
      shift: 5,
      cls: "geom-handle " + (name === "M" ? "m-handle" : "vertex-handle"),
      layer: layers.handles,
      label: name === "M"
        ? "Point M on diagonal BD. Drag it, or focus it and use the arrow keys to slide it along the diagonal."
        : "Corner " + name + ". Drag it sideways, or focus it and use the left and right arrow keys.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  const fmt = (n) => Math.round(n).toLocaleString("en-US");

  function statusText() {
    const g = Core.compute(state);
    const a = Core.areas(state);
    if (!g.inside) {
      return "M has gone past the diagonal's end, so the carpets are hidden. Drag M back between B and D.";
    }
    // Once A has been dragged past B, Compute's dcmpg branch exchanges the
    // drawn x of A/B and C/D. The matching pairs then change, so say what is
    // actually on screen instead of repeating the page's normal-case pairing.
    if (g.A.x !== state.A.x) {
      return `Corners A and B have crossed, so the drawn labels swap. Areas are AMB ${fmt(a.AMB)}, CMB ${fmt(a.CMB)}, AMD ${fmt(a.AMD)} and CMD ${fmt(a.CMD)} square units; AMB matches AMD and CMB matches CMD.`;
    }
    return `M is ${Math.round(100 * g.coef)}% of the way along BD. AMB and CMB both cover ${fmt(a.AMB)} square units; AMD and CMD both cover ${fmt(a.AMD)}.`;
  }

  function draw() {
    const g = Core.compute(state);
    const showCarpets = g.inside;

    g.triangles.forEach((t, i) => {
      carpets[i].set(t.points).show(showCarpets);
    });
    const sides = [[g.A, g.B], [g.B, g.C], [g.C, g.D], [g.D, g.A]];
    outline.forEach((seg, i) => seg.set(sides[i][0], sides[i][1]));
    diagonal.set(g.B, g.D);
    joinAM.set(g.M, g.A);
    joinCM.set(g.M, g.C);

    hintAE.set(g.A, g.E).show(state.showHint);
    hintCF.set(g.C, g.F).show(state.showHint);
    hintDots[0].set(g.E).show(state.showHint);
    hintDots[1].set(g.F).show(state.showHint);

    const cornerLabels = { A: g.A, B: g.B, C: g.C, D: g.D };
    for (const name of Object.keys(cornerLabels)) {
      labels[name].set(cornerLabels[name]).show(state.showNames);
    }
    // The applet hides M's name when it sits close to B or D, and names the
    // perpendicular feet only when both names and hint are ticked.
    const mFar = Core.dist(state.M, state.B) > 10 && Core.dist(state.M, state.D) > 10;
    labels.M.set(g.M).show(state.showNames && mFar && g.inside);
    labels.E.set(g.E).show(state.showNames && state.showHint &&
      Core.dist(g.E, state.D) > 10 && Core.dist(g.E, state.M) > 10);
    labels.F.set(g.F).show(state.showNames && state.showHint &&
      Core.dist(g.F, state.B) > 10 && Core.dist(g.F, state.M) > 10);

    for (const name of Core.HANDLES) handles[name].set(state[name]);
  }

  /** Redraw, speak what is on screen and save the position for the record. */
  function render(note) {
    draw();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("The diagonal has collapsed: drag B or D away first, then move M.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  document.getElementById("names").addEventListener("change", (e) =>
    apply({ type: "option", name: "showNames" },
      e.target.checked ? "Names shown: A, B, C, D and M." : "Names hidden."));
  document.getElementById("hint").addEventListener("change", (e) =>
    apply({ type: "option", name: "showHint" },
      e.target.checked ? "Hint shown: AE and CF are perpendicular to BD, and AE = CF." : "Hint hidden."));
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "A fresh parallelogram and a fresh M at 60% of the diagonal."));

  // Colours come from the site's tokens, but redrawing keeps focus and the
  // saved position in step with a theme flip.
  board.onTheme(() => draw());
  render();
})();
