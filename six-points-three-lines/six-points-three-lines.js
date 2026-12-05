"use strict";

/*
 * The page for Six Points, Three Lines: drawing and input only; the geometry
 * is in six-points-three-lines-core.js. The stage is a 500x418 SVG (the
 * applet's canvas) with the three lines, the three circles, the yellow
 * corners D, the meeting point P and the draggable points A0, A1, A2.
 *
 * A point drags along its line. A line is dragged anywhere to slide it, or by
 * an end (the hollow ring, or the last tenth of it) to turn it about the
 * other end. Everything is created once and moved with attributes, so
 * keyboard focus survives a redraw.
 */

(function () {
  const Core = SixPointsThreeLinesCore;
  const svg = document.getElementById("board");
  const board = Geom.board(svg);
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const lineUpBtn = document.getElementById("lineUpBtn");
  const resetBtn = document.getElementById("resetBtn");

  const SUB = ["₀", "₁", "₂"];
  const CENTRE = { x: Core.VIEW.width / 2, y: Core.VIEW.height / 2 + 10 }; // the applet's label centre
  const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  let state = Core.start();
  let drag = null; // a line being dragged: where it started
  let note = ""; // what the last button press did

  /* Layers, back to front. */
  const rings = board.layer("rings");
  const lineLayer = board.layer("lines");
  const grips = board.layer("grips");
  const dots = board.layer("dots");
  const ends = board.layer("ends");
  const names = board.layer("names");
  const top = board.layer("handles");

  const origin = { x: 0, y: 0 };
  const circles = [0, 1, 2].map(() => board.circle(origin, 1, "ring", rings));
  const flats = [0, 1, 2].map(() => board.line(origin, CENTRE, "ring", rings));
  const fourth = board.circle(origin, 1, "ring fourth", rings);
  const fourthFlat = board.line(origin, CENTRE, "ring fourth", rings);
  const lines = [0, 1, 2].map(() => board.line(origin, CENTRE, "side", lineLayer));
  const through = board.line(origin, CENTRE, "through", lineLayer);
  const grip = [0, 1, 2].map((i) => {
    const g = board.line(origin, CENTRE, "grab", grips);
    g.node.setAttribute("tabindex", "0");
    g.node.setAttribute("role", "button");
    g.node.setAttribute("aria-label",
      `Line a${i}. Drag it, or focus it and use the arrow keys to slide it.`);
    return g;
  });
  const corner = [0, 1, 2].map(() => board.point(origin, "corner", 5, dots));
  const meet = board.point(origin, "meet", 7, dots);

  const text = (cls) => board.label(origin, "", cls, 0, 0, names);
  const aName = [0, 1, 2].map(() => text("name"));
  const dName = [0, 1, 2].map(() => text("name"));
  const pName = text("name");

  /* The points first: they are the .geom-handle dots. */
  const points = [0, 1, 2].map((i) => board.handle(`A${i}`, state.A[i], {
    r: 8, step: 4, shift: 20, layer: top,
    label: `Point A${i} on line a${i}. Drag it, or focus it and use the arrow keys to move it along the line.`,
    onMove: (p) => {
      state = Core.withPoint(state, i, p);
      note = "";
      render();
    },
  }));

  const endHandles = [];
  for (let i = 0; i < 3; i++) {
    for (const end of [1, 2]) {
      const part = "end" + end;
      const shown = () => Core.endPosition(state.lines[i], end);
      const handle = board.handle(`a${i}-${end}`, shown(), {
        r: 10, step: 4, shift: 20, layer: ends, cls: "line-end",
        label: `End ${end} of line a${i}. Drag it, or focus it and use the arrow keys to turn the line about its other end.`,
        onMove: (q) => {
          const from = drag ? drag.from : shown();
          const base = drag ? drag.base : state;
          const next = Core.withLine(base, i, part, q.x - from.x, q.y - from.y);
          // A refused move leaves the line where it last was.
          if (next !== base || (q.x === from.x && q.y === from.y)) state = next;
          note = "";
          render();
        },
      });
      endHandles.push({ handle, i, end });
      handle.node.addEventListener("pointerdown", (e) => {
        drag = { from: board.toLocal(e.clientX, e.clientY), base: state };
      });
    }
  }

  /* Dragging a line by its body: which part was taken hold of decides. */
  grip.forEach((g, i) => {
    g.node.addEventListener("pointerdown", (e) => {
      const from = board.toLocal(e.clientX, e.clientY);
      const part = Core.grabZone(state.lines[i], from, 40) || "middle";
      drag = { from, base: state, i, part };
      g.node.setPointerCapture(e.pointerId);
      g.node.focus();
      e.preventDefault();
    });
    g.node.addEventListener("pointermove", (e) => {
      if (!drag || drag.i !== i) return;
      const q = board.toLocal(e.clientX, e.clientY);
      const next = Core.withLine(drag.base, i, drag.part, q.x - drag.from.x, q.y - drag.from.y);
      if (next !== drag.base) {
        state = next;
        note = "";
        render();
      }
      e.preventDefault();
    });
    g.node.addEventListener("keydown", (e) => {
      const d = ARROWS[e.key];
      if (!d) return;
      e.preventDefault();
      const s = e.shiftKey ? 20 : 4;
      const next = Core.withLine(state, i, "middle", d[0] * s, d[1] * s);
      note = next === state ? "The line cannot leave the picture." : "";
      state = next;
      render();
    });
  });
  const release = () => { drag = null; };
  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", release);

  /* An arrow on a point is a full step along its line, whatever its slope. */
  svg.addEventListener("keydown", (e) => {
    const i = points.findIndex((h) => h.node === e.target);
    const d = ARROWS[e.key];
    if (i < 0 || !d) return;
    e.preventDefault();
    e.stopPropagation();
    const s = e.shiftKey ? 20 : 4;
    const next = Core.stepPoint(state, i, d[0] * s, d[1] * s);
    note = next === state ? "That arrow points across the line: use the other pair." : "";
    state = next;
    render();
  }, true);

  function say(words, kind) {
    statusEl.textContent = words;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const list = (items) => items.length > 1
    ? items.slice(0, -1).join(", ") + " and " + items[items.length - 1] : items[0];

  const bunched = () => [[0, 1], [1, 2], [2, 0]]
    .some(([i, j]) => Core.dist(state.A[i], state.A[j]) < 12);

  /** What the picture shows, in words. */
  function describe(m) {
    const out = [];
    const gone = [0, 1, 2].filter((i) => m.parallel[i]);
    const unfixed = [0, 1, 2].filter((i) => !m.parallel[i] && !m.circles[i]);
    if (gone.length === 3) {
      out.push("All three lines are parallel, so there are no corners and no meeting point.");
    } else if (!m.P) {
      out.push("The points are too bunched up to fix a meeting point.");
    } else if (gone.length) {
      out.push(`Lines a${(gone[0] + 1) % 3} and a${(gone[0] + 2) % 3} are parallel, so corner D${SUB[gone[0]]} is gone and its circle has become a straight line. All three still meet at P.`);
    } else if (unfixed.length) {
      out.push(`A point sits on a corner, so ${unfixed.length > 1 ? unfixed.length + " circles are" : "one circle is"} not fixed. What is drawn still meets at P.`);
    } else if (m.concurrent) {
      out.push("The three lines pass through one point, and all three circles go through it.");
    } else {
      out.push("The three circles meet at one point, P (the green dot).");
    }
    if (m.P && !Core.inView(m.P)) out.push("P is outside the picture just now.");
    if (m.collinear) {
      if (!m.fourth) {
        out.push("The three blue points are in line, but the corners do not make a triangle, so there is no fourth circle.");
      } else if (m.miss !== null && m.miss < Core.MEETS) {
        out.push("The blue points are in line (dashed), and the fourth circle, through the three corners, goes through P too.");
      } else if (m.miss !== null && bunched()) {
        out.push(`Two blue points are almost on top of each other, which the applet counts as nearly in line: the fourth circle is drawn, but it misses P by about ${Math.max(2, Math.round(m.miss))} units.`);
      } else if (m.miss !== null) {
        out.push(`The blue points are only nearly in line: the fourth circle is already drawn, but it misses P by about ${Math.max(2, Math.round(m.miss))} units.`);
      } else {
        out.push("The blue points are in line, and the fourth circle is drawn through the corners.");
      }
    }
    const lost = [0, 1, 2].filter((i) => !Core.inView(state.A[i]));
    if (lost.length) {
      out.push(`${list(lost.map((i) => "A" + SUB[i]))} ${lost.length > 1 ? "are" : "is"} outside the picture: move ${lost.length > 1 ? "their lines" : "its line"} back, or press Reset.`);
    }
    if (note) out.push(note);
    return out.join(" ");
  }

  function placeName(label, at, words, on) {
    label.show(on && !!at);
    if (!on || !at) return;
    const dx = at.x - CENTRE.x, dy = at.y - CENTRE.y, d = Math.hypot(dx, dy) || 1;
    const x = Core.clamp(at.x + (dx / d) * 22, 16, Core.VIEW.width - 16);
    const y = Core.clamp(at.y + (dy / d) * 22, 16, Core.VIEW.height - 16);
    label.set({ x, y }, words, 0, 6);
  }

  /** A circle, or, when it is enormous, the straight line it has become. */
  function drawRing(round, flat, circle, pair) {
    const huge = !!circle && circle.r > Core.FLAT_RADIUS;
    round.show(!!circle && !huge);
    if (circle && !huge) round.set(circle, circle.r);
    const straight = huge ? pair : !circle ? pair && pair.flat : null;
    flat.show(!!straight);
    if (straight) flat.set(straight[0], straight[1]);
  }

  function render() {
    const m = Core.compute(state);
    const A = state.A;

    for (let i = 0; i < 3; i++) {
      const line = state.lines[i];
      lines[i].set(line.p1, line.p2);
      grip[i].set(line.p1, line.p2);
      const pair = [A[(i + 1) % 3], A[(i + 2) % 3]];
      pair.flat = m.flats[i];
      drawRing(circles[i], flats[i], m.circles[i], pair);
      const d = m.D[i];
      corner[i].show(!!d && Core.inView(d, -20));
      if (d && Core.inView(d, -20)) corner[i].set(d);
      points[i].set(A[i]);
      placeName(aName[i], A[i], "A" + SUB[i], state.showNames && Core.inView(A[i]));
      placeName(dName[i], d, "D" + SUB[i], state.showNames && !!d && Core.inView(d));
    }
    for (const e of endHandles) e.handle.set(Core.endPosition(state.lines[e.i], e.end));

    through.show(!!m.span && Core.dist(m.span[0], m.span[1]) > 1e-6);
    if (m.span && Core.dist(m.span[0], m.span[1]) > 1e-6) through.set(m.span[0], m.span[1]);
    const f = m.fourth;
    fourth.show(!!f && f.r <= Core.FLAT_RADIUS);
    if (f && f.r <= Core.FLAT_RADIUS) fourth.set(f, f.r);
    fourthFlat.show(!!f && f.r > Core.FLAT_RADIUS);
    if (f && f.r > Core.FLAT_RADIUS) fourthFlat.set(m.D[0], m.D[1]);

    const seen = !!m.P && Core.inView(m.P, -20);
    meet.show(seen);
    if (seen) meet.set(m.P);
    placeName(pName, m.P, "P", state.showNames && !!m.P && Core.inView(m.P));

    namesBox.checked = state.showNames;
    say(describe(m), state.explored ? "done" : null);

    // The position, in the applet's 500x418 units, for the record and tutor.
    if (window.Track) {
      window.Track.state({
        lines: state.lines, A, showNames: state.showNames,
        explored: state.explored, moves: state.moves,
        D: m.D, circles: m.circles, P: m.P,
        collinear: m.collinear, fourth: m.fourth, miss: m.miss,
      });
    }
  }

  namesBox.addEventListener("change", () => {
    state = Core.withNames(state, namesBox.checked);
    note = "";
    render();
  });
  lineUpBtn.addEventListener("click", () => {
    const up = Core.lineUp(state);
    if (up) {
      state = up.state;
      note = `A${SUB[up.moved]} slid along its line to join the other two.`;
    } else {
      note = "No point can slide into line from here without leaving the picture: move a point or a line first.";
    }
    render();
  });
  resetBtn.addEventListener("click", () => {
    const explored = state.explored;
    state = Core.start();
    if (explored) state = Core.touched(state, {});
    note = "";
    render();
  });

  // SVG colours are CSS classes; redraw anyway on a theme flip.
  board.onTheme(render);
  render();
})();
