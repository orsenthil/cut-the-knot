"use strict";

/*
 * The page for Spiral Similarity: drawing and input only, the geometry is in
 * spiral-similarity-core.js.
 *
 * The board shows your shapes, their images after each similarity in turn,
 * and a numbered ring at each centre. Below it, one dial sets the turn and
 * stretch of the chosen similarity (the applet drew one small dial per
 * similarity on the picture itself). Centres and corners are Geom handles;
 * a whole shape can be dragged, or focused and moved with the arrow keys.
 */

(function () {
  const Core = SpiralSimilarityCore;
  const R = 45;             // dial radius that means ratio 1, in dial units
  const FAR = 1e5;          // images further out than this are not drawn at all
  const $ = (id) => document.getElementById(id);
  const statusEl = $("status");
  const board = Geom.board($("board"));
  const dial = Geom.board($("dial"));
  const rnd = Math.random;

  let state = Core.start(rnd);

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function apply(next) {
    if (next) state = next;
    render();
  }

  /* Layers in paint order. */
  const originals = board.layer("originals");
  const lines = board.layer("lines");
  const images = board.layer("images");
  const vertexLayer = board.layer("vertices");
  const centreNames = board.layer("names");
  const centreLayer = board.layer("centres");

  /* ------------------------------------------------- shapes, dragged whole */

  const shapeNodes = [];
  let drag = null;

  function shapeNode(i) {
    if (shapeNodes[i]) return shapeNodes[i];
    const node = board.el("polygon", { tabindex: "0", role: "button" }, "shape", originals);
    node.addEventListener("pointerdown", (e) => {
      drag = { i, id: e.pointerId, from: board.toLocal(e.clientX, e.clientY), state };
      node.setPointerCapture(e.pointerId);
      node.focus();
      e.preventDefault();
    });
    node.addEventListener("pointermove", (e) => {
      if (!drag || drag.i !== i || drag.id !== e.pointerId) return;
      const p = board.toLocal(e.clientX, e.clientY);
      apply(Core.moveShape(drag.state, i, p.x - drag.from.x, p.y - drag.from.y));
    });
    const end = () => { drag = null; };
    node.addEventListener("pointerup", end);
    node.addEventListener("pointercancel", end);
    node.addEventListener("lostpointercapture", end);
    node.addEventListener("keydown", (e) => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!d) return;
      e.preventDefault();
      const step = e.shiftKey ? 20 : 5;
      apply(Core.moveShape(state, i, d[0] * step, d[1] * step));
    });
    shapeNodes[i] = node;
    return node;
  }

  /* ----------------------------------------------------- corners, centres */

  const onBoard = (q) => ({ x: Geom.clamp(q.x, 0, Core.W), y: Geom.clamp(q.y, 0, Core.H) });

  const vertexHandles = [];
  function vertexHandle(n) {
    if (vertexHandles[n]) return vertexHandles[n];
    const h = board.handle("corner", { x: 0, y: 0 }, {
      r: 5, step: 2, shift: 10, cls: "geom-handle vertex", layer: vertexLayer, clamp: onBoard,
      onMove: (p) => apply(Core.moveVertex(state, h.shape, h.vertex, p.x, p.y)),
    });
    vertexHandles[n] = h;
    return h;
  }

  const centres = [];
  function centreHandle(i) {
    if (centres[i]) return centres[i];
    const h = board.handle("centre " + (i + 1), { x: 0, y: 0 }, {
      r: 9, step: 2, shift: 10, cls: "geom-handle centre", layer: centreLayer, clamp: onBoard,
      label: "Centre of similarity " + (i + 1) + ". Drag it, or use the arrow keys.",
      onMove: (p) => apply(Core.moveCenter(Core.select(state, i), i, p.x, p.y)),
    });
    h.node.addEventListener("focus", () => { if (state.sel !== i) apply(Core.select(state, i)); });
    h.text = board.label({ x: 0, y: 0 }, String(i + 1), "centre-name", 11, -7, centreNames);
    centres[i] = h;
    return h;
  }
  centreHandle(0);

  /* ------------------------------------------------------------- the dial */

  const dialBack = dial.layer("back");
  for (let k = 1; k <= Core.MAX_RATIO; k++) {
    dial.circle({ x: 0, y: 0 }, k * R, k === 1 ? "ring" : "ring outer", dialBack);
    dial.label({ x: 0, y: -k * R }, "×" + k, "ring-name", 0, -3, dialBack);
  }
  dial.segment({ x: 0, y: 0 }, { x: R, y: 0 }, "zero", dialBack);
  const turnArc = dial.el("path", null, "turn-arc", dialBack);
  const hand = dial.segment({ x: 0, y: 0 }, { x: R, y: 0 }, "hand", dialBack);
  const dialName = dial.label({ x: -140, y: -125 }, "No. 1", "dial-name", 0, 0, dialBack);
  dial.point({ x: 0, y: 0 }, "hub", 3, dialBack);
  const knob = dial.handle("dial knob", { x: R, y: 0 }, {
    r: 13, step: 3, shift: 15, cls: "geom-handle",
    label: "Dial knob. Its direction sets the turn and its distance the stretch. Drag it, or use the arrow keys.",
    clamp: (q) => {
      const d = Math.hypot(q.x, q.y), max = Core.MAX_RATIO * R;
      return d > max ? { x: (q.x / d) * max, y: (q.y / d) * max } : q;
    },
    onMove: (p) => {
      const f = Core.fromKnob(p.x, p.y, R);
      apply(Core.setDial(state, state.sel, f.deg, f.k));
    },
  });

  /* ---------------------------------------------------------------- words */

  const turnWords = (t) => (t === 0 ? "no turn" : t === -180 ? "a half turn" :
    "a turn of " + Math.abs(t) + "° " + (t > 0 ? "clockwise" : "anticlockwise"));

  function ratioWords(k) {
    if (Math.abs(k - 1) < 1e-9) return "×1";
    let s = k !== 0 && (k < 0.01 || k >= 1e5) ? k.toExponential(1) : k.toFixed(2);
    if (s === "1.00") s = k.toFixed(4);
    if (s === "1.0000") s = k > 1 ? "just over 1" : "just under 1";
    return "×" + s;
  }

  function chainWords() {
    const n = state.sims.length;
    const f = Core.composite(state.sims);
    const lead = n === 2 ? "Both in a row" : "All " + n + " in a row";
    if (f.kind === "identity") return lead + ": everything ends up where it started.";
    if (f.kind === "slide") return lead + ": a slide (translation), with no turn and no change of size.";
    if (f.kind === "point") return lead + ": everything is squashed to a single point.";
    return lead + ": one spiral similarity, " + turnWords(f.turn) + " and stretch " + ratioWords(f.k) + ".";
  }

  function words() {
    const m = state.sims[state.sel];
    const parts = [];
    if (!state.shapes.length) parts.push("Add a shape to apply the transformations to.");
    parts.push("Similarity " + (state.sel + 1) + ": " + turnWords(Core.turnOf(m)) + " and stretch " + ratioWords(m.k) + "." +
      (m.k === 0 ? " A stretch of 0 squashes every shape onto one point." :
        Core.turnOf(m) === 0 && m.k === 1 ? " It leaves everything where it is." : ""));
    if (state.sims.length > 1) parts.push(chainWords());
    if (state.shapes.length) {
      const out = Core.outside(state), all = state.shapes.length * state.sims.length;
      if (out) parts.push(out + " of " + all + (all === 1 ? " image reaches" : " images reach") + " outside the picture.");
    }
    if (state.shapes.length >= Core.MAX_SHAPES) parts.push(Core.MAX_SHAPES + " shapes is the most the board holds.");
    return parts.join(" ");
  }

  /* -------------------------------------------------------------- drawing */

  const sane = (pts) => pts.every((p) => Math.abs(p[0]) < FAR && Math.abs(p[1]) < FAR);
  const pointsAttr = (pts) => pts.map((p) => p[0] + "," + p[1]).join(" ");

  function renderBoard() {
    const all = Core.stages(state);
    state.shapes.forEach((shape, i) => {
      const node = shapeNode(i);
      node.style.display = "";
      node.setAttribute("points", pointsAttr(shape.pts));
      node.setAttribute("class", "shape tone" + shape.tone);
      node.setAttribute("aria-label", "Shape " + (i + 1) + ", " + shape.pts.length +
        " corners. Drag it, or use the arrow keys, to move the whole shape.");
    });
    for (let i = state.shapes.length; i < shapeNodes.length; i++) shapeNodes[i].style.display = "none";

    board.clear(lines);
    board.clear(images);
    state.sims.forEach((m, i) => {
      if (state.lines) {
        let d = "";
        for (const stage of [all[i], all[i + 1]]) {
          for (const pts of stage) {
            for (const p of pts) {
              if (sane([p])) d += "M" + m.x + " " + m.y + "L" + p[0] + " " + p[1];
            }
          }
        }
        if (d) board.el("path", { d }, i === state.sel ? "ray chosen" : "ray", lines);
      }
      all[i + 1].forEach((pts, j) => {
        if (sane(pts)) board.el("polygon", { points: pointsAttr(pts) }, "image tone" + state.shapes[j].tone, images);
      });
    });

    let n = 0;
    state.shapes.forEach((shape, s) => {
      shape.pts.forEach((p, v) => {
        const h = vertexHandle(n++);
        h.shape = s;
        h.vertex = v;
        h.set({ x: p[0], y: p[1] }).show(true);
        h.node.setAttribute("class", "geom-handle vertex" + (state.drags ? "" : " faint"));
        h.node.setAttribute("aria-label", "Corner " + (v + 1) + " of shape " + (s + 1) + ". Drag it, or use the arrow keys.");
      });
    });
    for (; n < vertexHandles.length; n++) vertexHandles[n].show(false);

    state.sims.forEach((m, i) => {
      const h = centreHandle(i);
      h.set(m).show(true);
      h.node.setAttribute("class", "geom-handle centre" + (i === state.sel ? " chosen" : ""));
      h.text.set(m).show(true);
    });
    for (let i = state.sims.length; i < centres.length; i++) {
      centres[i].show(false);
      centres[i].text.show(false);
    }
  }

  function renderDial() {
    const m = state.sims[state.sel];
    const k = Core.knobOf(m, R);
    knob.set(k);
    hand.set({ x: 0, y: 0 }, k);
    dialName.set({ x: -140, y: -125 }, "No. " + (state.sel + 1));
    const t = (Core.turnOf(m) * Math.PI) / 180, r = R * 0.55;
    turnArc.setAttribute("d", Core.turnOf(m) === 0 ? "" :
      "M " + r + " 0 A " + r + " " + r + " 0 0 " + (t > 0 ? 1 : 0) + " " + r * Math.cos(t) + " " + r * Math.sin(t));
  }

  const pickEl = $("pick");
  const pickers = [];
  function renderPickers() {
    while (pickers.length < state.sims.length) {
      const i = pickers.length;
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = String(i + 1);
      b.addEventListener("click", () => apply(Core.select(state, i)));
      pickEl.appendChild(b);
      pickers.push(b);
    }
    pickers.forEach((b, i) => {
      b.hidden = i >= state.sims.length;
      if (b.hidden) return;
      const m = state.sims[i];
      b.setAttribute("aria-pressed", String(i === state.sel));
      b.setAttribute("aria-label", "Set similarity " + (i + 1) + ": " + turnWords(Core.turnOf(m)) + ", stretch " + ratioWords(m.k));
    });
  }

  function render() {
    renderBoard();
    renderDial();
    renderPickers();
    const m = state.sims[state.sel];
    $("sides").value = String(state.sides);
    $("count").value = String(state.sims.length);
    $("lines").checked = state.lines;
    $("drags").checked = state.drags;
    $("turn").value = String(Core.turnOf(m) === 180 ? -180 : Core.turnOf(m));
    $("ratio").value = String(m.k);
    $("turnOut").textContent = Core.turnOf(m) + "°";
    $("ratioOut").textContent = ratioWords(m.k);
    $("removeBtn").disabled = !state.shapes.length;
    $("addBtn").disabled = state.shapes.length >= Core.MAX_SHAPES;
    $("addBtn").textContent = "Add " + state.sides + "-gon";
    say(words());
    if (window.Track) window.Track.state(state);
  }

  /* ------------------------------------------------------------- controls */

  /* Acted on when the value is committed, not at each keystroke: typing "12"
     must not pass through "1" and throw similarities away. */
  function number(id, set) {
    const el = $(id);
    el.addEventListener("change", () => apply(el.value === "" ? null : set(el.value)));
  }
  number("sides", (v) => Core.setSides(state, v));
  number("count", (v) => Core.setCount(state, v, rnd));
  $("addBtn").addEventListener("click", () => apply(Core.addShape(state, rnd)));
  $("removeBtn").addEventListener("click", () => apply(Core.removeShape(state)));
  $("lines").addEventListener("change", (e) => apply(Core.setFlag(state, "lines", e.target.checked)));
  $("drags").addEventListener("change", (e) => apply(Core.setFlag(state, "drags", e.target.checked)));
  $("turn").addEventListener("input", (e) => apply(Core.setDial(state, state.sel, Number(e.target.value), state.sims[state.sel].k)));
  $("ratio").addEventListener("input", (e) => apply(Core.setDial(state, state.sel, state.sims[state.sel].deg, Number(e.target.value))));
  $("newBtn").addEventListener("click", () => apply(Core.start(rnd)));

  render();
})();
