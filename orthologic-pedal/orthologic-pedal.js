"use strict";

/*
 * The page for Orthologic Pedal: drawing and input only. The geometry is in
 * orthologic-pedal-core.js. A 600 by 450 SVG board holds the triangle ABC
 * (purple), its pedal triangle A'B'C' (red) and the three perpendiculars from
 * A, B, C to the pedal sides (green). Grey dotted lines run from each pedal
 * foot to P, and orange arcs appear when "isogonal angles" is ticked. Drag
 * any of the four dots, or focus one and use the arrow keys (Shift for a
 * bigger step). The three checkboxes are the applet's own Show options;
 * Reset restores its opening figure.
 */

(function () {
  const Core = OrthologicPedalCore;
  const statusEl = document.getElementById("status");
  const namesCheck = document.getElementById("namesCheck");
  const rightCheck = document.getElementById("rightCheck");
  const isoCheck = document.getElementById("isoCheck");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  const guides = board.layer("guides");
  const shapes = board.layer("shapes");
  const marks = board.layer("marks");
  const labels = board.layer("labels");
  const handlesLayer = board.layer("handles");

  let state = Core.start();

  /**
   * Shows a line under the game. `kind` is "win", "lose", "done" or nothing;
   * those three classes are how the player's record learns that a play has
   * ended. This is an illustration, so no kind is ever used here.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const vertices = ["A", "B", "C"];
  const prime = ["Ap", "Bp", "Cp"];

  /* Every element is created once and only its attributes change, so a dot
     keeps keyboard focus across a redraw. */
  const pedalRay = prime.map(() => board.segment(state.A, state.P, "pedal-ray", guides));
  const extension = [];
  for (let i = 0; i < 6; i++) extension.push(board.segment(state.A, state.A, "extension", guides));
  const ortholine = vertices.map(() => board.line(state.A, state.A, "ortho-line", shapes));
  const baseSide = [0, 1, 2].map((i) =>
    board.segment(state[vertices[i]], state[vertices[(i + 1) % 3]], "base-side", shapes));
  const pedalSide = [0, 1, 2].map(() =>
    board.segment(state.A, state.B, "pedal-side", shapes));
  const cevian = vertices.map((key) => board.segment(state[key], state.P, "iso-ray", shapes));
  const ppDot = board.point(state.P, "pp-dot", 6, marks);
  const rightMarks = [];
  for (let i = 0; i < 12; i++) rightMarks.push(board.rightAngle(state.A, state.B, state.C, 9, "right-mark", marks));
  const isoArcs = [];
  for (let i = 0; i < 6; i++) isoArcs.push(board.angleArc(state.A, state.B, state.C, 24, "iso-arc", marks));
  const text = {};
  for (const key of ["A", "B", "C", "P", "Ap", "Bp", "Cp", "Pp"]) {
    const words = { A: "A", B: "B", C: "C", P: "P", Ap: "A'", Bp: "B'", Cp: "C'", Pp: "P'" }[key];
    const cls = key === "Pp" ? "point-label label-pp"
      : key === "P" ? "point-label label-p"
        : prime.includes(key) ? "point-label label-pedal" : "point-label label-base";
    text[key] = board.label(state[key] || state.A, words, cls, 9, -9, labels);
  }

  const handleInfo = [
    ["A", "Point A of triangle ABC. Drag it, or focus it and use the arrow keys."],
    ["B", "Point B of triangle ABC. Drag it, or focus it and use the arrow keys."],
    ["C", "Point C of triangle ABC. Drag it, or focus it and use the arrow keys."],
    ["P", "Point P. Its feet on the three sides form the pedal triangle. Drag it, or focus it and use the arrow keys."],
  ];
  const clamp = (q) => ({ x: Geom.clamp(q.x, 12, 588), y: Geom.clamp(q.y, 12, 438) });
  const handles = handleInfo.map(([name, label]) => board.handle(name, state[name], {
    step: 3,
    shift: 15,
    label,
    clamp,
    layer: handlesLayer,
    onMove: (p) => {
      state = Core.movePoint(state, name, p);
      render();
    },
  }));

  function render() {
    const d = Core.compute(state);

    /* The grey extensions follow the applet's InsideTest calls exactly: at
       A' it tries B then C, at B' A then C, at C' B then A. */
    const ends = [["B", "C"], ["A", "C"], ["B", "A"]];
    const oppositeFoot = ["Aa", "Bb", "Cc"];
    for (let i = 0; i < 3; i++) {
      const foot = d[prime[i]];
      const vertex = vertices[i], other1 = ends[i][0], other2 = ends[i][1];
      pedalRay[i].set(foot, state.P);
      pedalRay[i].show(finite(foot) && finite(state.P));
      const throughFirst = Core.inside(state[other1], foot, state[other2]);
      const throughSecond = Core.inside(state[other2], foot, state[other1]);
      extension[2 * i].set(foot, state[other1]);
      extension[2 * i].show(throughFirst && finite(foot));
      extension[2 * i + 1].set(foot, state[other2]);
      extension[2 * i + 1].show(!throughFirst && throughSecond && finite(foot));
      ortholine[i].set(state[vertex], d[oppositeFoot[i]]);
      ortholine[i].show(finite(state[vertex]) && finite(d[oppositeFoot[i]]));
      baseSide[i].set(state[vertex], state[vertices[(i + 1) % 3]]);
      pedalSide[i].set(foot, d[prime[(i + 1) % 3]]);
      pedalSide[i].show(finite(foot) && finite(d[prime[(i + 1) % 3]]));
      cevian[i].set(state[vertex], state.P);
      cevian[i].show(state.showIsogonal);
    }

    ppDot.set(d.Pp);
    ppDot.show(finite(d.Pp));

    /* The applet's Show statement 1 marks the twelve right angles: six where
       the perpendiculars from P hit the sides, six where those from A, B, C
       hit the pedal sides. */
    const corners = [
      [d.Ap, state.P, state.C], [d.Ap, state.P, state.B],
      [d.Cp, state.P, state.B], [d.Cp, state.P, state.A],
      [d.Bp, state.P, state.A], [d.Bp, state.P, state.C],
      [d.Aa, state.A, d.Cp], [d.Aa, state.A, d.Bp],
      [d.Cc, state.C, d.Bp], [d.Cc, state.C, d.Ap],
      [d.Bb, state.B, d.Ap], [d.Bb, state.B, d.Cp],
    ];
    rightMarks.forEach((mark, i) => {
      const [v, p, q] = corners[i];
      mark.set(v, p, q, 9);
      mark.show(state.showRightAngles && finite(v) && finite(p) && finite(q));
    });

    /* Statement 2 draws the angle AP makes with one side and the angle AP'
       makes with the other side; they are the equal isogonal pair. */
    const pairs = [
      [state.A, state.B, state.P, d.Pp, state.C],
      [state.B, state.C, state.P, d.Pp, state.A],
      [state.C, state.A, state.P, d.Pp, state.B],
    ];
    isoArcs.forEach((arc, i) => {
      const [v, u, p, q, w] = pairs[Math.floor(i / 2)];
      const arcOfP = i % 2 === 0;
      arc.set(v, arcOfP ? u : q, arcOfP ? p : w, arcOfP ? 26 : 34);
      arc.show(state.showIsogonal && finite(q) && finite(v) && finite(u) && finite(p) && finite(w));
    });

    const at = (key) => (key === "Pp" ? d.Pp : prime.includes(key) ? d[key] : state[key]);
    for (const handle of handles) handle.set(state[handle.name]);
    for (const key of Object.keys(text)) {
      text[key].set(at(key));
      text[key].show(Boolean(at(key)) && (key === "Pp" ? finite(at(key)) : true) &&
        (state.showNames || ["A", "B", "C", "P"].includes(key)));
    }

    say(Core.describe(state, d));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  for (const [input, flag] of [[namesCheck, "names"], [rightCheck, "rightAngles"], [isoCheck, "isogonal"]]) {
    input.addEventListener("change", () => {
      state = Core.setFlag(state, flag, input.checked);
      render();
    });
  }

  resetBtn.addEventListener("click", () => {
    namesCheck.checked = false;
    rightCheck.checked = false;
    isoCheck.checked = false;
    state = Core.start();
    render();
  });

  board.onTheme(render);
  render();
})();
