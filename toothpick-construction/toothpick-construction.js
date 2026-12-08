"use strict";

/*
 * Toothpick Construction of a Square: drawing and input only.
 * The geometry is in toothpick-construction-core.js. Point C slides along
 * line AB as a draggable, keyboard-accessible SVG handle. Two checkboxes
 * match ToothpickConstructionPanel: names and hint.
 * There is nothing to win or lose: the applet is an illustration.
 */

(() => {
  const Core = ToothpickConstructionCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board(document.getElementById("board"));

  let state = Core.start();

  const fillLayer = board.layer("fill");
  const lineLayer = board.layer("lines");
  const tickLayer = board.layer("ticks");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  // Subtle fill for the constructed square BAKL
  const squareFill = board.polygon(
    [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }],
    "square-fill",
    fillLayer
  );

  // Right-angle marker at A (between AB and AK)
  const rightAngleMark = board.rightAngle(
    Core.A, Core.B, { x: Core.A.x, y: Core.A.y - Core.RADIUS },
    11, "right-angle", lineLayer
  );

  // Extension lines matching DrawExtraLine(C, A, B) and DrawExtraLine(J, A, K)
  const extraLineC = board.segment(Core.A, Core.B, "extra-line", lineLayer);
  const extraLineJ = board.segment(Core.A, Core.B, "extra-line", lineLayer);

  // Starting toothpick AB (always visible, even when NoDraw is true)
  const segAB = board.segment(Core.A, Core.B, "toothpick square-edge", lineLayer);

  // Construction toothpicks (12 segments)
  const constructionPairs = [
    ["A", "E"], ["A", "F"], ["A", "G"], ["A", "D"], ["A", "H"], ["A", "I"],
    ["C", "E"], ["E", "F"], ["F", "G"], ["C", "D"], ["G", "H"], ["D", "I"],
  ];
  const constructionSegs = constructionPairs.map(([p, q]) => {
    const cls = (p === "G" && q === "H") || (p === "D" && q === "I")
      ? "toothpick key-toothpick"
      : "toothpick";
    return board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, cls, lineLayer);
  });

  // Remaining three sides of square BAKL: AK, KL, LB
  const segAK = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "toothpick square-edge", lineLayer);
  const segKL = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "toothpick square-edge", lineLayer);
  const segLB = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "toothpick square-edge", lineLayer);

  // 14 double tick marks matching ShowHint() LineID(2, 4, 4)
  const hintTicks = Array.from({ length: 14 }, () => [
    board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "tick-mark", tickLayer),
    board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "tick-mark", tickLayer),
  ]);

  // Point dots (A and B always visible; D..L when valid)
  const dotNames = ["A", "B", "D", "E", "F", "G", "H", "I", "J", "K", "L"];
  const dots = Object.create(null);
  dotNames.forEach((name) => {
    const cls = name === "J"
      ? "dot dot-key"
      : (name === "A" || name === "B" || name === "K" || name === "L")
        ? "dot dot-square"
        : "dot dot-aux";
    const r = name === "J" ? 4.5 : 3.6;
    dots[name] = board.point({ x: 0, y: 0 }, cls, r, markLayer);
  });

  // Labels for A..L
  const allNames = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L"];
  const labels = Object.create(null);
  allNames.forEach((name) => {
    const cls = name === "C"
      ? "pt-label handle-label"
      : name === "J"
        ? "pt-label key-label"
        : (name === "A" || name === "B" || name === "K" || name === "L")
          ? "pt-label square-label"
          : "pt-label aux-label";
    labels[name] = board.label({ x: 0, y: 0 }, name, cls, 0, 0, labelLayer);
  });

  const fmt = (n) => (Math.abs(n) < 0.05 ? "0" : n.toFixed(1));

  /** Position a double tick mark perpendicular to segment pq at its midpoint. */
  function setDoubleTick(pair, p, q, visible) {
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const len = Math.hypot(dx, dy);
    if (!visible || len < 14) {
      pair[0].show(false);
      pair[1].show(false);
      return;
    }
    const ux = dx / len, uy = dy / len;
    const nx = -uy * 4.2, ny = ux * 4.2;
    const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
    [-2.2, 2.2].forEach((shift, idx) => {
      const cx = mx + ux * shift;
      const cy = my + uy * shift;
      pair[idx].set({ x: cx - nx, y: cy - ny }, { x: cx + nx, y: cy + ny }).show(true);
    });
  }

  /** Place a label outward from a reference point, clamped inside the viewBox. */
  function placeLabel(lbl, pt, dx, dy, visible) {
    const x = Math.max(12, Math.min(Core.APPLET.width - 12, pt.x + dx));
    const y = Math.max(16, Math.min(Core.APPLET.height - 8, pt.y + dy));
    lbl.set({ x, y }, undefined, 0, 0).show(visible);
  }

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

  const handleC = board.handle("C", Core.pointFromCoef(state.coefC), {
    r: 10,
    step: 4,
    shift: 12,
    cls: "geom-handle point-handle",
    layer: handleLayer,
    label: "Marked point C on line AB. Drag it left or right, or focus it and use the Left and Right arrow keys.",
    describe: (p) => "x " + Math.round(p.x) + " (" + Math.round(((p.x - Core.A.x) / Core.RADIUS) * 100) + "% of AB)",
    clamp: (p) => Core.clampPointOnLine(p),
    onMove: (p) => {
      state = Core.withPoint(state, p);
      render();
    },
  });

  function render() {
    const g = Core.compute(state);

    segAB.set(g.A, g.B).show(true);
    handleC.set(g.C);
    dots.A.set(g.A).show(true);
    dots.B.set(g.B).show(true);

    if (g.extraC) extraLineC.set(g.extraC[0], g.extraC[1]).show(true);
    else extraLineC.show(false);

    placeLabel(labels.A, g.A, -12, 16, state.showNames);
    placeLabel(labels.B, g.B, 12, 16, state.showNames);
    placeLabel(labels.C, g.C, 0, -14, state.showNames);

    if (!g.valid) {
      squareFill.show(false);
      rightAngleMark.show(false);
      extraLineJ.show(false);
      constructionSegs.forEach((s) => s.show(false));
      segAK.show(false);
      segKL.show(false);
      segLB.show(false);
      hintTicks.forEach((pair) => { pair[0].show(false); pair[1].show(false); });
      ["D", "E", "F", "G", "H", "I", "J", "K", "L"].forEach((name) => {
        dots[name].show(false);
        labels[name].show(false);
      });

      let msg = "Slide C along line AB to build the square.";
      if (g.reason === "too-close-A") {
        msg = "Point C is on top of A, so toothpicks from A and C overlap completely. Slide C away from A.";
      } else if (g.reason === "too-close-B") {
        msg = "Point C is on top of B, where toothpicks GH and DI lie on the exact same line so J is not unique. Slide C away from B.";
      } else if (g.reason === "too-far-A") {
        msg = "Point C is more than two toothpick lengths from A, so toothpicks from A and C cannot meet. Slide C closer to A.";
      } else if (g.reason === "parallel") {
        msg = "Toothpicks GH and DI are parallel at this position, so they do not meet. Slide C slightly.";
      }
      say(msg);
      if (window.Track) window.Track.state(state);
      return;
    }

    // Square fill, edges, and right-angle mark
    squareFill.set([g.A, g.B, g.L, g.K]).show(true);
    rightAngleMark.set(g.A, g.B, g.K, 11).show(true);
    segAK.set(g.A, g.K).show(true);
    segKL.set(g.K, g.L).show(true);
    segLB.set(g.L, g.B).show(true);

    if (g.extraJ) extraLineJ.set(g.extraJ[0], g.extraJ[1]).show(true);
    else extraLineJ.show(false);

    // 12 construction toothpicks
    constructionPairs.forEach(([p, q], idx) => {
      constructionSegs[idx].set(g.points[p], g.points[q]).show(true);
    });

    // 14 double tick marks when hint is checked
    g.hintTicks.forEach(([p, q], idx) => {
      setDoubleTick(hintTicks[idx], g.points[p], g.points[q], state.showHint);
    });

    // Constructed point dots
    ["D", "E", "F", "G", "H", "I", "J", "K", "L"].forEach((name) => {
      dots[name].set(g.points[name]).show(true);
    });

    // Labels for D..L placed outward from A (with custom offsets for J, K, L)
    ["D", "E", "F", "G", "H", "I"].forEach((name) => {
      const [dx, dy] = outwardOffset(g.points[name], g.A, 14);
      placeLabel(labels[name], g.points[name], dx, dy, state.showNames);
    });
    placeLabel(labels.J, g.J, -14, 6, state.showNames);
    placeLabel(labels.K, g.K, 0, -13, state.showNames);
    placeLabel(labels.L, g.L, 12, -8, state.showNames);

    // Status message
    const pct = Math.round(((g.C.x - g.A.x) / g.radius) * 100);
    const alpha = fmt(g.angles.CAD);
    let msg = `C is at ${pct}% of AB (\u2220CAD = \u2220CAE = ${alpha}\u00B0). Intersection J stays directly above A, so \u2220BAJ = \u2220BAK = 90\u00B0 and BAKL is a square.`;
    if (state.showHint) {
      msg += " Double tick marks show all 16 toothpicks share the same length.";
    } else if (!g.onSegmentAB) {
      msg += " Even with C outside AB, the extended lines still keep J on the perpendicular at A.";
    }
    say(msg);

    if (window.Track) window.Track.state(state);
  }

  const boxes = [
    ["nameBox", "showNames"],
    ["hintBox", "showHint"],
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
