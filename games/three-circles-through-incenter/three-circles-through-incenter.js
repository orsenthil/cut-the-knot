"use strict";

/*
 * Three Circles through the Incenter: drawing and input only. The geometry is
 * in three-circles-through-incenter-core.js.
 *
 * The three corners A, B, C are draggable, keyboard-accessible SVG handles.
 * Four checkboxes match the original applet panel: statement (marks AX = BY),
 * premises (angle bisectors AI and BI with equal-angle arcs), hint (all three
 * circles through I, all internal and external bisectors, the excenters Ia, Ib,
 * Ic and circle centers A', B', C'), and names (point labels).
 * There is nothing to win or lose: the applet is an illustration.
 */

(() => {
  const Core = ThreeCirclesThroughIncenterCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board(document.getElementById("board"));

  let state = Core.start();

  const guideLayer = board.layer("guides");
  const circleLayer = board.layer("circles");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  // Extended side lines AC and BC (always drawn, as in the applet).
  const lineAC = board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "side-line", guideLayer);
  const lineBC = board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "side-line", guideLayer);

  // Hint lines: internal and external angle bisectors.
  const intBisectors = [0, 1, 2].map(() =>
    board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "bisector-int", guideLayer));
  const extBisectors = [0, 1, 2].map(() =>
    board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "bisector-ext", guideLayer));

  // Circles: CircleA (B,C,I), CircleB (C,A,I) in hint; CircleC (A,B,I) always.
  const circleA = board.circle({ x: 0, y: 0 }, 1, "hint-circle", circleLayer);
  const circleB = board.circle({ x: 0, y: 0 }, 1, "hint-circle", circleLayer);
  const circleC = board.circle({ x: 0, y: 0 }, 1, "main-circle", circleLayer);

  // Triangle edges.
  const triangleEdges = [0, 1, 2].map(() =>
    board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "triangle-edge", markLayer));

  // Premises: segments AI, BI and angle-bisector arcs at A (double) and B (single).
  const premAI = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "premise-line", markLayer);
  const premBI = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "premise-line", markLayer);
  const arcA1Inner = board.angleArc({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, 16, "angle-arc", markLayer);
  const arcA1Outer = board.angleArc({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, 20, "angle-arc", markLayer);
  const arcA2Inner = board.angleArc({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, 24, "angle-arc", markLayer);
  const arcA2Outer = board.angleArc({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, 28, "angle-arc", markLayer);
  const arcB1 = board.angleArc({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, 18, "angle-arc", markLayer);
  const arcB2 = board.angleArc({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, 24, "angle-arc", markLayer);

  // Statement: highlighted equal segments AX, BY and double tick marks.
  const segAX = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "equal-seg", markLayer);
  const segBY = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "equal-seg", markLayer);
  const ticksAX = [0, 1].map(() => board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "tick-mark", markLayer));
  const ticksBY = [0, 1].map(() => board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "tick-mark", markLayer));

  // Dots.
  const dotI = board.point({ x: 0, y: 0 }, "dot dot-incenter", 4.2, markLayer);
  const dotX = board.point({ x: 0, y: 0 }, "dot dot-xy", 4.2, markLayer);
  const dotY = board.point({ x: 0, y: 0 }, "dot dot-xy", 4.2, markLayer);
  const excenterDots = [0, 1, 2].map(() =>
    board.point({ x: 0, y: 0 }, "dot dot-excenter", 4, markLayer));
  const centerDots = [0, 1, 2].map(() =>
    board.point({ x: 0, y: 0 }, "dot dot-center", 3.8, markLayer));

  // Labels.
  const vertexLabels = [0, 1, 2].map((k) =>
    board.label({ x: 0, y: 0 }, "ABC"[k], "pt-label vertex-label", 9, -9, labelLayer));
  const labelI = board.label({ x: 0, y: 0 }, "I", "pt-label key-label", 8, -8, labelLayer);
  const labelX = board.label({ x: 0, y: 0 }, "X", "pt-label key-label", 8, -8, labelLayer);
  const labelY = board.label({ x: 0, y: 0 }, "Y", "pt-label key-label", 8, -8, labelLayer);
  const centerLabels = [0, 1, 2].map((k) =>
    board.label({ x: 0, y: 0 }, "A'B'C'".slice(2 * k, 2 * k + 2), "pt-label hint-label", 7, 15, labelLayer));

  // Subscripted excenter labels Ia, Ib, Ic.
  const excenterLabels = ["a", "b", "c"].map((sub) => {
    const node = board.el("text", { x: 0, y: 0 }, "pt-label hint-label", labelLayer);
    node.appendChild(document.createTextNode("I"));
    const tspan = board.el("tspan", { dy: "4", "font-size": "11" }, null, node, sub);
    return {
      node,
      tspan,
      set(p, dx, dy) {
        node.setAttribute("x", p.x + dx);
        node.setAttribute("y", p.y + dy);
        return this;
      },
      show(on) {
        node.style.display = on ? "" : "none";
        return this;
      },
    };
  });

  const fmt = (n) => (Math.abs(n) < 0.05 ? "0" : n.toFixed(1));

  /** Place two parallel hash marks across the midpoint of segment pq. */
  function setDoubleTicks(ticks, p, q, show) {
    const dx = q.x - p.x, dy = q.y - p.y;
    const len = Math.hypot(dx, dy);
    if (!show || len < 4) {
      ticks.forEach((t) => t.show(false));
      return;
    }
    const ux = dx / len, uy = dy / len;
    const nx = -uy, ny = ux;
    const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
    const half = 5, gap = 2.5;
    [-gap, gap].forEach((offset, idx) => {
      const cx = mx + ux * offset, cy = my + uy * offset;
      ticks[idx]
        .set({ x: cx - nx * half, y: cy - ny * half }, { x: cx + nx * half, y: cy + ny * half })
        .show(true);
    });
  }

  /** Offset a label slightly away from a reference center so it stays readable. */
  function outwardOffset(p, ref, dist) {
    const dx = p.x - ref.x, dy = p.y - ref.y;
    const n = Math.hypot(dx, dy) || 1;
    return [dx / n * dist, dy / n * dist + 5];
  }

  /** A demo has no result: the status line only describes what is on screen. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const handles = [0, 1, 2].map((k) => board.handle("ABC"[k], state.V[k], {
    r: 12, step: 4, shift: 10, cls: "geom-handle vertex-handle", layer: handleLayer,
    label: "Corner " + "ABC"[k] + ". Drag it, or focus it and use the arrow keys, to move the triangle.",
    describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y),
    onMove: (p, name) => {
      state = Core.withPoint(state, name, p);
      render();
    },
  }));

  function render() {
    const g = Core.compute(state);
    const [A, B, C] = state.V;
    const ok = !g.degenerate;
    const showHint = ok && state.showHint;
    const showPrem = ok && state.showPremises;
    const showStmt = ok && state.showStatement;
    const showNames = state.showNames;

    triangleEdges.forEach((shape, k) => shape.set(state.V[k], state.V[(k + 1) % 3]));
    handles.forEach((h, k) => h.set(state.V[k]));

    lineAC.set(A, C).show(ok);
    lineBC.set(B, C).show(ok);

    intBisectors.forEach((shape, k) => {
      const l = g.intLines[k];
      shape.set(l ? l.p : A, l ? l.q : B).show(showHint && Boolean(l));
    });
    extBisectors.forEach((shape, k) => {
      const l = g.extLines[k];
      shape.set(l ? l.p : A, l ? l.q : B).show(showHint && Boolean(l));
    });

    const [cA, cB, cC] = g.circles;
    circleA.set(cA ? cA.center : A, cA ? cA.radius : 1).show(showHint && Boolean(cA));
    circleB.set(cB ? cB.center : A, cB ? cB.radius : 1).show(showHint && Boolean(cB));
    circleC.set(cC ? cC.center : A, cC ? cC.radius : 1).show(ok && Boolean(cC));

    // Premises: AI, BI and bisector arcs at A and B.
    premAI.set(A, g.I || A).show(showPrem);
    premBI.set(B, g.I || B).show(showPrem);
    if (showPrem) {
      arcA1Inner.set(A, C, g.I, 16).show(true);
      arcA1Outer.set(A, C, g.I, 20).show(true);
      arcA2Inner.set(A, g.I, B, 24).show(true);
      arcA2Outer.set(A, g.I, B, 28).show(true);
      arcB1.set(B, g.I, C, 18).show(true);
      arcB2.set(B, A, g.I, 24).show(true);
    } else {
      [arcA1Inner, arcA1Outer, arcA2Inner, arcA2Outer, arcB1, arcB2].forEach((a) => a.show(false));
    }

    // Statement: highlight AX, BY and draw double tick marks.
    segAX.set(A, g.X || A).show(showStmt && Boolean(g.X));
    segBY.set(B, g.Y || B).show(showStmt && Boolean(g.Y));
    setDoubleTicks(ticksAX, A, g.X || A, showStmt && Boolean(g.X));
    setDoubleTicks(ticksBY, B, g.Y || B, showStmt && Boolean(g.Y));

    // Dots.
    dotI.set(g.I || A).show(ok);
    dotX.set(g.X || A).show(ok && Boolean(g.X));
    dotY.set(g.Y || B).show(ok && Boolean(g.Y));
    excenterDots.forEach((dot, k) => {
      const p = g.excenters[k];
      dot.set(p || A).show(showHint && Boolean(p));
    });
    centerDots.forEach((dot, k) => {
      const c = g.circles[k];
      dot.set(c ? c.center : A).show(showHint && Boolean(c));
    });

    // Labels.
    const refCenter = g.I || { x: (A.x + B.x + C.x) / 3, y: (A.y + B.y + C.y) / 3 };
    vertexLabels.forEach((lbl, k) => {
      const [dx, dy] = outwardOffset(state.V[k], refCenter, 16);
      lbl.set(state.V[k], undefined, dx - 4, dy).show(showNames);
    });
    labelI.set(g.I || A, undefined, 7, -8).show(showNames && ok);
    if (ok && g.X && cC) {
      const [dx, dy] = outwardOffset(g.X, cC.center, 14);
      labelX.set(g.X, undefined, dx - 4, dy).show(showNames);
    } else {
      labelX.show(false);
    }
    if (ok && g.Y && cC) {
      const [dx, dy] = outwardOffset(g.Y, cC.center, 14);
      labelY.set(g.Y, undefined, dx - 4, dy).show(showNames);
    } else {
      labelY.show(false);
    }
    excenterLabels.forEach((lbl, k) => {
      const p = g.excenters[k];
      if (showNames && showHint && p) {
        const [dx, dy] = outwardOffset(p, refCenter, 12);
        lbl.set(p, dx - 4, dy).show(true);
      } else {
        lbl.show(false);
      }
    });
    centerLabels.forEach((lbl, k) => {
      const c = g.circles[k];
      if (showNames && showHint && c) {
        lbl.set(c.center, undefined, 7, -7).show(true);
      } else {
        lbl.show(false);
      }
    });

    if (!ok) {
      say("These corners lie on one line, so there is no triangle or incenter. Move a corner a little.");
    } else if (g.isosceles) {
      say(`AC = BC (${fmt(g.ac)}), so the circle through A, B, I is tangent to AC at A and to BC at B (X = A, Y = B, AX = BY = 0).`);
    } else {
      let msg = `AX = ${fmt(g.ax)} and BY = ${fmt(g.by)} (AC = ${fmt(g.ac)}, BC = ${fmt(g.bc)}).`;
      if (state.showStatement) msg += " The marked segments AX and BY are equal.";
      if (state.showPremises) msg += " AI and BI bisect the angles at A and B.";
      if (state.showHint) msg += " All three circles through I have diameters IIa, IIb, IIc along the angle bisectors.";
      say(msg);
    }

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  const boxes = [
    ["statementBox", "showStatement"],
    ["premisesBox", "showPremises"],
    ["hintBox", "showHint"],
    ["namesBox", "showNames"],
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
