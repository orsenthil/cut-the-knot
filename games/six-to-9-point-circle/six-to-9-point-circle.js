"use strict";

/*
 * The page for 6 to 9 Point Circle: drawing and input only. The geometry is in
 * six-to-9-point-circle-core.js. One SVG board shows the triangle, its
 * altitudes, the three circles (Oa), (Ob), (Oc) and the dashed nine-point
 * circle. The three corners are focusable Geom handles; two boxes show the
 * names and the hint lines. Nothing is won or lost: exploring the picture
 * finishes a play (the shared #status gets the "done" class).
 */

(function () {
  const Core = SixTo9PointCircleCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesCheck = document.getElementById("namesCheck");
  const hintCheck = document.getElementById("hintCheck");
  const newBtn = document.getElementById("newBtn");

  let state = Core.start();
  let explored = false;
  const ZERO = { x: 0, y: 0 };
  const three = (make) => [0, 1, 2].map(make);

  const circleLayer = board.layer("circles");
  const lineLayer = board.layer("lines");
  const hintLayer = board.layer("hint");
  const dotLayer = board.layer("dots");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  /* Every SVG object is made once; render() only calls .set() and .show(). */
  const circles = three(() => board.circle(ZERO, 0, "helper", circleLayer));
  const nineCircle = board.circle(ZERO, 0, "nine", circleLayer);
  const extensions = three(() => board.segment(ZERO, ZERO, "extension", lineLayer));
  const altitudes = three(() => board.segment(ZERO, ZERO, "altitude", lineLayer));
  const sides = three(() => board.segment(ZERO, ZERO, "side", lineLayer));
  const hintLines = [
    ...three(() => board.segment(ZERO, ZERO, "centres", hintLayer)),
    ...three(() => board.segment(ZERO, ZERO, "spoke", hintLayer)),
    ...three(() => board.segment(ZERO, ZERO, "medial", hintLayer)),
  ];
  const nineDots = Array.from({ length: 9 }, () => board.point(ZERO, "nine-dot", 4.5, dotLayer));
  const hDot = board.point(ZERO, "nine-dot h-dot", 4.5, dotLayer);
  const secondDots = three(() => board.point(ZERO, "second-dot", 3.5, dotLayer));
  const centreDots = three(() => board.point(ZERO, "centre-dot", 3.5, dotLayer));
  const nDot = board.point(ZERO, "n-dot", 4.5, dotLayer);

  /* A name with an optional small second letter, such as M with a. */
  function makeLabel(main, sub) {
    const l = board.label(ZERO, main, "point-label", 0, 0, labelLayer);
    if (sub) {
      Geom.el("tspan", { dy: "0.25em" }, "sub", l.node, sub);
    }
    return l;
  }
  const names = {};
  ["A", "B", "C", "H", "N"].forEach((n) => { names[n] = makeLabel(n); });
  ["Ma", "Mb", "Mc", "Ha", "Hb", "Hc", "Ah", "Bh", "Ch", "Oa", "Ob", "Oc"].forEach((n) => {
    names[n] = makeLabel(n[0], n[1]);
  });

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /*
   * Puts each name beside its point: first on the side facing away from
   * `from`, then turning round the point until it covers no earlier name or
   * dot and stays on the board.
   */
  function placeLabels(wanted, dots) {
    const taken = dots.map((p) => ({ x0: p.x - 5, y0: p.y - 5, x1: p.x + 5, y1: p.y + 5 }));
    const turns = [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, Math.PI];
    const overlap = (a, b) =>
      Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) *
      Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
    for (const w of wanted) {
      const base = Math.atan2(w.p.y - w.from.y, w.p.x - w.from.x);
      const wide = w.name.length > 1 ? 24 : 15, tall = 18;
      let best = null;
      for (const reach of [17, 29, 43]) {
        for (const turn of turns) {
          const a = base + turn;
          const cx = w.p.x + Math.cos(a) * reach, cy = w.p.y + Math.sin(a) * reach;
          const box = { x0: cx - wide / 2, y0: cy - tall / 2, x1: cx + wide / 2, y1: cy + tall / 2 };
          let cost = taken.reduce((sum, t) => sum + overlap(box, t), 0);
          if (box.x0 < 1 || box.y0 < 1 || box.x1 > Core.WIDTH - 1 || box.y1 > Core.HEIGHT - 1) cost += 1000;
          cost += (reach - 17) * 0.4 + Math.abs(turn);
          if (!best || cost < best.cost) best = { cost, box, cx, cy };
        }
      }
      taken.push(best.box);
      names[w.name].set({ x: best.cx, y: best.cy + 5 }, undefined, 0, 0);
      names[w.name].show(true);
    }
  }

  function render() {
    const f = Core.figure(state);
    const V = f.V;
    const full = !f.flat;
    const hint = full && state.hint;

    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3, k = (i + 2) % 3;
      sides[i].set(V[j], V[k]);
      circles[i].show(full);
      altitudes[i].show(full);
      extensions[i].show(false);
      centreDots[i].show(hint);
      secondDots[i].show(full);
      secondDots[i].node.classList.toggle("shown", hint);
      if (!full) continue;
      circles[i].set(f.circles[i].c, f.circles[i].r);
      /* The altitude, from end to end of A, Ha and H. */
      const trio = [V[i], f.F[i], f.H];
      let ends = [trio[0], trio[1]];
      for (const [p, q] of [[0, 2], [1, 2]]) {
        if (Geom.distance(trio[p], trio[q]) > Geom.distance(ends[0], ends[1])) ends = [trio[p], trio[q]];
      }
      altitudes[i].set(ends[0], ends[1]);
      /* A side lengthened to reach a foot that falls beyond it. */
      const foot = f.F[i];
      const beyond = (a, b) => Geom.dot({ x: a.x - foot.x, y: a.y - foot.y }, { x: b.x - a.x, y: b.y - a.y }) > 0;
      if (beyond(V[j], V[k])) { extensions[i].set(foot, V[j]); extensions[i].show(true); }
      else if (beyond(V[k], V[j])) { extensions[i].set(foot, V[k]); extensions[i].show(true); }
      centreDots[i].set(f.circles[i].c);
      secondDots[i].set(f.second[i], hint ? 5.5 : 3.5);
    }

    nineCircle.show(full);
    nDot.show(full);
    hDot.show(full);
    hintLines.forEach((l) => l.show(hint));
    const nine = full ? Core.ninePoints(f) : f.M.map((p, i) => ({ name: ["Ma", "Mb", "Mc"][i], p }));
    nineDots.forEach((dot, i) => {
      dot.show(i < nine.length);
      if (i < nine.length) dot.set(nine[i].p);
    });
    if (full) {
      nineCircle.set(f.N.c, f.N.r);
      nDot.set(f.N.c);
      hDot.set(f.H, hint ? 6 : 4.5);
      for (let i = 0; i < 3; i++) {
        const j = (i + 1) % 3;
        hintLines[i].set(f.circles[i].c, f.circles[j].c);
        hintLines[3 + i].set(f.H, f.M[i]);
        hintLines[6 + i].set(f.M[i], f.M[j]);
      }
    }

    Object.keys(names).forEach((n) => names[n].show(false));
    if (state.names) {
      const centre = { x: (V[0].x + V[1].x + V[2].x) / 3, y: (V[0].y + V[1].y + V[2].y) / 3 };
      /* In a flat triangle the names go above the line, not along it. */
      const away = (p) => (full ? centre : { x: p.x, y: p.y + 1 });
      const wanted = Core.NAMES.map((n, i) => ({ name: n, p: V[i], from: away(V[i]) }));
      const dots = V.concat(nine.map((n) => n.p));
      if (full) {
        dots.push(f.H, f.N.c, ...f.second);
        wanted.push({ name: "H", p: f.H, from: f.N.c }, { name: "N", p: f.N.c, from: f.H });
      }
      nine.forEach((n) => wanted.push({ name: n.name, p: n.p, from: full ? f.N.c : away(n.p) }));
      if (hint) {
        ["Oa", "Ob", "Oc"].forEach((n, i) => {
          wanted.push({ name: n, p: f.circles[i].c, from: f.N.c });
          dots.push(f.circles[i].c);
        });
      }
      /* A point far off the board gets no name. */
      placeLabels(wanted.filter((w) =>
        w.p.x >= 0 && w.p.x <= Core.WIDTH && w.p.y >= 0 && w.p.y <= Core.HEIGHT), dots);
    }

    Core.NAMES.forEach((n, i) => handles[i].set(state[n]));
    namesCheck.checked = state.names;
    hintCheck.checked = state.hint;

    say((explored ? "Explored. " : "") + Core.describe(state), explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  const handles = Core.NAMES.map((name) => board.handle(name, state[name], {
    r: 9, step: 4, shift: 20, layer: handleLayer, clamp: Core.clampPoint,
    label: `Corner ${name} of the triangle. Drag it, or focus it and use the arrow keys`,
    describe: (q) => `At ${Math.round(q.x)}, ${Math.round(q.y)}.`,
    onMove: (q) => {
      const next = Core.setVertex(state, name, q);
      if (!next) return;
      state = next;
      explored = true;
      render();
    },
  }));

  for (const [box, key] of [[namesCheck, "names"], [hintCheck, "hint"]]) {
    box.addEventListener("change", () => {
      state = Core.option(state, key, box.checked);
      explored = true;
      render();
    });
  }
  newBtn.addEventListener("click", () => {
    state = Core.start();
    explored = false;
    render();
  });

  board.onTheme(render);
  render();
})();
