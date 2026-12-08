"use strict";

/*
 * Three Orthogonal Circles: drawing and input only. The geometry lives in
 * three-orthogonal-circles-core.js. Four handles are draggable and keyboard
 * accessible: the triangle corners A, B, C and the slider point A' on L_A.
 * Controls match the applet: angle slider (5 deg to 180 deg), five line
 * families (perp bisectors, angle bisectors, medians, symmedians, altitudes),
 * three show boxes (names, extra, transformation outline), and Reset.
 * There is nothing to win or lose: the applet is an illustration.
 */

(() => {
  const Core = ThreeOrthogonalCirclesCore;
  const statusEl = document.getElementById("status");
  const angleSlider = document.getElementById("angleSlider");
  const angleVal = document.getElementById("angleVal");
  const nameBox = document.getElementById("nameBox");
  const extraBox = document.getElementById("extraBox");
  const outlineBox = document.getElementById("outlineBox");
  const modeRadios = Array.from(document.querySelectorAll('input[name="lineMode"]'));
  const board = Geom.board(document.getElementById("board"));

  let state = Core.start();

  const circleLayer = board.layer("circles");
  const lineLayer = board.layer("lines");
  const extraLayer = board.layer("extra");
  const rayLayer = board.layer("rays");
  const chainLayer = board.layer("chains");
  const angleLayer = board.layer("angles");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const zero = { x: 0, y: 0 };
  const one = { x: 1, y: 1 };

  const orthoCircles = [0, 1, 2].map(() => board.circle(zero, 1, "ortho-circle", circleLayer));
  const baseLines = [0, 1, 2].map(() => board.line(zero, one, "base-line", lineLayer));
  const extraLines = [0, 1, 2].map(() => board.line(zero, one, "extra-line", extraLayer));
  const perspectorDot = board.point(zero, "dot dot-perspector", 4, extraLayer);

  // Pass 1 rays: (Ap-B blue, Cp-B red), (Cp-A blue, Bp-A red), (Bp-C blue, Aq-C red)
  const pass1Blue = [0, 1, 2].map(() => board.segment(zero, one, "ray-blue", rayLayer));
  const pass1Red = [0, 1, 2].map(() => board.segment(zero, one, "ray-red", rayLayer));
  // Pass 2 rays: (Aq-B blue, Cq-B red), (Cq-A blue, Bq-A red), (Bq-C blue, AA-C red)
  const pass2Blue = [0, 1, 2].map(() => board.segment(zero, one, "ray-blue ray-pass2", rayLayer));
  const pass2Red = [0, 1, 2].map(() => board.segment(zero, one, "ray-red ray-pass2", rayLayer));

  const triEdges = [0, 1, 2].map(() => board.segment(zero, one, "triangle-edge", chainLayer));
  const solvedEdges = [0, 1, 2].map(() => board.segment(zero, one, "solved-edge", chainLayer));
  const chainEdges = [0, 1, 2, 3, 4, 5].map(() => board.segment(zero, one, "chain-edge", chainLayer));

  const pass1Arcs = [0, 1, 2].map(() => board.angleArc(zero, one, { x: 0, y: 1 }, 30, "angle-arc", angleLayer));
  const pass2Arcs = [0, 1, 2].map(() => board.angleArc(zero, one, { x: 0, y: 1 }, 20, "angle-arc angle-arc-2", angleLayer));

  const bpDot = board.point(zero, "dot dot-blue", 3.5, markLayer);
  const cpDot = board.point(zero, "dot dot-blue", 3.5, markLayer);
  const aqDot = board.point(zero, "dot dot-blue", 3.5, markLayer);
  const bqDot = board.point(zero, "dot dot-red", 3.5, markLayer);
  const cqDot = board.point(zero, "dot dot-red", 3.5, markLayer);
  const aaDot = board.point(zero, "dot dot-aa", 2.5, markLayer);

  const vertexLabels = ["A", "B", "C"].map((ch) =>
    board.label(zero, ch, "pt-label vertex-label", 9, -9, labelLayer));
  const apLabel = board.label(zero, "A'", "pt-label accent-label", 9, -9, labelLayer);
  const bpLabel = board.label(zero, "B'", "pt-label accent-label", 8, -8, labelLayer);
  const cpLabel = board.label(zero, "C'", "pt-label accent-label", 8, -8, labelLayer);
  const aqLabel = board.label(zero, "A''", "pt-label red-label", 8, 15, labelLayer);
  const bqLabel = board.label(zero, "B''", "pt-label red-label", 8, 15, labelLayer);
  const cqLabel = board.label(zero, "C''", "pt-label red-label", 8, 15, labelLayer);

  const fmt = (n) => (Math.abs(n) < 0.05 ? "0" : n.toFixed(1));

  /** A demo has no win or loss: the status line describes the current figure. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const vertexHandles = [0, 1, 2].map((k) => board.handle("ABC"[k], state.V[k], {
    r: 11, step: 4, shift: 10, cls: "geom-handle vertex-handle", layer: handleLayer,
    label: "Corner " + "ABC"[k] + ". Drag it, or focus it and use the arrow keys, to reshape the triangle.",
    describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y),
    onMove: (p, name) => {
      state = Core.withVertex(state, name, p);
      render();
    },
  }));

  const apHandle = board.handle("A'", zero, {
    r: 11, step: 6, shift: 14, cls: "geom-handle ap-handle", layer: handleLayer,
    label: "Point A' on line L_A. Drag it along the line, or focus it and use the arrow keys, to match A' with A''.",
    describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y),
    onMove: (p) => {
      state = Core.withAp(state, p);
      render();
    },
  });

  function setSeg(seg, a, b, visible) {
    if (visible && a && b) {
      seg.set(a, b).show(true);
    } else {
      seg.show(false);
    }
  }

  function render() {
    const g = Core.compute(state);
    const [A, B, C] = state.V;

    angleSlider.value = String(state.angleDeg);
    angleVal.textContent = state.angleDeg + "\u00B0";
    extraBox.disabled = !g.extraEnabled;
    const showExtraNow = state.showExtra && g.extraEnabled;

    vertexHandles.forEach((h, k) => h.set(state.V[k]));

    if (!g.valid) {
      orthoCircles.forEach((c) => c.show(false));
      baseLines.forEach((l) => l.show(false));
      extraLines.forEach((l) => l.show(false));
      perspectorDot.show(false);
      pass1Blue.forEach((s) => s.show(false));
      pass1Red.forEach((s) => s.show(false));
      pass2Blue.forEach((s) => s.show(false));
      pass2Red.forEach((s) => s.show(false));
      triEdges.forEach((s, k) => s.set(state.V[k], state.V[(k + 1) % 3]).show(true));
      solvedEdges.forEach((s) => s.show(false));
      chainEdges.forEach((s) => s.show(false));
      pass1Arcs.forEach((a) => a.show(false));
      pass2Arcs.forEach((a) => a.show(false));
      [bpDot, cpDot, aqDot, bqDot, cqDot, aaDot].forEach((d) => d.show(false));
      apHandle.show(false);
      [...vertexLabels, apLabel, bpLabel, cpLabel, aqLabel, bqLabel, cqLabel].forEach((l) => l.show(false));
      say("The three corners lie in a straight line. Move a corner to make a triangle.");
      if (window.Track) window.Track.state(state);
      return;
    }

    const { Ap, Bp, Cp, Aq, Bq, Cq, AA } = g;

    // Three circles (shown when a solution is reached on perpendicular bisectors)
    orthoCircles.forEach((c, k) => {
      const info = g.circles && g.circles[k];
      c.set(info ? info.center : zero, info ? info.radius : 1).show(Boolean(info));
    });

    // Base lines La, Lb, Lc
    baseLines.forEach((l, k) => l.set(g.lines[k].p, g.lines[k].q).show(true));

    // Perspectivity lines AA', BB', CC' (when extra is checked & enabled)
    setSeg(extraLines[0], A, Ap, showExtraNow);
    setSeg(extraLines[1], B, Bp, showExtraNow);
    setSeg(extraLines[2], C, Cp, showExtraNow);
    perspectorDot.set(g.perspector || zero).show(showExtraNow && Boolean(g.perspector));

    // Pass 1 rays
    setSeg(pass1Blue[0], Ap, B, true);
    setSeg(pass1Red[0], Cp, B, true);
    setSeg(pass1Blue[1], Cp, A, true);
    setSeg(pass1Red[1], Bp, A, true);
    setSeg(pass1Blue[2], Bp, C, true);
    setSeg(pass1Red[2], Aq, C, true);

    // Pass 2 rays (hidden when finished since they coincide with pass 1)
    const showPass2 = !g.finished;
    setSeg(pass2Blue[0], Aq, B, showPass2);
    setSeg(pass2Red[0], Cq, B, showPass2);
    setSeg(pass2Blue[1], Cq, A, showPass2);
    setSeg(pass2Red[1], Bq, A, showPass2);
    setSeg(pass2Blue[2], Bq, C, showPass2);
    setSeg(pass2Red[2], AA, C, showPass2);

    // Triangle ABC (dimmed when transformation outline is active, matching applet)
    triEdges.forEach((s, k) => {
      s.set(state.V[k], state.V[(k + 1) % 3]).show(true);
      s.node.classList.toggle("dimmed", state.showOutline);
    });

    // Solved triangle A'B'C' when finished
    setSeg(solvedEdges[0], Ap, Bp, g.finished);
    setSeg(solvedEdges[1], Bp, Cp, g.finished);
    setSeg(solvedEdges[2], Cp, Ap, g.finished);

    // Dashed 6-segment chain when !outline && !finished
    const showChain = !state.showOutline && !g.finished;
    setSeg(chainEdges[0], Ap, Cp, showChain);
    setSeg(chainEdges[1], Cp, Bp, showChain);
    setSeg(chainEdges[2], Bp, Aq, showChain);
    setSeg(chainEdges[3], Aq, Cq, showChain);
    setSeg(chainEdges[4], Cq, Bq, showChain);
    setSeg(chainEdges[5], Bq, AA, showChain);

    // Angle arcs when transformation outline is active
    const setArc = (arcShape, v, p, q, r, on) => {
      if (on && v && p && q) {
        arcShape.set(v, p, q, r).show(true);
      } else {
        arcShape.show(false);
      }
    };
    setArc(pass1Arcs[0], B, Cp, Ap, 30, state.showOutline);
    setArc(pass1Arcs[1], A, Bp, Cp, 30, state.showOutline);
    setArc(pass1Arcs[2], C, Aq, Bp, 30, state.showOutline);
    setArc(pass2Arcs[0], B, Cq, Aq, 20, state.showOutline && !g.finished);
    setArc(pass2Arcs[1], A, Bq, Cq, 20, state.showOutline && !g.finished);
    setArc(pass2Arcs[2], C, AA, Bq, 20, state.showOutline && !g.finished);

    // Dots
    bpDot.set(Bp || zero).show(Boolean(Bp));
    cpDot.set(Cp || zero).show(Boolean(Cp));
    aqDot.set(Aq || zero).show(Boolean(Aq));
    bqDot.set(Bq || zero).show(Boolean(Bq) && !g.finished);
    cqDot.set(Cq || zero).show(Boolean(Cq) && !g.finished);
    aaDot.set(AA || zero).show(Boolean(AA));

    apHandle.set(Ap).show(true);

    // Labels
    const namesOn = state.showNames;
    vertexLabels.forEach((l, k) => l.set(state.V[k]).show(namesOn));
    apLabel.set(Ap).show(namesOn);
    bpLabel.set(Bp || zero).show(namesOn && Boolean(Bp));
    cpLabel.set(Cp || zero).show(namesOn && Boolean(Cp));
    aqLabel.set(Aq || zero).show(namesOn && g.showAqLabel);
    bqLabel.set(Bq || zero).show(namesOn && g.showBqLabel);
    cqLabel.set(Cq || zero).show(namesOn && g.showCqLabel);

    // Status message
    const modeLabel = Core.MODE_LABELS[state.mode];
    if (g.finished) {
      let msg = `Solution found (${modeLabel}, \u03C6 = ${state.angleDeg}\u00B0): A' meets A'', so A'B'C' closes up.`;
      if (state.mode === "perp") {
        msg += state.angleDeg === 90
          ? " The three circles through pairs of A, B, C meet at right angles."
          : ` The three circles through pairs of A, B, C meet at ${state.angleDeg}\u00B0.`;
        msg += showExtraNow
          ? " Dashed lines AA', BB', CC' meet at the center of perspective."
          : " Tick extra to see AA', BB', CC' meet at one point.";
      }
      say(msg);
    } else if (g.gap === null) {
      say(`Using ${modeLabel} at \u03C6 = ${state.angleDeg}\u00B0: a rotated ray is parallel to its target line. Slide A' or change \u03C6.`);
    } else {
      let msg = `Using ${modeLabel} at \u03C6 = ${state.angleDeg}\u00B0: A' and A'' are ${fmt(g.gap)} px apart. Drag A' along its line until they meet.`;
      if (g.involutionErr !== null) {
        if (g.involutionErr < 0.05) {
          msg += " After a second pass, A''' lands right back on A'.";
        } else {
          msg += ` After a second pass, A''' misses A' by ${fmt(g.involutionErr)} px.`;
        }
      }
      say(msg);
    }

    if (window.Track) window.Track.state(state);
  }

  angleSlider.addEventListener("input", () => {
    state = Core.withAngle(state, angleSlider.value);
    render();
  });

  modeRadios.forEach((radio) => {
    radio.checked = radio.value === state.mode;
    radio.addEventListener("change", () => {
      if (radio.checked) {
        state = Core.withMode(state, radio.value);
        render();
      }
    });
  });

  const syncChecks = () => {
    nameBox.checked = state.showNames;
    extraBox.checked = state.showExtra;
    outlineBox.checked = state.showOutline;
  };
  syncChecks();

  nameBox.addEventListener("change", () => {
    state = Core.withFlag(state, "showNames", nameBox.checked);
    render();
  });
  extraBox.addEventListener("change", () => {
    state = Core.withFlag(state, "showExtra", extraBox.checked);
    render();
  });
  outlineBox.addEventListener("change", () => {
    state = Core.withFlag(state, "showOutline", outlineBox.checked);
    render();
  });

  document.getElementById("resetBtn").addEventListener("click", () => {
    state = Core.start();
    modeRadios.forEach((r) => { r.checked = r.value === state.mode; });
    syncChecks();
    render();
  });

  board.onTheme(render);
  render();
})();
