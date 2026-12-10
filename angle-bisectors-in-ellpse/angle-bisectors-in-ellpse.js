"use strict";

/*
 * The page for Angle Bisectors in Ellipse: drawing and input only; the
 * geometry is in angle-bisectors-in-ellpse-core.js. A 400 by 300 SVG board
 * holds the ellipse, its four draggable rectangle corners, the draggable
 * points A and B on the curve, both tangents and their meeting point S, the
 * lines from each focus to A, B and S, the equal-angle marks at the foci,
 * and — behind the hint switch — the reflections M and N of F with the
 * circle centred at E through them. Drag a dot with a pointer, or focus it
 * and use the arrow keys (Shift for a bigger step). This is an illustration,
 * so there is no win or loss; the picture counts as done once explored.
 */

(function () {
  const Core = AngleBisectorsInEllpseCore;
  const statusEl = document.getElementById("status");
  const namesBtn = document.getElementById("namesBtn");
  const statementBtn = document.getElementById("statementBtn");
  const hintBtn = document.getElementById("hintBtn");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  const guides = board.layer("guides");
  const shapes = board.layer("shapes");
  const statement = board.layer("statement");
  const hint = board.layer("hint");
  const dots = board.layer("dots");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  let state = Core.start();

  /**
   * Shows a line under the picture. "done" tells the player's record that an
   * exploration finished; there is no win or loss in this illustration.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const first = Core.compute(state);

  const box = board.polygon(state.V, "rect-frame", guides);
  const tangentA = board.line(state.A, first.TA.q, "tangent", shapes);
  const tangentB = board.line(state.B, first.TB.q, "tangent", shapes);
  /* Focal segments, in this order: S-E, A-E, B-E, S-F, A-F, B-F, E-F. */
  const focalSegs = Array.from({ length: 7 }, () =>
    board.segment(state.A, state.B, "focal-line", shapes));
  const ellipseEl = board.el("ellipse", null, "ellipse", shapes);

  const arcE1 = board.angleArc(first.E, state.A, first.S, 17, "angle-arc", statement);
  const arcE2 = board.angleArc(first.E, first.S, state.B, 10, "angle-arc", statement);
  const arcF1 = board.angleArc(first.Ffocus, state.A, first.S, 17, "angle-arc", statement);
  const arcF2 = board.angleArc(first.Ffocus, first.S, state.B, 10, "angle-arc", statement);

  const hintSegs = Array.from({ length: 5 }, () =>
    board.segment(state.A, state.B, "hint-line", hint));
  const bigCircle = board.circle(first.E, first.bigCircle.radius, "hint-circle", hint);
  const dotM = board.point(first.M, "hint-dot", 4, hint);
  const dotN = board.point(first.N, "hint-dot", 4, hint);

  const dotS = board.point(first.S, "s-dot", 4, dots);
  const dotE = board.point(first.E, "focus-dot", 4, dots);
  const dotF = board.point(first.Ffocus, "focus-dot", 4, dots);

  const labelOffsets = {
    A: [-18, -6], B: [9, -8], S: [-16, -12],
    E: [-18, 18], F: [9, 18], M: [9, -6], N: [9, -6],
  };
  const labels = {};
  for (const name of Object.keys(labelOffsets)) {
    labels[name] = board.label(state.A, name, "point-label",
      labelOffsets[name][0], labelOffsets[name][1], labelsLayer);
  }

  const clampBoard = (q) => ({
    x: Math.max(6, Math.min(Core.WIDTH - 6, q.x)),
    y: Math.max(6, Math.min(Core.HEIGHT - 6, q.y)),
  });

  /* A corner stays in its own quadrant, at least 11 units from each centre
     line, so the frame can never flatten or turn inside out. */
  const quadrant = { V0: [-1, 1], V1: [1, 1], V2: [1, -1], V3: [-1, -1] };
  function clampCorner(q, name) {
    const p = clampBoard(q);
    const sx = quadrant[name][0], sy = quadrant[name][1];
    return {
      x: sx < 0 ? Math.min(p.x, Core.CX - 11) : Math.max(p.x, Core.CX + 11),
      y: sy < 0 ? Math.min(p.y, Core.CY - 11) : Math.max(p.y, Core.CY + 11),
    };
  }

  function applyMove(name, p) {
    const next = Core.move(state, name, p);
    if (next && next !== state) state = next;
    render();
  }

  const handles = {};
  for (const name of Core.POINTS) {
    handles[name] = board.handle(name, state[name], {
      r: 10,
      step: 3,
      shift: 15,
      cls: "geom-handle point-handle",
      label: "Point " + name + " on the ellipse. Drag it, or focus it and use the arrow keys.",
      describe: (p) => "Board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: clampBoard,
      layer: handlesLayer,
      onMove: (p, which) => applyMove(which, p),
    });
  }
  for (const name of Core.CORNERS) {
    handles[name] = board.handle(name, state.V[Number(name.slice(1))], {
      r: 9,
      step: 4,
      shift: 16,
      cls: "geom-handle corner-handle",
      label: "Rectangle corner " + name.slice(1) + ". Drag it to resize the ellipse, or focus it and use the arrow keys.",
      describe: (p) => "Board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q, which) => clampCorner(q, which),
      layer: handlesLayer,
      onMove: (p, which) => applyMove(which, p),
    });
  }

  /** The ends of a tangent line, stretched far past the board so the clip shows it whole. */
  function stretch(line) {
    const dx = line.q.x - line.p.x, dy = line.q.y - line.p.y;
    return [
      { x: line.p.x - dx * 40, y: line.p.y - dy * 40 },
      { x: line.p.x + dx * 40, y: line.p.y + dy * 40 },
    ];
  }

  function render() {
    const g = Core.compute(state);
    const e = g.ellipse;

    const showEllipse = e.A !== 0 && e.B !== 0;
    ellipseEl.style.display = showEllipse ? "" : "none";
    if (showEllipse) {
      ellipseEl.setAttribute("cx", e.center.x);
      ellipseEl.setAttribute("cy", e.center.y);
      ellipseEl.setAttribute("rx", Math.abs(e.A));
      ellipseEl.setAttribute("ry", Math.abs(e.B));
    }
    box.set(state.V);

    tangentA.show(!!g.TA);
    tangentB.show(!!g.TB);
    if (g.TA) { const ends = stretch(g.TA); tangentA.set(ends[0], ends[1]); }
    if (g.TB) { const ends = stretch(g.TB); tangentB.set(ends[0], ends[1]); }

    const pairs = [
      [g.S, g.E], [state.A, g.E], [state.B, g.E],
      [g.S, g.Ffocus], [state.A, g.Ffocus], [state.B, g.Ffocus],
      [g.E, g.Ffocus],
    ];
    for (let i = 0; i < pairs.length; i++) {
      const both = Core.finite(pairs[i][0]) && Core.finite(pairs[i][1]);
      focalSegs[i].show(both);
      if (both) focalSegs[i].set(pairs[i][0], pairs[i][1]);
    }

    const showArcs = state.showStatement && !!g.S;
    const arcSpecs = [
      [arcE1, g.E, state.A, g.S, 17],
      [arcE2, g.E, g.S, state.B, 10],
      [arcF1, g.Ffocus, state.A, g.S, 17],
      [arcF2, g.Ffocus, g.S, state.B, 10],
    ];
    for (const [arc, vertex, p, q, r] of arcSpecs) {
      arc.show(showArcs && Core.finite(vertex) && Core.finite(p) && Core.finite(q));
      if (showArcs) arc.set(vertex, p, q, r);
    }

    const showHint = state.showHint && !!g.M && !!g.N;
    const hintPairs = [
      [g.E, g.M], [g.Ffocus, g.M], [g.E, g.N], [g.Ffocus, g.N], [g.M, g.N],
    ];
    for (let i = 0; i < hintPairs.length; i++) {
      hintSegs[i].show(showHint && Core.finite(hintPairs[i][0]) && Core.finite(hintPairs[i][1]));
      if (showHint) hintSegs[i].set(hintPairs[i][0], hintPairs[i][1]);
    }
    bigCircle.show(showHint && !!g.bigCircle);
    if (showHint && g.bigCircle) bigCircle.set(g.bigCircle.center, g.bigCircle.radius);
    dotM.show(showHint);
    dotN.show(showHint);
    if (showHint) { dotM.set(g.M); dotN.set(g.N); }

    dotS.show(!!g.S);
    if (g.S) dotS.set(g.S);
    dotE.set(g.E);
    dotF.set(g.Ffocus);

    const spots = {
      A: state.A, B: state.B, S: g.S, E: g.E, F: g.Ffocus, M: g.M, N: g.N,
    };
    for (const name of Object.keys(spots)) {
      const p = spots[name];
      const isHint = name === "M" || name === "N";
      const show = state.showNames && Core.finite(p) && (!isHint || showHint);
      labels[name].show(show);
      if (Core.finite(p)) {
        labels[name].set(p, name, labelOffsets[name][0], labelOffsets[name][1]);
      }
    }

    for (const name of Core.POINTS) handles[name].set(state[name]);
    for (const name of Core.CORNERS) handles[name].set(state.V[Number(name.slice(1))]);

    namesBtn.setAttribute("aria-pressed", String(state.showNames));
    statementBtn.setAttribute("aria-pressed", String(state.showStatement));
    hintBtn.setAttribute("aria-pressed", String(state.showHint));

    say(Core.describe(state), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function toggle(key) {
    state = Core.option(state, key, !state[key]);
    render();
  }
  namesBtn.addEventListener("click", () => toggle("showNames"));
  statementBtn.addEventListener("click", () => toggle("showStatement"));
  hintBtn.addEventListener("click", () => toggle("showHint"));
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    render();
  });

  board.onTheme(render);
  render();
})();
