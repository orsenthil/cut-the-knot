"use strict";

/*
 * The page for Steiner's Chain: drawing and input only; the geometry is in
 * steiner-chain-core.js. The stage is an SVG in the applet's own pixel
 * coordinates, holding circle A inside circle B, the chain between them and
 * five draggable points: P, the two centres and the two rim points. As in the
 * applet, a press inside a circle takes hold of the whole circle; from the
 * keyboard the circle itself can be focused and moved with the arrows.
 */

(function () {
  const Core = SteinerChainCore;
  const svg = document.getElementById("board");
  const board = Geom.board(svg);
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");

  const NUMBERED = 80; // longer chains are not numbered

  let state = Core.start();
  let held = null; // a whole circle being dragged

  /* Layers, back to front. */
  const back = board.layer("back");
  const links = board.layer("links");
  const rings = board.layer("rings");
  const names = board.layer("names");
  const top = board.layer("handles");

  const fillB = board.circle(state.c2, 1, "fill-b", back);
  const fillA = board.circle(state.c1, 1, "fill-a", back);
  const ringB = board.circle(state.c2, 1, "ring ring-b", rings);
  const ringA = board.circle(state.c1, 1, "ring ring-a", rings);
  const nameA = board.label(state.c1, "A", "name", 0, 0, names);
  const nameB = board.label(state.c2, "B", "name", 0, 0, names);
  const nameP = board.label(state.p, "P", "name name-p", 0, 0, names);

  /* The chain's circles and numbers are made as needed and then reused. */
  const pool = [];
  function link(i) {
    while (pool.length <= i) {
      pool.push({
        circle: board.circle({ x: 0, y: 0 }, 1, "link", links),
        number: board.label({ x: 0, y: 0 }, "", "number", 0, 0, links),
      });
    }
    return pool[i];
  }

  /* Handles. The order matters: the last made lies on top, so a press takes
     A's centre before B's, then A's rim, B's rim and P, as in the applet. */
  const HANDLES = {
    p: ["handle-p", "Point P, where the first circle starts"],
    b2: ["handle-rim", "Rim point of circle B, which sets its size"],
    b1: ["handle-rim", "Rim point of circle A, which sets its size"],
    c2: ["handle-centre", "Centre of circle B. The rim point stays, so the size changes"],
    c1: ["handle-centre", "Centre of circle A. The rim point stays, so the size changes"],
  };
  const handles = {};
  for (const key of Core.KEYS) {
    handles[key] = board.handle(key, state[key], {
      r: 7, step: 1, shift: 10, layer: top,
      cls: "geom-handle " + HANDLES[key][0],
      label: HANDLES[key][1] + ". Drag it, or use the arrow keys",
      describe: (p) => `At ${Math.round(p.x)} across, ${Math.round(p.y)} down.`,
      clamp: Core.clampPoint,
      onMove: (q) => {
        state = Core.withPoint(state, key, q);
        render();
      },
    });
  }

  /* Whole circles: keyboard on the circle itself. */
  const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  [[ringA, 1, "A"], [ringB, 2, "B"]].forEach(([ring, which, name]) => {
    ring.node.setAttribute("tabindex", "0");
    ring.node.setAttribute("role", "button");
    ring.node.setAttribute("aria-label",
      `The whole of circle ${name}. Drag inside it, or use the arrow keys to move it.`);
    ring.node.addEventListener("keydown", (e) => {
      const d = ARROWS[e.key];
      if (!d) return;
      e.preventDefault();
      const s = e.shiftKey ? 10 : 1;
      state = Core.withCircle(state, which, d[0] * s, d[1] * s);
      render();
    });
  });

  /* Whole circles: pointer, anywhere inside that is not a handle. */
  svg.addEventListener("pointerdown", (e) => {
    if (e.target.classList.contains("geom-handle") || held) return;
    const at = board.toLocal(e.clientX, e.clientY);
    const which = Core.circleAt(state, at);
    if (!which) return;
    held = { which, at, from: state, id: e.pointerId };
    if (svg.setPointerCapture) svg.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  svg.addEventListener("pointermove", (e) => {
    if (!held || e.pointerId !== held.id) return;
    const q = board.toLocal(e.clientX, e.clientY);
    state = Core.withCircle(held.from, held.which, q.x - held.at.x, q.y - held.at.y);
    render();
    e.preventDefault();
  });
  const letGo = () => { held = null; };
  svg.addEventListener("pointerup", letGo);
  svg.addEventListener("pointercancel", letGo);
  svg.addEventListener("lostpointercapture", letGo);

  function say(text, kind) {
    if (statusEl.textContent !== text) statusEl.textContent = text;
    statusEl.classList.toggle("done", kind === "done");
  }

  const V = Core.VIEW;
  const onBoard = (x, y) => ({
    x: Math.max(V.x + 10, Math.min(V.x + V.width - 10, x)),
    y: Math.max(V.y + 16, Math.min(V.y + V.height - 6, y)),
  });

  function render() {
    const d = Core.compute(state);
    const good = d.nested && d.inRing;

    fillB.set(d.b, d.b.r);
    fillA.set(d.a, d.a.r);
    fillB.show(d.nested);
    fillA.show(d.nested);
    ringA.set(d.a, d.a.r);
    ringB.set(d.b, d.b.r);

    d.circles.forEach((c, i) => {
      const item = link(i);
      item.circle.set(c, c.r);
      item.circle.show(true);
      const last = good && i === d.circles.length - 1;
      let cls = "link";
      if (!good) cls += " stray";
      else if (d.closed) cls += " closed";
      else if (last) cls += " open-end";
      if (good && i === 0) cls += " first";
      item.circle.node.setAttribute("class", cls);
      const numbered = good && d.circles.length <= NUMBERED && c.r >= 11;
      item.number.show(numbered);
      // The first number sits off the centre, where P and the last circle are not.
      if (numbered) item.number.set({ x: c.x, y: c.y }, String(i + 1), 0, i === 0 ? Math.min(c.r / 2, 14) : 0);
    });
    for (let i = d.circles.length; i < pool.length; i++) {
      pool[i].circle.show(false);
      pool[i].number.show(false);
    }

    nameA.set(onBoard(d.a.x, d.a.y - d.a.r + 20));
    nameB.set(onBoard(d.b.x - d.b.r * 0.74 - 11, d.b.y - d.b.r * 0.74 - 3));
    nameP.set(onBoard(state.p.x + 15, state.p.y - 11));

    for (const key of Core.KEYS) handles[key].set(state[key]);

    say(Core.describe(state), state.explored ? "done" : null);

    // The position, in the applet's pixels, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        c1: state.c1, b1: state.b1, c2: state.c2, b2: state.b2, p: state.p,
        moves: state.moves, explored: state.explored,
        radiusA: d.a.r, radiusB: d.b.r,
        nested: d.nested, inRing: d.inRing,
        circles: d.circles.length, end: d.end,
        closed: good && d.closed, gap: d.gap, perTurn: d.perTurn,
      });
    }
  }

  resetBtn.addEventListener("click", () => {
    const explored = state.explored;
    state = Object.assign(Core.start(), { explored });
    render();
  });

  board.onTheme(render);
  render();
})();
