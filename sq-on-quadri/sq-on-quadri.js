"use strict";

/*
 * The page for Squares on a Quadrilateral: drawing and input only; the
 * geometry is in sq-on-quadri-core.js. The stage is one SVG with the four
 * squares, the two long lines through opposite centres, the two segments that
 * join them, and a draggable, focusable handle on each corner. The applet has
 * no buttons or options; Reset puts the opening picture back.
 */

(function () {
  const Core = SqOnQuadriCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const NAMES = Core.NAMES;
  const O_NAMES = ["O₁", "O₂", "O₃", "O₄"];

  let state = Core.start();

  /* Layers, back to front. Everything is made once and then moved. */
  const lSquares = board.layer("squares");
  const lLong = board.layer("long");
  const lQuad = board.layer("quad");
  const lJoins = board.layer("joins");
  const lDots = board.layer("dots");
  const lHandles = board.layer("handles");
  const lLabels = board.layer("labels");

  const zero = { x: 0, y: 0 };
  const four = [0, 1, 2, 3];
  const squares = four.map(() => board.polygon([zero], "square", lSquares));
  const diagonals = four.map(() => [0, 1].map(() => board.segment(zero, zero, "cross", lSquares)));
  const long = [0, 1].map(() => board.line(zero, zero, "long", lLong));
  const quad = board.polygon([zero], "quad", lQuad);
  const joins = [0, 1].map(() => board.segment(zero, zero, "join", lJoins));
  const centres = four.map(() => board.point(zero, "centre", 5.5, lDots));
  const cornerDots = NAMES.map(() => board.point(zero, "corner-dot", 5, lDots));
  const ALL_NAMES = NAMES.concat(O_NAMES);
  const labels = ALL_NAMES.map((n) => board.label(zero, n, "point-label", 0, 0, lLabels));

  const handles = {};
  for (const name of NAMES) {
    handles[name] = board.handle(name, state[name], {
      r: 17, step: 1, shift: 10, layer: lHandles, cls: "geom-handle",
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
    outward: "All four squares point out of ABCD.",
    inward: "All four squares point into ABCD.",
    crossed: "ABCD crosses itself, and the squares still all turn the same way.",
    flat: "ABCD is squashed: it encloses no area or touches itself.",
  };

  function describe(d) {
    let text;
    if (d.collapsed) {
      text = "O₁ and O₃ are one point, and so are O₂ and O₄: both segments " +
        "have length 0, so there is no angle between them.";
    } else {
      const f = (v) => v.toFixed(1);
      text = `O₁O₃ = ${f(d.len13)} and O₂O₄ = ${f(d.len24)}: ` +
        `equal, and their lines meet at ${Math.round(d.angle)}°.`;
    }
    text += " " + SHAPES[d.shape];
    if (d.cut) text += " Part of a square is off the board.";
    return text;
  }

  /*
   * Names sit a little way out from the middle of the corners. Points that
   * (nearly) coincide share one name tag, corners and centres alike (a square
   * on a side of no length has its centre on the corner), so no two names are
   * printed on top of each other.
   */
  function place(points, middle) {
    const v = Core.VIEW;
    const used = [];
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
      let dx = p.x - middle.x, dy = p.y - middle.y;
      const len = Math.hypot(dx, dy);
      if (len < 1e-6) { dx = 0; dy = -1; } else { dx /= len; dy /= len; }
      const text = group.map((k) => ALL_NAMES[k]).join(" ");
      const half = 5.5 * text.length + 1;
      const gap = i < 4 ? 25 : 21;
      const at = {
        x: Geom.clamp(p.x + dx * (gap + (half - 7) * Math.abs(dx)), v.x + half + 3, v.x + v.width - half - 3),
        y: Geom.clamp(p.y + dy * gap, v.y + 12, v.y + v.height - 12),
      };
      labels[i].show(true).set(at, text);
    });
  }

  function render() {
    const d = Core.compute(state);
    const corners = NAMES.map((n) => state[n]);
    const middle = {
      x: corners.reduce((a, p) => a + p.x, 0) / 4,
      y: corners.reduce((a, p) => a + p.y, 0) / 4,
    };

    d.squares.forEach((q, i) => {
      squares[i].set(q.corners);
      diagonals[i][0].set(q.corners[0], q.corners[2]);
      diagonals[i][1].set(q.corners[1], q.corners[3]);
      centres[i].set(d.centers[i]);
    });
    quad.set(corners);
    [[0, 2, d.len13], [1, 3, d.len24]].forEach(([a, b, len], i) => {
      const p = d.centers[a], q = d.centers[b];
      joins[i].set(p, q).show(len > 0);
      long[i].set(p, q).show(len > 0);
    });
    NAMES.forEach((n, i) => {
      cornerDots[i].set(state[n]);
      handles[n].set(state[n]);
    });
    place(corners.concat(d.centers), middle);

    say(describe(d), Core.result(state));

    // The position, in the applet's screen units, for the record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: state.A, B: state.B, C: state.C, D: state.D,
        moves: state.moves, explored: state.explored,
        centers: d.centers, len13: d.len13, len24: d.len24, angle: d.angle,
        collapsed: d.collapsed, shape: d.shape,
      });
    }
  }

  resetBtn.addEventListener("click", () => {
    const explored = state.explored;
    state = Core.start();
    state.explored = explored;
    render();
  });

  board.onTheme(render);
  render();
})();
