"use strict";

/*
 * The page for Hinged Squares: drawing and input only; the geometry is in
 * sq-from-sq-core.js. The board shows the two squares OABC and OPQR, their
 * diagonals (dashed), the joins AP and CR, and the quadrilateral KMLN. O, A
 * and P are draggable, focusable handles. Letters are placed afresh after
 * every move so that they keep clear of the points, and points that coincide
 * share one label. Nothing is won or lost: exploring finishes a play.
 */

(function () {
  const Core = SqFromSqCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("newBtn");

  let state = Core.start();

  const squareLayer = board.layer("squares");
  const innerLayer = board.layer("inner");
  const lineLayer = board.layer("lines");
  const dotLayer = board.layer("dots");
  const handleLayer = board.layer("handles");
  const labelLayer = board.layer("labels");

  const zero = [state.O, state.O, state.O, state.O];
  const first = board.polygon(zero, "square first", squareLayer);
  const second = board.polygon(zero, "square second", squareLayer);
  const inner = board.polygon(zero, "inner", innerLayer);

  const SEGMENTS = [
    ["A", "C", "diagonal"], ["O", "B", "diagonal"], ["P", "R", "diagonal"], ["O", "Q", "diagonal"],
    ["C", "R", "join"], ["A", "P", "join"],
  ];
  const segments = SEGMENTS.map(([, , cls]) => board.segment(state.O, state.O, cls, lineLayer));

  const DOTS = ["B", "C", "Q", "R", "M", "N", "K", "L"];
  const dots = {};
  for (const name of DOTS) {
    dots[name] = board.point(state.O, "KLMN".indexOf(name) >= 0 ? "dot mark" : "dot", 4, dotLayer);
  }

  const ALL = ["O", "A", "P", "B", "C", "Q", "R", "M", "N", "K", "L"];
  const labels = ALL.map(() => board.label(state.O, "", "point-label", 0, 0, labelLayer));

  const handles = {};
  for (const name of Core.FREE) {
    handles[name] = board.handle(name, state[name], {
      r: 8, step: 2, shift: 10, layer: handleLayer,
      clamp: (q) => Core.nearest(state, name, q),
      label: `Point ${name}. Drag it, or focus it and use the arrow keys.`,
      describe: (q) => `At ${q.x}, ${q.y}`,
      onMove: (q) => {
        state = Core.move(state, { type: "drag", name, x: q.x, y: q.y });
        render();
      },
    });
  }

  /* Points closer than this share one label. */
  const MERGE = 7;

  function placeLabels(f) {
    const groups = [];
    for (const name of ALL) {
      const g = groups.find((x) => Geom.distance(x.at, f[name]) < MERGE);
      if (g) g.names.push(name);
      else groups.push({ at: f[name], names: [name] });
    }
    const centre = {
      x: ALL.reduce((s, n) => s + f[n].x, 0) / ALL.length,
      y: ALL.reduce((s, n) => s + f[n].y, 0) / ALL.length,
    };
    const v = Core.VIEW;
    const taken = [];
    labels.forEach((l) => l.show(false));
    groups.forEach((g, i) => {
      const text = g.names.join(" ");
      const wide = text.length * 6 + 2;
      const out = Math.atan2(g.at.y - centre.y, g.at.x - centre.x);
      let best = null;
      for (const radius of [19, 30]) {
        for (let k = 0; k < 16; k++) {
          const a = out + (k * Math.PI) / 8;
          const c = {
            x: g.at.x + Math.cos(a) * (radius + (wide - 8) * Math.abs(Math.cos(a))),
            y: g.at.y + Math.sin(a) * radius,
          };
          if (c.x - wide < v.x || c.x + wide > v.x + v.width ||
              c.y - 11 < v.y || c.y + 11 > v.y + v.height) continue;
          let room = 40;
          for (const h of groups) {
            if (h !== g) room = Math.min(room, Math.hypot(Math.max(0, Math.abs(h.at.x - c.x) - wide), h.at.y - c.y) - 4);
          }
          for (const t of taken) {
            room = Math.min(room, Math.max(Math.abs(t.x - c.x) - t.wide - wide + 8, Math.abs(t.y - c.y) - 14));
          }
          const score = Math.min(room, 14) * 4 + Math.cos(a - out) * 5 - radius * 0.4;
          if (!best || score > best.score) best = { x: c.x, y: c.y, wide, score };
        }
      }
      const at = best || { x: g.at.x, y: g.at.y, wide };
      taken.push(at);
      labels[i].set({ x: at.x, y: at.y }, text, 0, 0).show(true);
    });
  }

  /** A status line: "done" marks the illustration as explored, never a win. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const f = Core.figure(state);
    first.set([f.O, f.A, f.B, f.C]);
    second.set([f.O, f.P, f.Q, f.R]);
    inner.set([f.K, f.M, f.L, f.N]);
    SEGMENTS.forEach(([a, b], i) => segments[i].set(f[a], f[b]));
    for (const name of DOTS) dots[name].set(f[name]);
    for (const name of Core.FREE) handles[name].set(state[name]);
    placeLabels(f);
    const done = Core.result(state) === "done";
    say(Core.describe(state), done ? "done" : null);

    // The position, in the applet's pixels, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  resetBtn.addEventListener("click", () => {
    state = Core.move(state, { type: "reset" });
    render();
  });

  board.onTheme(render);
  render();
})();
