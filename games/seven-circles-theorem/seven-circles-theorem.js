"use strict";

/*
 * The page for the Seven Circles Theorem: drawing and input only; the geometry
 * is in seven-circles-theorem-core.js. The SVG board holds circle C, the six
 * circles and the three lines. The eight draggable points of the applet (O, B
 * and the six centres) are focusable handles. A picture has nothing to win; the
 * record counts it as finished when all six neighbouring circles touch.
 */

(function () {
  const Core = SevenCirclesTheoremCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");
  const O = { x: 0, y: 0 };

  let state = Core.start();
  /** What the last button did, said before the description of the picture. */
  let note = "";
  /** From the pointer to the point it grabbed, so that a drag does not jump. */
  let offset = O;

  /** The line under the picture; "done" is how the record sees a closed loop. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const layer = {};
  for (const name of ["circles", "lines", "marks", "labels", "handles", "numbers"]) layer[name] = board.layer(name);

  const main = board.circle(O, 1, "main", layer.circles);
  const rings = [0, 1, 2, 3, 4, 5].map(() => board.circle(O, 1, "ring", layer.circles));
  const extensions = [0, 1, 2].map(() => board.line(O, O, "extension", layer.lines));
  const chords = [0, 1, 2].map(() => board.segment(O, O, "chord", layer.lines));
  const ticks = [0, 1, 2, 3, 4, 5].map(() => board.segment(O, O, "tick", layer.marks));
  const contacts = [0, 1, 2, 3, 4, 5].map(() => board.point(O, "contact", 4, layer.marks));
  const ends = [0, 1, 2, 3, 4, 5].map(() => board.point(O, "end", 4.5, layer.marks));
  const cross = board.point(O, "cross", 4, layer.marks);
  const endNames = [0, 1, 2, 3, 4, 5].map((i) => board.label(O, "A" + (i + 1), "point-label", 0, 0, layer.labels));

  const handles = [];
  function addHandle(name, key, label) {
    const at = () => (key === "O" ? state.o : key === "B" ? state.b : state.c[key]);
    const handle = board.handle(name, at(), {
      r: 22,
      step: 1,
      shift: 10,
      layer: layer.handles,
      label,
      describe: (p) => "At " + Math.round(p.x) + " across, " + Math.round(p.y) +
        " down. Drag it, or press the arrow keys; Shift moves further.",
      clamp: (q) => Core.clampPoint({ x: q.x + offset.x, y: q.y + offset.y }),
      onMove: (p) => {
        note = "";
        apply({ type: "point", name: key, point: p });
      },
    });
    const text = board.label(O, name, "handle-name", 0, 0, layer.numbers);
    handles.push({ handle, text, at });
  }
  // The applet's order: where points overlap, the later one is picked up.
  addHandle("O", "O", "Point O, the centre of circle C");
  addHandle("B", "B", "Point B on circle C, which sets its size");
  for (let i = 0; i < 6; i++) addHandle(String(i + 1), i, "Centre of circle " + (i + 1));

  board.root.addEventListener("pointerdown", (e) => {
    const hit = handles.find((h) => h.handle.node === e.target);
    if (!hit) return;
    const p = board.toLocal(e.clientX, e.clientY);
    const at = hit.at();
    offset = { x: at.x - p.x, y: at.y - p.y };
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    board.root.addEventListener(type, () => { offset = O; });
  }

  function draw(g) {
    main.set(state.o, g.R);
    g.circles.forEach((k, i) => rings[i].set(k.center, k.radius));
    for (let i = 0; i < 3; i++) {
      const p = g.a[i], q = g.a[i + 3];
      const ok = !!p && !!q && Math.hypot(p.x - q.x, p.y - q.y) > 0.5;
      if (ok) {
        chords[i].set(p, q);
        extensions[i].set(p, q);
      }
      chords[i].show(ok);
      extensions[i].show(ok);
    }
    g.pairs.forEach((pair, i) => {
      if (pair.touch) {
        ticks[i].set(pair.mark[0], pair.mark[1]);
        contacts[i].set(pair.point);
      }
      ticks[i].show(pair.touch);
      contacts[i].show(pair.touch);
    });
    g.a.forEach((p, i) => {
      if (p) {
        ends[i].set(p);
        const len = Math.hypot(p.x - state.o.x, p.y - state.o.y) || 1;
        const named = (far) => ({ x: p.x + (far * (p.x - state.o.x)) / len, y: p.y + (far * (p.y - state.o.y)) / len });
        const plain = named(18);
        // Step further out where the name would sit under the handle B.
        endNames[i].set(Math.hypot(plain.x - state.b.x, plain.y - state.b.y) < 28 ? named(36) : plain);
      }
      ends[i].show(!!p);
      endNames[i].show(!!p);
    });
    // As in the applet, the dot is the middle of the three crossing points,
    // bigger once the loop is closed. Green only when the lines really meet.
    if (g.q) {
      cross.set(g.q, g.finished ? 7 : 4.5);
      cross.node.classList.toggle("meet", g.spread <= Core.MEET);
    }
    cross.show(!!g.q);
    for (const h of handles) {
      h.handle.set(h.at());
      h.text.set(h.at());
    }
  }

  function render() {
    const g = Core.geometry(state);
    draw(g);
    say((note ? note + " " : "") + Core.describe(state), g.finished ? "done" : null);
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function apply(m) {
    const next = Core.move(state, m);
    if (next) state = next;
    render();
  }

  document.getElementById("newBtn").addEventListener("click", () => {
    state = Core.start();
    note = "Six new circles.";
    render();
  });
  for (const [id, kind] of [["insideBtn", "inside"], ["outsideBtn", "outside"]]) {
    document.getElementById(id).addEventListener("click", () => {
      const next = Core.move(state, { type: "close", kind });
      note = next ? "Moved the circles so that each touches the next, " + kind + " C." : "These circles could not be closed up.";
      if (next) state = next;
      render();
    });
  }
  document.getElementById("swapBtn").addEventListener("click", () => {
    const answer = Core.swap(state);
    if (answer.state) {
      state = answer.state;
      note = "Moved circle 6 to another circle that touches circles 5 and 1.";
    } else {
      note = answer.error;
    }
    render();
  });

  board.onTheme(render);
  render();
})();
