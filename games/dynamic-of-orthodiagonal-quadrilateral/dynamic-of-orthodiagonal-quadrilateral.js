"use strict";

/*
 * The page for Dynamic of an Orthodiagonal Quadrilateral: drawing and input
 * only. The geometry is in dynamic-of-orthodiagonal-quadrilateral-core.js.
 * Four handles A, B, C, D can be dragged: in Change location mode the sides
 * are hinged and keep their lengths, while the other corners follow; in
 * Change lengths mode each corner slides along its diagonal line instead.
 * Nothing is won or lost: this is an illustration to explore.
 */

(function () {
  const Core = DynamicOfOrthodiagonalQuadrilateralCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board(document.getElementById("board"));

  const fills = board.layer("fills");
  const guides = board.layer("guides");
  const dots = board.layer("dots");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  let state = Core.start();

  // Every object is built once and re-set on each redraw, so a handle that
  // has keyboard focus survives it.
  const quad = board.polygon([], "quad", fills);
  const diagAC = board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "diagonal", guides);
  const diagBD = board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "diagonal", guides);
  const marks = [];
  for (let i = 0; i < 4; i++) {
    marks.push(board.rightAngle({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, 14, "angle-mark", guides));
  }
  const pDot = board.point(state.A, "p-dot", 4, dots);

  const labelSpecs = [
    ["A", "A", -18, -8], ["B", "B", 10, 6], ["C", "C", 10, -8], ["D", "D", 10, 6], ["P", "P", 10, 20],
  ];
  const labels = labelSpecs.map((s) =>
    board.label({ x: 0, y: 0 }, s[1], "point-label", s[2], s[3], labelsLayer));

  /** Show a line below the board. There is no win or loss in this picture. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /** Keep every handle on the board; the core then applies the drag rule. */
  function clampHandle(q) {
    return {
      x: Geom.clamp(q.x, 18, Core.BOARD.width - 18),
      y: Geom.clamp(q.y, 18, Core.BOARD.height - 18),
    };
  }

  function updateButtons() {
    const showSpecs = [
      ["namesBtn", "showNames", "names"],
      ["statementBtn", "showStatement", "statement"],
      ["premiseBtn", "showPremise", "premise"],
    ];
    showSpecs.forEach(([id, flag, words]) => {
      const btn = document.getElementById(id);
      btn.setAttribute("aria-pressed", String(state[flag]));
      btn.textContent = (state[flag] ? "Hide " : "Show ") + words;
    });
    const lengthsBtn = document.getElementById("lengthsBtn");
    const locationBtn = document.getElementById("locationBtn");
    lengthsBtn.setAttribute("aria-pressed", String(state.changeLengths));
    locationBtn.setAttribute("aria-pressed", String(!state.changeLengths));
  }

  function render() {
    const g = Core.config(state);
    quad.set([g.A, g.B, g.C, g.D]);
    diagAC.set(g.A, g.C);
    diagBD.set(g.B, g.D);

    const showMarks = (state.showStatement || state.showPremise) && g.finiteP;
    const markPairs = [[g.A, g.B], [g.B, g.C], [g.C, g.D], [g.D, g.A]];
    marks.forEach((mark, i) => {
      if (g.finiteP) mark.set(g.P, markPairs[i][0], markPairs[i][1], 14).show(showMarks);
      else mark.show(false);
    });
    if (g.finiteP) pDot.set(g.P).show(true);
    else pDot.show(false);

    const named = { A: g.A, B: g.B, C: g.C, D: g.D, P: g.P };
    labels.forEach((label, i) => {
      const p = named[labelSpecs[i][0]];
      const ok = Number.isFinite(p.x) && Number.isFinite(p.y);
      if (ok) label.set(p).show(state.showNames);
      else label.show(false);
    });

    ["A", "B", "C", "D"].forEach((name) => handles[name].set(state[name]));

    if (!g.finiteP) {
      say("The diagonals are parallel here, so they do not meet at P. Move a corner back.");
    } else if (!state.changeLengths && !g.hingeReaches) {
      say("Too far for the hinge: the two free corners cannot follow without stretching a side. Drag the corner back within reach.");
    } else if (!g.orthodiagonal) {
      say("The diagonals are not crossing at right angles here.");
    } else if (state.changeLengths) {
      say("Change lengths: a corner slides along its diagonal, so the diagonals still cross at right angles at P, but the sides grow and shrink.");
    } else {
      say("Change location: the four side lengths stay the same, and the diagonals still cross at right angles at P.");
    }

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  const handles = {};
  ["A", "B", "C", "D"].forEach((name) => {
    handles[name] = board.handle(name, state[name], {
      r: 12, step: 5, shift: 4, layer: handlesLayer,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys to change the quadrilateral. In Change lengths it slides along its diagonal; in Change location the other corners hinge along with it.",
      describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y),
      clamp: clampHandle,
      onMove: (p) => { state = Core.withPoint(state, name, p); render(); },
    });
  });

  const showSpecs = [
    ["namesBtn", "showNames"],
    ["statementBtn", "showStatement"],
    ["premiseBtn", "showPremise"],
  ];
  showSpecs.forEach(([id, flag]) => {
    document.getElementById(id).addEventListener("click", () => {
      state = Core.withFlag(state, flag, !state[flag]);
      updateButtons();
      render();
    });
  });

  document.getElementById("lengthsBtn").addEventListener("click", () => {
    state = Core.withMode(state, true);
    updateButtons();
    render();
  });
  document.getElementById("locationBtn").addEventListener("click", () => {
    state = Core.withMode(state, false);
    updateButtons();
    render();
  });

  document.getElementById("resetBtn").addEventListener("click", () => {
    state = Core.start();
    updateButtons();
    render();
  });

  board.onTheme(render);
  updateButtons();
  render();
})();
