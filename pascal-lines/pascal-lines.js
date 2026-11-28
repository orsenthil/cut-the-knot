"use strict";

/*
 * The page for Pascal Lines: drawing and input only; the construction lives in
 * pascal-lines-core.js. Six focusable handles sit on one circle. Three coloured
 * hexagons (red, green, blue) can be reordered with Permute, and their Pascal
 * lines and opposite-side crossings are redrawn from the saved position. The
 * Steiner/Kirkman switch chooses which triple of hexagons is illustrated.
 * There is no win or loss: the picture counts as explored after one change.
 */

(function () {
  const Core = PascalLinesCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board(document.getElementById("board"));
  const controls = {
    steiner: document.getElementById("steinerBtn"),
    kirkman: document.getElementById("kirkmanBtn"),
    red: document.getElementById("redBtn"),
    green: document.getElementById("greenBtn"),
    blue: document.getElementById("blueBtn"),
    names: document.getElementById("showNames"),
    hexagon: document.getElementById("showHexagon"),
    permute: document.getElementById("permuteBtn"),
    reset: document.getElementById("resetBtn"),
  };

  let state = Core.start();

  /** Status line and "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Paint order: circle, hexagons, Pascal lines, crossing dots, labels, dots. */
  const guides = board.layer("guides");
  const hexagons = board.layer("hexagons");
  const lines = board.layer("lines");
  const dots = board.layer("dots");
  const words = board.layer("words");
  const handles = board.layer("handles");

  const guideCircle = board.circle(state.circle.c, state.circle.r, "guide-circle", guides);
  const hexShapes = Core.COLORS.map((color) =>
    board.polygon(Core.hexagon(state, color), "hexagon hex-" + color, hexagons));
  const pascalLines = Core.COLORS.map((color) =>
    board.line(state.points.A, state.points.B, "pascal-line line-" + color, lines));
  const crossings = Core.COLORS.flatMap(() => [0, 1, 2].map(() =>
    board.point(state.points.A, "cross-dot", 4, dots)));
  const meeting = board.point(state.points.A, "meeting-dot", 7, dots);

  const labelOffset = (p) => {
    const dx = p.x - state.circle.c.x, dy = p.y - state.circle.c.y;
    const d = Math.hypot(dx, dy) || 1;
    return { x: 14 * dx / d, y: 14 * dy / d };
  };
  const pointLabels = Core.LABELS.map((name) =>
    board.label(state.points[name], name, "point-label", 0, 0, words));

  const clampToBoard = (p) => ({
    x: Geom.clamp(p.x, 3, Core.WIDTH - 3),
    y: Geom.clamp(p.y, 3, Core.HEIGHT - 3),
  });
  const describePoint = (p) => `at ${Math.round(p.x)} across, ${Math.round(p.y)} down`;

  const pointHandles = {};
  for (const name of Core.LABELS) {
    pointHandles[name] = board.handle(name, state.points[name], {
      r: 15,
      step: 3,
      shift: 5,
      layer: handles,
      label: `Point ${name}. Drag it around the circle, or focus it and use the arrow keys.`,
      describe: describePoint,
      clamp: clampToBoard,
      onMove: (p, which) => {
        state = Core.movePoint(state, which, p);
        if (state) render();
      },
    });
  }

  /** A finite point to hand to Geom when the real one has run off the board. */
  const safe = (p) => Core.finite(p) ? p : state.points.A;
  const onBoard = (p) => Core.finite(p) &&
    p.x >= 0 && p.x <= Core.WIDTH && p.y >= 0 && p.y <= Core.HEIGHT;

  function draw(g) {
    const figure = g || Core.compute(state);
    guideCircle.set(state.circle.c, state.circle.r);

    Core.COLORS.forEach((color, i) => {
      const active = !!state.colors[color];
      const showHex = active && figure.hexesShown.includes(color);
      hexShapes[i].set(figure.hexes[color]).show(showHex);

      const lineNode = pascalLines[i];
      const line = figure.lines[color];
      lineNode.set(safe(line.a), safe(line.b)).show(active && !line.degenerate);
      line.crossings.forEach((p, k) => {
        const dot = crossings[i * 3 + k];
        dot.set(safe(p)).show(active && onBoard(p));
      });
    });

    const allOn = Core.COLORS.every((color) => state.colors[color]);
    meeting.set(safe(figure.meeting && figure.meeting.point))
      .show(allOn && !!figure.meeting && onBoard(figure.meeting.point));

    Core.LABELS.forEach((name, i) => {
      const off = labelOffset(state.points[name]);
      pointLabels[i].set(state.points[name], name, off.x, off.y).show(state.showNames);
      pointHandles[name].set(state.points[name]);
    });
  }

  function updateButtons() {
    controls.steiner.setAttribute("aria-pressed", String(state.mode === "steiner"));
    controls.kirkman.setAttribute("aria-pressed", String(state.mode === "kirkman"));
    for (const color of Core.COLORS) {
      controls[color].setAttribute("aria-pressed", String(!!state.colors[color]));
    }
    controls.names.checked = state.showNames;
    controls.hexagon.checked = state.showHexagon;
  }

  /** Redraw, speak what is on screen and save the position for the record. */
  function render(note) {
    const figure = Core.compute(state);
    draw(figure);
    updateButtons();
    say(note || Core.describe(state, figure), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) return false;
    state = next;
    render(note);
    return true;
  }

  /** Fisher-Yates, the same shape as Permutation.CreateRandom's shuffling. */
  function randomPermutation() {
    const perm = [0, 1, 2, 3, 4, 5];
    for (let i = 5; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = perm[i]; perm[i] = perm[j]; perm[j] = tmp;
    }
    return perm;
  }

  controls.steiner.addEventListener("click", () => {
    apply({ type: "option", key: "mode", value: "steiner" },
      "Steiner view: the triple ABCDEF, ADEBCF and ADCFEB.");
  });
  controls.kirkman.addEventListener("click", () => {
    apply({ type: "option", key: "mode", value: "kirkman" },
      "Kirkman view: the triple ABFDCE, AEFBDC and ABDFEC.");
  });
  for (const color of Core.COLORS) {
    controls[color].addEventListener("click", () =>
      apply({ type: "option", key: color, value: !state.colors[color] }));
  }
  controls.names.addEventListener("change", () =>
    apply({ type: "option", key: "showNames", value: controls.names.checked }));
  controls.hexagon.addEventListener("change", () =>
    apply({ type: "option", key: "showHexagon", value: controls.hexagon.checked }));
  controls.permute.addEventListener("click", () => {
    const next = Core.permute(state, randomPermutation());
    if (!next) return;
    state = next;
    render(`Shuffled: the red hexagon is ${Core.hexagonNames(state, "red")}. ` +
      Core.describe(state));
  });
  controls.reset.addEventListener("click", () =>
    apply({ type: "reset" }, "Back to A B C D E F; the view you chose stays."));

  // The SVG classes read the site's tokens, so a theme flip needs no colours
  // from this script; redrawing keeps everything in sync.
  board.onTheme(() => draw());
  render();
})();
