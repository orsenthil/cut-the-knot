"use strict";

/*
 * Triangles: drawing and input only. The measuring lives in triangles-core.js.
 * An SVG board (the applet's 400 x 250) holds three draggable, keyboard-moved
 * corner handles A, B, C, the triangle, tick marks on sides the applet calls
 * equal, a square or arc at the angles it marks, and, for the corner last
 * touched, its three guide lines. Under the board two rows of names light up
 * for the current kind of triangle. There is nothing to win or lose.
 */

(() => {
  const Core = TrianglesCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board(document.getElementById("board"));
  const root = board.root;
  const names = {
    side: Array.from(document.querySelectorAll("#sideNames [data-i]")),
    angle: Array.from(document.querySelectorAll("#angleNames [data-i]")),
  };

  let state = Core.start();

  const guideLayer = board.layer("guides");
  const bodyLayer = board.layer("body");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const guideEls = [
    board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "guide guide-perp", guideLayer),
    board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "guide guide-perp", guideLayer),
    board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "guide guide-bisector", guideLayer),
  ];
  const fillEl = board.polygon(state.pts, "tri-fill", bodyLayer);
  const edgeEls = [0, 1, 2].map(() => board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "tri-edge", bodyLayer));
  // two ticks per side, drawn across the side at its middle
  const tickEls = [0, 1, 2].map(() => [0, 1].map(() => board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "tick", markLayer)));
  const arcEls = [0, 1, 2].map(() => board.angleArc({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, 18, "angle-arc", markLayer));
  const squareEls = [0, 1, 2].map(() => board.rightAngle({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, 14, "angle-square", markLayer));
  const labelEls = Core.CORNERS.map((n) => board.label({ x: 0, y: 0 }, n, "corner-label", 0, 0, labelLayer));

  const handles = Core.CORNERS.map((name, i) =>
    board.handle(name, state.pts[i], {
      r: 11,
      step: 1,
      shift: 8,
      cls: "geom-handle",
      layer: handleLayer,
      label: "Corner " + name + ". Drag it, or focus it and use the arrow keys",
      describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y),
      clamp: (q) => Core.withPoint(state, i, q).pts[i],
      onMove: (p) => {
        state = Core.withPoint(state, i, p);
        render();
      },
    })
  );
  handles.forEach((h, i) =>
    h.node.addEventListener("focus", () => {
      if (state.selected !== i) {
        state = Core.select(state, i);
        render();
      }
    })
  );

  /** A demo has no result: the status line only describes what is on screen. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const unit = (from, to) => {
    const dx = to.x - from.x, dy = to.y - from.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
    return { x: dx / d, y: dy / d };
  };

  function render() {
    const P = state.pts;
    const k = Core.classify(state);
    const cx = (P[0].x + P[1].x + P[2].x) / 3, cy = (P[0].y + P[1].y + P[2].y) / 3;

    fillEl.set(P);
    const ends = [[1, 2], [0, 2], [0, 1]]; // side i is opposite corner i
    for (let i = 0; i < 3; i++) {
      const [p, q] = [P[ends[i][0]], P[ends[i][1]]];
      edgeEls[i].set(p, q);
      edgeEls[i].node.setAttribute("class", k.sideMark[i] ? "tri-edge is-marked" : "tri-edge");
      const u = unit(p, q), mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
      tickEls[i].forEach((t, n) => {
        const c = { x: mid.x + u.x * (n * 6 - 3), y: mid.y + u.y * (n * 6 - 3) };
        t.set({ x: c.x - u.y * 6, y: c.y + u.x * 6 }, { x: c.x + u.y * 6, y: c.y - u.x * 6 });
        t.show(k.sideMark[i]);
      });

      const v = P[i], a = P[(i + 1) % 3], b = P[(i + 2) % 3];
      const right = Math.abs(2 * k.angle[i] - Math.PI) < Core.EPS;
      const obtuse = !right && k.angle[i] > Math.PI / 2;
      squareEls[i].set(v, a, b, 14).show(k.angleMark[i] && right);
      arcEls[i].set(v, a, b, obtuse ? 26 : 18);
      arcEls[i].show(k.angleMark[i] && !right);
      arcEls[i].node.setAttribute("class", obtuse ? "angle-arc is-obtuse" : "angle-arc");

      const out = unit({ x: cx, y: cy }, v);
      labelEls[i].set({
        x: Math.max(10, Math.min(Core.WIDTH - 10, v.x + out.x * 22)),
        y: Math.max(14, Math.min(Core.HEIGHT - 4, v.y + out.y * 22 + 5)),
      });
      handles[i].set(v);
    }

    const g = Core.guides(state);
    guideEls.forEach((el, n) => {
      if (g[n]) el.set(g[n].line[0], g[n].line[1]).show(true);
      else el.show(false);
    });

    names.side.forEach((el, i) => el.classList.toggle("on", i === k.sideType));
    names.angle.forEach((el, i) => el.classList.toggle("on", i === k.angleType));

    const lens = k.side.map((s) => s.toFixed(0));
    const degs = k.angle.map((r) => ((r * 180) / Math.PI).toFixed(1) + "°");
    say(
      `${k.sideName} and ${k.angleName}. Sides a, b, c (opposite A, B, C): ${lens.join(", ")}. ` +
        `Angles A, B, C: ${degs.join(", ")}.` +
        (state.selected === null
          ? ""
          : ` Guide lines for corner ${Core.CORNERS[state.selected]}: stand on a solid line for a right angle, on the dashed line for an isosceles triangle.`)
    );

    if (window.Track) window.Track.state(state);
  }

  document.getElementById("resetBtn").addEventListener("click", () => {
    state = Core.start();
    render();
  });

  board.onTheme(render);
  render();
})();
