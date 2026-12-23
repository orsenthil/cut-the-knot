"use strict";

/*
 * The page for Square out of a Quadrilateral: drawing and input only; the
 * geometry is in square-in-quadrilateral-core.js. The stage is one SVG with
 * the quadrilateral ABCD, a right isosceles triangle on each side, the dashed
 * shape PQRS through their apexes, the filled square KLMN, the applet's two
 * checkboxes (names and hint) and a draggable, focusable handle on each corner.
 */

(function () {
  const Core = SquareInQuadrilateralCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const hintBox = document.getElementById("hintBox");
  const resetBtn = document.getElementById("resetBtn");
  const NAMES = Core.NAMES;
  const ALL_NAMES = NAMES.concat(["P", "Q", "R", "S", "K", "L", "M", "N"]);

  let state = Core.start();

  /* Layers, back to front. Everything is made once and then moved. */
  const lOuter = board.layer("outer");
  const lQuad = board.layer("quad");
  const lSquare = board.layer("square");
  const lHint = board.layer("hint");
  const lDots = board.layer("dots");
  const lHandles = board.layer("handles");
  const lLabels = board.layer("labels");

  const zero = { x: 0, y: 0 };
  const four = [0, 1, 2, 3];
  const outer = board.polygon([zero], "outer", lOuter);
  const legs = four.map(() => [0, 1].map(() => board.segment(zero, zero, "leg", lQuad)));
  const quad = board.polygon([zero], "quad", lQuad);
  const square = board.polygon([zero], "square", lSquare);
  const diagonals = [0, 1].map(() => board.segment(zero, zero, "diagonal", lHint));
  const reach = [0, 1].map(() => board.segment(zero, zero, "reach", lHint));
  const corners = four.map(() => board.el("path", null, "right-mark", lHint));
  // The applet's tick marks: n strokes on each half of the n-th side of PQRS.
  const TICKS = [[1, 0, 0], [1, 1, 0], [2, 1, 1], [2, 2, 1], [3, 2, 2], [3, 3, 2], [4, 3, 3], [4, 0, 3]];
  const ticks = TICKS.map(() => board.el("path", null, "tick", lHint));
  const apexDots = four.map(() => board.point(zero, "apex", 4.5, lDots));
  const midDots = four.map(() => board.point(zero, "middle", 4.5, lDots));
  const cornerDots = NAMES.map(() => board.point(zero, "corner-dot", 5, lDots));
  const labels = ALL_NAMES.map((n) => board.label(zero, n, "point-label", 0, 0, lLabels));

  const handles = {};
  for (const name of NAMES) {
    handles[name] = board.handle(name, state[name], {
      r: 15, step: 1, shift: 10, layer: lHandles, cls: "geom-handle",
      clamp: Core.snap,
      label: `Corner ${name}. Drag it, or focus it and use the arrow keys`,
      describe: (p) => `At ${Math.round(p.x)} across, ${Math.round(p.y)} down`,
      onMove: (p) => {
        const next = Core.withPoint(state, name, p);
        if (next) state = next;
        render();
      },
    });
  }

  /** The status line doubles as the record's "demo explored" signal. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const SHAPES = {
    outward: "All four triangles point out of ABCD.",
    inward: "All four triangles point into ABCD: the corners now run the other way round.",
    crossed: "ABCD crosses itself, and the triangles still all turn the same way.",
    flat: "ABCD is squashed: it encloses no area or touches itself.",
  };

  function describe(d) {
    let text;
    if (d.collapsed) {
      text = "P and R are one point, and so are Q and S: K, L, M and N all fall " +
        "together, so the square has shrunk to a point.";
    } else if (d.nearPR) {
      text = `Nearly shrunk: PR = QS = ${d.PR.toFixed(2)}, less than one unit, so P, R ` +
        `and Q, S share a name. KLMN is still a square, with side ${d.side.toFixed(2)}.`;
    } else {
      text = `KLMN is a square with side ${d.side.toFixed(1)}. ` +
        `PR = QS = ${d.PR.toFixed(1)}, at right angles.`;
    }
    text += " " + SHAPES[d.shape];
    if (d.cut) text += " Part of the picture is off the board.";
    return text;
  }

  /*
   * One name tag for each point; points that (nearly) coincide share one. A tag
   * tries the side facing away from `from` first, then turns round the point
   * until it is clear of the dots and of the tags already placed.
   */
  function place(points, centre, squareCentre, wide) {
    const v = Core.VIEW;
    const used = [];
    const boxes = [];
    const overlap = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x - a.w, b.x - b.w)) *
      Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y - a.h, b.y - b.h));
    const dots = points.map((p) => ({ x: p.x, y: p.y, w: 5, h: 5 }));
    points.forEach((p, i) => {
      if (used[i]) return;
      const group = [i];
      for (let j = i + 1; j < points.length; j++) {
        if (!used[j] && Geom.distance(p, points[j]) < 12) {
          used[j] = true;
          group.push(j);
          labels[j].show(false);
        }
      }
      const text = group.map((k) => ALL_NAMES[k]).join(", ");
      const half = 4.8 * text.length + 1;
      // K, L, M, N sit inside a roomy square; the rest face outwards.
      const inwards = i >= 8 && wide;
      const from = inwards ? squareCentre : centre;
      let base = Math.atan2(p.y - from.y, p.x - from.x);
      if (inwards) base += Math.PI;
      let best = null;
      for (const turn of [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2, Math.PI]) {
        const a = base + turn;
        const gap = (i < 4 ? 20 : 13) + Math.abs(Math.cos(a)) * (half - 5);
        const box = {
          x: Geom.clamp(p.x + Math.cos(a) * gap, v.x + half + 2, v.x + v.width - half - 2),
          y: Geom.clamp(p.y + Math.sin(a) * (i < 4 ? 20 : 14), v.y + 10, v.y + v.height - 10),
          w: half, h: 8,
        };
        // A tag nearer to some other point than to its own would mislead.
        const own = Geom.distance(box, p);
        const stolen = points.some((q, k) => !group.includes(k) && Geom.distance(box, q) < own);
        const cost = boxes.concat(dots).reduce((t, b) => t + overlap(box, b), 0) +
          (stolen ? 120 : 0) + Math.abs(turn);
        if (!best || cost < best.cost) best = { box: box, cost: cost };
      }
      boxes.push(best.box);
      labels[i].show(state.showNames).set(best.box, text);
    });
  }

  const average = (pts) => ({
    x: pts.reduce((t, p) => t + p.x, 0) / pts.length,
    y: pts.reduce((t, p) => t + p.y, 0) / pts.length,
  });
  const pathOf = (pts) => "M " + pts.map((p) => p.x + " " + p.y).join(" L ");

  function drawHint(d) {
    const pts = d.apexes;
    [[0, 2], [1, 3]].forEach(([a, b], i) => {
      diagonals[i].set(pts[a], pts[b]).show(state.showHint && !d.collapsed);
      // Carry a diagonal on to the crossing point when that lies beyond it.
      let end = null;
      if (d.T) {
        const da = Geom.distance(d.T, pts[a]), db = Geom.distance(d.T, pts[b]);
        if (Math.max(da, db) > Geom.distance(pts[a], pts[b]) + 1e-6) end = da < db ? pts[a] : pts[b];
      }
      reach[i].set(end || zero, end ? d.T : zero).show(state.showHint && !!end);
    });
    const marks = d.T ? Core.cornerMarks(d.T, pts) : [];
    corners.forEach((node, i) => {
      node.setAttribute("d", state.showHint && marks[i] ? pathOf(marks[i]) : "");
    });
    TICKS.forEach(([n, apex, middle], i) => {
      const strokes = state.showHint ? Core.ticks(n, pts[apex], d.mids[middle]) : [];
      // Four strokes need room: leave them out on a piece too short to hold them.
      const room = Geom.distance(pts[apex], d.mids[middle]) >= 4 * n;
      ticks[i].setAttribute("d", room ? strokes.map(pathOf).join(" ") : "");
    });
  }

  function render() {
    const d = Core.compute(state);
    const quadPts = NAMES.map((n) => state[n]);

    outer.set(d.apexes);
    d.apexes.forEach((p, i) => {
      legs[i][0].set(p, quadPts[i]);
      legs[i][1].set(p, quadPts[(i + 1) % 4]);
      apexDots[i].set(p);
      midDots[i].set(d.mids[i]);
    });
    quad.set(quadPts);
    square.set(d.mids);
    drawHint(d);
    NAMES.forEach((n, i) => {
      cornerDots[i].set(state[n]);
      handles[n].set(state[n]);
    });
    place(quadPts.concat(d.apexes, d.mids), average(quadPts), average(d.mids), d.side >= 55);
    namesBox.checked = state.showNames;
    hintBox.checked = state.showHint;

    say(describe(d), Core.result(state));

    // The position, in the applet's screen units, for the record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: state.A, B: state.B, C: state.C, D: state.D,
        showNames: state.showNames, showHint: state.showHint,
        moves: state.moves, explored: state.explored,
        apexes: d.apexes, mids: d.mids, PR: d.PR, QS: d.QS, side: d.side,
        collapsed: d.collapsed, shape: d.shape,
      });
    }
  }

  function toggle(key, box) {
    box.addEventListener("change", () => {
      state = Core.withOption(state, key, box.checked);
      render();
    });
  }
  toggle("showNames", namesBox);
  toggle("showHint", hintBox);
  resetBtn.addEventListener("click", () => {
    const explored = state.explored;
    state = Core.start();
    state.explored = explored;
    render();
  });

  board.onTheme(render);
  render();
})();
