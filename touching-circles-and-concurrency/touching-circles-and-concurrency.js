"use strict";

/*
 * Touching Circles and Concurrency: drawing and input only.
 * The geometry is in touching-circles-and-concurrency-core.js.
 * Vertices A, B, C and circle centers Oa, Ob, Oc (constrained to the
 * perpendicular bisectors of HbHc, HcHa, HaHb) are draggable,
 * keyboard-accessible SVG handles. Three checkboxes match
 * TouchingCirclesAndConcurrencyPanel: names, premises, and extra (enabled once
 * all three circles touch the circumcircle). A Snap circles button moves
 * Oa, Ob, Oc directly to their exact tangent positions on any acute triangle.
 */

(() => {
  const Core = TouchingCirclesAndConcurrencyCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board(document.getElementById("board"));

  const nameBox = document.getElementById("nameBox");
  const premisesBox = document.getElementById("premisesBox");
  const extraBox = document.getElementById("extraBox");
  const snapBtn = document.getElementById("snapBtn");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();

  const circleLayer = board.layer("circles");
  const lineLayer = board.layer("lines");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  // Circles
  const circleN = board.circle({ x: 0, y: 0 }, 1, "nine-point-circle", circleLayer);
  const circumCircle = board.circle({ x: 0, y: 0 }, 1, "circum-circle", circleLayer);
  const touchCircles = [0, 1, 2].map(() =>
    board.circle({ x: 0, y: 0 }, 1, "touch-circle", circleLayer));

  // Lines and segments
  const bisectors = [0, 1, 2].map(() =>
    board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "bisector-line", lineLayer));
  const sideExts = [0, 1, 2].map(() =>
    board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "side-ext", lineLayer));
  const altitudes = [0, 1, 2].map(() =>
    board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "altitude-seg", lineLayer));
  const orthicEdges = [0, 1, 2].map(() =>
    board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "orthic-edge", lineLayer));
  const triangleEdges = [0, 1, 2].map(() =>
    board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "triangle-edge", lineLayer));
  const cevians = [0, 1, 2].map(() =>
    board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "cevian-seg", lineLayer));
  const extraLines = [0, 1, 2].map(() =>
    board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "extra-line", lineLayer));
  const eulerLine = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "euler-line", lineLayer);

  // Constructed dots
  const footDots = [0, 1, 2].map(() =>
    board.point({ x: 0, y: 0 }, "dot dot-foot", 3, markLayer));
  const touchDots = [0, 1, 2].map(() =>
    board.point({ x: 0, y: 0 }, "dot dot-touch", 4, markLayer));
  const dotP = board.point({ x: 0, y: 0 }, "dot dot-concurrency", 5, markLayer);
  const dotN = board.point({ x: 0, y: 0 }, "dot dot-euler", 3, markLayer);
  const dotH = board.point({ x: 0, y: 0 }, "dot dot-euler", 3.5, markLayer);
  const dotO = board.point({ x: 0, y: 0 }, "dot dot-euler", 3.5, markLayer);
  const dotG = board.point({ x: 0, y: 0 }, "dot dot-euler", 3.5, markLayer);
  const dotK = board.point({ x: 0, y: 0 }, "dot dot-extra", 5, markLayer);

  // Labels
  const vertexLabels = [0, 1, 2].map((k) =>
    board.label({ x: 0, y: 0 }, "ABC"[k], "pt-label vertex-label", 0, 0, labelLayer));
  const touchLabels = ["A'", "B'", "C'"].map((txt) =>
    board.label({ x: 0, y: 0 }, txt, "pt-label touch-label", 0, 0, labelLayer));
  const footLabels = ["Ha", "Hb", "Hc"].map((txt) =>
    board.label({ x: 0, y: 0 }, txt, "pt-label foot-label", 0, 0, labelLayer));
  const labelP = board.label({ x: 0, y: 0 }, "P", "pt-label concurrency-label", 10, -8, labelLayer);
  const labelK = board.label({ x: 0, y: 0 }, "K", "pt-label extra-label", 10, -8, labelLayer);

  const fmt = (n) => (Math.abs(n) < 0.05 ? "0" : n.toFixed(1));

  function outwardOffset(pt, from, dist) {
    const dx = pt.x - from.x;
    const dy = pt.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    return [Math.round((dx / len) * dist), Math.round((dy / len) * dist) + 4];
  }

  /** Return [p, q] if foot lies outside segment (b, c), else null. */
  function sideExtension(footPt, b, c) {
    const dx = c.x - b.x, dy = c.y - b.y;
    const len2 = dx * dx + dy * dy;
    if (len2 < 1e-6) return null;
    const t = ((footPt.x - b.x) * dx + (footPt.y - b.y) * dy) / len2;
    if (t < 0) return [footPt, b];
    if (t > 1) return [c, footPt];
    return null;
  }

  /** A demo has no result: the status line only describes what is on screen. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  // Draggable handles for A, B, C
  const vertexHandles = [0, 1, 2].map((k) => board.handle("ABC"[k], state.V[k], {
    r: 9, step: 4, shift: 10, cls: "geom-handle vertex-handle", layer: handleLayer,
    label: "Corner " + "ABC"[k] + ". Drag it, or focus it and use the arrow keys, to reshape the triangle.",
    describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y),
    onMove: (p, name) => {
      state = Core.withVertex(state, name, p);
      render();
    },
  }));

  // Draggable handles for circle centers Oa, Ob, Oc (constrained along perpendicular bisectors)
  const centerNames = ["Oa", "Ob", "Oc"];
  const centerDescs = [
    "Center Oa of the circle through Hb and Hc. Drag along the dashed bisector until it touches the circumcircle.",
    "Center Ob of the circle through Hc and Ha. Drag along the dashed bisector until it touches the circumcircle.",
    "Center Oc of the circle through Ha and Hb. Drag along the dashed bisector until it touches the circumcircle.",
  ];
  const centerHandles = [0, 1, 2].map((k) => board.handle(centerNames[k], { x: 200, y: 150 }, {
    r: 7, step: 4, shift: 10, cls: "geom-handle center-handle", layer: handleLayer,
    label: centerDescs[k],
    describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y),
    onMove: (p) => {
      state = Core.withCenter(state, k, p);
      render();
    },
  }));

  function hideAllDerived() {
    circleN.show(false);
    circumCircle.show(false);
    touchCircles.forEach((c) => c.show(false));
    bisectors.forEach((l) => l.show(false));
    sideExts.forEach((s) => s.show(false));
    altitudes.forEach((s) => s.show(false));
    orthicEdges.forEach((s) => s.show(false));
    cevians.forEach((s) => s.show(false));
    extraLines.forEach((l) => l.show(false));
    eulerLine.show(false);
    footDots.forEach((d) => d.show(false));
    touchDots.forEach((d) => d.show(false));
    [dotP, dotN, dotH, dotO, dotG, dotK].forEach((d) => d.show(false));
    touchLabels.forEach((l) => l.show(false));
    footLabels.forEach((l) => l.show(false));
    labelP.show(false);
    labelK.show(false);
    centerHandles.forEach((h) => h.show(false));
  }

  function render() {
    const g = Core.compute(state);

    triangleEdges.forEach((seg, k) => seg.set(state.V[k], state.V[(k + 1) % 3]));
    vertexHandles.forEach((h, k) => h.set(state.V[k]));

    if (!g.valid) {
      hideAllDerived();
      vertexLabels.forEach((l, k) => l.set(state.V[k], "ABC"[k], 10, -10).show(state.showNames));
      extraBox.disabled = true;
      snapBtn.disabled = true;
      say("These three corners lie on one line, so there is no circumcircle. Move a corner a little.");
      if (window.Track) window.Track.state(state);
      return;
    }

    const feet = [g.Ha, g.Hb, g.Hc];
    const touches = [g.Ap, g.Bp, g.Cp];
    const extraOn = g.effectiveShowExtra;

    extraBox.disabled = !g.finished;
    snapBtn.disabled = !g.isAcute;

    // Circles
    circumCircle.set(g.circle.center, g.circle.radius).show(true);
    circleN.set(g.circleN ? g.circleN.center : g.G, g.circleN ? g.circleN.radius : 1).show(Boolean(g.circleN));
    touchCircles.forEach((c, k) => {
      const ck = g.circles[k];
      if (!ck || ck.radius > 2000) {
        c.show(false);
      } else {
        c.set(ck.center, ck.radius).show(true);
        c.node.classList.toggle("is-touching", Boolean(touches[k]));
      }
    });

    // Bisectors (hidden when extra is active, matching DrawTriangle)
    bisectors.forEach((ln, k) => {
      const b = g.bisectors[k];
      if (b && !extraOn) ln.set(b.a, b.b).show(true);
      else ln.show(false);
    });

    // Side extensions for obtuse triangles
    const sidePairs = [[g.B, g.C], [g.C, g.A], [g.A, g.B]];
    sideExts.forEach((seg, k) => {
      const ext = sideExtension(feet[k], sidePairs[k][0], sidePairs[k][1]);
      if (ext) seg.set(ext[0], ext[1]).show(true);
      else seg.show(false);
    });

    // Altitudes (shown when premises is ticked)
    altitudes.forEach((seg, k) => {
      seg.set(state.V[k], feet[k]).show(state.showPremises);
    });

    // Orthic triangle HaHbHc
    orthicEdges[0].set(g.Ha, g.Hb).show(true);
    orthicEdges[1].set(g.Hb, g.Hc).show(true);
    orthicEdges[2].set(g.Hc, g.Ha).show(true);

    // Cevians AA', BB', CC' (shown when touching and not in extra mode)
    const showCevians = !g.finished || !extraOn;
    cevians.forEach((seg, k) => {
      if (touches[k] && showCevians) seg.set(state.V[k], touches[k]).show(true);
      else seg.show(false);
    });

    // Extra lines HaA', HbB', HcC' and Euler line OK
    extraLines.forEach((ln, k) => {
      if (extraOn && touches[k]) ln.set(feet[k], touches[k]).show(true);
      else ln.show(false);
    });
    if (extraOn && g.K) {
      eulerLine.set(g.circle.center, g.K).show(true);
    } else {
      eulerLine.show(false);
    }

    // Center handles Oa, Ob, Oc
    centerHandles.forEach((h, k) => {
      const c = g.centers[k];
      const inView = c.x >= -40 && c.x <= 440 && c.y >= -40 && c.y <= 340;
      h.set(c).show(Boolean(g.bisectors[k]) && inView);
      h.node.classList.toggle("is-touching", Boolean(touches[k]));
    });

    // Dots
    footDots.forEach((d, k) => d.set(feet[k]).show(true));
    const showTouchMarks = !state.showPremises || extraOn;
    touchDots.forEach((d, k) => {
      if (touches[k] && showTouchMarks) d.set(touches[k]).show(true);
      else d.show(false);
    });
    dotP.set(g.P || g.G).show(Boolean(g.P && !state.showPremises && !extraOn));
    dotN.set(g.circleN ? g.circleN.center : g.G).show(Boolean(g.circleN));
    dotH.set(g.H || g.G).show(Boolean(g.H));
    dotO.set(g.circle.center).show(extraOn);
    dotG.set(g.G).show(extraOn);
    dotK.set(g.K || g.G).show(Boolean(g.K && extraOn));

    // Labels
    vertexLabels.forEach((l, k) => {
      const [dx, dy] = outwardOffset(state.V[k], g.circle.center, 16);
      l.set(state.V[k], "ABC"[k], dx, dy).show(state.showNames);
    });
    touchLabels.forEach((l, k) => {
      if (touches[k] && state.showNames && showTouchMarks) {
        const [dx, dy] = outwardOffset(touches[k], g.circle.center, 15);
        l.set(touches[k], ["A'", "B'", "C'"][k], dx, dy).show(true);
      } else {
        l.show(false);
      }
    });
    footLabels.forEach((l, k) => {
      if (state.showNames && state.showPremises) {
        const [dx, dy] = outwardOffset(feet[k], g.G, 14);
        l.set(feet[k], ["Ha", "Hb", "Hc"][k], dx, dy).show(true);
      } else {
        l.show(false);
      }
    });
    labelP.set(g.P || g.G, "P", 10, -8).show(Boolean(state.showNames && g.P && !state.showPremises && !extraOn));
    labelK.set(g.K || g.G, "K", 10, -8).show(Boolean(state.showNames && g.K && extraOn));

    // Status message
    const { alpha, beta, gamma } = g.angles;
    if (!g.isAcute) {
      say(
        `Triangle ABC is obtuse (${fmt(alpha)}°, ${fmt(beta)}°, ${fmt(gamma)}°). ` +
        "Two altitude-foot pairs straddle the circumcircle, so no circle through them can touch it."
      );
    } else if (state.showPremises) {
      say(
        `Altitudes meet the sides at Ha, Hb, Hc (${fmt(alpha)}°, ${fmt(beta)}°, ${fmt(gamma)}°). ` +
        "Untick premises to test tangency and concurrency."
      );
    } else if (extraOn) {
      say(
        "Extra view: lines HaA', HbB', and HcC' concur at K on the Euler line through O, G, N, and H."
      );
    } else if (g.finished) {
      say(
        "All three circles touch the circumcircle! Lines AA', BB', and CC' concur at P. " +
        "Tick extra to see HaA', HbB', and HcC' meet on the Euler line."
      );
    } else {
      say(
        `${g.touchCount} of 3 circles touching the circumcircle. ` +
        "Drag the small circle centers along the dashed bisectors, or press Snap circles."
      );
    }

    if (window.Track) window.Track.state(state);
  }

  const boxes = [
    [nameBox, "showNames"],
    [premisesBox, "showPremises"],
    [extraBox, "showExtra"],
  ];
  boxes.forEach(([el, flag]) => {
    el.checked = state[flag];
    el.addEventListener("change", () => {
      state = Core.withFlag(state, flag, el.checked);
      render();
    });
  });

  snapBtn.addEventListener("click", () => {
    state = Core.snapTangent(state);
    render();
  });

  resetBtn.addEventListener("click", () => {
    state = Core.start();
    boxes.forEach(([el, flag]) => { el.checked = state[flag]; });
    render();
  });

  board.onTheme(render);
  render();
})();
