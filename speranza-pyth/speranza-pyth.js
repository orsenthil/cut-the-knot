"use strict";

/*
 * The page for Speranza's Pythagoras: drawing and input only. The geometry is
 * in speranza-pyth-core.js. One SVG board holds the triangle, the squares on
 * its sides, the square on the stretched side BB' with its cuts, and three
 * draggable corners; three boxes add names, a hint and colour. Nothing is won
 * or lost: exploring the picture finishes a play (#status gets "done").
 */

(function () {
  const Core = SperanzaPythCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const boxes = Core.OPTIONS.map((name) => document.getElementById(name + "Check"));

  let state = Core.start();
  let explored = false;

  const fillLayer = board.layer("fills");
  const lineLayer = board.layer("lines");
  const hintLayer = board.layer("hint");
  const dotLayer = board.layer("dots");
  const nameLayer = board.layer("names");
  const handleLayer = board.layer("handles");

  /* Every SVG object is made once; render() only moves and shows them. */
  const flatShape = Core.compute(state);
  const fills = Core.fills(flatShape).map((f) => board.polygon(f.points, f.kind, fillLayer));
  const triangle = board.polygon([state.A, state.B, state.C], "triangle", lineLayer);
  const solid = Core.solid(flatShape).map(([p, q]) => board.segment(p, q, "solid", lineLayer));
  const dashed = Core.dashed(flatShape).map(([p, q]) => board.segment(p, q, "cut", lineLayer));
  const dots = Core.dots(flatShape).map((p) => board.point(p, "dot", 2.6, dotLayer));

  const zero = { x: 0, y: 0 };
  const corners = [0, 1].map(() => board.rightAngle(zero, zero, zero, 14, "mark", hintLayer));
  const ticks = [0, 1, 2, 3].map(() => board.segment(zero, zero, "mark", hintLayer));

  const pointNames = ["A", "B", "C", "H", "B′"].map((text) =>
    board.label(zero, text, "point-label", 0, 0, nameLayer));
  const areaNames = Core.regions(flatShape).map((r) => {
    const label = board.label(r.at, r.name, "area-label", 0, 0, nameLayer);
    if (r.sub) {
      const sub = document.createElementNS(Geom.NS, "tspan");
      sub.setAttribute("class", "sub");
      sub.setAttribute("dy", "4");
      sub.textContent = r.sub;
      label.node.appendChild(sub);
    }
    return label;
  });

  /** A status line: "done" marks the illustration as explored, never a win. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* The applet's two equal-length ticks, across the middle of a segment. */
  function tickPair(first, p, q) {
    const len = Geom.distance(p, q) || 1;
    const u = { x: (q.x - p.x) / len, y: (q.y - p.y) / len };
    const mid = Geom.midpoint(p, q);
    [-3, 3].forEach((off, i) => {
      const at = { x: mid.x + u.x * off, y: mid.y + u.y * off };
      ticks[first + i].set({ x: at.x - u.y * 7, y: at.y + u.x * 7 }, { x: at.x + u.y * 7, y: at.y - u.x * 7 });
    });
  }

  /* A point's name goes on the side away from the middle of the triangle. */
  function place(label, p, centre) {
    const len = Geom.distance(p, centre) || 1;
    label.set({ x: p.x + ((p.x - centre.x) / len) * 19, y: p.y + ((p.y - centre.y) / len) * 19 });
  }

  function render() {
    const g = Core.compute(state);

    triangle.set([state.A, state.B, state.C]);
    const shapes = g ? Core.fills(g) : null;
    fills.forEach((f, i) => { f.show(!!g && state.color); if (g) f.set(shapes[i].points); });
    const lines = g ? Core.solid(g) : null;
    solid.forEach((l, i) => { l.show(!!g); if (g) l.set(lines[i][0], lines[i][1]); });
    const cuts = g ? Core.dashed(g) : null;
    dashed.forEach((l, i) => { l.show(!!g); if (g) l.set(cuts[i][0], cuts[i][1]); });
    const spots = g ? Core.dots(g) : null;
    dots.forEach((d, i) => { d.show(!!g); if (g) d.set(spots[i]); });

    const hint = !!g && state.hint;
    corners.concat(ticks).forEach((m) => m.show(hint));
    if (hint) {
      const size = Math.min(14, Geom.distance(g.H, g.A) / 2, Geom.distance(g.H, g.B) / 2);
      corners[0].set(g.H, g.B, g.A, size);
      corners[1].set(g.H, g.Bp, g.B, size);
      tickPair(0, g.A, g.H);
      tickPair(2, g.H, g.Bp);
    }

    const centre = {
      x: (state.A.x + state.B.x + state.C.x) / 3,
      y: (state.A.y + state.B.y + state.C.y) / 3,
    };
    const named = [state.A, state.B, state.C, g && g.H, g && g.Bp];
    /* Corners that coincide (a flat triangle) share one name. */
    const words = ["A", "B", "C", "H", "B\u2032"];
    for (let i = 0; i < 3; i++) {
      for (let j = i + 1; j < 3; j++) {
        if (words[i] && words[j] && Geom.distance(named[i], named[j]) < 1) {
          words[i] += ", " + words[j];
          words[j] = "";
        }
      }
    }
    pointNames.forEach((label, i) => {
      label.show(state.names && !!named[i] && !!words[i]);
      if (!named[i]) return;
      label.node.textContent = words[i];
      if (i !== 3) { place(label, named[i], centre); return; }
      /* H sits inside Qb among four lines: its name goes in the clear corner
         above the dashed line, away from C. */
      label.set({
        x: g.H.x + Math.sign(g.H.x - state.C.x) * 10,
        y: g.H.y + Math.sign(g.H.y - state.C.y) * 15,
      });
    });
    const regions = g ? Core.regions(g) : null;
    areaNames.forEach((label, i) => {
      if (!g) { label.show(false); return; }
      const r = regions[i];
      const room = Math.min(Math.abs(r.from.x - r.to.x), Math.abs(r.from.y - r.to.y));
      /* A square's name needs a tilted square's width; a small piece goes unnamed. */
      const side = r.sub ? Geom.distance(r.from, r.to) / Math.SQRT2 : room;
      label.show(state.names && side >= (r.sub ? 30 : 17));
      /* Qb's name moves off its middle, where H and the dashed line are. */
      const at = r.sub === "b" ? {
        x: state.C.x + (g.AC.x - state.C.x) * 0.7,
        y: state.C.y + (state.A.y - state.C.y) * 0.27,
      } : r.at;
      label.node.setAttribute("x", at.x);
      label.node.setAttribute("y", at.y);
    });

    handles.forEach((h) => h.set(state[h.name]));
    boxes.forEach((box, i) => { box.checked = state[Core.OPTIONS[i]]; });

    say((explored ? "Explored. " : "") + Core.describe(state), explored ? "done" : null);

    // The position, in the applet's pixels, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  /* C first, so that A and B lie on top and can be pulled off it again. */
  const WAYS = { C: "It moves anywhere", A: "It moves up and down", B: "It moves left and right" };
  const handles = ["C", "A", "B"].map((name) => board.handle(name, state[name], {
    r: 8, step: 2, shift: 10, layer: handleLayer,
    label: `Point ${name}. ${WAYS[name]}: drag it, or focus it and use the arrow keys`,
    describe: (p) => `Now at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (q) => {
      const next = Core.move(state, name, q);
      if (next) {
        if (next.A.y !== state.A.y || next.B.x !== state.B.x || next.C.x !== state.C.x || next.C.y !== state.C.y) explored = true;
        state = next;
      }
      render();
    },
  }));

  boxes.forEach((box, i) => box.addEventListener("change", () => {
    state = Core.option(state, Core.OPTIONS[i], box.checked);
    explored = true;
    render();
  }));
  resetBtn.addEventListener("click", () => {
    state = Core.start();
    explored = false;
    render();
  });

  board.onTheme(render);
  render();
})();
