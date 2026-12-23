"use strict";

/*
 * One Third Napoleon — the drawing and input only. All the geometry, the four
 * applet checkboxes and the claims live in one-third-napoleon-core.js.
 *
 * One SVG holds the three small triangles on the middle thirds, the Napoleon
 * triangle joining their tips, the original triangle, the division dots, and
 * the premise/hint/statement overlays. Each shape is created once and only
 * moved or hidden on a redraw, so a dragged corner keeps keyboard focus.
 * Nothing is won or lost: #status reports what is shown and the measured sides
 * of A'B'C', and is marked "done" once the player has explored the diagram.
 */

(function () {
  const Core = OneThirdNapoleonCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const boxes = {
    names: document.getElementById("names"),
    premise: document.getElementById("premise"),
    statement: document.getElementById("statement"),
    hint: document.getElementById("hint"),
  };

  let state = Core.start();

  /* Back to front: fills, guides, the Napoleon outline, dots, names, handles. */
  const fillsLayer = board.layer("fills");
  const guidesLayer = board.layer("guides");
  const napLayer = board.layer("napoleon");
  const dotsLayer = board.layer("dots");
  const textsLayer = board.layer("texts");
  const handlesLayer = board.layer("handles");

  const leans = [0, 1, 2].map(() => board.polygon(state.points, "lean-tri", fillsLayer));
  const napFill = board.polygon(state.points, "nap-fill", fillsLayer);
  const baseEdges = [0, 1, 2].map(() => board.segment(state.points[0], state.points[1], "base-edge", guidesLayer));
  const napEdges = [0, 1, 2].map(() => board.segment(state.points[0], state.points[1], "nap-edge", napLayer));

  /* Canvas.ShowPremises marks five equal-length segments per side. */
  const premiseLines = Array.from({ length: 15 }, () =>
    board.segment(state.points[0], state.points[1], "premise-line", guidesLayer));
  const premiseTicks = Array.from({ length: 30 }, () =>
    board.segment(state.points[0], state.points[1], "premise-tick", guidesLayer));

  /* Canvas.ShowStatement marks the three angles of the Napoleon triangle. */
  const statementArcs = [0, 1, 2].map(() =>
    board.angleArc(state.points[0], state.points[1], state.points[2], 15, "statement-arc", guidesLayer));

  /* Canvas.ShowHint: A-F, A-D and two right-angle corners. */
  const hintLines = [0, 1].map(() =>
    board.segment(state.points[0], state.points[1], "hint-line", guidesLayer));
  const hintCorners = [0, 1].map(() =>
    board.rightAngle(state.points[0], state.points[1], state.points[2], 12, "hint-corner", guidesLayer));

  const thirdDots = [0, 1, 2, 3, 4, 5].map(() => board.point(state.points[0], "third-dot", 3.2, dotsLayer));
  const tipDots = [0, 1, 2].map(() => board.point(state.points[0], "tip-dot", 4.5, dotsLayer));

  const labelKeys = ["A", "B", "C", "K", "L", "P", "Q", "M", "N", "A'", "B'", "C'"];
  const labels = {};
  for (const key of labelKeys) labels[key] = board.label(state.points[0], key, "point-label", 8, -8, textsLayer);

  /** Keep a corner inside the board; the core truncates pointer coordinates. */
  const clamp = (p) => ({
    x: Math.max(2, Math.min(Core.WIDTH - 2, p.x)),
    y: Math.max(2, Math.min(Core.HEIGHT - 2, p.y)),
  });
  const handles = {};
  for (const name of ["A", "B", "C"]) {
    handles[name] = board.handle(name, state.points[Core.CORNER[name]], {
      r: 9, step: 4, shift: 12, layer: handlesLayer, clamp,
      label: `Corner ${name}. Drag it, or focus it and use the arrow keys to move the triangle`,
      describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
      onMove: (p, which) => {
        state = Core.movePoint(state, which, p.x, p.y);
        render();
      },
    });
  }

  /** #status is how the player's record sees an explored illustration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /** A small nudge away from the middle keeps labels legible on both themes. */
  function outward(from, p, size) {
    const dx = p.x - from.x, dy = p.y - from.y;
    const n = Math.hypot(dx, dy) || 1;
    return { dx: (dx / n) * size, dy: (dy / n) * size };
  }

  /** Double tick marks at the two thirds of a marked segment (LineID's N=2). */
  function ticks(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const n = Math.hypot(dx, dy) || 1;
    const ux = dx / n, uy = dy / n, px = -uy, py = ux;
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    return [-3.5, 3.5].map((t) => {
      const cx = mid.x + t * ux, cy = mid.y + t * uy;
      return [
        { x: cx - 4 * px, y: cy - 4 * py },
        { x: cx + 4 * px, y: cy + 4 * py },
      ];
    });
  }

  function syncBoxes() {
    for (const key of Object.keys(boxes)) boxes[key].checked = state.show[key];
  }

  function render() {
    const g = Core.geometry(state);
    for (const name of ["A", "B", "C"]) handles[name].set(g.points[Core.CORNER[name]]);

    for (let i = 0; i < 3; i++) {
      baseEdges[i].show(!g.degenerate).set(g.points[i], g.points[(i + 1) % 3]);
    }
    leans.forEach((poly, i) => {
      const k = (i + 2) % 3;
      poly.show(!g.degenerate).set([g.up[i], g.down[i], g.tips[k]]);
    });
    napFill.show(!g.degenerate).set([g.tips[0], g.tips[1], g.tips[2]]);
    for (let i = 0; i < 3; i++) {
      napEdges[i].show(!g.degenerate).set(g.tips[i], g.tips[(i + 1) % 3]);
    }

    const segments = g.degenerate ? [] : Core.premiseSegments(g);
    premiseLines.forEach((line, i) => {
      const pair = segments[i];
      line.show(!!pair && state.show.premise);
      if (pair) line.set(pair[0], pair[1]);
    });
    premiseTicks.forEach((tick, i) => {
      const pair = segments[Math.floor(i / 2)];
      const marks = pair ? ticks(pair[0], pair[1]) : null;
      tick.show(!!marks && state.show.premise);
      if (marks) tick.set(marks[i % 2][0], marks[i % 2][1]);
    });

    const hintPairs = g.degenerate ? [] : Core.hintSegments(g);
    hintLines.forEach((line, i) => {
      line.show(!!hintPairs[i] && state.show.hint);
      if (hintPairs[i]) line.set(hintPairs[i][0], hintPairs[i][1]);
    });
    hintCorners[0].show(!g.degenerate && state.show.hint).set(g.tips[2], g.points[0], g.up[0], 12);
    hintCorners[1].show(!g.degenerate && state.show.hint).set(g.tips[1], g.points[0], g.down[2], 12);

    for (let i = 0; i < 3; i++) {
      statementArcs[i].show(!g.degenerate && state.show.statement)
        .set(g.tips[i], g.tips[(i + 1) % 3], g.tips[(i + 2) % 3], 15);
    }

    [g.down[0], g.up[0], g.down[1], g.up[1], g.down[2], g.up[2]].forEach((p, i) => {
      thirdDots[i].show(!g.degenerate).set(p);
    });
    g.tips.forEach((p, i) => tipDots[i].show(!g.degenerate).set(p));

    const baseNames = [["K", "L"], ["P", "Q"], ["M", "N"]];
    const apexNames = ["A'", "B'", "C'"];
    for (let i = 0; i < 3; i++) {
      const vertex = g.points[i];
      const away = outward(g.centre, vertex, 13);
      labels["ABC"[i]].show(state.show.names).set(vertex, "ABC"[i], away.dx - 4, away.dy - 4);
      for (let j = 0; j < 2; j++) {
        const name = baseNames[i][j];
        const pt = j === 0 ? g.down[i] : g.up[i];
        const nudge = outward(g.centre, pt, 12);
        labels[name].show(state.show.names && !g.degenerate).set(pt, name, nudge.dx - 3, nudge.dy + 12);
      }
      const tipAway = outward(g.centre, g.tips[i], 14);
      labels[apexNames[i]].show(state.show.names && !g.degenerate)
        .set(g.tips[i], apexNames[i], tipAway.dx - 4, tipAway.dy - 4);
    }

    say(Core.describe(state, g), state.explored ? "done" : null);
    // Board units, not screen pixels, for the player's record and the tutor.
    if (window.Track) window.Track.state(Core.position(state, g));
  }

  for (const key of Object.keys(boxes)) {
    boxes[key].addEventListener("change", (e) => {
      state = Core.setFlag(state, key, e.target.checked);
      render();
    });
  }
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    syncBoxes();
    render();
  });
  document.addEventListener("keydown", (e) => {
    if ((e.key === "r" || e.key === "R") && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) {
      state = Core.reset(state);
      syncBoxes();
      render();
    }
  });

  board.onTheme(render);
  syncBoxes();
  render();
})();
