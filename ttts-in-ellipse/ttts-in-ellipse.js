"use strict";

/*
 * The page for Three Tangents, Three Chords in Ellipse: drawing and input
 * only; the geometry is in ttts-in-ellipse-core.js. An SVG holds the ellipse,
 * its four draggable frame corners, and three touch points. The tangent
 * triangle, the three chords, the cevians and the line through the three
 * crossings are created once and moved on redraw, so handles keep focus.
 */

(function () {
  const Core = TttsInEllipseCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const checkBtn = document.getElementById("checkBtn");
  const namesBtn = document.getElementById("namesBtn");
  const view = board.viewBox;

  const inside = (p) => ({
    x: Geom.clamp(p.x, view.x + 6, view.x + view.width - 6),
    y: Geom.clamp(p.y, view.y + 6, view.y + view.height - 6),
  });
  const finite = (p) => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y);

  let state = Core.start({ width: view.width, height: view.height });

  /* Layers, back to front. */
  const guides = board.layer("guides");
  const chordsLayer = board.layer("chords");
  const triangleLayer = board.layer("triangle");
  const ceviansLayer = board.layer("cevians");
  const resultLayer = board.layer("result");
  const marks = board.layer("marks");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  const ellipseNode = board.el("ellipse", {}, "ellipse", guides);
  const ellipse = {
    node: ellipseNode,
    set: function (e) {
      ellipseNode.setAttribute("cx", e.center.x);
      ellipseNode.setAttribute("cy", e.center.y);
      ellipseNode.setAttribute("rx", Math.abs(e.A));
      ellipseNode.setAttribute("ry", Math.abs(e.B));
      return ellipse;
    },
  };
  const frameGuide = board.polygon(state.V, "rect-guide", guides);
  const tangents = [0, 1, 2].map(() => board.line(state.T[0], state.T[1], "tangent", guides));
  const chords = [0, 1, 2].map(() => board.segment(state.T[0], state.T[1], "chord", chordsLayer));
  const triangle = [0, 1, 2].map(() => board.segment(state.T[0], state.T[1], "side", triangleLayer));
  const cevians = [0, 1, 2].map(() => board.segment(state.T[0], state.T[1], "cevian", ceviansLayer));
  const resultLine = board.line(state.T[0], state.T[1], "result-line", resultLayer);
  const vertexDots = [0, 1, 2].map(() => board.point(state.T[0], "vertex-dot", 4.5, marks));
  const crossingDots = [0, 1, 2].map(() => board.point(state.T[0], "crossing-dot", 5.5, marks));
  const gDot = board.point(state.T[0], "g-dot", 6, marks);
  const vertexLabels = [0, 1, 2].map((i) =>
    board.label(state.T[0], "A" + (i + 1), "point-label", 8, -8, labelsLayer));
  const touchLabels = [0, 1, 2].map((i) =>
    board.label(state.T[0], "T" + (i + 1), "touch-label", 8, -8, labelsLayer));
  const crossingLabels = [0, 1, 2].map((i) =>
    board.label(state.T[0], "M" + (i + 1), "point-label crossing-label", 8, -8, labelsLayer));
  const gLabel = board.label(state.T[0], "G", "point-label g-label", 8, -8, labelsLayer);

  /**
   * #status is how the player's record sees an explored illustration. There
   * is no win or loss here: "done" means the player has checked the theorem.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function labelOffset(p, e) {
    return [
      p.x >= e.center.x ? -30 : 8,
      p.y >= e.center.y ? 18 : -8,
    ];
  }

  function setLabel(label, p, e) {
    const o = labelOffset(p, e);
    label.set(p, undefined, o[0], o[1]);
  }

  function setRadialLabel(label, p, e) {
    const dx = p.x - e.center.x, dy = p.y - e.center.y;
    const len = Math.hypot(dx, dy) || 1;
    label.set(p, undefined, (dx / len) * 24, (dy / len) * 24);
  }

  function render() {
    const c = Core.claims(state);
    const g = c.geometry;

    ellipse.set(g.ellipse);
    frameGuide.set(state.V);

    for (let i = 0; i < 3; i++) {
      const tangent = g.tangents[i];
      const tangentOK = Boolean(tangent && finite(tangent.p) && finite(tangent.q));
      tangents[i].show(tangentOK);
      if (tangentOK) tangents[i].set(tangent.p, tangent.q);

      const chord = g.sides[i];
      const chordOK = Boolean(chord && finite(chord.p) && finite(chord.q));
      chords[i].show(chordOK);
      if (chordOK) chords[i].set(chord.p, chord.q);

      const j = (i + 1) % 3;
      const sideOK = finite(g.vertices[i]) && finite(g.vertices[j]);
      triangle[i].show(sideOK);
      if (sideOK) triangle[i].set(g.vertices[i], g.vertices[j]);

      const cevian = g.cevians[i];
      const cevianOK = Boolean(cevian && finite(cevian.p) && finite(cevian.q));
      cevians[i].show(cevianOK && !g.noDraw);
      if (cevianOK) cevians[i].set(cevian.p, cevian.q);

      vertexDots[i].show(finite(g.vertices[i]) && !g.noDraw);
      if (finite(g.vertices[i])) vertexDots[i].set(g.vertices[i]);
      vertexLabels[i].show(state.names && finite(g.vertices[i]));
      if (finite(g.vertices[i])) setLabel(vertexLabels[i], g.vertices[i], g.ellipse);

      touchLabels[i].show(state.names && finite(state.T[i]));
      if (finite(state.T[i])) setRadialLabel(touchLabels[i], state.T[i], g.ellipse);

      crossingDots[i].show(finite(g.M[i]) && !g.noDraw);
      if (finite(g.M[i])) crossingDots[i].set(g.M[i]);
      crossingLabels[i].show(state.names && finite(g.M[i]) && !g.noDraw);
      if (finite(g.M[i])) setRadialLabel(crossingLabels[i], g.M[i], g.ellipse);
    }

    const lineOK = Boolean(g.line && finite(g.line.p) && finite(g.line.q) && !g.noDraw);
    resultLine.show(lineOK);
    if (lineOK) resultLine.set(g.line.p, g.line.q);

    gDot.show(finite(g.S) && !g.noDraw);
    gLabel.show(Boolean(state.names) && finite(g.S) && !g.noDraw);
    if (finite(g.S)) {
      gDot.set(g.S);
      setLabel(gLabel, g.S, g.ellipse);
    }

    frameHandles.forEach((h, i) => h.set(state.V[i]));
    touchHandles.forEach((h, i) => h.set(state.T[i]));

    say(Core.describe(state), state.explored && c.collinear ? "done" : null);
    if (window.Track) window.Track.state(Core.position(state));
  }

  /* V0..V3 reshape the ellipse; T1..T3 slide along it. */
  const frameHandles = [];
  const touchHandles = [];
  [0, 1, 2, 3].forEach((i) => {
    const name = "V" + i;
    frameHandles.push(board.handle(name, state.V[i], {
      r: 7, step: 3, shift: 9, cls: "geom-handle rect-handle", layer: handlesLayer,
      clamp: (p) => Core.clampCorner(inside(p), state),
      label: `Ellipse frame corner ${i + 1}. Drag, or focus and use the arrow keys, to resize the ellipse.`,
      describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
      onMove: (p, who) => {
        state = Core.move(state, who, inside(p));
        render();
      },
    }));
  });
  Core.POINT_NAMES.forEach((name, i) => {
    touchHandles.push(board.handle(name, state.T[i], {
      r: 8, step: 3, shift: 9, layer: handlesLayer,
      clamp: (p) => inside(p),
      label: `Touch point ${name}. Drag along the ellipse, or focus and use the arrow keys.`,
      describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
      onMove: (p, who) => {
        state = Core.move(state, who, inside(p));
        render();
      },
    }));
  });

  function syncNamesButton() {
    namesBtn.setAttribute("aria-pressed", String(state.names));
    namesBtn.textContent = state.names ? "Hide names" : "Show names";
  }

  function reset() {
    state = Core.start({ width: view.width, height: view.height });
    syncNamesButton();
    render();
    touchHandles[0].node.focus();
  }

  function check() {
    const c = Core.claims(state);
    if (c.collinear && c.crossingsFinite && c.tangentsFinite) {
      state = { ...state, explored: true };
      render();
      say("The three crossings lie on one straight line, just as Pascal's theorem promises.", "done");
    } else {
      say("Not yet: keep the three touch points apart so every crossing exists.", null);
    }
  }

  resetBtn.addEventListener("click", reset);
  checkBtn.addEventListener("click", check);
  namesBtn.addEventListener("click", () => {
    state = { ...state, names: !state.names };
    syncNamesButton();
    render();
  });
  document.addEventListener("keydown", (e) => {
    if (e.target instanceof HTMLButtonElement) return;
    if (e.key === "r" || e.key === "R") reset();
    if (e.key === "c" || e.key === "C") check();
  });

  syncNamesButton();
  board.onTheme(render);
  render();
})();
