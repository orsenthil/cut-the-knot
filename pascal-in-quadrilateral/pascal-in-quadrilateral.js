"use strict";

/*
 * The page for Pascal in a Cyclic Quadrilateral: drawing and input only. The
 * construction is in pascal-in-quadrilateral-core.js. Four focusable handles
 * A, B, C and D sit on a 600 by 550 board; D is held on the circumcircle of
 * the other three, exactly as the applet's RestrictToCircle does. Every
 * redraw rebuilds the two diagonals, the four perpendiculars, E, F, X and
 * the blue line through them. There is no win or loss: the picture counts as
 * explored after the first change.
 */

(function () {
  const Core = PascalInQuadrilateralCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    guides: board.layer("guides"),
    circle: board.layer("circle"),
    perp: board.layer("perp"),
    hexagon: board.layer("hexagon"),
    ef: board.layer("ef"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line and "done" marker, in one place for the player's record. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const diagonals = [0, 1].map(() => board.line(state.A, state.C, "diagonal", layers.guides));
  const circle = board.circle(state.A, 1, "circumcircle", layers.circle);
  const perpLines = ["A", "B", "C", "D"].map(() => board.line(state.A, state.C, "perp-line", layers.perp));
  const diameters = [0, 1].map(() => board.line(state.A, state.C, "diameter", layers.hexagon));
  const hexSides = Array.from({ length: 6 }, () => board.line(state.A, state.C, "hex-side", layers.hexagon));
  const efLine = board.line(state.A, state.C, "ef-line", layers.ef);
  const crossDots = ["E", "F", "X", "O"].map(() => board.point(state.A, "cross-dot", 6, layers.dots));
  const rightAngles = Array.from({ length: 4 }, () =>
    board.rightAngle(state.A, state.B, state.C, 12, "right-angle", layers.dots));

  const offsets = {
    A: [-17, -9], B: [-5, -12], C: [6, -9], D: [-8, 20],
    E: [8, -8], F: [-22, -8], X: [-22, -7], O: [7, 16],
    "A'": [7, 4], "D'": [7, 4],
  };
  const labels = {};
  for (const name of [...Core.HANDLES, "E", "F", "X", "O", "A'", "D'"]) {
    const [dx, dy] = offsets[name];
    labels[name] = board.label(state.A, name, "point-label", dx, dy, layers.labels);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 12,
      step: 3,
      shift: 5,
      cls: "geom-handle " + (name === "D" ? "circle-handle" : "free-handle"),
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys to move it.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => Core.clampPoint(q, state.width, state.height),
      onMove: (p, which) => apply({ type: "point", name: which, point: p },
        `${which} moved to (${Math.round(p.x)}, ${Math.round(p.y)}); E, F, X and O follow the blue line.`),
    });
  }

  const buttons = {
    names: document.getElementById("namesBtn"),
    statement: document.getElementById("statementBtn"),
    hint: document.getElementById("hintBtn"),
  };

  function visible(p) {
    return Core.finite(p) && p.x >= -20 && p.x <= state.width + 20 && p.y >= -20 && p.y <= state.height + 20;
  }

  function labelAt(name, p, show) {
    labels[name].set(visible(p) ? p : state.A).show(show && visible(p));
  }

  function draw() {
    const g = Core.compute(state);
    diagonals[0].set(state.A, state.C);
    diagonals[1].set(state.B, state.D);
    circle.set(g.circle, g.circle.r);

    for (const [i, key] of ["A", "B", "C", "D"].entries()) {
      const line = g.lines[key];
      perpLines[i].set(line.a, line.b);
    }

    efLine.set(g.E, g.F).show(!g.lineEF.nan);

    const hex = [state.A, state.B, g.Dp, state.D, state.C, g.Ap];
    diameters[0].set(state.A, g.Ap).show(state.hint && !g.nan.X);
    diameters[1].set(state.D, g.Dp).show(state.hint && !g.nan.X);
    for (let i = 0; i < 6; i++) {
      hexSides[i].set(hex[i], hex[(i + 1) % 6]).show(state.hint && !g.nan.X);
    }

    const dots = [g.E, g.F, g.X, g.circle];
    crossDots.forEach((dot, i) => dot.set(dots[i]).show(!g.noDraw && visible(dots[i])));
    const corners = [
      [g.F, state.A, g.H, state.C],
      [g.E, state.B, g.H, state.D],
      [g.E, state.C, g.G, state.A],
      [g.F, state.D, g.G, state.B],
    ];
    rightAngles.forEach((mark, i) => {
      const [v, p, q, r] = corners[i];
      const show = state.statement && !g.noDraw && [v, p, q, r].every(visible);
      mark.set(v, p, q, 12).show(show);
    });

    const allNames = state.names && !g.noDraw;
    for (const name of Core.HANDLES) {
      handles[name].set(state[name]);
      labelAt(name, state[name], state.names);
    }
    labelAt("E", g.E, allNames);
    labelAt("F", g.F, allNames);
    labelAt("X", g.X, allNames);
    labelAt("O", g.circle, allNames);
    labelAt("A'", g.Ap, allNames && state.hint);
    labelAt("D'", g.Dp, allNames && state.hint);
  }

  function statusText() {
    const g = Core.compute(state);
    if (g.noDraw) return "Two points are almost on top of each other. Drag one away to see the whole picture.";
    if (g.nan.X || g.nan.E || g.nan.F) {
      return "Two of the lines are parallel, so their crossing has run off the picture. Drag a point to bring it back.";
    }
    const bits = ["E, F, X and the centre O lie on the blue line."];
    if (state.names) bits.push("Names are shown.");
    if (state.statement) bits.push("Right angles show why E, F and O line up.");
    if (state.hint) bits.push("The hexagon ABD'DCA' and the two diameters are drawn.");
    return bits.join(" ");
  }

  function updateButtons() {
    for (const name of Object.keys(buttons)) {
      buttons[name].setAttribute("aria-pressed", String(state[name]));
    }
  }

  /** Redraw, speak the picture and save the position for the record. */
  function render(note) {
    draw();
    updateButtons();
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

  const noteFor = {
    names: (on) => on ? "Names are on: A, B, C, D, E, F, X and O are labelled." : "Names are off: only the coloured points are shown.",
    statement: (on) => on ? "Right-angle marks are on, showing the four corners of the parallelogram." : "Right-angle marks are off.",
    hint: (on) => on ? "Hint is on: the red hexagon ABD'DCA' and the two diameters are drawn." : "Hint is off: the hexagon and diameters are hidden.",
  };
  for (const name of Object.keys(buttons)) {
    buttons[name].addEventListener("click", () => {
      const value = !state[name];
      apply({ type: "option", name, value }, noteFor[name](value));
    });
  }
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the starting quadrilateral. Your three switches stay as they were."));

  // SVG classes use the site's colour tokens, so a theme flip needs no new
  // colours; redrawing keeps the saved position and focus in sync anyway.
  board.onTheme(() => draw());
  render();
})();
