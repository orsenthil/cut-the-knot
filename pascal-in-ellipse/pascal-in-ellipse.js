"use strict";

/*
 * The page for Pascal in Ellipse: drawing and input only. All the geometry —
 * the ellipse from its four corners, the six dots, the three crossings of
 * opposite sides and the blue Pascal line — lives in pascal-in-ellipse-core.js.
 *
 * Ten focusable handles stand on the four box corners and the six ellipse
 * dots. Pointer drags go through Geom's viewBox transform; arrow keys move a
 * focused handle (Shift for bigger steps). The Show names checkbox starts
 * unchecked just as the applet's does. There is no win or loss: Check the
 * theorem marks the picture as explored.
 */

(function () {
  const Core = PascalInEllipseCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const checkBtn = document.getElementById("checkBtn");
  const namesBtn = document.getElementById("namesBtn");
  const resetBtn = document.getElementById("resetBtn");
  const view = board.viewBox;

  let state = Core.start({ width: view.width, height: view.height });

  /* Layers, back to front: the guide lines, then the result and its labels. */
  const guides = board.layer("guides");
  const resultLayer = board.layer("result");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  const ellipseNode = board.el("ellipse", {}, "ellipse", guides);
  const rectGuide = board.polygon(state.V, "rect-guide", guides);
  const sides = Core.SIDES.map(() => board.line(state.P.A, state.P.B, "side-line", guides));
  const pascalLine = board.line(state.P.A, state.P.B, "pascal-line", resultLayer);
  const crossDots = Core.CROSS_NAMES.map(() =>
    board.point(state.P.A, "cross-dot", 5, resultLayer));

  const labelOffsets = {
    A: [-17, -9], B: [-4, -12], C: [7, -9],
    D: [-17, 19], E: [-4, 19], F: [7, 19],
    P: [8, -8], Q: [8, -8], R: [8, -8],
  };
  const labels = {};
  for (const name of [...Core.POINT_NAMES, ...Core.CROSS_NAMES]) {
    const [dx, dy] = labelOffsets[name];
    labels[name] = board.label(state.P.A, name,
      "point-label" + (Core.CROSS_NAMES.includes(name) ? " cross-label" : ""),
      dx, dy, labelsLayer);
  }

  const inside = (p) => ({
    x: Geom.clamp(p.x, view.x + 6, view.x + view.width - 6),
    y: Geom.clamp(p.y, view.y + 6, view.y + view.height - 6),
  });
  /* The applet's PointIsGood refuses a corner within 10px of the centre on
     both axes. Push keyboard steps just outside it so focus is never lost. */
  const cornerClamp = (p) => {
    const q = inside(p);
    const c = Core.ellipseFrom(state.V).center;
    const dx = q.x - c.x, dy = q.y - c.y;
    const sx = dx < 0 ? -1 : 1, sy = dy < 0 ? -1 : 1;
    return { x: c.x + sx * Math.max(11, Math.abs(dx)),
      y: c.y + sy * Math.max(11, Math.abs(dy)) };
  };
  const finite = (p) => Core.finite(p);

  const handles = { V: [], P: [] };
  Core.CORNER_NAMES.forEach((name, i) => {
    handles.V.push(board.handle(name, state.V[i], {
      r: 8, step: 3, shift: 9, cls: "geom-handle frame-handle", layer: handlesLayer,
      clamp: cornerClamp,
      label: `Ellipse box corner ${i + 1}. Drag, or focus and use the arrow keys, to resize the ellipse.`,
      describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
      onMove: (p, who) => { state = Core.move(state, who, p) || state; render(); },
    }));
  });
  Core.POINT_NAMES.forEach((name) => {
    handles.P.push(board.handle(name, state.P[name], {
      r: 9, step: 3, shift: 9, cls: "geom-handle dot-handle", layer: handlesLayer,
      clamp: inside,
      label: `Hexagon dot ${name}. Drag along the ellipse, or focus and use the arrow keys.`,
      describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
      onMove: (p, who) => { state = Core.move(state, who, p) || state; render(); },
    }));
  });

  function visible(p) {
    return finite(p) && p.x >= -2 && p.x <= view.width + 2 &&
      p.y >= -2 && p.y <= view.height + 2;
  }

  /** #status is how the player's record sees an explored illustration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function draw() {
    const g = Core.geometry(state, state.lastLine);
    const e = g.ellipse;
    ellipseNode.setAttribute("cx", e.center.x);
    ellipseNode.setAttribute("cy", e.center.y);
    ellipseNode.setAttribute("rx", Math.abs(e.A));
    ellipseNode.setAttribute("ry", Math.abs(e.B));
    rectGuide.set(state.V);
    g.sides.forEach((s, i) => sides[i].set(s.p, s.q));

    const line = g.pascalLine;
    const ok = Boolean(line && finite(line.p) && finite(line.q));
    pascalLine.set(ok ? line.p : state.P.A, ok ? line.q : state.P.B).show(ok);

    [g.P, g.Q, g.R].forEach((p, i) => {
      crossDots[i].set(visible(p) ? p : state.P.A).show(visible(p));
      labels[Core.CROSS_NAMES[i]].set(visible(p) ? p : state.P.A)
        .show(state.names && visible(p));
    });
    for (const name of Core.POINT_NAMES) {
      labels[name].set(state.P[name]).show(state.names);
    }
    handles.V.forEach((h, i) => h.set(state.V[i]));
    handles.P.forEach((h, i) => h.set(state.P[Core.POINT_NAMES[i]]));
  }

  /** Redraw, speak the current picture and save the plain board-unit position. */
  function render(note) {
    draw();
    namesBtn.setAttribute("aria-pressed", String(state.names));
    namesBtn.textContent = state.names ? "Hide names" : "Show names";
    say(note || Core.describe(state), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function check() {
    state = Core.move(state, "check");
    render("P, Q and R lie on one blue line. Pascal's theorem holds for this hexagon too.");
  }

  function reset() {
    state = Core.start({ width: view.width, height: view.height, names: state.names });
    render("Back to the opening hexagon and its ellipse.");
    handles.P[0].node.focus();
  }

  function names() {
    state = Core.move(state, "names");
    render(state.names
      ? "Names A to F and P, Q, R are on the picture. The blue line has not moved."
      : "Names hidden. The crossings and the blue line are still there.");
  }

  checkBtn.addEventListener("click", check);
  namesBtn.addEventListener("click", names);
  resetBtn.addEventListener("click", reset);
  document.addEventListener("keydown", (e) => {
    if (e.target instanceof HTMLButtonElement) return;
    if (e.key === "c" || e.key === "C") check();
    if (e.key === "n" || e.key === "N") names();
    if (e.key === "r" || e.key === "R") reset();
  });

  board.onTheme(() => render());
  render();
})();
