"use strict";

/*
 * The page for Miquel's Point of a 4-line: drawing and input only. The geometry
 * is in spiral-sim-core.js. Four draggable points A, B, C, D; for each picture
 * on show (AB x CD, AC x BD or both) the lines run out to their crossing P or
 * Q, two circles meet again at O (the yellow dot) and grey rays run from O to
 * the four points. Nothing is won or lost: exploring finishes a play.
 */

(function () {
  const Core = SpiralSimCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesCheck = document.getElementById("namesCheck");
  const radios = Array.from(document.querySelectorAll('input[name="which"]'));
  const newBtn = document.getElementById("newBtn");
  const NAMES = Core.NAMES;
  /* Beyond these a far point or a huge circle is drawn as the straight line it looks like. */
  const FAR = 5000;
  const HUGE = 1e5;
  const CENTRE = { x: Core.WIDTH / 2, y: Core.HEIGHT / 2 };

  let state = Core.start(Math.random());
  let explored = false;

  const longLayer = board.layer("long");
  const rayLayer = board.layer("rays");
  const circleLayer = board.layer("circles");
  const segLayer = board.layer("segments");
  const handleLayer = board.layer("handles");
  const dotLayer = board.layer("dots");
  const labelLayer = board.layer("labels");

  const zero = { x: 0, y: 0 };
  /* One set of SVG objects for each of the two pictures, made once. */
  const views = ["abcd", "acbd"].map((id) => ({
    id,
    long: [0, 1, 2, 3].map(() => board.segment(zero, zero, "extension", longLayer)),
    rays: [0, 1, 2, 3].map(() => board.segment(zero, zero, "ray", rayLayer)),
    circles: [0, 1].map(() => board.circle(zero, 1, "round " + id, circleLayer)),
    flats: [0, 1].map(() => board.line(zero, zero, "round " + id, circleLayer)),
    segs: [0, 1].map(() => board.segment(zero, zero, "bar", segLayer)),
    cross: board.point(zero, "crossing", 5, dotLayer),
    centre: board.point(zero, "centre", 8, dotLayer),
  }));
  const labels = {};
  for (const n of NAMES.concat(["P", "Q", "O"])) {
    labels[n] = board.label(zero, n, "point-label", 0, 0, labelLayer);
  }

  const handles = {};

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /** p itself, or a point the same way off but near enough for SVG to draw to. */
  function near(p) {
    const d = Core.dist(p, CENTRE);
    return d <= FAR ? p : Geom.lerp(CENTRE, p, FAR / d);
  }

  function drawView(view, g) {
    const all = [...view.long, ...view.rays, ...view.circles, ...view.flats, ...view.segs, view.cross, view.centre];
    for (const s of all) s.show(false);
    if (!g) return;
    const [a, b, c, d] = g.ends;
    view.segs[0].set(a, b).show(true);
    view.segs[1].set(c, d).show(true);
    if (g.P) {
      g.ends.forEach((p, i) => view.long[i].set(near(g.P), p).show(true));
      view.cross.set(near(g.P)).show(true);
    }
    if (g.O) {
      g.ends.forEach((p, i) => view.rays[i].set(near(g.O), p).show(true));
      view.centre.set(near(g.O)).show(true);
    }
    g.circles.forEach((k, i) => {
      if (!k) return;
      const x = i === 0 ? a : b, y = i === 0 ? c : d;
      if (k.type === "line") view.flats[i].set(k.a, k.b).show(true);
      else if (k.r > HUGE) view.flats[i].set(x, y).show(true);
      else view.circles[i].set(k.c, k.r).show(true);
    });
  }

  /* Each name goes to whichever of eight spots around its point is clearest. */
  function placeLabels(list) {
    const points = NAMES.map((n) => ({ name: n, p: state[n] }));
    for (const g of list) {
      if (g.P) points.push({ name: g.cross, p: g.P });
    }
    const o = list.map((g) => g.O).find(Boolean);
    if (o) points.push({ name: "O", p: o });
    for (const n in labels) labels[n].show(false);
    if (!state.names) return;
    const placed = [];
    for (const item of points) {
      if (!Core.onBoard(item.p)) continue;
      let best = null, score = -Infinity;
      for (let k = 0; k < 8; k++) {
        const t = -Math.PI / 4 + (k * Math.PI) / 4;
        const q = { x: item.p.x + 27 * Math.cos(t), y: item.p.y + 27 * Math.sin(t) };
        let room = 60;
        for (const other of points) if (other !== item) room = Math.min(room, Core.dist(q, other.p));
        for (const other of placed) room = Math.min(room, Core.dist(q, other));
        const edge = Math.min(q.x, Core.WIDTH - q.x, q.y, Core.HEIGHT - q.y);
        if (edge < 14) room -= 100;
        // Prefer the side away from the middle of the picture.
        room += Core.dist(q, CENTRE) / 100;
        if (room > score) { score = room; best = q; }
      }
      placed.push(best);
      labels[item.name].set(best).show(true);
    }
  }

  function render() {
    const list = Core.diagrams(state);
    for (const view of views) drawView(view, list.find((g) => g.id === view.id));
    for (const n of NAMES) handles[n].set(state[n]);
    placeLabels(list);

    for (const r of radios) r.checked = r.value === state.which;
    namesCheck.checked = state.names;

    say((explored ? "Explored. " : "") + Core.describe(state), explored ? "done" : null);
    if (window.Track) window.Track.state(state);
  }

  function change(next) {
    state = next;
    explored = true;
    render();
  }

  for (const n of NAMES) {
    handles[n] = board.handle(n, state[n], {
      r: 12, step: 4, shift: 16, layer: handleLayer,
      clamp: (q) => Core.setPoint(state, n, q)[n],
      label: `Point ${n}. Drag it, or focus it and use the arrow keys`,
      describe: (q) => `at ${Math.round(q.x)}, ${Math.round(q.y)}`,
      onMove: (q) => change(Core.setPoint(state, n, q)),
    });
  }

  for (const r of radios) r.addEventListener("change", () => change(Core.option(state, "which", r.value)));
  namesCheck.addEventListener("change", () => change(Core.option(state, "names", namesCheck.checked)));
  newBtn.addEventListener("click", () => {
    state = Core.start(Math.random());
    explored = false;
    render();
  });

  board.onTheme(render);
  render();
})();
