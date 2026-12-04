"use strict";

/*
 * The page for Rotation: drawing and input only; the rules are in
 * rotation-core.js. An SVG picture holds the player's polygons, their images
 * after rotation 1, 2, ... N, the pink spokes, the numbered centres and the
 * corners; below it there is one round dial per rotation. A press takes hold
 * of whatever Core.pick says (centre, corner or whole shape, as in the
 * applet), and every focusable item also moves with the arrow keys.
 */

(function () {
  const Core = RotationCore;
  const byId = (id) => document.getElementById(id);
  const statusEl = byId("status");
  const dialsEl = byId("dials");
  const sidesSel = byId("sidesSel"), nSel = byId("nSel");
  const linesBox = byId("linesBox"), dragsBox = byId("dragsBox");
  const addBtn = byId("addBtn"), removeBtn = byId("removeBtn"), newBtn = byId("newBtn");
  const board = Geom.board("board");
  const svg = board.root;

  const originals = board.layer("originals");
  const spokes = board.layer("spokes");
  const images = board.layer("images");
  const centreLayer = board.layer("centres");
  const cornerLayer = board.layer("corners");

  const shapeNodes = [];   // { polygon, corners: [circle] } per shape
  const centreNodes = [];  // { circle, label } per rotation
  const dialNodes = [];    // { root, arm, knob, number, text } per rotation

  let state = Core.start({ seed: Math.floor(Math.random() * 4294967296) });

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const turnWords = (d) => (d === 0 ? "0°" : Math.abs(d) === 180 ? "180°" :
    Math.abs(d) + "° " + (d > 0 ? "clockwise" : "anticlockwise"));

  /** What the whole chain of rotations amounts to, in words. */
  function summary() {
    const c = Core.composition(state);
    const n = state.rotations.length;
    const who = n === 1 ? "Rotation 1 is" : "Together the " + n + " rotations make";
    let text;
    if (c.kind === "identity") {
      text = who + (n === 1 ? " no turn at all: nothing moves." : " no change: the last copy sits on your shape.");
    } else if (c.kind === "translation") {
      const x = Math.round(c.shift.x), y = Math.round(c.shift.y);
      text = who + " a pure slide: " + Math.abs(x) + " " + (x < 0 ? "left" : "right") +
        " and " + Math.abs(y) + " " + (y < 0 ? "up" : "down") + ".";
    } else {
      const p = c.centre;
      const off = p.x < 0 || p.y < 0 || p.x > Core.WIDTH || p.y > Core.HEIGHT;
      text = who + " one turn of " + turnWords(c.turn) + " about the point " +
        Math.round(p.x) + " across, " + Math.round(p.y) + " down" + (off ? " (outside the picture)." : ".");
    }
    return state.shapes.length ? text : text + " Press Add shape to see it act.";
  }

  function focusable(node, label, onKey) {
    node.setAttribute("tabindex", "0");
    node.setAttribute("role", "button");
    node.setAttribute("aria-label", label);
    node.addEventListener("keydown", (e) => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!d) return;
      e.preventDefault();
      const s = e.shiftKey ? 10 : 2;
      onKey(d[0] * s, d[1] * s);
    });
    return node;
  }

  const where = (p) => Math.round(p.x) + " across, " + Math.round(p.y) + " down";

  function makeShape(s) {
    const polygon = board.el("polygon", null, "original", originals);
    focusable(polygon, "", (dx, dy) => apply({ type: "shape", shape: s, dx, dy }, "Shape " + (s + 1) + " slid."));
    return { polygon, corners: [] };
  }

  function makeCorner(s, v) {
    const c = board.el("circle", { r: 7 }, "point corner", cornerLayer);
    return focusable(c, "", (dx, dy) => {
      const p = state.shapes[s].points[v];
      apply({ type: "vertex", shape: s, index: v, point: { x: p.x + dx, y: p.y + dy } },
        "Moved a corner of shape " + (s + 1) + ".");
    });
  }

  function makeCentre(i) {
    const circle = board.el("circle", { r: 9 }, "point centre", centreLayer);
    focusable(circle, "", (dx, dy) => {
      const p = state.rotations[i].centre;
      apply({ type: "centre", index: i, point: { x: p.x + dx, y: p.y + dy } }, "Moved centre " + (i + 1) + ".");
    });
    return { circle, label: board.el("text", null, "number", centreLayer, String(i + 1)) };
  }

  function makeDial(i) {
    const root = document.createElement("div");
    root.className = "dial";
    root.tabIndex = 0;
    root.setAttribute("role", "slider");
    root.setAttribute("aria-label", "Dial of rotation " + (i + 1));
    root.setAttribute("aria-valuemin", "-180");
    root.setAttribute("aria-valuemax", "180");
    const R = Core.DIAL_RADIUS;
    const face = Geom.el("svg", { viewBox: "-40 -40 80 80", "aria-hidden": "true" }, null, root);
    Geom.el("circle", { r: R }, "rim", face);
    Geom.el("line", { x1: 0, y1: 0, x2: R, y2: 0 }, "arm", face);
    const arm = Geom.el("line", { x1: 0, y1: 0 }, "arm", face);
    const knob = Geom.el("circle", { r: 6 }, "knob", face);
    const text = document.createElement("span");
    root.appendChild(text);
    dialsEl.appendChild(root);

    const turnTo = (value) => apply({ type: "angle", index: i, value }, "Dial " + (i + 1) + " turned.");
    root.addEventListener("keydown", (e) => {
      const now = Math.round(state.rotations[i].angle);
      const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 15, PageDown: -15 }[e.key];
      let value;
      if (step !== undefined) value = now + step * (e.shiftKey && Math.abs(step) === 1 ? 15 : 1);
      else if (e.key === "Home") value = 0;
      else if (e.key === "End") value = 180;
      else return;
      e.preventDefault();
      turnTo(value);
    });

    let dragging = false;
    const drag = (e) => {
      const r = face.getBoundingClientRect();
      apply({ type: "dial", index: i, point: {
        x: ((e.clientX - r.left) / r.width) * 80 - 40,
        y: ((e.clientY - r.top) / r.height) * 80 - 40,
      } }, "Dial " + (i + 1) + " turned.");
    };
    root.addEventListener("pointerdown", (e) => {
      if (e.button) return;
      e.preventDefault();
      dragging = true;
      root.focus();
      root.setPointerCapture(e.pointerId);
      drag(e);
    });
    root.addEventListener("pointermove", (e) => { if (dragging) drag(e); });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      root.addEventListener(type, () => { dragging = false; });
    }
    return { root, arm, knob, text };
  }

  /** Make `list` hold exactly `count` items, keeping the ones already there. */
  function fit(list, count, make, drop) {
    while (list.length > count) drop(list.pop());
    while (list.length < count) list.push(make(list.length));
  }

  const points = (pts) => pts.map((p) => p.x + "," + p.y).join(" ");
  const fill = (color) => "rgb(" + color.join(",") + ")";

  function draw() {
    const g = Core.compute(state);

    fit(shapeNodes, state.shapes.length, makeShape,
      (n) => { n.polygon.remove(); n.corners.forEach((c) => c.remove()); });
    state.shapes.forEach((shape, s) => {
      const node = shapeNodes[s];
      // A shape removed and another added in its place may have other sides.
      fit(node.corners, shape.points.length, (v) => makeCorner(s, v), (c) => c.remove());
      node.polygon.setAttribute("points", points(shape.points));
      node.polygon.style.fill = fill(shape.color);
      node.polygon.setAttribute("aria-label", "Shape " + (s + 1) + ", " + shape.points.length +
        " sides. Arrow keys slide it.");
      shape.points.forEach((p, v) => {
        const c = node.corners[v];
        c.setAttribute("cx", p.x);
        c.setAttribute("cy", p.y);
        c.classList.toggle("hidden", !state.showDrags);
        c.setAttribute("aria-label", "Corner " + (v + 1) + " of shape " + (s + 1) + " at " + where(p) +
          ". Arrow keys move it.");
      });
    });

    board.clear(spokes);
    board.clear(images);
    g.rotations.forEach((r, i) => {
      if (state.lines) {
        for (const pts of g.stages[i].concat(g.stages[i + 1])) {
          for (const p of pts) board.segment(r.centre, p, "spoke", spokes);
        }
      }
      g.stages[i + 1].forEach((pts, s) => {
        const copy = board.polygon(pts, "image", images);
        copy.node.style.fill = fill(state.shapes[s].color);
      });
    });

    fit(centreNodes, state.rotations.length, makeCentre, (n) => { n.circle.remove(); n.label.remove(); });
    fit(dialNodes, state.rotations.length, makeDial, (n) => n.root.remove());
    state.rotations.forEach((r, i) => {
      const c = centreNodes[i];
      c.circle.setAttribute("cx", r.centre.x);
      c.circle.setAttribute("cy", r.centre.y);
      c.circle.setAttribute("aria-label", "Centre of rotation " + (i + 1) + " at " + where(r.centre) +
        ". Arrow keys move it.");
      c.label.setAttribute("x", r.centre.x + 13);
      c.label.setAttribute("y", r.centre.y + 8);

      const d = dialNodes[i], tip = Core.dialPoint(r.angle), degrees = g.rotations[i].degrees;
      d.arm.setAttribute("x2", tip.x);
      d.arm.setAttribute("y2", tip.y);
      d.knob.setAttribute("cx", tip.x);
      d.knob.setAttribute("cy", tip.y);
      d.text.textContent = (i + 1) + ": " + degrees + "°";
      d.root.setAttribute("aria-valuenow", String(degrees));
      d.root.setAttribute("aria-valuetext", turnWords(degrees));
    });

    sidesSel.value = String(state.sides);
    nSel.value = String(state.rotations.length);
    linesBox.checked = state.lines;
    dragsBox.checked = state.showDrags;
    removeBtn.disabled = state.shapes.length === 0;
  }

  function render(note) {
    draw();
    say((note ? note + " " : "") + summary());
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(Core.snapshot(state));
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) return false;
    state = next;
    render(note);
    return true;
  }

  /* ------------------------------------------------- dragging on the picture */

  let held = null;

  svg.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    const p = board.toLocal(e.clientX, e.clientY);
    const scale = Core.WIDTH / Math.max(1, svg.getBoundingClientRect().width);
    const hit = Core.pick(state, p, e.pointerType === "mouse" ? 8 : 20 * scale);
    if (!hit) return;
    e.preventDefault();
    let node, at = null;
    if (hit.kind === "centre") {
      node = centreNodes[hit.index].circle;
      at = state.rotations[hit.index].centre;
    } else if (hit.kind === "vertex") {
      node = shapeNodes[hit.shape].corners[hit.index];
      at = state.shapes[hit.shape].points[hit.index];
    } else {
      node = shapeNodes[hit.shape].polygon;
      at = state.shapes[hit.shape].points[0];
    }
    // As in the applet, the thing held keeps its offset from the pointer.
    held = { hit, offset: { x: at.x - p.x, y: at.y - p.y } };
    node.focus({ preventScroll: true });
    svg.setPointerCapture(e.pointerId);
  });

  svg.addEventListener("pointermove", (e) => {
    if (!held) return;
    const p = board.toLocal(e.clientX, e.clientY);
    const to = { x: p.x + held.offset.x, y: p.y + held.offset.y };
    const h = held.hit;
    if (h.kind === "centre") {
      apply({ type: "centre", index: h.index, point: to }, "Moved centre " + (h.index + 1) + ".");
    } else if (h.kind === "vertex") {
      apply({ type: "vertex", shape: h.shape, index: h.index, point: to },
        "Moved a corner of shape " + (h.shape + 1) + ".");
    } else {
      const first = state.shapes[h.shape].points[0];
      apply({ type: "shape", shape: h.shape, dx: to.x - first.x, dy: to.y - first.y },
        "Shape " + (h.shape + 1) + " slid.");
    }
  });

  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    svg.addEventListener(type, () => { held = null; });
  }

  /* ---------------------------------------------------------------- controls */

  for (let k = Core.MIN_SIDES; k <= Core.MAX_SIDES; k++) sidesSel.add(new Option(String(k), String(k)));
  for (let n = Core.MIN_N; n <= Core.MAX_N; n++) nSel.add(new Option(String(n), String(n)));

  sidesSel.addEventListener("change", () => apply({ type: "sides", value: Number(sidesSel.value) },
    "The next shape will have " + sidesSel.value + " sides."));
  addBtn.addEventListener("click", () => apply({ type: "add" }, "Added a shape with " + state.sides + " sides."));
  removeBtn.addEventListener("click", () => {
    apply({ type: "remove" }, "Removed the last shape.");
    if (removeBtn.disabled) addBtn.focus();
  });
  nSel.addEventListener("change", () => apply({ type: "n", value: Number(nSel.value) },
    "Rotations: " + nSel.value + "."));
  linesBox.addEventListener("change", () => apply({ type: "toggle", name: "lines" },
    linesBox.checked ? "Lines from each centre are shown." : "Lines are hidden."));
  dragsBox.addEventListener("change", () => apply({ type: "toggle", name: "showDrags" },
    dragsBox.checked ? "Corner circles are shown." : "Corner circles are hidden."));
  newBtn.addEventListener("click", () => apply({ type: "reset" }, "Started again."));

  render();
})();
