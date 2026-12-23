"use strict";

/*
 * Poles and Polars — the drawing and input for pole-polar-core.js.
 *
 * The circle is drawn from its centre O and radius point A. Each pole pair is
 * drawn in its own cycling colour: a hollow draggable dot for a pole together
 * with its polar line, or a draggable line with a filled dot for its pole.
 * When a pole lies outside the circle the two tangent points are marked.
 * Every pressable thing is a real button or a focusable SVG handle, and all
 * geometry is recomputed from the core on every move.
 */

(function () {
  const Core = PolePolarCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const addPoleBtn = document.getElementById("addPole");
  const addPolarBtn = document.getElementById("addPolar");
  const removeBtn = document.getElementById("removeBtn");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start({});
  const drawn = new Map(); // item id -> SVG objects for that pair

  /* Layers, back to front: circle, polar lines, contacts and pole dots,
   * labels, then the handles that keep keyboard focus. */
  const guideLayer = board.layer("guide");
  const lineLayer = board.layer("lines");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const circleShape = board.circle(state.O, Core.R0, "circle", guideLayer);
  const labelO = board.label(state.O, "O", "point-label", -14, -11, labelLayer);
  const labelA = board.label(state.A, "A", "point-label", -14, -11, labelLayer);

  const handleOpts = {
    step: 2, shift: 10, r: 8, layer: handleLayer,
    clamp: (p) => Core.clamp(p),
  };

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function moveHandle(name, p) {
    const next = Core.move(state, name, p);
    if (!next) return;
    state = next;
    render();
  }

  const handles = {
    O: board.handle("O", state.O, Object.assign({}, handleOpts, {
      label: "Centre O. Drag the circle, or focus it and use the arrow keys (Shift for bigger steps).",
      onMove: (p) => moveHandle("O", p),
    })),
    A: board.handle("A", state.A, Object.assign({}, handleOpts, {
      label: "Point A on the circle. Drag it to change the radius, or focus it and use the arrow keys.",
      onMove: (p) => moveHandle("A", p),
    })),
  };

  function createPair(g) {
    const color = "pair-" + g.color;
    const seed = g.point || g.a || { x: Core.VIEW.width / 2, y: Core.VIEW.height / 2 };
    const item = {
      line: board.line(g.line ? g.line.a : seed, g.line ? g.line.b : seed,
        "polar-line " + color, lineLayer),
      poleDot: board.point(seed, "pole-dot " + color, 5, markLayer),
      contacts: [
        board.point(seed, "contact", 3.5, markLayer),
        board.point(seed, "contact", 3.5, markLayer),
      ],
      handles: [],
    };
    if (g.type === "pole") {
      item.handles.push(board.handle("P" + g.id, g.point, Object.assign({}, handleOpts, {
        cls: "geom-handle pair-handle " + color,
        label: "Pole " + g.id + ". Drag it, or focus it and use the arrow keys; its polar follows.",
        onMove: (p) => moveHandle("P" + g.id, p),
      })));
    } else {
      for (const end of ["a", "b"]) {
        item.handles.push(board.handle("L" + g.id + end, g[end], Object.assign({}, handleOpts, {
          cls: "geom-handle line-handle " + color,
          label: "End " + end + " of line " + g.id + ". Drag it, or focus it and use the arrow keys.",
          onMove: (p) => moveHandle("L" + g.id + end, p),
        })));
      }
    }
    drawn.set(g.id, item);
    return item;
  }

  function dropPair(id) {
    const item = drawn.get(id);
    if (!item) return;
    const focused = item.handles.some((h) => document.activeElement === h.node);
    for (const obj of [item.line, item.poleDot].concat(item.contacts, item.handles)) {
      if (obj && obj.node && obj.node.parentNode) obj.node.parentNode.removeChild(obj.node);
    }
    drawn.delete(id);
    if (focused) resetBtn.focus();
  }

  function render() {
    const c = Core.circle(state);
    const geometry = Core.geometry(state);
    const alive = new Set();

    circleShape.set(c.c, c.r);
    handles.O.set(state.O);
    handles.A.set(state.A);
    labelO.set(state.O);
    labelA.set(state.A);

    for (const g of geometry) {
      alive.add(g.id);
      const item = drawn.get(g.id) || createPair(g);
      if (g.line) {
        item.line.set(g.line.a, g.line.b);
        item.line.show(true);
      } else {
        item.line.show(false);
      }
      if (g.type === "pole") {
        item.handles[0].set(g.point);
        item.poleDot.show(false);
        for (let i = 0; i < item.contacts.length; i++) {
          if (i < g.contact.length) {
            item.contacts[i].set(g.contact[i]);
            item.contacts[i].show(true);
          } else {
            item.contacts[i].show(false);
          }
        }
      } else {
        item.handles[0].set(g.a);
        item.handles[1].set(g.b);
        item.poleDot.show(!!g.pole);
        if (g.pole) item.poleDot.set(g.pole);
        for (const dot of item.contacts) dot.show(false);
      }
    }
    for (const id of Array.from(drawn.keys())) if (!alive.has(id)) dropPair(id);

    // The status line is also how the player's record sees an explored picture.
    say(Core.describe(state), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        O: state.O, A: state.A, circle: { c: c.c, r: c.r },
        items: geometry.map((g) => ({
          id: g.id, type: g.type, color: g.color,
          point: g.point || null, a: g.a || null, b: g.b || null,
          pole: g.pole || null, line: g.line || null,
          contact: g.contact, relation: g.relation,
        })),
      });
    }
  }

  addPoleBtn.addEventListener("click", () => {
    state = Core.addPole(state);
    render();
  });
  addPolarBtn.addEventListener("click", () => {
    state = Core.addPolar(state);
    render();
  });
  removeBtn.addEventListener("click", () => {
    state = Core.removeLast(state);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    render();
  });

  // SVG colours are CSS classes; redraw anyway so a theme flip keeps every
  // recomputed line and dot in step with the card.
  board.onTheme(render);
  render();
})();
