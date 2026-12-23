"use strict";

/*
 * The page for Six Concyclic Points: drawing and input only; the geometry
 * lives in six-concyclic-points-core.js. The stage is a 500×418 SVG (the
 * applet's canvas) with seven draggable points: the corners A, B, C, the point
 * P and A′, B′, C′, which slide along the lines from P to the corners. The
 * "Names" box is the applet's one switch; Reset restores its opening picture.
 *
 * Everything is drawn once and then moved on each redraw, so a handle keeps
 * keyboard focus while it is dragged. All colours are classes styled from the
 * site's tokens.
 */

(function () {
  const Core = SixConcyclicPointsCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const resetBtn = document.getElementById("resetBtn");

  const TITLE = { A: "A", B: "B", C: "C", P: "P", Ap: "A′", Bp: "B′", Cp: "C′" };
  let state = Core.start({});

  /* Layers, back to front. */
  const lines = board.layer("lines");
  const circles = board.layer("circles");
  const sides = board.layer("sides");
  const dots = board.layer("dots");
  const top = board.layer("handles");
  const names = board.layer("names");

  const three = [0, 1, 2];
  const cevian = three.map(() => board.line(state.P, state.A, "cevian", lines));
  const extension = three.map(() => board.line(state.A, state.B, "extension", lines));
  const small = three.map(() => board.circle(state.P, 1, "small", circles));
  const big = board.circle(state.P, 1, "big", circles);
  const side = three.map(() => board.segment(state.A, state.B, "side", sides));
  const crossing = Array.from({ length: 6 }, () => board.point(state.A, "crossing", 5.5, dots));

  const rings = Core.CEVIAN.map((key) => board.point(state[key], "ring", 8, dots));

  const handles = {};
  for (const key of Core.NAMES) {
    const s = Core.CEVIAN.indexOf(key);
    const corner = s >= 0 ? Core.CORNERS[s] : null;
    handles[key] = board.handle(key, state[key], {
      r: 8, step: 5, shift: 20, layer: top,
      cls: s >= 0 ? "geom-handle slider" : "geom-handle",
      label: s >= 0
        ? `Point ${TITLE[key]}, on the line through P and ${corner}. Drag it, or use the arrow keys to slide it`
        : key === "P"
          ? "Point P. Drag it, or use the arrow keys"
          : `Corner ${key} of the triangle. Drag it, or use the arrow keys`,
      describe: (p) => `At ${Math.round(p.x)} across, ${Math.round(p.y)} down`,
      clamp: s >= 0 ? (q) => Core.slide(state, s, q).point : Core.clampToBoard,
      onMove: (p, name) => {
        state = Core.withPoint(state, name, p);
        render();
      },
    });
  }

  /* Labels: one for each of the seven handles and the six crossing points. */
  function makeLabel() {
    const node = board.el("text", { "text-anchor": "middle", "dominant-baseline": "central" },
      "pt-label", names);
    return {
      node,
      set(at, base, sub) {
        node.setAttribute("x", at.x);
        node.setAttribute("y", at.y);
        node.textContent = base;
        if (sub) board.el("tspan", { dy: "0.3em" }, "sub", node, sub);
      },
      show(on) { node.style.display = on ? "" : "none"; },
    };
  }
  const handleLabel = {};
  for (const key of Core.NAMES) handleLabel[key] = makeLabel();
  const crossingLabel = crossing.map(() => makeLabel());

  /**
   * Put a label beside `at`, preferably in the direction away from `from`,
   * turning around the point until it is clear of the dots and earlier labels.
   */
  function place(label, at, from, taken, base, sub) {
    const first = Math.atan2(at.y - from.y, at.x - from.x);
    let best = null, bestCost = Infinity;
    for (const far of [19, 27]) {
      for (const turn of [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, Math.PI]) {
        const q = {
          x: Core.clamp(at.x + far * Math.cos(first + turn), 13, Core.VIEW.width - 13),
          y: Core.clamp(at.y + far * Math.sin(first + turn), 12, Core.VIEW.height - 12),
        };
        const cost = taken.reduce((sum, o) =>
          sum + Math.max(0, 24 - Math.abs(o.x - q.x)) * Math.max(0, 21 - Math.abs(o.y - q.y)), 0);
        if (cost < bestCost) { best = q; bestCost = cost; }
        if (!cost) break;
      }
      if (!bestCost) break;
    }
    taken.push(best);
    label.set(best, base, sub);
  }

  /** The status line doubles as the record's "demo explored" signal. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /** What the picture shows, in words. */
  function describe(d) {
    if (d.common) {
      if (d.error > 0.5) {
        return "The circles are so large and flat here that the drawing is no longer accurate: the dashed circle misses a point.";
      }
      const off = d.offBoard === 0 ? ""
        : d.offBoard === 1 ? " One of the six is off the board."
          : ` ${d.offBoard} of the six are off the board.`;
      return `All six crossing points lie on one circle, the dashed one.${off}`;
    }
    const why = [];
    Core.CIRCLES.forEach((c, i) => {
      const through = `P, ${c.cevians.map((k) => TITLE[Core.CEVIAN[k]]).join(" and ")}`;
      const line = c.side.map((k) => Core.CORNERS[k]).sort().join("");
      if (d.status[i] === "flat") {
        why.push(`There is no circle through ${through}: they are in a straight line or on top of each other.`);
      } else if (d.status[i] === "miss") {
        why.push(`The circle through ${through} does not reach line ${line}.`);
      } else if (d.status[i] === "noside") {
        why.push(`Corners ${line[0]} and ${line[1]} are on top of each other, so there is no line ${line}.`);
      }
    });
    if (!why.length) {
      return "The small circles cross all three sides, but two of the points used to draw the big circle are almost on top of each other, so it is not drawn.";
    }
    const four = d.points.length === 4 && d.status.includes("miss")
      ? " The four points that are left still lie on one circle, but it is not drawn."
      : " The big circle is not drawn.";
    return why.join(" ") + four;
  }

  function render() {
    const d = Core.compute(state);
    const corner = Core.CORNERS.map((k) => state[k]);

    for (let i = 0; i < 3; i++) {
      const a = corner[i], b = corner[(i + 1) % 3];
      cevian[i].set(state.P, a);
      extension[i].set(a, b);
      side[i].set(a, b);
      const o = d.circles[i];
      small[i].show(!!o);
      if (o) small[i].set(o, o.r);
    }
    big.show(!!d.common);
    if (d.common) {
      big.set(d.common, d.common.r);
      // dashes on an enormous circle are very slow to draw
      big.node.classList.toggle("huge", d.common.r > 3000);
    }

    for (const key of Core.NAMES) handles[key].set(state[key]);
    Core.CEVIAN.forEach((key, i) => rings[i].set(state[key]));

    crossing.forEach((dot, i) => {
      const p = d.points[i];
      dot.show(!!p);
      if (p) dot.set(p);
    });

    const taken = Core.NAMES.map((k) => state[k]).concat(d.points).map((p) => ({ x: p.x, y: p.y }));
    const centroid = {
      x: (corner[0].x + corner[1].x + corner[2].x) / 3,
      y: (corner[0].y + corner[1].y + corner[2].y) / 3,
    };
    for (const key of Core.NAMES) {
      handleLabel[key].show(state.showNames);
      const s = Core.CEVIAN.indexOf(key);
      const from = s >= 0 ? { x: state[key].x - 1, y: state[key].y + 2 }
        : key === "P" ? { x: state.P.x - 0.3, y: state.P.y - 1 } : centroid;
      if (state.showNames) {
        place(handleLabel[key], state[key], from, taken, TITLE[key]);
      }
    }
    crossingLabel.forEach((label, i) => {
      const p = d.points[i];
      const on = state.showNames && !!p && Core.onBoard(p);
      label.show(on);
      if (!on) return;
      const owner = Core.CIRCLES.findIndex((c) => c.points === p.name[0]);
      place(label, p, d.common || d.circles[owner], taken, p.name[0], p.name[1]);
    });

    namesBox.checked = state.showNames;
    say(describe(d), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: state.A, B: state.B, C: state.C, P: state.P,
        Ap: state.Ap, Bp: state.Bp, Cp: state.Cp, t: state.t,
        showNames: state.showNames, explored: state.explored, moves: state.moves,
        status: d.status, points: d.points, common: d.common, offBoard: d.offBoard,
      });
    }
  }

  namesBox.addEventListener("change", () => {
    state = Core.withOption(state, "showNames", namesBox.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    const explored = state.explored;
    state = Core.start({});
    if (explored) state = Core.afterAction(state);
    render();
  });

  board.onTheme(render);
  render();
})();
