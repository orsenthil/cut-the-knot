"use strict";

/*
 * Right Isosceles Triangles on a Quadrilateral: drawing and input only. The
 * geometry is in right-isosceles-on-quadrilateral-core.js. One SVG board in
 * the applet's coordinates: the four corners are Geom handles (drag, or focus
 * and use the arrow keys), everything else is redrawn from the position. The
 * shapes are made once and only moved, so a handle keeps keyboard focus.
 */

(function () {
  const Core = RightIsoscelesOnQuadrilateralCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const boxes = {
    same: document.getElementById("same"),
    names: document.getElementById("names"),
    hint: document.getElementById("hint"),
  };
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();

  /* Layers, back to front. */
  const diagLayer = board.layer("diagonals");
  const sideLayer = board.layer("sides");
  const joinLayer = board.layer("joins");
  const dotLayer = board.layer("dots");
  const handleLayer = board.layer("handles");
  const labelLayer = board.layer("labels");

  const O = { x: 0, y: 0 };
  const seg = (cls, layer) => board.segment(O, O, cls, layer);
  const diagonals = [seg("diag", diagLayer), seg("diag", diagLayer)];
  const crossMarks = [0, 1, 2, 3].map(() => board.el("path", null, "diag", diagLayer));
  const sides = [0, 1, 2, 3].map(() => seg("side", sideLayer));
  const legs = [0, 1, 2, 3, 4, 5, 6, 7].map(() => seg("leg", sideLayer));
  const hintMarks = [0, 1, 2, 3].map(() => board.el("path", null, "leg", sideLayer));
  const joinPR = seg("join-pr", joinLayer);
  const joinQS = seg("join-qs", joinLayer);
  const apexDots = {
    P: board.point(O, "apex-pr", 5, dotLayer),
    Q: board.point(O, "apex-qs", 5, dotLayer),
    R: board.point(O, "apex-pr", 5, dotLayer),
    S: board.point(O, "apex-qs", 5, dotLayer),
  };
  const cornerDots = Core.CORNERS.map(() => board.point(O, "corner-dot", 4, dotLayer));
  const texts = {};
  for (const key of ["A", "B", "C", "D", "P", "Q", "R", "S"]) {
    texts[key] = board.label(O, key, "point-label", 0, 0, labelLayer);
  }

  const handles = {};
  for (const name of Core.CORNERS) {
    handles[name] = board.handle(name, state[name], {
      r: 14, step: 1, shift: 10, layer: handleLayer,
      clamp: (p) => Core.clampPoint(p),
      label: `Corner ${name}. Drag it, or use the arrow keys; hold Shift for bigger steps.`,
      onMove: (p) => play({ type: "corner", name, x: p.x, y: p.y }),
    });
  }

  /** #status is also how the player's record sees that a meeting was found. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function mark(node, points) {
    node.style.display = points ? "" : "none";
    if (points) node.setAttribute("d", "M " + points.map((p) => `${p.x} ${p.y}`).join(" L "));
  }

  function render() {
    const g = Core.compute(state);
    const corners = Core.CORNERS.map((n) => state[n]);
    const apexes = [g.P, g.Q, g.R, g.S];

    corners.forEach((p, i) => {
      const q = corners[(i + 1) % 4];
      sides[i].set(p, q);
      legs[2 * i].set(apexes[i], p);
      legs[2 * i + 1].set(apexes[i], q);
      mark(hintMarks[i], state.hint ? Core.rightAngleMark(apexes[i], p, q) : null);
      cornerDots[i].set(p);
      handles[Core.CORNERS[i]].set(p);
      // The marks at the crossing: between the arms to AB, BC, CD and DA.
      mark(crossMarks[i], g.X ? Core.rightAngleMark(g.X, p, q) : null);
    });
    diagonals[0].set(state.A, state.C).show(g.finished);
    diagonals[1].set(state.B, state.D).show(g.finished);
    joinPR.set(g.P, g.R);
    joinQS.set(g.Q, g.S);
    for (const key of ["P", "Q", "R", "S"]) apexDots[key].set(g[key]);

    // Names sit on the far side of their point from the middle of ABCD.
    const middle = {
      x: corners.reduce((t, p) => t + p.x, 0) / 4,
      y: corners.reduce((t, p) => t + p.y, 0) / 4,
    };
    const shown = new Map(state.names ? Core.labels(state).map((l) => [l.key, l]) : []);
    for (const key of Object.keys(texts)) {
      const l = shown.get(key);
      texts[key].show(!!l);
      if (!l) continue;
      const dx = l.at.x - middle.x, dy = l.at.y - middle.y, d = Math.hypot(dx, dy);
      const away = "ABCD".includes(key) ? 24 : 18;
      const ux = d ? dx / d : 0, uy = d ? dy / d : -1;
      let x = l.at.x + ux * away, y = l.at.y + uy * away;
      // At the edge of the board the name goes to the inner side of its point.
      if (x < 12 || x > Core.WIDTH - 12) x = l.at.x - ux * away;
      if (y < 10 || y > Core.HEIGHT - 10) y = l.at.y - uy * away;
      texts[key].set({ x, y }, l.text, 0, 0);
    }

    for (const name of Core.OPTIONS) boxes[name].checked = state[name];
    say(Core.describe(state), g.finished ? "done" : "");

    // The position, for the player's record and the tutor.
    if (window.Track) {
      const r = (n) => Math.round(n * 100) / 100;
      const at = (p) => ({ x: r(p.x), y: r(p.y) });
      window.Track.state({
        A: state.A, B: state.B, C: state.C, D: state.D,
        same: state.same, names: state.names, hint: state.hint,
        P: at(g.P), Q: at(g.Q), R: at(g.R), S: at(g.S),
        gapPR: r(g.gapPR), gapQS: r(g.gapQS), finished: g.finished,
      });
    }
  }

  function play(m) {
    const next = Core.move(state, m);
    if (next) state = next;
    render();
  }

  for (const name of Core.OPTIONS) {
    boxes[name].addEventListener("change", () =>
      play({ type: "option", name, value: boxes[name].checked }));
  }
  resetBtn.addEventListener("click", () => play({ type: "reset" }));

  render();
})();
