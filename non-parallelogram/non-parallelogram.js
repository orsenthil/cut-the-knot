"use strict";

/*
 * Non Parallelogram — the drawing and input. All the geometry lives in
 * non-parallelogram-core.js; this file only redraws it and reads the pointer
 * and keyboard. A slides along the altitude, B and C slide along the base and
 * mirror each other (the applet's UpgradePoints), and D slides along the base.
 * The three checkboxes are the applet's "names", "statement" and "hint".
 */

(function () {
  const Core = NonParallelogramCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("names");
  const statementBox = document.getElementById("statement");
  const hintBox = document.getElementById("hint");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start({});

  /* Back to front: construction guides, hint, the quadrilateral, marks,
   * dots, labels, then the four handles that keep keyboard focus. */
  const guideLayer = board.layer("guides");
  const hintLayer = board.layer("hint");
  const shapeLayer = board.layer("shapes");
  const markLayer = board.layer("marks");
  const dotLayer = board.layer("dots");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const base = board.line(state.B, state.C, "base", guideLayer);
  const axis = board.line(state.A, state.H || state.D, "axis", guideLayer);
  const constructAC = board.segment(state.A, state.C, "construction", guideLayer);
  const constructAD = board.segment(state.A, state.D, "construction", guideLayer);

  const mirrorLine = board.line(state.C, state.D, "mirror-line", hintLayer);
  const bisector = board.line(state.D, state.C, "bisector", hintLayer);
  const rightM1 = board.rightAngle(state.D, state.A, state.C, 11, "right", hintLayer);
  const rightM2 = board.rightAngle(state.D, state.D, state.C, 11, "right", hintLayer);
  const rightP1 = board.rightAngle(state.D, state.C, state.D, 11, "right", hintLayer);
  const rightP2 = board.rightAngle(state.D, state.C, state.D, 11, "right", hintLayer);
  const rightAngles = [rightM1, rightM2, rightP1, rightP2];

  const sides = [
    board.segment(state.A, state.B, "side", shapeLayer),
    board.segment(state.B, state.D, "side", shapeLayer),
    board.segment(state.D, state.D, "side-equal", shapeLayer),
    board.segment(state.D, state.A, "side-equal", shapeLayer),
  ];

  const angleB = board.angleArc(state.B, state.A, state.C, 24, "angle", markLayer);
  const angleCp = board.angleArc(state.D, state.A, state.D, 24, "angle", markLayer);
  const angles = [angleB, angleCp];

  const imageDot = board.point(state.D, "image-point", 5, dotLayer);
  const midDot = board.point(state.D, "mid-dot", 3.5, dotLayer);

  const labelMap = {};
  for (const [key, dx, dy] of [
    ["A", -16, -10], ["B", -14, 21], ["C", 8, 21],
    ["D", -4, 21], ["C′", 9, -9], ["M", -16, -9],
  ]) {
    labelMap[key] = board.label(state.D, key, "point-label", dx, dy, labelLayer);
  }

  /* Little crossbars, like the applet's LineID: one on AM and MD, two on
   * AB and DC', three on PC and PC'. */
  function makeTicks(count, cls, layer) {
    return Array.from({ length: count },
      () => board.segment(state.A, state.B, cls, layer));
  }
  const ticks = {
    am: makeTicks(1, "tick", hintLayer),
    md: makeTicks(1, "tick", hintLayer),
    pc: makeTicks(3, "tick", hintLayer),
    pcReflected: makeTicks(3, "tick", hintLayer),
    ab: makeTicks(2, "tick", markLayer),
    dc: makeTicks(2, "tick", markLayer),
  };
  const hintTicks = [ticks.am, ticks.md, ticks.pc, ticks.pcReflected];
  const statementTicks = [ticks.ab, ticks.dc];

  function setTicks(nodes, p, q) {
    const dx = q.x - p.x, dy = q.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    const px = -dy / len, py = dx / len;
    nodes.forEach((node, i) => {
      const t = 0.5 + (i - (nodes.length - 1) / 2) * 0.035;
      const mx = p.x + dx * t, my = p.y + dy * t;
      node.set({ x: mx - px * 6, y: my - py * 6 }, { x: mx + px * 6, y: my + py * 6 });
    });
  }

  const handles = {};
  for (const name of ["A", "B", "C", "D"]) {
    handles[name] = board.handle(name, state[name], {
      step: 5, shift: 15, r: 9, layer: handleLayer,
      clamp: (p, which) => Core.clampToLine(p, which),
      label: `Point ${name}. Drag it, or focus it and use the arrow keys to move it.`,
      onMove: (p, which) => {
        state = Core.move(state, which, p);
        render();
      },
    });
  }

  /** The status line is also how the player's record sees a finished look. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    for (const name of ["A", "B", "C", "D"]) handles[name].set(state[name]);

    const g = Core.geometry(state);
    base.set(state.B, state.C);
    axis.set(state.A, { x: Core.AXIS_X, y: Core.BASE_Y });
    constructAC.set(state.A, state.C);
    constructAD.set(state.A, state.D);

    for (const thing of [mirrorLine, bisector, ...rightAngles,
      ...hintTicks.reduce((all, group) => all.concat(group), []), midDot, labelMap.M]) {
      thing.show(!!g && state.options.hint);
    }
    for (const thing of [...angles,
      ...statementTicks.reduce((all, group) => all.concat(group), [])]) {
      thing.show(!!g && state.options.statement);
    }
    for (const key of ["A", "B", "C", "D", "C′"]) {
      labelMap[key].show(!!g && state.options.names);
    }
    for (const side of sides) side.show(!!g);
    imageDot.show(!!g);

    if (g) {
      sides[0].set(g.A, g.B);
      sides[1].set(g.B, g.D);
      sides[2].set(g.D, g.Cp);
      sides[3].set(g.Cp, g.A);

      mirrorLine.set(g.C, g.Cp);
      bisector.set(g.M, g.N);
      rightM1.set(g.M, g.A, g.N, 11);
      rightM2.set(g.M, g.D, g.N, 11);
      rightP1.set(g.P, g.N, g.C, 11);
      rightP2.set(g.P, g.N, g.Cp, 11);

      setTicks(ticks.am, g.A, g.M);
      setTicks(ticks.md, g.M, g.D);
      setTicks(ticks.pc, g.P, g.C);
      setTicks(ticks.pcReflected, g.P, g.Cp);
      setTicks(ticks.ab, g.A, g.B);
      setTicks(ticks.dc, g.D, g.Cp);

      angleB.set(g.B, g.A, g.C, 24);
      angleCp.set(g.Cp, g.A, g.D, 24);
      imageDot.set(g.Cp);
      midDot.set(g.P);

      labelMap.A.set(g.A);
      labelMap.B.set(g.B);
      labelMap.C.set(g.C);
      labelMap.D.set(g.D);
      labelMap["C′"].set(g.Cp);
      labelMap.M.set(g.M);
    }

    say(Core.describe(state), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state(g
        ? { A: g.A, B: g.B, C: g.C, D: g.D, Cp: g.Cp, M: g.M, N: g.N, P: g.P,
            options: state.options, parallelogram: g.parallelogram }
        : { A: state.A, B: state.B, C: state.C, D: state.D, options: state.options });
    }
  }

  namesBox.addEventListener("change", () => {
    state = Core.setOption(state, "names", namesBox.checked);
    render();
  });
  statementBox.addEventListener("change", () => {
    state = Core.setOption(state, "statement", statementBox.checked);
    render();
  });
  hintBox.addEventListener("change", () => {
    state = Core.setOption(state, "hint", hintBox.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    render();
  });

  // SVG colours are CSS classes, so a theme flip needs no recompute; redraw
  // anyway to keep the hook the shared Geom helper provides.
  board.onTheme(render);
  render();
})();
