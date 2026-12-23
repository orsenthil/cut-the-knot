"use strict";

/*
 * The page for Squares in Arbelos: drawing and input only. The geometry is in
 * squares-in-arbelos-core.js. One SVG board holds the arbelos, the touching
 * circle and, as the three boxes ask, the two squares or the auxiliary lines,
 * the point names and the auxiliary circles. C is the only handle; it slides
 * along the base. Nothing is won or lost: moving C or ticking a box finishes
 * a play (the shared #status gets the "done" class).
 */

(function () {
  const Core = SquaresInArbelosCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const boxes = {
    names: document.getElementById("namesBox"),
    lines: document.getElementById("linesBox"),
    circles: document.getElementById("circlesBox"),
  };
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();
  let explored = false;

  const circleLayer = board.layer("circles");
  const fillLayer = board.layer("fills");
  const arcLayer = board.layer("arcs");
  const lineLayer = board.layer("lines");
  const dotLayer = board.layer("dots");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  /* Every SVG object is made once; render() only moves, shows and hides. */
  const first = Core.figure(state);
  const p0 = first.points;

  const auxCircles = {};
  for (const name in first.circles) {
    auxCircles[name] = board.circle(p0.A, 1, "aux", circleLayer);
  }
  const fills = [
    board.polygon([p0.N, p0.P, p0.H, p0.G], "square-fill", fillLayer),
    board.polygon([p0.C, p0.K, p0.D, p0.I], "square-fill", fillLayer),
  ];
  const arcs = [0, 1, 2].map(() => board.el("path", null, "arc", arcLayer));
  const main = board.circle(first.main, first.main.r, "arc", arcLayer);
  board.segment(Core.A, Core.B, "arc", arcLayer);

  const segments = (list, cls) => {
    const out = {};
    for (const key of list) out[key] = board.segment(p0[key[0]], p0[key[1]], cls, lineLayer);
    return out;
  };
  const squareSides = segments(["GN", "GH", "HP", "CI", "ID", "DK", "KC"], "square-side");
  const auxLines = segments(["AD", "BD", "HG", "GN", "HP", "AH", "BG", "CH", "CG", "CI", "CK"], "aux-line");

  const NAMES = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "K", "L", "M", "N", "P"];
  const dots = {};
  const labels = {};
  for (const n of NAMES) {
    dots[n] = board.point(p0[n], "dot", 2.6, dotLayer);
    labels[n] = board.label(p0[n], n, "pt-label", 0, 0, labelLayer);
  }

  const handle = board.handle("C", p0.C, {
    r: 7, step: 2, shift: 12, layer: handleLayer,
    clamp: (q) => ({ x: Core.moveC(state, q.x).c, y: Core.A.y }),
    label: "Point C on the base line. Drag it, or focus it and use the left and right arrow keys",
    describe: (q) => {
      const t = (q.x - Core.A.x) / (Core.B.x - Core.A.x);
      return `It is ${Math.round(t * 100)}% of the way from A to B`;
    },
    onMove: (q) => {
      const next = Core.moveC(state, q.x);
      if (next.c !== state.c) explored = true;
      state = next;
      render();
    },
  });

  /** A status line: "done" marks the illustration as explored, never a win. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /** The upper half of the circle with its centre on the base. */
  const semicircle = (c) =>
    `M ${c.x - c.r} ${c.y} A ${c.r} ${c.r} 0 0 1 ${c.x + c.r} ${c.y}`;

  /*
   * Names sit just outside their points, away from the middle of the base as
   * in the applet (base points: underneath). Where that spot is taken, the
   * nearest free direction is used instead.
   */
  function placeLabels(names, points) {
    /* The dots, and the larger handle at C. */
    const taken = NAMES.map((n) => {
      const size = n === "C" ? 19 : 5;
      return { x: points[n].x, y: points[n].y, w: size, h: size };
    });
    const hub = { x: (Core.A.x + Core.B.x) / 2, y: Core.A.y - 10 };
    const overlap = (u, v) =>
      Math.max(0, (u.w + v.w) / 2 - Math.abs(u.x - v.x)) *
      Math.max(0, (u.h + v.h) / 2 - Math.abs(u.y - v.y));
    /* The names under the base first: they have the least freedom. */
    const order = names.slice().sort((a, b) => (points[b].y === Core.A.y) - (points[a].y === Core.A.y));
    for (const n of order) {
      const p = points[n];
      const onBase = Math.abs(p.y - Core.A.y) < 0.01;
      const out = onBase ? Math.PI / 2 : Math.atan2(p.y - hub.y, p.x - hub.x);
      let best = null;
      for (const reach of n === "C" ? [17, 23, 29] : [12, 18, 25]) {
        for (const turn of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.6, -2.6, Math.PI]) {
          const box = {
            x: p.x + reach * Math.cos(out + turn),
            y: p.y + reach * Math.sin(out + turn),
            w: 11, h: 13,
          };
          if (box.x < 6 || box.x > Core.WIDTH - 6 || box.y < 8 || box.y > Core.HEIGHT - 7) continue;
          const cost = taken.reduce((s, t) => s + overlap(box, t), 0) +
            (reach - 12) * 0.8 + Math.abs(turn) * 2 +
            /* keep names above the base off the line, and base names under it */
            (!onBase && box.y > Core.A.y - 7 ? 60 : 0);
          if (!best || cost < best.cost) best = { box, cost };
        }
      }
      taken.push(best.box);
      labels[n].set(best.box, n, 0, 0);
    }
  }

  function render() {
    const f = Core.figure(state);
    const p = f.points;
    const v = Core.visible(state);

    [f.big, f.left, f.right].forEach((c, i) => arcs[i].setAttribute("d", semicircle(c)));
    main.set(f.main, f.main.r);
    for (const name in auxCircles) {
      auxCircles[name].set(f.circles[name], f.circles[name].r).show(v.circles.includes(name));
    }
    fills[0].set([p.N, p.P, p.H, p.G]);
    fills[1].set([p.C, p.K, p.D, p.I]);
    for (const key in squareSides) {
      squareSides[key].set(p[key[0]], p[key[1]]).show(v.squares.includes(key));
    }
    for (const key in auxLines) {
      auxLines[key].set(p[key[0]], p[key[1]]).show(v.lines.includes(key));
    }
    for (const n of NAMES) {
      dots[n].set(p[n]).show(n !== "C" && v.dots.includes(n));
      labels[n].show(v.names.includes(n));
    }
    placeLabels(v.names, p);
    handle.set(p.C);

    for (const key in boxes) boxes[key].checked = state[key];

    const middle = Math.abs(state.c - (Core.A.x + Core.B.x) / 2) < 0.05 ? " C is at the middle." : "";
    say(Core.describe(state) + middle, explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  for (const key in boxes) {
    boxes[key].addEventListener("change", () => {
      state = Core.option(state, key, boxes[key].checked);
      explored = true;
      render();
    });
  }
  resetBtn.addEventListener("click", () => {
    state = Core.start();
    explored = false;
    render();
  });

  board.onTheme(render);
  render();
})();
