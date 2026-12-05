"use strict";

/*
 * The page for Six Incircles: drawing and input only; the geometry is in
 * six-incircles-core.js. The stage is an SVG of the applet's canvas: the
 * equilateral triangle, the draggable point M, six coloured incircles and,
 * underneath, the applet's two bars made of their diameters. "Names" and
 * "Hint" are the applet's two boxes. Nothing is won or lost: moving M or
 * ticking a box marks the picture explored.
 */

(function () {
  const Core = SixIncirclesCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const hintBox = document.getElementById("hintBox");
  const resetBtn = document.getElementById("resetBtn");

  const { A, B, C } = Core;
  const G = { x: (A.x + B.x + C.x) / 3, y: (A.y + B.y + C.y) / 3 };
  const FEET = ["Ap", "Bp", "Cp"];
  const ENDS = ["Ab", "Ac", "Ba", "Bc", "Ca", "Cb"];

  let state = Core.start();
  let explored = false;

  const discs = board.layer("discs");
  const lines = board.layer("lines");
  const hints = board.layer("hints");
  const barsLayer = board.layer("bars");
  const dots = board.layer("dots");
  const names = board.layer("names");
  const top = board.layer("handles");

  /* Everything is made once and then moved, so M keeps keyboard focus. */
  const disc = [0, 1, 2, 3, 4, 5].map((i) => board.circle(G, 1, `disc c${i}`, discs));
  board.polygon([A, B, C], "triangle", lines);
  const spoke = [A, B, C].map((v) => board.segment(v, G, "spoke", lines));
  const drop = FEET.map(() => board.segment(G, G, "drop", lines));

  /* The hint: three lines through M parallel to the sides, and right angles. */
  const parallel = [0, 1, 2].map(() => board.segment(G, G, "parallel", hints));
  const endDot = ENDS.map(() => board.point(G, "end-dot", 4.5, hints));
  const square = [0, 1, 2, 3, 4, 5].map(() => board.rightAngle(G, A, B, 8, "square", hints));

  const piece = [0, 1, 2, 3, 4, 5].map((i) =>
    board.el("rect", { height: Core.BAR_H }, `bar c${i}`, barsLayer));

  const footDot = FEET.map(() => board.point(G, "foot-dot", 4, dots));
  [A, B, C].forEach((v) => board.point(v, "foot-dot", 4, dots));
  const mDot = board.point(state.m, "m-dot", 7, dots);

  /** A name centred on a spot, with an optional subscript. */
  function name(letter, sub, cls) {
    const node = board.el("text", { "text-anchor": "middle", dy: "0.35em" }, cls, names, letter);
    if (sub) {
      const tail = Geom.el("tspan", { dy: "0.3em" }, "sub", node, sub);
      tail.setAttribute("dx", "0.05em");
    }
    return {
      at(p) { node.setAttribute("x", p.x); node.setAttribute("y", p.y); },
      show(on) { node.style.display = on ? "" : "none"; },
    };
  }
  const cornerName = ["A", "B", "C"].map((t) => name(t, "", "name"));
  cornerName[0].at({ x: A.x - 17, y: A.y + 8 });
  cornerName[1].at({ x: B.x + 17, y: B.y + 8 });
  cornerName[2].at({ x: C.x, y: C.y - 14 });
  const mName = name("M", "", "name");
  const footName = ["A′", "B′", "C′"].map((t) => name(t, "", "name"));
  const endName = ENDS.map((k) => name(k[0], k[1], "name end-name"));

  /** A step of length `far` out of the triangle from the side opposite `v`. */
  function outward(p, v, far) {
    const o = { x: (3 * G.x - v.x) / 2, y: (3 * G.y - v.y) / 2 }; // that side's midpoint
    const dx = o.x - G.x, dy = o.y - G.y, n = Math.hypot(dx, dy);
    return { x: p.x + (dx / n) * far, y: p.y + (dy / n) * far };
  }

  /* Next to a corner a name steps further out, clear of the corner's own. */
  const nearCorner = (p) => [A, B, C].some((v) => Geom.distance(v, p) < 22);

  /** M's name goes in the widest gap between the lines and names around M. */
  function mSpot(m, ends) {
    if (!Core.inside(m)) return { x: m.x + 22, y: m.y - 14 };
    const corner = [A, B, C].find((v) => Geom.distance(v, m) < 22);
    if (corner) { // all the gaps are tiny here: step well into the triangle
      const a = Math.atan2(G.y - m.y, G.x - m.x) + Math.PI / 12;
      return { x: m.x + 46 * Math.cos(a), y: m.y + 46 * Math.sin(a) };
    }
    const turns = ends.filter((p) => Geom.distance(m, p) > 1)
      .map((p) => Math.atan2(p.y - m.y, p.x - m.x)).sort((a, b) => a - b);
    let best = -Math.PI / 4, widest = 0;
    turns.forEach((a, k) => {
      const next = k + 1 < turns.length ? turns[k + 1] : turns[0] + 2 * Math.PI;
      if (next - a > widest) { widest = next - a; best = (a + next) / 2; }
    });
    return { x: m.x + 23 * Math.cos(best), y: m.y + 23 * Math.sin(best) };
  }

  /** The status line; "done" tells the record the picture has been explored. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const m = state.m;
    const within = Core.inside(m);
    const feet = Core.feet(m);
    const ends = Core.parallels(m);
    const circles = Core.circles(m);
    const bars = Core.bars(m);

    circles.forEach((c, i) => {
      disc[i].set(c, c.r);
      disc[i].show(within && c.r >= Core.FLAT);
    });
    [A, B, C].forEach((v, k) => { spoke[k].set(v, m); spoke[k].show(within); });
    const footSpot = FEET.map((k, n) =>
      outward(feet[k], [A, B, C][n], nearCorner(feet[k]) ? 32 : 19));
    FEET.forEach((k, n) => {
      drop[n].set(m, feet[k]);
      drop[n].show(within);
      footDot[n].set(feet[k]);
      footDot[n].show(within);
      footName[n].at(footSpot[n]);
      footName[n].show(within && state.names);
    });

    const hinted = within && state.hint;
    [["Ab", "Ac"], ["Ba", "Bc"], ["Ca", "Cb"]].forEach(([u, v], n) => {
      parallel[n].set(ends[u], ends[v]);
      parallel[n].show(hinted);
    });
    const written = Core.hintNames(m);
    ENDS.forEach((k, n) => {
      endDot[n].set(ends[k]);
      endDot[n].show(hinted);
      // Ab is on side AB: the corner opposite it is the letter k does not use.
      const third = "ABC".replace(k[0], "").replace(k[1].toUpperCase(), "");
      endName[n].at(outward(ends[k], { A, B, C }[third], nearCorner(ends[k]) ? 35 : 20));
      endName[n].show(hinted && state.names && written.includes(k));
    });
    [["Ap", B], ["Ap", C], ["Bp", C], ["Bp", A], ["Cp", A], ["Cp", B]].forEach(([k, v], n) => {
      const f = feet[k];
      square[n].set(f, m, v, 8);
      square[n].show(hinted && Geom.distance(f, m) > 8 && Geom.distance(f, v) > 8);
    });

    [...bars.top.pieces, ...bars.bottom.pieces].forEach((q) => {
      const node = piece[q.i];
      node.setAttribute("x", q.x);
      node.setAttribute("y", q.y);
      node.setAttribute("width", Math.max(0, q.width));
      node.style.display = within && q.width >= 2 * Core.FLAT ? "" : "none";
    });

    mDot.set(m);
    handle.set(m);
    const crowd = footSpot.filter((p) => Geom.distance(p, m) < 30);
    mName.at(mSpot(m, [A, B, C, feet.Ap, feet.Bp, feet.Cp, ...crowd]));
    mName.show(state.names);
    cornerName.forEach((n) => n.show(state.names));
    namesBox.checked = state.names;
    hintBox.checked = state.hint;

    say(Core.describe(state), explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function act(next) {
    state = next;
    explored = true;
    render();
  }

  const handle = board.handle("M", state.m, {
    r: 18, step: 2, shift: 15, layer: top, cls: "geom-handle",
    clamp: Core.clampPoint,
    label: "Point M. Drag it, or focus it and use the arrow keys, with Shift for bigger steps",
    describe: (p) => `Now at ${Math.round(p.x)} across, ${Math.round(p.y)} down, ` +
      `${Core.inside(p) ? "inside" : "outside"} the triangle`,
    onMove: (p) => act(Core.move(state, p)),
  });

  namesBox.addEventListener("change", () => act(Core.option(state, "names", namesBox.checked)));
  hintBox.addEventListener("change", () => act(Core.option(state, "hint", hintBox.checked)));
  resetBtn.addEventListener("click", () => {
    state = Core.start();
    render();
  });

  board.onTheme(render);
  render();
})();
