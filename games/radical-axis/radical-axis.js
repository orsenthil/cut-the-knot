"use strict";

/*
 * The page for Radical Axis: drawing and input only; the construction is in
 * radical-axis-core.js. Three focusable handles O, C and D stand for the
 * centre and the two points on the semicircle; every other point and line is
 * rebuilt from them. The Names, Hint and Statement buttons are the applet's
 * three checkboxes. There is no win or loss: a change counts as explored.
 */

(function () {
  const Core = RadicalAxisCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    circles: board.layer("circles"),
    guides: board.layer("guides"),
    chords: board.layer("chords"),
    construction: board.layer("construction"),
    axis: board.layer("axis"),
    marks: board.layer("marks"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** The status line also tells the player's record when an exploration ends. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const semicircle = board.arc(state.O, 140, Math.PI, 2 * Math.PI, "semicircle", layers.guides);
  const diameter = board.segment(state.O, state.O, "diameter", layers.guides);
  const tangentA = board.line(state.O, state.O, "tangent", layers.guides);
  const tangentB = board.line(state.O, state.O, "tangent", layers.guides);
  const chordAC = board.segment(state.O, state.O, "chord", layers.chords);
  const chordCD = board.segment(state.O, state.O, "chord strong", layers.chords);
  const chordDB = board.segment(state.O, state.O, "chord", layers.chords);
  const varignonEG = board.segment(state.O, state.O, "guide-dash", layers.guides);
  const varignonOF = board.segment(state.O, state.O, "guide-dash", layers.guides);
  const lineAF = board.line(state.O, state.O, "cevian", layers.construction);
  const lineBF = board.line(state.O, state.O, "cevian", layers.construction);
  const lineEM = board.line(state.O, state.O, "perpendicular", layers.construction);
  const lineGN = board.line(state.O, state.O, "perpendicular", layers.construction);
  const axis = board.line(state.O, state.O, "axis-line", layers.axis);

  const hintCircles = [
    board.circle(state.O, 1, "hint-circle", layers.circles),
    board.circle(state.O, 1, "hint-circle", layers.circles),
    board.circle(state.O, 1, "hint-circle", layers.circles),
  ];
  const hintCentres = [
    board.segment(state.O, state.O, "centre-line", layers.circles),
    board.segment(state.O, state.O, "centre-line", layers.circles),
  ];

  const dotNames = ["A", "B", "E", "F", "G", "M", "N", "O1", "O2", "O3"];
  const dots = {};
  for (const name of dotNames) dots[name] = board.point(state.O, "aux-dot", 4, layers.dots);
  const axisDots = ["M", "N"].map(() => board.point(state.O, "axis-dot", 6, layers.dots));

  // LineID marks: two ticks on each half of AC, three on each half of DB,
  // one on each half of CD, exactly as Draw() marks them in statement view.
  const tickGroups = [
    [2, ["A", "E"], ["E", "C"]],
    [3, ["B", "G"], ["G", "D"]],
    [1, ["C", "F"], ["F", "D"]],
  ];
  const tickSegments = [];
  for (const [n] of tickGroups) for (let i = 0; i < 2 * n; i++) {
    tickSegments.push(board.segment(state.O, state.O, "tick", layers.marks));
  }
  const rightAngles = [0, 1, 2, 3].map(() => board.rightAngle(state.O, state.O, state.O, 10, "right-angle", layers.marks));

  // O1, O2 are named only when the hint is on; all the other names follow
  // the applet's names checkbox.
  const labelOffsets = {
    A: [-17, -9], B: [8, -9], O: [-9, 20], C: [-9, -12], D: [5, -12],
    E: [-19, -10], F: [-5, -12], G: [7, -10], M: [-23, -10], N: [8, -10],
    O1: [-27, 17], O2: [8, 17], O3: [7, 19],
  };
  const labels = {};
  for (const name of Core.POINT_NAMES) {
    const [dx, dy] = labelOffsets[name];
    labels[name] = board.label(state.O, name, "point-label", dx, dy, layers.labels);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 11,
      step: 4,
      shift: 5,
      cls: "geom-handle centre-handle",
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys to move it.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => Core.clampPoint(q),
      onMove: (p, which) => apply({ type: "point", name: which, point: p },
        "Point " + which + " moved; the perpendiculars followed, and MN still runs parallel to CD."),
    });
  }

  const buttons = {
    showNames: document.getElementById("namesBtn"),
    showHint: document.getElementById("hintBtn"),
    showStatement: document.getElementById("statementBtn"),
  };

  /** LineID.Mark from the applet: n short strokes across the segment's middle. */
  function tickMarks(p, q, n) {
    const len = Math.hypot(p.x - q.x, p.y - q.y);
    if (!len) return [];
    const ux = (p.y - q.y) / len, uy = (q.x - p.x) / len;
    const dx = (p.x - q.x) / len, dy = (p.y - q.y) / len;
    let cx = (p.x + q.x) / 2 - 4 * (n / 2) * dx;
    let cy = (p.y + q.y) / 2 - 4 * (n / 2) * dy;
    const out = [];
    for (let i = 0; i < n; i++) {
      out.push([
        { x: cx - 4 * ux, y: cy - 4 * uy },
        { x: cx + 4 * ux, y: cy + 4 * uy },
      ]);
      cx += 4 * dx;
      cy += 4 * dy;
    }
    return out;
  }

  function inside(p) {
    return Core.finite(p) && p.x >= 0 && p.x <= Core.WIDTH && p.y >= 0 && p.y <= Core.HEIGHT;
  }

  /** Where a name goes: beside its point, or hidden when the point is off-board. */
  function name(p, text, on) {
    const lab = labels[text];
    lab.set(p).show(on && inside(p));
  }

  function draw() {
    const g = Core.compute(state);
    semicircle.set(g.O, g.R, Math.PI, 2 * Math.PI);
    diameter.set(g.A, g.B);
    tangentA.set(g.lines.tangentA[0], g.lines.tangentA[1]);
    tangentB.set(g.lines.tangentB[0], g.lines.tangentB[1]);
    chordAC.set(g.A, g.C);
    chordCD.set(g.C, g.D);
    chordDB.set(g.D, g.B);
    varignonEG.set(g.E, g.G);
    varignonOF.set(g.O, g.F);
    lineAF.set(g.A, g.F);
    lineBF.set(g.B, g.F);
    lineEM.set(g.lines.EM[0], g.lines.EM[1]);
    lineGN.set(g.lines.GN[0], g.lines.GN[1]);
    axis.set(g.M, g.N).show(Core.finite(g.M) && Core.finite(g.N));

    const cs = g.circles;
    for (let i = 0; i < hintCircles.length; i++) {
      hintCircles[i].set(cs[i + 1].center, cs[i + 1].r).show(state.showHint);
    }
    hintCentres[0].set(g.O1, g.O3).show(state.showHint);
    hintCentres[1].set(g.O2, g.O3).show(state.showHint);

    name(g.A, "A", state.showNames);
    name(g.B, "B", state.showNames);
    name(g.C, "C", state.showNames);
    name(g.D, "D", state.showNames);
    name(g.E, "E", state.showNames);
    name(g.F, "F", state.showNames);
    name(g.G, "G", state.showNames);
    name(g.M, "M", state.showNames);
    name(g.N, "N", state.showNames);
    name(g.O3, "O3", state.showNames);
    name(g.O1, "O1", state.showNames && state.showHint);
    name(g.O2, "O2", state.showNames && state.showHint);
    labels.O.set(state.O).show(state.showNames);

    for (const n of ["A", "B", "E", "F", "G", "O1", "O2", "O3"]) {
      dots[n].set(g[n]).show(inside(g[n]) && (n !== "O1" && n !== "O2" ? true : state.showHint));
    }
    ["M", "N"].forEach((n, i) => {
      dots[n].set(g[n]).show(inside(g[n]));
      axisDots[i].set(g[n]).show(inside(g[n]));
    });
    for (const n of Core.HANDLES) handles[n].set(state[n]);

    let k = 0;
    for (const [count, first, second] of tickGroups) {
      const marks = [...tickMarks(g[first[0]], g[first[1]], count),
        ...tickMarks(g[second[0]], g[second[1]], count)];
      for (let i = 0; i < 2 * count; i++) {
        const seg = marks[i] || [g.O, g.O];
        tickSegments[k].set(seg[0], seg[1]).show(state.showStatement && !!marks[i]);
        k++;
      }
    }
    const X = g.extras.EMxGN, EAF = g.extras.EMxAF, GBF = g.extras.GNxBF;
    const angles = [[EAF, X, g.F], [EAF, X, g.A], [GBF, X, g.B], [GBF, X, g.F]];
    for (let i = 0; i < rightAngles.length; i++) {
      const [v, p, q] = angles[i];
      rightAngles[i].set(v, p, q, 10).show(
        state.showStatement && Core.finite(v) && Core.finite(p) && Core.finite(q));
    }

    for (const [name, btn] of Object.entries(buttons)) {
      btn.setAttribute("aria-pressed", String(!!state[name]));
    }
  }

  function statusText() {
    const g = Core.compute(state);
    if (!Core.finite(g.M) || !Core.finite(g.N)) {
      return "M or N has run off the drawing. Move C or D a little to bring both crossings back.";
    }
    if (state.showStatement) {
      return "Statement view: the matching ticks mark equal halves, the right angles show the perpendiculars, and the red MN is parallel to CD.";
    }
    if (state.showHint) {
      return "Hint view: the three circles meet at E, and their centre lines meet at O3 on OF.";
    }
    return "O, C and D are the draggable points. The red line through M and N stays parallel to CD.";
  }

  /** Redraw, speak what is on screen, and save the position for the record. */
  function render(note) {
    draw();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That point cannot be placed there; try a spot inside the drawing.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  const notes = {
    showNames: (on) => "Names are now " + (on ? "shown: A, B, C, D, E, F, G, M, N and O3." : "hidden."),
    showHint: (on) => "Hint circles are now " + (on ? "shown: the circles on AO, OB and EG." : "hidden."),
    showStatement: (on) => "Statement marks are now " + (on ? "shown: equal halves and right-angle corners." : "hidden."),
  };
  for (const [name, btn] of Object.entries(buttons)) {
    btn.addEventListener("click", () => {
      const on = !state[name];
      apply({ type: "option", name, value: on }, notes[name](on));
    });
  }
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "A fresh picture: C and D are back on the semicircle, and the red MN is again parallel to CD."));

  // The SVG uses site colours, so a theme flip needs no new values; redrawing
  // keeps the saved position and the focused handle in step.
  board.onTheme(() => draw());
  render();
})();
