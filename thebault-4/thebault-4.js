"use strict";

/*
 * Thebault 4: drawing and input only. The geometry is in thebault-4-core.js.
 * The three corners of the triangle are draggable, keyboard-accessible SVG
 * handles. Five checkboxes switch the applet's overlays: names, altitudes,
 * the nine-point circle, the three orthocenters and the three circumcenters.
 * There is nothing to win or lose: the applet is an illustration.
 */

(() => {
  const Core = Thebault4Core;
  const statusEl = document.getElementById("status");
  const board = Geom.board(document.getElementById("board"));

  let state = Core.start();

  const backLayer = board.layer("circles");
  const guideLayer = board.layer("guides");
  const lineLayer = board.layer("lines");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const subCircles = [0, 1, 2].map(() => board.circle({ x: 0, y: 0 }, 1, "sub-circle", backLayer));
  const nineCircle = board.circle({ x: 0, y: 0 }, 1, "nine-circle", backLayer);
  const abcAltitudes = [0, 1, 2].map(() => board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "altitude", guideLayer));
  const subAltitudes = [0, 1, 2].map(() =>
    [0, 1, 2].map(() => board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "sub-altitude", guideLayer)));
  const eulerLines = [0, 1, 2].map(() => board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "euler-line", lineLayer));
  const triangleEdges = [0, 1, 2].map(() => board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "triangle-edge", markLayer));
  const orthicEdges = [0, 1, 2].map(() => board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "orthic-edge", markLayer));
  const footDots = [0, 1, 2].map(() => board.point({ x: 0, y: 0 }, "dot dot-foot", 4, markLayer));
  const hDots = [0, 1, 2].map(() => board.point({ x: 0, y: 0 }, "dot dot-orthocenter", 4, markLayer));
  const oDots = [0, 1, 2].map(() => board.point({ x: 0, y: 0 }, "dot dot-circumcenter", 4, markLayer));
  const pDot = board.point({ x: 0, y: 0 }, "dot dot-p", 5, markLayer);

  const vertexLabels = [0, 1, 2].map((k) =>
    board.label({ x: 0, y: 0 }, "ABC"[k], "pt-label vertex-label", 9, -9, labelLayer));
  const footLabels = [0, 1, 2].map((k) =>
    board.label({ x: 0, y: 0 }, "A'B'C'".slice(2 * k, 2 * k + 2), "pt-label foot-label", 7, 17, labelLayer));
  const pLabel = board.label({ x: 0, y: 0 }, "P", "pt-label p-label", 8, -9, labelLayer);

  const fmt = (n) => (Math.abs(n) < 0.05 ? "0" : n.toFixed(1));

  /** A demo has no result: the status line only describes what is on screen. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const handles = [0, 1, 2].map((k) => board.handle("ABC"[k], state.V[k], {
    r: 13, step: 4, shift: 10, cls: "geom-handle vertex-handle", layer: handleLayer,
    label: "Corner " + "ABC"[k] + ". Drag it, or focus it and use the arrow keys, to move the triangle.",
    describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y),
    onMove: (p, name) => {
      state = Core.withPoint(state, name, p);
      render();
    },
  }));

  function render() {
    const g = Core.compute(state);
    const feet = g.feet;

    subCircles.forEach((shape, k) => {
      const c = g.circles[k];
      shape.set(c ? c.center : { x: 0, y: 0 }, c ? c.radius : 1).show(state.showCircumcenters && Boolean(c));
    });
    nineCircle.set(g.nine ? g.nine.center : { x: 0, y: 0 }, g.nine ? g.nine.radius : 1)
      .show(state.showCircle && Boolean(g.nine));

    abcAltitudes.forEach((shape, k) => {
      const f = feet[k];
      shape.set(state.V[k], f || state.V[k]).show(state.showAltitudes && Boolean(f));
    });
    subAltitudes.forEach((shapes, k) => {
      const tri = g.tris[k];
      shapes.forEach((shape, j) => {
        const f = Core.foot(tri[j], tri[(j + 1) % 3], tri[(j + 2) % 3]);
        shape.set(tri[j], f || tri[j]).show(state.showOrthocenters && Boolean(f));
      });
    });
    eulerLines.forEach((shape, k) => {
      const l = g.lines[k];
      shape.set(l ? l.p : { x: 0, y: 0 }, l ? l.q : { x: 1, y: 1 }).show(Boolean(l));
    });

    triangleEdges.forEach((shape, k) => shape.set(state.V[k], state.V[(k + 1) % 3]));
    orthicEdges.forEach((shape, k) => {
      const a = feet[k], b = feet[(k + 1) % 3];
      shape.set(a || { x: 0, y: 0 }, b || { x: 0, y: 0 }).show(Boolean(a && b));
    });

    footDots.forEach((dot, k) => dot.set(feet[k] || { x: 0, y: 0 }).show(Boolean(feet[k])));
    hDots.forEach((dot, k) => dot.set(g.H[k] || { x: 0, y: 0 }).show(state.showOrthocenters && Boolean(g.H[k])));
    oDots.forEach((dot, k) => dot.set(g.O[k] || { x: 0, y: 0 }).show(state.showCircumcenters && Boolean(g.O[k])));
    pDot.set(g.P || { x: 0, y: 0 }).show(Boolean(g.P));

    vertexLabels.forEach((label, k) => label.set(state.V[k]).show(state.showNames));
    footLabels.forEach((label, k) => label.set(feet[k] || { x: 0, y: 0 }).show(state.showNames && Boolean(feet[k])));
    pLabel.set(g.P || { x: 0, y: 0 }).show(state.showNames && Boolean(g.P));
    handles.forEach((h, k) => h.set(state.V[k]));

    if (!g.P) {
      say("These corners make a flat or broken triangle, so there is no meeting point to show. Move a corner a little.");
    } else {
      const names = ["PA'", "PB'", "PC'"];
      let message = `The three Euler lines meet at P (${fmt(g.P.x)}, ${fmt(g.P.y)}), on the nine-point circle.`;
      if (g.distances) {
        const max = g.distances[g.longest];
        const others = g.distances.filter((_, k) => k !== g.longest);
        message += ` ${names[g.longest]} = ${fmt(max)} = ${fmt(others[0])} + ${fmt(others[1])}.`;
      }
      if (state.showAltitudes) message += " The dotted lines from the corners are the altitudes.";
      if (state.showCircle) message += " The green dashed circle goes through A', B' and C'.";
      if (state.showOrthocenters) message += " The red dots are orthocenters, with their red altitudes.";
      if (state.showCircumcenters) message += " The blue dots are circumcenters, with the circles of the small triangles.";
      say(message);
    }

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  const boxes = [
    ["nameBox", "showNames"],
    ["altitudeBox", "showAltitudes"],
    ["circleBox", "showCircle"],
    ["orthoBox", "showOrthocenters"],
    ["circumBox", "showCircumcenters"],
  ];
  boxes.forEach(([id, flag]) => {
    const box = document.getElementById(id);
    box.checked = state[flag];
    box.addEventListener("change", () => {
      state = Core.withFlag(state, flag, box.checked);
      render();
    });
  });

  document.getElementById("resetBtn").addEventListener("click", () => {
    state = Core.start();
    boxes.forEach(([id, flag]) => { document.getElementById(id).checked = state[flag]; });
    render();
  });

  board.onTheme(render);
  render();
})();
