"use strict";

/*
 * The page for Poles and Polars: drawing and input only; the construction is
 * in poles-polars-core.js. Six focusable handles move the centre, the radius
 * point and the four circle vertices. Everything else - the tangent spokes,
 * the circumscribed quadrilateral, both pairs of diagonals, the polar axis
 * and the circle through the four orthocentres - is redrawn from the saved
 * position. There is no win or loss: the first change marks it explored.
 */

(function () {
  const Core = PolesPolarsCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board(document.getElementById("board"));
  const controls = {
    showNames: document.getElementById("showNames"),
    showInscribed: document.getElementById("showInscribed"),
    extendLines: document.getElementById("extendLines"),
    magicAxis: document.getElementById("magicAxis"),
    reset: document.getElementById("resetBtn"),
  };

  let state = Core.start();

  /** Status line and "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Paint order follows DrawConfiguration: circle, faint tangent segments,
   * the two quadrilaterals, diagonals, the extra circle, labels and handles. */
  const layers = {
    circle: board.layer("circle"),
    guides: board.layer("guides"),
    shapes: board.layer("shapes"),
    diagonals: board.layer("diagonals"),
    axis: board.layer("axis"),
    extras: board.layer("extras"),
    words: board.layer("words"),
    handles: board.layer("handles"),
  };

  let positions = Core.positions(state);
  const baseCircle = board.circle(state.center, state.radius, "base-circle", layers.circle);
  const spokePairs = [
    ["A", "AP"], ["A", "DP"], ["B", "BP"], ["B", "AP"],
    ["C", "CP"], ["C", "BP"], ["D", "DP"], ["D", "CP"],
  ];
  const spokes = spokePairs.map(() => board.line(state.center, state.center, "tangent-spoke", layers.guides));
  const inscribedSides = [0, 1, 2, 3].map(() =>
    board.line(state.center, state.center, "inscribed-side", layers.shapes));
  const outerSides = [0, 1, 2, 3].map(() =>
    board.line(state.center, state.center, "outer-side", layers.shapes));
  const primedDiagonals = [0, 1].map(() =>
    board.line(state.center, state.center, "primed-diagonal", layers.diagonals));
  const innerDiagonals = [0, 1].map(() =>
    board.line(state.center, state.center, "inner-diagonal", layers.diagonals));
  const axis = board.line(state.center, state.center, "polar-axis", layers.axis);
  const orthoCircle = board.circle(state.center, state.radius, "ortho-circle", layers.extras);
  const orthoDots = Core.VERTEX_NAMES.map(() =>
    board.point(state.center, "ortho-dot", 4, layers.extras));

  const labelOffset = (p, centre, distance) => {
    if (!Core.finite(p) || !Core.finite(centre)) return { x: 8, y: -8 };
    const dx = p.x - centre.x, dy = p.y - centre.y;
    const d = Math.hypot(dx, dy) || 1;
    return { x: distance * dx / d, y: distance * dy / d };
  };
  const pointLabels = {};
  for (const name of Core.LABELS) {
    pointLabels[name] = board.label(state.center, name, "point-label", 8, -8, layers.words);
  }

  const clampToBoard = (p) => Core.clampPoint(p);
  const describePoint = (p, name) =>
    name === "R"
      ? `at ${Math.round(p.x)} across, ${Math.round(p.y)} down; this sets the circle's radius`
      : `at ${Math.round(p.x)} across, ${Math.round(p.y)} down`;

  const handles = {};
  for (const name of Core.HANDLES) {
    const what = name === "O" ? "Centre O. Drag the circle"
      : name === "R" ? "Radius point R. Drag it to resize the circle"
        : `Point ${name}. Drag it around the circle`;
    handles[name] = board.handle(name, positions[name], {
      r: name === "R" ? 9 : 12,
      step: 3,
      shift: 5,
      cls: "geom-handle" + (name === "R" ? " radius-handle" : ""),
      layer: layers.handles,
      label: what + ", or focus it and use the arrow keys to move it.",
      describe: describePoint,
      clamp: clampToBoard,
      onMove: (p, which) => {
        const next = Core.movePoint(state, which, p);
        if (next) {
          state = next;
          render();
        }
      },
    });
  }

  const safe = (p) => Core.finite(p) ? p : state.center;
  const onBoard = (p) => Core.finite(p) &&
    p.x >= 0 && p.x <= Core.WIDTH && p.y >= 0 && p.y <= Core.HEIGHT;

  function draw(figure) {
    positions = Core.positions(state);
    baseCircle.set(state.center, state.radius);
    const p = figure.points;

    spokePairs.forEach(([vertex, corner], i) => {
      const end = figure.valid ? figure.primed[corner] : state.center;
      spokes[i].set(safe(p[vertex]), safe(end)).show(figure.valid && Core.finite(end));
    });

    const sides = [
      [figure.primed.AP, figure.primed.BP], [figure.primed.BP, figure.primed.CP],
      [figure.primed.CP, figure.primed.DP], [figure.primed.DP, figure.primed.AP],
    ];
    const inner = [[p.A, p.B], [p.B, p.C], [p.C, p.D], [p.D, p.A]];
    for (let i = 0; i < 4; i++) {
      outerSides[i].set(safe(sides[i][0]), safe(sides[i][1])).show(figure.valid);
      inscribedSides[i].set(safe(inner[i][0]), safe(inner[i][1]))
        .show(figure.valid && state.options.showInscribed);
    }

    const outerDiagonals = [
      [figure.primed.AP, figure.primed.CP], [figure.primed.BP, figure.primed.DP],
    ];
    const innerDiagonalsData = [[p.A, p.C], [p.B, p.D]];
    for (let i = 0; i < 2; i++) {
      primedDiagonals[i].set(safe(outerDiagonals[i][0]), safe(outerDiagonals[i][1]))
        .show(figure.valid);
      innerDiagonals[i].set(safe(innerDiagonalsData[i][0]), safe(innerDiagonalsData[i][1]))
        .show(figure.valid);
    }

    const showAxis = figure.valid && state.options.magicAxis &&
      Core.finite(figure.L) && Core.finite(figure.N);
    axis.set(safe(figure.L), safe(figure.N)).show(showAxis);

    // The Java applet draws this circle from the first three orthocentres,
    // even when the fourth is far away. Very large radii are hidden so that a
    // nearly parallel configuration cannot overwhelm the board.
    const oc = figure.valid ? figure.orthocentreCircle : null;
    const showCircle = !!oc && Core.finite(oc.centre) && Number.isFinite(oc.radius) &&
      oc.radius > 0 && oc.radius < 10 * Core.WIDTH;
    orthoCircle.set(safe(oc && oc.centre), oc && Number.isFinite(oc.radius) ? oc.radius : 1)
      .show(showCircle);
    Core.VERTEX_NAMES.forEach((name, i) => {
      const h = figure.valid ? figure.orthocentres[name] : null;
      orthoDots[i].set(safe(h)).show(Core.finite(h) && onBoard(h));
    });

    const shown = Core.visibleLabels(state);
    for (const name of Core.LABELS) {
      const at = name === "O" ? state.center
        : name === "R" ? positions.R
          : Core.VERTEX_NAMES.includes(name) ? p[name]
            : name === "A′" ? figure.primed.AP
              : name === "B′" ? figure.primed.BP
                : name === "C′" ? figure.primed.CP
                  : name === "D′" ? figure.primed.DP : figure[name];
      const offset = name === "O" || name === "R" ? { x: 10, y: -10 }
        : labelOffset(at, state.center, 17);
      pointLabels[name].set(safe(at), name, offset.x, offset.y)
        .show(figure.valid && shown.has(name) && onBoard(at));
    }
    for (const name of Core.HANDLES) handles[name].set(positions[name]);
  }

  function updateControls() {
    for (const key of Core.OPTIONS) controls[key].checked = !!state.options[key];
  }

  /** Redraw, speak what is on screen and save the position for the record. */
  function render(note) {
    const figure = Core.compute(state);
    draw(figure);
    updateControls();
    say(note || Core.describe(state, figure), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core change; a refused change leaves the picture as it was. */
  function apply(next, note) {
    if (!next) return false;
    state = next;
    render(note);
    return true;
  }

  const optionNotes = {
    showNames: (on) => `Names ${on ? "on" : "off"}.`,
    showInscribed: (on) => `Inscribed quadrilateral ${on ? "on" : "off"}.`,
    extendLines: (on) => `Extended tangent labels ${on ? "on" : "off"}.`,
    magicAxis: (on) => `Polar axis ${on ? "on" : "off"}.`,
  };
  for (const key of Core.OPTIONS) {
    controls[key].addEventListener("change", () => {
      const on = controls[key].checked;
      const next = Core.setOption(state, key, on);
      // Describe the state after the tick, not the one before it.
      if (next) {
        state = next;
        render(`${optionNotes[key](on)} ${Core.describe(state)}`);
      }
    });
  }
  controls.reset.addEventListener("click", () =>
    apply(Core.reset(state), "Back to the starting quadrilateral. " + Core.describe(state)));

  // SVG classes read the site's tokens, so a theme flip needs no colours from
  // this script; a redraw keeps the geometry in sync with the saved position.
  board.onTheme(() => draw(Core.compute(state)));
  render();
})();
