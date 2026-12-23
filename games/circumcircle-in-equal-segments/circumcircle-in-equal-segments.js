"use strict";

/*
 * Circumcircle In Equal Segments — the drawing and input, with all the
 * geometry in circumcircle-in-equal-segments-core.js. The corners A, B, C
 * and D are draggable; E slides on BC and F on AD, and the core keeps them
 * at the same fraction of their sides, so the circle through P, Q and R
 * keeps passing through O. The retained circles behind it show the pencil
 * of circles through P and O as the picture moves. Geom keeps pointer
 * coordinates in viewBox units and keeps arrow-key focus on the handle a
 * player is using.
 */

(function () {
  const Core = CircumcircleInEqualSegmentsCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const namesBox = document.getElementById("showNames");
  const hintBox = document.getElementById("showHint");
  const circlesInput = document.getElementById("circlesInput");

  let state = Core.start({});

  /* Layers, back to front. Handles stay on top so keyboard focus survives. */
  const back = board.layer("back");
  const shapes = board.layer("shapes");
  const dots = board.layer("dots");
  const names = board.layer("names");
  const top = board.layer("handles");

  /* One element per retained circle the applet allows (at most 100). */
  const trailCircles = [];
  for (let i = 0; i < Core.MAX_CIRCLES; i++) {
    trailCircles.push(board.circle(state.vertices[0], 1, "trail-circle", back));
  }
  const hintCircles = [
    board.circle(state.vertices[0], 1, "hint-circle", back),
    board.circle(state.vertices[0], 1, "hint-circle", back),
  ];
  const sides = [
    board.segment(state.vertices[0], state.vertices[1], "side", shapes),
    board.segment(state.vertices[1], state.vertices[2], "side", shapes),
    board.segment(state.vertices[2], state.vertices[3], "side", shapes),
    board.segment(state.vertices[3], state.vertices[0], "side", shapes),
  ];
  const diagonals = [
    board.segment(state.vertices[0], state.vertices[2], "diag", shapes),
    board.segment(state.vertices[1], state.vertices[3], "diag", shapes),
  ];
  const efLine = board.segment(state.vertices[0], state.vertices[1], "ef-line", shapes);
  const midDots = [
    board.point(state.vertices[0], "mid-dot", 4, dots),
    board.point(state.vertices[0], "mid-dot", 4, dots),
    board.point(state.vertices[0], "mid-dot", 4, dots),
  ];
  const oDot = board.point(state.vertices[0], "o-dot", 5, dots);

  const labelAt = {
    A: [-8, -10], B: [8, -10], C: [8, -8], D: [-16, -6],
    E: [8, -8], F: [-16, 4], P: [8, 16], Q: [8, -8], R: [-16, 14], O: [8, -8],
  };
  const labels = {};
  for (const key of Object.keys(labelAt)) {
    labels[key] = board.label(state.vertices[0], key, "point-label",
      labelAt[key][0], labelAt[key][1], names);
  }

  const cornerOptions = {
    step: 5, shift: 15, r: 8, layer: top,
    clamp: (p) => Core.clampPoint(p),
  };
  const mkCorner = (name, i, label) => board.handle(name, state.vertices[i],
    Object.assign({}, cornerOptions, {
      label: label,
      onMove: (p) => { state = Core.moveVertex(state, i, p); render(); },
    }));
  const mkSidePoint = (name, which, label, ends) => board.handle(name, Core.sidePoints(state)[which],
    {
      step: 5, shift: 15, r: 8, layer: top,
      label: label,
      clamp: (p) => Core.clampOnLine(p, state.vertices[ends[0]], state.vertices[ends[1]]),
      onMove: (p) => { state = Core.moveSidePoint(state, which, p); render(); },
    });

  const handles = {
    A: mkCorner("A", 0, "Corner A. Drag it, or focus it and use the arrow keys, to move the quadrilateral."),
    B: mkCorner("B", 1, "Corner B. Drag it, or focus it and use the arrow keys, to move the quadrilateral."),
    C: mkCorner("C", 2, "Corner C. Drag it, or focus it and use the arrow keys, to move the quadrilateral."),
    D: mkCorner("D", 3, "Corner D. Drag it, or focus it and use the arrow keys, to move the quadrilateral."),
    E: mkSidePoint("E", 0, "Point E on the side BC. Drag it, or use the arrow keys, to slide it along BC; F follows at the same fraction.", [1, 2]),
    F: mkSidePoint("F", 1, "Point F on the side AD. Drag it, or use the arrow keys, to slide it along AD; E follows at the same fraction.", [3, 0]),
  };

  /** `#status` is how the player's record sees a finished exploration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const g = Core.geometry(state);
    const v = state.vertices;
    const ef = Core.sidePoints(state);

    handles.A.set(v[0]); handles.B.set(v[1]); handles.C.set(v[2]); handles.D.set(v[3]);
    handles.E.set(ef[0]); handles.F.set(ef[1]);

    sides[0].set(v[0], v[1]); sides[1].set(v[1], v[2]);
    sides[2].set(v[2], v[3]); sides[3].set(v[3], v[0]);
    diagonals[0].set(v[0], v[2]); diagonals[1].set(v[1], v[3]);
    efLine.set(ef[0], ef[1]);

    /* The retained circles; the newest one is the current circle. */
    const shown = state.trail.length || !g || !g.circle ? state.trail
      : state.trail.concat([g.circle]);
    for (let i = 0; i < trailCircles.length; i++) {
      const on = i < shown.length;
      if (on) trailCircles[i].set(shown[i].c, shown[i].r);
      trailCircles[i].show(on);
      trailCircles[i].node.classList.toggle("trail-new", on && i === shown.length - 1);
    }

    const hintOn = state.showHint && !!g && !!g.hintPBC && !!g.hintPAD;
    hintCircles[0].set(g ? g.hintPBC.c : v[0], g ? g.hintPBC.r : 1).show(hintOn);
    hintCircles[1].set(g ? g.hintPAD.c : v[0], g ? g.hintPAD.r : 1).show(hintOn);
    oDot.set(g && g.O ? g.O : v[0]).show(hintOn && !!g.O);

    const midPoints = g ? [g.P, g.Q, g.R] : null;
    for (let i = 0; i < 3; i++) {
      if (midPoints) midDots[i].set(midPoints[i]);
      midDots[i].show(!!g);
    }

    labels.A.set(v[0]); labels.B.set(v[1]); labels.C.set(v[2]); labels.D.set(v[3]);
    labels.E.set(ef[0]); labels.F.set(ef[1]);
    if (g) {
      labels.P.set(g.P); labels.Q.set(g.Q); labels.R.set(g.R);
      if (g.O) labels.O.set(g.O);
    }
    /* The applet hides a name when its point sits on another one. */
    const far = (a, b) => Core.dist(a, b) > 10;
    labels.A.show(state.showNames); labels.B.show(state.showNames);
    labels.C.show(state.showNames); labels.D.show(state.showNames);
    labels.E.show(state.showNames && far(ef[0], v[1]) && far(ef[0], v[0]));
    labels.F.show(state.showNames && far(ef[1], v[2]) && far(ef[1], v[3]));
    labels.P.show(state.showNames && !!g);
    labels.Q.show(state.showNames && !!g && far(g.Q, g.P));
    labels.R.show(state.showNames && !!g && far(g.R, g.P));
    labels.O.show(state.showNames && hintOn && !!g.O);

    say(Core.describe(state), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        vertices: v, t: state.t, E: ef[0], F: ef[1],
        P: g ? g.P : null, Q: g ? g.Q : null, R: g ? g.R : null,
        O: g ? g.O : null, circle: g ? g.circle : null,
        hintPBC: g ? g.hintPBC : null, hintPAD: g ? g.hintPAD : null,
        gap: g ? g.gap : null, trail: state.trail,
        maxCircles: state.maxCircles, explored: state.explored,
      });
    }
  }

  /* Grabbing a point starts a fresh trail of circles. */
  document.getElementById("board").addEventListener("pointerdown", (e) => {
    if (e.target && e.target.classList && e.target.classList.contains("geom-handle")) {
      state = Core.resetTrail(state);
    }
  });

  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    namesBox.checked = state.showNames;
    hintBox.checked = state.showHint;
    circlesInput.value = String(state.maxCircles);
    render();
  });
  namesBox.addEventListener("change", () => {
    state = Core.setShowNames(state, namesBox.checked);
    render();
  });
  hintBox.addEventListener("change", () => {
    state = Core.setShowHint(state, hintBox.checked);
    render();
  });
  circlesInput.addEventListener("change", () => {
    state = Core.setMaxCircles(state, circlesInput.value);
    circlesInput.value = String(state.maxCircles);
    render();
  });

  // SVG colours are CSS classes, so a theme flip needs no recompute; redraw
  // anyway to keep the hook the shared Geom helper provides.
  board.onTheme(render);
  render();
})();
