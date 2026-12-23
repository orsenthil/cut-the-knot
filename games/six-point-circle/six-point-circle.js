"use strict";

/*
 * The page for Six Point Circle: drawing and input only. The geometry is in
 * six-point-circle-core.js. The board shows the triangle with its grey
 * altitude lines, the chosen quadrilateral in red, the circle and its blue
 * diameters, the nine points (the ones of the chosen quadrilateral filled in),
 * H, the centre N, and three Geom handles on the corners. Nothing is won or
 * lost: exploring the picture finishes a play (the "done" class on #status).
 */

(function () {
  const Core = SixPointCircleCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const viewInputs = Array.from(document.querySelectorAll('input[name="view"]'));
  const namesCheck = document.getElementById("namesCheck");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();
  let explored = false;

  const greyLayer = board.layer("grey");
  const quadLayer = board.layer("quad");
  const ringLayer = board.layer("ring");
  const dotLayer = board.layer("dots");
  const handleLayer = board.layer("handles");
  const labelLayer = board.layer("labels");

  /* Every shape is made once; render() only moves, restyles and hides. */
  const zero = { x: 0, y: 0 };
  const grey = Core.GREY.map(() => board.segment(zero, zero, "altitude", greyLayer));
  const outline = [0, 1, 2, 3].map(() => board.segment(zero, zero, "quad", quadLayer));
  const ring = board.el("path", null, "ring", ringLayer);
  const diameters = [0, 1, 2].map(() => board.segment(zero, zero, "diameter", ringLayer));
  const dots = {};
  for (const name of Core.NINE) dots[name] = board.point(zero, "nine", 5, dotLayer);
  dots.H = board.point(zero, "orthocentre", 5, dotLayer);
  dots.N = board.point(zero, "centre", 4, dotLayer);

  const clampPoint = (p) => ({
    x: Math.max(10, Math.min(Core.WIDTH - 10, Math.round(p.x))),
    y: Math.max(10, Math.min(Core.HEIGHT - 10, Math.round(p.y))),
  });

  const handles = ["A", "B", "C"].map((name, k) => board.handle(name, state.points[k], {
    r: 16, step: 5, shift: 25, layer: handleLayer, clamp: clampPoint,
    label: `Corner ${name}. Drag it, or focus it and use the arrow keys`,
    describe: (q) => `at ${q.x}, ${q.y}`,
    onMove: (q) => {
      state = Core.setVertex(state, k, q);
      explored = true;
      render();
    },
  }));
  const cornerDots = [0, 1, 2].map(() => board.point(zero, "corner", 5, handleLayer));

  /** Splits "M_A" style names into plain parts and subscripts. */
  const pieces = (text) => text.split(/([ABCHM]_[ABCH])/).filter(Boolean)
    .map((part) => /^[ABCHM]_[ABCH]$/.test(part) ? [part[0], part[2]] : [part, ""]);

  /** A status line: "done" marks the illustration as explored, never a win. */
  function say(text, kind) {
    statusEl.textContent = "";
    for (const [main, sub] of pieces(text)) {
      statusEl.appendChild(document.createTextNode(main));
      if (sub) {
        const el = document.createElement("sub");
        el.textContent = sub;
        statusEl.appendChild(el);
      }
    }
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function writeName(node, text) {
    let lowered = false;
    for (const [main, sub] of pieces(text)) {
      Geom.el("tspan", lowered ? { dy: -5 } : null, null, node, main);
      lowered = false;
      if (sub) {
        Geom.el("tspan", { dy: 5 }, "sub", node, sub);
        lowered = true;
      }
    }
  }

  /** Names of points at one place are written once, joined by "=". */
  function drawNames(con) {
    board.clear(labelLayer);
    const all = ["A", "B", "C"];
    if (state.names) all.push("H", ...Core.NINE, "N");
    const items = [];
    for (const name of all) {
      const p = con.points[name];
      if (!p || p.x < 0 || p.x > Core.WIDTH || p.y < 0 || p.y > Core.HEIGHT) continue;
      const same = items.find((i) => Geom.distance(i.at, p) < 1e-7);
      if (same) { same.names.push(name); continue; }
      const t = state.points;
      const centre = con.N || { x: (t[0].x + t[1].x + t[2].x) / 3, y: (t[0].y + t[1].y + t[2].y) / 3 };
      items.push({ at: p, names: [name], away: Geom.distance(centre, p) > 1e-6 ? centre : null });
    }
    const sizes = new Map();
    for (const item of items) {
      item.node = board.el("text", { "text-anchor": "middle" }, "point-label", labelLayer);
      writeName(item.node, item.names.join("="));
      const box = item.node.getBBox();
      sizes.set(item, { w: box.width || 14 * item.names.length, h: 20 });
    }
    const marks = Object.keys(con.points).map((n) => con.points[n]);
    const spots = Core.layoutLabels(items, (i) => sizes.get(i), marks);
    items.forEach((item, i) => {
      item.node.setAttribute("x", spots[i].x);
      item.node.setAttribute("y", spots[i].y + 6);
    });
  }

  function put(shape, p, q) {
    const clip = p && q ? Core.clipSegment(p, q) : null;
    if (clip) shape.set(clip[0], clip[1]);
    shape.show(Boolean(clip));
  }

  function render() {
    const con = Core.construct(state);
    const p = con.points;
    const view = Core.VIEWS[state.view];

    Core.GREY.forEach(([a, b], i) => put(grey[i], p[a], p[b]));

    const path = con.flat ? ["A", "B", "C"] : view.outline;
    outline.forEach((seg, i) => {
      if (i < path.length) put(seg, p[path[i]], p[path[(i + 1) % path.length]]);
      else seg.show(false);
    });

    if (con.flat) {
      ring.setAttribute("d", "");
    } else {
      const circle = Core.circlePoints(con.N, con.r);
      ring.setAttribute("d", "M " + circle.points.map((q) => `${q.x} ${q.y}`).join(" L ") +
        (circle.closed ? " Z" : ""));
    }
    diameters.forEach((seg, i) => {
      const d = view.diameters[i];
      if (!con.flat && d) put(seg, p[d[0]], p[d[1]]);
      else seg.show(false);
    });

    for (const name of [...Core.NINE, "H", "N"]) {
      const q = p[name];
      dots[name].show(Boolean(q));
      if (!q) continue;
      /* Keep the numbers sane for a point far off the board. */
      const at = { x: Geom.clamp(q.x, -100, 600), y: Geom.clamp(q.y, -100, 450) };
      const lit = view.on.includes(name);
      dots[name].set(at, name === "N" ? 4 : name === "H" ? 5 : lit ? 7 : 4.5);
      if (name !== "H" && name !== "N") dots[name].node.setAttribute("class", lit ? "nine on" : "nine");
    }
    /* Filled points go on top, so a shared place shows as filled. */
    for (const name of view.on) dotLayer.appendChild(dots[name].node);

    for (let k = 0; k < 3; k++) {
      handles[k].set(state.points[k]);
      cornerDots[k].set(state.points[k]);
    }
    drawNames(con);

    for (const input of viewInputs) input.checked = input.value === state.view;
    namesCheck.checked = state.names;

    say((explored ? "Explored. " : "") + Core.describe(state), explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function choose(key, value) {
    state = Core.option(state, key, value);
    explored = true;
    render();
  }

  for (const input of viewInputs) {
    input.addEventListener("change", () => choose("view", input.value));
  }
  namesCheck.addEventListener("change", () => choose("names", namesCheck.checked));
  resetBtn.addEventListener("click", () => {
    state = Core.start();
    explored = false;
    render();
  });

  board.onTheme(render);
  render();
})();
