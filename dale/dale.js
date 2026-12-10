"use strict";

/*
 * The page for Dale's Concurrency: drawing and input only.
 *
 * One SVG graph, maths x from 0 to 4.5 and y from 0 to 2.7. The six
 * numbered dots (1 and 2 joined, 3 and 4 joined, 5 and 6 joined) are
 * draggable; the verticals from dots 1 and 2 are labelled a and 1/a,
 * the horizontals from dots 3 and 4 are labelled b and 1/b, and the
 * two lines from the origin through dots 5 and 6 are labelled y = cx
 * and y = x/c. The ring marks where the three joining lines meet.
 * All the rules for what a drag does are in dale-core.js.
 */

(() => {
  const Core = DaleCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");

  const OX = 56, OY = 304, S = 100; // pix of the origin, pix per maths unit
  const toPix = (p) => ({ x: OX + p.x * S, y: OY - p.y * S });
  const toMath = (p) => ({ x: (p.x - OX) / S, y: (OY - p.y) / S });
  const clampPix = (p) => ({
    x: Geom.clamp(p.x, OX + 2, OX + Core.X_MAX * S),
    y: Geom.clamp(p.y, OY - Core.Y_MAX * S, OY - 2),
  });
  const fmt = (v) => (Number.isFinite(v) ? v.toFixed(2) : "?");
  const origin = { x: OX, y: OY };

  const axesLayer = board.layer("axes");
  const guidesLayer = board.layer("guides");
  const raysLayer = board.layer("rays");
  const joinsLayer = board.layer("joins");
  const meetLayer = board.layer("meet");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function textAt(layer, x, y, words, cls, anchor) {
    const t = board.el("text", { x, y, "text-anchor": anchor || "middle" }, cls, layer, words);
    return t;
  }

  /* The axes, the plot box and the 0 / 1 marks, drawn once. */
  board.el("rect", { x: OX, y: OY - Core.Y_MAX * S, width: Core.X_MAX * S, height: Core.Y_MAX * S },
    "plot-box", axesLayer);
  board.segment(origin, { x: OX + Core.X_MAX * S + 18, y: OY }, "axis", axesLayer);
  board.segment(origin, { x: OX, y: OY - Core.Y_MAX * S - 14 }, "axis", axesLayer);
  board.segment({ x: OX + S, y: OY - 4 }, { x: OX + S, y: OY + 4 }, "tick", axesLayer);
  board.segment({ x: OX - 4, y: OY - S }, { x: OX + 4, y: OY - S }, "tick", axesLayer);
  textAt(axesLayer, OX - 4, OY + 20, "0", "axis-text", "end");
  textAt(axesLayer, OX + S, OY + 20, "1", "axis-text");
  textAt(axesLayer, OX - 10, OY - S + 5, "1", "axis-text", "end");
  textAt(axesLayer, OX + Core.X_MAX * S + 24, OY + 5, "X", "axis-text");
  textAt(axesLayer, OX + 5, OY - Core.Y_MAX * S - 20, "Y", "axis-text");

  /* Drawn once per object, then moved: handles keep focus across a redraw. */
  const guideV = [board.segment(origin, origin, "guide", guidesLayer),
                  board.segment(origin, origin, "guide", guidesLayer)];
  const guideH = [board.segment(origin, origin, "guide", guidesLayer),
                  board.segment(origin, origin, "guide", guidesLayer)];
  const rayC = board.segment(origin, origin, "ray ray-c", raysLayer);
  const rayInv = board.segment(origin, origin, "ray ray-inv", raysLayer);
  const joins = [board.segment(origin, origin, "join j1", joinsLayer),
                 board.segment(origin, origin, "join j2", joinsLayer),
                 board.segment(origin, origin, "join j3", joinsLayer)];
  const meetRing = board.circle(origin, 10, "meet-ring", meetLayer);

  const aLab = board.label(origin, "a", "coord-label", 0, 20, labelsLayer);
  const invALab = board.label(origin, "1/a", "coord-label", 0, 20, labelsLayer);
  const bLab = board.label(origin, "b", "coord-label", -8, 5, labelsLayer);
  bLab.node.setAttribute("text-anchor", "end");
  const invBLab = board.label(origin, "1/b", "coord-label", -8, 5, labelsLayer);
  invBLab.node.setAttribute("text-anchor", "end");
  const rayLabC = board.label(origin, "y = cx", "ray-label", 8, -8, labelsLayer);
  const rayLabInv = board.label(origin, "y = x/c", "ray-label", 8, 16, labelsLayer);
  const meetLab = board.label(origin, "meet", "meet-label", 0, 26, labelsLayer);
  meetLab.node.setAttribute("text-anchor", "middle");
  const numOffsets = [[10, -8], [10, -10], [10, -8], [10, -10], [10, -8], [10, -8]];
  const numLabs = numOffsets.map(([dx, dy], i) =>
    board.label(origin, String(i + 1), "num-label", dx, dy, labelsLayer));

  function rayEnd(slope) {
    if (slope * Core.X_MAX <= Core.Y_MAX) return { x: Core.X_MAX, y: slope * Core.X_MAX };
    return { x: Core.Y_MAX / slope, y: Core.Y_MAX };
  }

  let state = Core.start({});

  const pointNames = [
    "Point 1, at (a, 1/b)",
    "Point 2, at (1/a, b)",
    "Point 3, at (bc, b)",
    "Point 4, at (1/(bc), 1/b)",
    "Point 5, at (1/a, c/a)",
    "Point 6, at (a, a/c)",
  ];
  const handles = pointNames.map((name, i) => board.handle(`p${i + 1}`, toPix(state.points[i]), {
    r: 9, step: 4, shift: 20, layer: handlesLayer, clamp: clampPix,
    label: `${name}. Drag it, or focus it and use the arrow keys to move it.`,
    describe: (pix) => {
      const m = toMath(pix);
      return `Its coordinates are x ${fmt(m.x)}, y ${fmt(m.y)}.`;
    },
    onMove: (pix) => {
      const next = Core.dragPoint(state, i, toMath(pix));
      if (next) state = next;
      render();
    },
  }));

  function render() {
    const pix = state.points.map(toPix);
    const q = Core.meetPoint(state);

    guideV[0].set({ x: pix[0].x, y: OY }, pix[0]);
    guideV[1].set({ x: pix[1].x, y: OY }, pix[1]);
    guideH[0].set({ x: OX, y: pix[2].y }, pix[2]);
    guideH[1].set({ x: OX, y: pix[3].y }, pix[3]);

    const endC = toPix(rayEnd(state.c));
    const endInv = toPix(rayEnd(1 / state.c));
    rayC.set(origin, endC);
    rayInv.set(origin, endInv);
    rayLabC.set({ x: origin.x + (endC.x - origin.x) * 0.85, y: origin.y + (endC.y - origin.y) * 0.85 });
    rayLabInv.set({ x: origin.x + (endInv.x - origin.x) * 0.78, y: origin.y + (endInv.y - origin.y) * 0.78 });

    joins[0].set(pix[0], pix[1]);
    joins[1].set(pix[2], pix[3]);
    joins[2].set(pix[4], pix[5]);

    aLab.set({ x: pix[0].x, y: OY });
    invALab.set({ x: pix[1].x, y: OY });
    bLab.set({ x: OX, y: pix[2].y });
    invBLab.set({ x: OX, y: pix[3].y });
    pix.forEach((p, i) => numLabs[i].set(p));
    handles.forEach((h, i) => h.set(pix[i]));

    if (q) {
      const qp = toPix(q);
      meetRing.set(qp, 10).show(true);
      meetLab.set(qp).show(true);
    } else {
      meetRing.show(false);
      meetLab.show(false);
    }

    let text = `a = ${fmt(state.a)}, b = ${fmt(state.b)}, c = ${fmt(state.c)}.`;
    if (q) text += ` The three joining lines meet at (${fmt(q.x)}, ${fmt(q.y)}).`;
    for (let k = 0; k < 3; k++) {
      if (Math.hypot(state.points[2 * k].x - state.points[2 * k + 1].x,
                     state.points[2 * k].y - state.points[2 * k + 1].y) < 1e-9) {
        text += ` Dots ${2 * k + 1} and ${2 * k + 2} have come together at that meeting point.`;
      }
    }
    const off = state.points.some((p) =>
      !Number.isFinite(p.x) || !Number.isFinite(p.y) || p.x <= 0 || p.y <= 0 ||
      p.x > Core.X_MAX || p.y > Core.Y_MAX);
    if (off) text += " A dot is off the picture: drag a visible dot to bring it back.";
    say(text, "");

    if (window.Track) window.Track.state(state);
  }

  newBtn.addEventListener("click", () => {
    state = Core.start({});
    render();
  });

  board.onTheme(render);
  render();
})();
