"use strict";

/*
 * The page for Projective Quadri: drawing and input only; the construction is
 * in projective-quadri-core.js. Eight focusable handles sit on the board: four
 * free corners A-D and four riders K, L, M, N that slide along their sides.
 * Every redraw draws the diagonals, the four lines through P, the two pairs
 * of crossed chords and the highlighted line E-P-E'. There is no win or loss: the
 * picture counts as explored after the first change.
 */

(function () {
  const Core = ProjectiveQuadriCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    sides: board.layer("sides"),
    diagonals: board.layer("diagonals"),
    cevians: board.layer("cevians"),
    chords: board.layer("chords"),
    axis: board.layer("axis"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line and the "done" marker, in one place for the player's record. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const sides = Core.CORNERS.map(() => board.segment(state.A, state.B, "side", layers.sides));
  const diagonals = [0, 1].map(() => board.segment(state.A, state.C, "diagonal", layers.diagonals));
  const cevians = Core.RIDERS.map(() => board.line(state.A, state.B, "cevian", layers.cevians));
  const chords = [0, 1].map(() => board.segment(state.A, state.B, "chord", layers.chords));
  const primedChords = [0, 1].map(() => board.segment(state.A, state.B, "primed-chord", layers.chords));
  const axis = board.line(state.A, state.B, "collinear-line", layers.axis);
  const mainDots = ["P", "E", "Ep"].map(() => board.point(state.A, "main-dot", 6, layers.dots));
  const primeDots = Core.RIDERS.map(() => board.point(state.A, "prime-dot", 4.5, layers.dots));

  const offsets = {
    A: [-17, -10], B: [-5, -13], C: [7, -9], D: [-8, 21],
    K: [7, -10], L: [7, -10], M: [7, -10], N: [7, -10],
    "K'": [7, -10], "L'": [7, -10], "M'": [7, -10], "N'": [7, -10],
    P: [8, -8], E: [-21, -8], "E'": [8, -8],
  };
  const labels = {};
  for (const name of Core.NAMES) {
    const [dx, dy] = offsets[name];
    labels[name] = board.label(state.A, name, "point-label", dx, dy, layers.labels);
  }

  function visible(p) {
    return Core.finite(p) && p.x >= -20 && p.x <= state.width + 20 &&
      p.y >= -20 && p.y <= state.height + 20;
  }

  function labelAt(name, p, show) {
    labels[name].set(visible(p) ? p : state.A).show(show && visible(p));
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    const rider = Core.RIDERS.includes(name);
    handles[name] = board.handle(name, state[name], {
      r: 14,
      step: 3,
      shift: 5,
      cls: "geom-handle " + (rider ? "rider-handle" : "corner-handle"),
      layer: layers.handles,
      label: rider
        ? "Point " + name + ". Drag it along side " + Core.SIDES[name].first + Core.SIDES[name].second +
          ", or focus it and use the arrow keys to move it."
        : "Corner " + name + ". Drag it, or focus it and use the arrow keys to move it.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => rider
        ? (Core.riderPoint(q, name, state) || state[name])
        : Core.clampPoint(q, state.width, state.height),
      onMove: (p, which) => apply({ type: "point", name: which, point: p },
        (rider ? which + " slid along its side" : which + " moved") +
        " to (" + Math.round(p.x) + ", " + Math.round(p.y) + "); E, P and E' stay on the highlighted line."),
    });
  }

  const namesBtn = document.getElementById("namesBtn");

  /** Rebuild every drawn object from the plain position. */
  function draw() {
    const g = Core.compute(state);
    g.sides.forEach((line, i) => sides[i].set(line.a, line.b));
    g.diagonals.forEach((line, i) => diagonals[i].set(line.a, line.b));
    g.cevians.forEach((line, i) => {
      cevians[i].set(line.a, line.b).show(Core.finite(line.b));
    });
    g.crossChords.forEach((line, i) => chords[i].set(line.a, line.b));
    g.primedChords.forEach((line, i) => {
      primedChords[i].set(line.a, line.b).show(Core.finite(line.b));
    });
    axis.set(g.E, g.Ep).show(!g.lineEEp.nan);

    ["P", "E", "Ep"].forEach((name, i) => {
      const p = g[name];
      mainDots[i].set(p).show(visible(p));
    });
    ["Kp", "Lp", "Mp", "Np"].forEach((name, i) => {
      const p = g[name];
      primeDots[i].set(p).show(visible(p));
    });

    const named = state.names;
    for (const name of Core.HANDLES) {
      handles[name].set(state[name]);
      labelAt(name, state[name], named);
    }
    labelAt("K'", g.Kp, named && !g.nan.Kp);
    labelAt("L'", g.Lp, named && !g.nan.Lp);
    labelAt("M'", g.Mp, named && !g.nan.Mp);
    labelAt("N'", g.Np, named && !g.nan.Np);
    labelAt("P", g.P, named && !g.nan.P);
    labelAt("E", g.E, named && !g.nan.E);
    labelAt("E'", g.Ep, named && !g.nan.Ep);
  }

  function statusText() {
    const g = Core.compute(state);
    if (g.nan.P || g.nan.E || g.nan.Ep || g.nan.Kp || g.nan.Lp || g.nan.Mp || g.nan.Np) {
      return "Two lines are parallel or two points are on top of each other, so a crossing has run off " +
        "the picture. Drag a point to bring it back.";
    }
    return state.names
      ? "E, P and E' lie on the highlighted line. K', L', M' and N' sit on the opposite sides."
      : "E, P and E' lie on the highlighted line. Press Show names to label the points.";
  }

  /** Redraw, speak the picture and save the position for the tutor. */
  function render(note) {
    draw();
    namesBtn.setAttribute("aria-pressed", String(state.names));
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That point cannot be moved there; try another spot on the board.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  namesBtn.addEventListener("click", () => {
    const value = !state.names;
    apply({ type: "option", name: "names", value },
      value ? "Names are on: every point, including E and E', is labelled."
            : "Names are off: only the coloured points and lines are shown.");
  });
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the starting quadrilateral. Show names stays as you set it."));

  // SVG classes use the site's colour tokens; redrawing keeps focus and the
  // saved position in sync when the theme changes.
  board.onTheme(() => draw());
  render();
})();
