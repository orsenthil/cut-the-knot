"use strict";

/*
 * The page for Ortho Circum Ortho: drawing and input only. The geometry lives
 * in ortho-circum-ortho-core.js. An SVG board holds the triangle, its altitude
 * feet D and E, the pink side DE of the orthic triangle and the radial line CO.
 * The three corners are Geom handles, so a pointer or the arrow keys can move
 * them. The applet's three checkboxes — names, hint and statement — are real
 * checkboxes here; Reset brings back the opening picture.
 */

(function () {
  const Core = OrthoCircumOrthoCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    circles: board.layer("circles"),
    guides: board.layer("guides"),
    triangle: board.layer("triangle"),
    orthic: board.layer("orthic"),
    marks: board.layer("marks"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();
  let geometry = Core.compute(state);

  /** Status line; "done" is how a demo tells the player's record it was explored. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Objects are made once and re-set on each redraw, so a handle keeps its
     keyboard focus while the rest of the picture changes. */
  const circum = board.circle({ x: 200, y: 150 }, 80, "circumcircle", layers.circles);
  const radial = board.line({ x: 200, y: 150 }, { x: 320, y: 90 }, "radialline", layers.guides);
  const altitudeA = board.line(state.A, { x: 200, y: 200 }, "altitude", layers.guides);
  const altitudeB = board.line(state.B, { x: 200, y: 100 }, "altitude", layers.guides);
  const altitudeC = board.line(state.C, { x: 200, y: 150 }, "altitude", layers.guides);
  const triangle = board.polygon([state.A, state.B, state.C], "triangle", layers.triangle);
  const deLine = board.segment(state.A, state.B, "orthicside", layers.orthic);
  const efLine = board.segment(state.A, state.B, "orthichint", layers.orthic);
  const fdLine = board.segment(state.A, state.B, "orthichint", layers.orthic);

  const rightD = board.rightAngle(state.A, state.B, state.C, 8, "rightmark", layers.marks);
  const rightE = board.rightAngle(state.A, state.B, state.C, 8, "rightmark", layers.marks);
  const angleA = board.angleArc(state.C, state.A, { x: 200, y: 150 }, 22, "anglemark", layers.marks);
  const angleB = board.angleArc(state.C, state.B, { x: 200, y: 150 }, 29, "anglemark2", layers.marks);
  const rightK = board.rightAngle(state.A, state.B, state.C, 10, "statementmark", layers.marks);

  const dots = {
    O: board.point({ x: 200, y: 150 }, "centerdot", 3.5, layers.dots),
    H: board.point({ x: 200, y: 150 }, "orthodot", 4, layers.dots),
    F: board.point({ x: 200, y: 150 }, "footdot", 4, layers.dots),
    K: board.point({ x: 200, y: 150 }, "keystatement", 5, layers.dots),
  };
  const footDots = [0, 1].map(() => board.point(state.A, "footdot", 4.5, layers.dots));

  const labelOffsets = {
    A: [-8, -10], B: [-6, 17], C: [10, -6], D: [-12, 15],
    E: [-4, -11], O: [7, -8], F: [7, 14], H: [-7, -8], K: [8, -7],
  };
  const labels = {};
  for (const name of Object.keys(labelOffsets)) {
    labels[name] = board.label(state.A, name, "geom-label point-label",
      labelOffsets[name][0], labelOffsets[name][1], layers.labels);
  }

  const handles = {};
  for (const name of Core.NAMES) {
    handles[name] = board.handle(name, state[name], {
      r: 11,
      step: 3,
      cls: "geom-handle corner-handle",
      layer: layers.handles,
      label: "Corner " + name + ". Drag it, or focus it and use the arrow keys to move it.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q, which) => {
        const inside = Core.clampPoint(q);
        return Core.NAMES.some((other) => other !== which && Core.dist(inside, state[other]) < 12)
          ? state[which] : inside;
      },
      onMove: (p, which) => apply({ type: "point", name: which, point: p },
        "Moved corner " + which + " to (" + Math.round(p.x) + ", " + Math.round(p.y) + ")."),
    });
  }

  function statusText() {
    if (geometry.degenerate) {
      return "Put the three corners apart so the circle and the feet can be drawn.";
    }
    if (state.showStatement) {
      return "The right angle at K shows that DE crosses the radius CO at right angles.";
    }
    if (state.showHint) {
      return "The circle through A, B and C, the foot F and the equal angles at C are shown.";
    }
    return "DE, the pink side of the little triangle, is at right angles to CO.";
  }

  function show(shape, on) { shape.show(on); return shape; }
  function showLabel(name, on) { labels[name].show(on && state.showNames); }

  function draw() {
    geometry = Core.compute(state);
    triangle.set([state.A, state.B, state.C]);
    for (const name of Core.NAMES) {
      handles[name].set(state[name]);
      showLabel(name, true);
      labels[name].set(state[name]);
    }

    if (geometry.degenerate) {
      for (const shape of [circum, radial, altitudeA, altitudeB, altitudeC, deLine,
        efLine, fdLine, rightD, rightE, angleA, angleB, rightK, ...Object.values(dots), ...footDots]) {
        show(shape, false);
      }
      for (const name of ["D", "E", "O", "F", "H", "K"]) showLabel(name, false);
      return;
    }

    const { A, B, C, D, E, F, H, O, K, r } = geometry;

    circum.set(O, r).show(state.showHint);
    radial.set(O, C).show(true);
    altitudeA.set(A, D).show(true);
    altitudeB.set(B, E).show(true);
    // The third altitude is part of the applet's hint picture.
    altitudeC.set(C, F).show(state.showHint);

    deLine.set(D, E).show(true);
    efLine.set(E, F).show(state.showHint);
    fdLine.set(F, D).show(state.showHint);

    rightD.set(D, A, C, 8).show(state.showHint);
    rightE.set(E, B, C, 8).show(state.showHint);
    angleA.set(C, A, O, 22).show(state.showHint);
    angleB.set(C, B, F, 29).show(state.showHint);
    rightK.set(K, D, C, 10).show(state.showStatement && Core.dist(K, D) > 1e-6);

    dots.O.set(O).show(state.showHint);
    dots.F.set(F).show(state.showHint);
    dots.H.set(H).show(state.showHint);
    dots.K.set(K).show(state.showStatement);
    footDots[0].set(D).show(true);
    footDots[1].set(E).show(true);

    showLabel("D", true); showLabel("E", true);
    showLabel("O", state.showHint); showLabel("F", state.showHint);
    showLabel("H", state.showHint); showLabel("K", state.showStatement);
    const at = { A, B, C, D, E, O, F, H, K };
    for (const name of ["D", "E", "O", "F", "H", "K"]) labels[name].set(at[name]);
  }

  /** Redraw, speak the result and save the position for the player's record. */
  function render() {
    draw();
    say(statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; an illegal one leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      if (m.type === "point") handles[m.name].set(state[m.name]);
      say("That spot is too close to another corner.");
      return false;
    }
    state = next;
    render();
    if (note) say(note, Core.result(state));
    return true;
  }

  const checkboxes = {
    showNames: document.getElementById("namesBox"),
    showHint: document.getElementById("hintBox"),
    showStatement: document.getElementById("statementBox"),
  };
  for (const key of Object.keys(checkboxes)) {
    checkboxes[key].checked = state[key];
    checkboxes[key].addEventListener("change", () => {
      apply({ type: "option", key, value: checkboxes[key].checked },
        checkboxes[key].checked
          ? "Showing " + checkboxes[key].dataset.label + "."
          : "Hid " + checkboxes[key].dataset.label + ".");
    });
  }
  document.getElementById("resetBtn").addEventListener("click", () => {
    apply({ type: "reset" }, "Back to the opening triangle.");
  });

  // Colours are CSS classes, so a theme flip only needs a redraw of the SVG.
  board.onTheme(() => draw());

  render();
})();
