"use strict";

/*
 * Three Equal Circles: drawing and input only. The geometry is in
 * three-equal-circles-core.js. The three corners of triangle ABC are draggable,
 * keyboard-accessible SVG handles. Three checkboxes match ThreeEqualCirclesPanel:
 * names, side line inversion, and circumcircle inversion. There is nothing to
 * win or lose: the applet is an illustration.
 */

(() => {
  const Core = ThreeEqualCirclesCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board(document.getElementById("board"));

  let state = Core.start();

  const circleLayer = board.layer("circles");
  const lineLayer = board.layer("lines");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const circumCircle = board.circle({ x: 0, y: 0 }, 1, "circum-circle", circleLayer);
  const inCircle = board.circle({ x: 0, y: 0 }, 1, "in-circle", circleLayer);
  const sideCircles = [0, 1, 2].map(() =>
    board.circle({ x: 0, y: 0 }, 1, "side-inv-circle", circleLayer));
  const circumInvCircle = board.circle({ x: 0, y: 0 }, 1, "circum-inv-circle", circleLayer);

  const triangleEdges = [0, 1, 2].map(() =>
    board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "triangle-edge", lineLayer));

  const touchDots = [0, 1, 2].map(() =>
    board.point({ x: 0, y: 0 }, "dot dot-touch", 3.5, markLayer));
  const invDots = [0, 1, 2].map(() =>
    board.point({ x: 0, y: 0 }, "dot dot-inv", 3.5, markLayer));
  const incenterDot = board.point({ x: 0, y: 0 }, "dot dot-incenter", 4.5, markLayer);

  const vertexLabels = [0, 1, 2].map((k) =>
    board.label({ x: 0, y: 0 }, "ABC"[k], "pt-label vertex-label", 0, 0, labelLayer));
  const touchLabels = [0, 1, 2].map((k) =>
    board.label({ x: 0, y: 0 }, "A'B'C'".slice(2 * k, 2 * k + 2), "pt-label touch-label", 0, 0, labelLayer));
  const incenterLabel = board.label({ x: 0, y: 0 }, "I", "pt-label incenter-label", 8, -8, labelLayer);

  const fmt = (n) => (Math.abs(n) < 0.05 ? "0" : n.toFixed(1));

  /** Place a label slightly outward from a reference point. */
  function outwardOffset(pt, from, dist) {
    const dx = pt.x - from.x;
    const dy = pt.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    return [Math.round((dx / len) * dist), Math.round((dy / len) * dist) + 4];
  }

  /** A demo has no result: the status line only describes what is on screen. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const handles = [0, 1, 2].map((k) => board.handle("ABC"[k], state.V[k], {
    r: 13, step: 4, shift: 10, cls: "geom-handle vertex-handle", layer: handleLayer,
    label: "Corner " + "ABC"[k] + ". Drag it, or focus it and use the arrow keys, to reshape the triangle.",
    describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y),
    onMove: (p, name) => {
      state = Core.withPoint(state, name, p);
      render();
    },
  }));

  function render() {
    const g = Core.compute(state);

    triangleEdges.forEach((seg, k) => seg.set(state.V[k], state.V[(k + 1) % 3]));
    handles.forEach((h, k) => h.set(state.V[k]));

    const centroid = {
      x: (state.V[0].x + state.V[1].x + state.V[2].x) / 3,
      y: (state.V[0].y + state.V[1].y + state.V[2].y) / 3,
    };

    if (!g.valid) {
      circumCircle.show(false);
      inCircle.show(false);
      sideCircles.forEach((c) => c.show(false));
      circumInvCircle.show(false);
      touchDots.forEach((d) => d.show(false));
      invDots.forEach((d) => d.show(false));
      incenterDot.show(false);
      touchLabels.forEach((l) => l.show(false));
      incenterLabel.show(false);
      vertexLabels.forEach((l, k) => l.set(state.V[k], "ABC"[k], 10, -10).show(state.showNames));

      say("These three corners lie on one line, so there is no incircle or circumcircle. Move a corner a little.");
      if (window.Track) window.Track.state(state);
      return;
    }

    circumCircle.set(g.circumcircle.center, g.circumcircle.radius).show(true);
    inCircle.set(g.incircle.center, g.incircle.radius).show(true);

    sideCircles.forEach((shape, k) => {
      const c = g.sideCircles[k];
      shape.set(c ? c.center : { x: 0, y: 0 }, c ? c.radius : 1)
        .show(state.showSideInversion && Boolean(c));
    });
    circumInvCircle
      .set(g.circumInverse ? g.circumInverse.center : { x: 0, y: 0 }, g.circumInverse ? g.circumInverse.radius : 1)
      .show(state.showCircleInversion && Boolean(g.circumInverse));

    const showInvMarks = state.showSideInversion || state.showCircleInversion;
    touchDots.forEach((dot, k) => dot.set(g.incircle.touch[k]).show(true));
    invDots.forEach((dot, k) => {
      const p = g.vertexInverses[k];
      dot.set(p || { x: 0, y: 0 }).show(showInvMarks && Boolean(p));
    });
    incenterDot.set(g.incircle.center).show(true);

    vertexLabels.forEach((label, k) => {
      const [dx, dy] = outwardOffset(state.V[k], centroid, 18);
      label.set(state.V[k], "ABC"[k], dx, dy).show(state.showNames);
    });
    touchLabels.forEach((label, k) => {
      const [dx, dy] = outwardOffset(g.incircle.touch[k], g.incircle.center, 15);
      label.set(g.incircle.touch[k], "A'B'C'".slice(2 * k, 2 * k + 2), dx, dy).show(state.showNames);
    });
    incenterLabel.set(g.incircle.center, "I", 8, -8).show(state.showNames);

    const r = g.incircle.radius;
    const R = g.circumcircle.radius;
    let message = `Inradius r = ${fmt(r)}, circumradius R = ${fmt(R)}.`;
    if (state.showSideInversion && state.showCircleInversion) {
      message += ` All four green circles have the same radius r/2 = ${fmt(r / 2)} (diameter ${fmt(r)}).`;
    } else if (state.showSideInversion) {
      message += ` The three green side-line circles meet at I and share radius ${fmt(r / 2)}.`;
    } else if (state.showCircleInversion) {
      message += ` The dashed green circle (inverse of the red circumcircle) has radius ${fmt(r / 2)}.`;
    } else {
      message += " Tick the boxes to see the inverted side lines and circumcircle.";
    }
    say(message);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  const boxes = [
    ["nameBox", "showNames"],
    ["sideBox", "showSideInversion"],
    ["circleBox", "showCircleInversion"],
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
