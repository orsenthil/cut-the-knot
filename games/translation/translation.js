"use strict";

/*
 * Translation: drawing and input only. The rules are in translation-core.js.
 * One SVG (400 x 300) shows the shapes, their chain of translated copies and
 * the vectors. Corners and vector ends are keyboard-accessible handles; a
 * shape or a vector can also be dragged by its body with the pointer.
 */

(function () {
  const Core = TranslationCore;
  const statusEl = document.getElementById("status");
  const nInput = document.getElementById("nInput");
  const nDecBtn = document.getElementById("nDecBtn");
  const nIncBtn = document.getElementById("nIncBtn");
  const sidesInput = document.getElementById("sidesInput");
  const sidesDecBtn = document.getElementById("sidesDecBtn");
  const sidesIncBtn = document.getElementById("sidesIncBtn");
  const addBtn = document.getElementById("addBtn");
  const removeBtn = document.getElementById("removeBtn");
  const dragsBox = document.getElementById("dragsBox");
  const kindSel = document.getElementById("kindSel");

  const board = Geom.board(document.getElementById("board"));
  let state = Core.start(Math.random);

  const imageLayer = board.layer("images");
  const shapeLayer = board.layer("shapes");
  const linkLayer = board.layer("links");
  const vectorLayer = board.layer("vectors");
  const handleLayer = board.layer("handles");

  const shapeDrag = { active: null };
  const polyPool = [];   // polygons for every level of every shape
  const vecPool = [];    // one group per vector
  const handlePool = []; // corner handles
  const handleMap = [];  // handle index -> { s, v }
  const linkPool = [];

  const hsl = (hue, l) => "hsl(" + hue + " 65% " + l + "%)";

  function poly(pool, i, cls, layer) {
    if (!pool[i]) pool[i] = board.polygon([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }], cls, layer);
    return pool[i];
  }

  /* ---- vectors ---- */

  function makeVector(i) {
    const hit = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "vec-hit", vectorLayer);
    const body = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "vec-body", vectorLayer);
    const headNode = board.el("path", { d: "" }, "vec-head", vectorLayer);
    const head = { node: headNode, show: (on) => { headNode.style.display = on ? "" : "none"; } };
    const label = board.label({ x: 0, y: 0 }, "V" + (i + 1), "vec-label", 0, 0, vectorLayer);
    const v = { hit, body, head, label };
    let drag = null;
    hit.node.addEventListener("pointerdown", (e) => {
      const pt = board.toLocal(e.clientX, e.clientY);
      const orig = state.vectors[i];
      drag = { orig, from: pt, mode: Core.grabMode(orig, pt) };
      hit.node.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    hit.node.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const w = Core.dragVector(drag.orig, drag.mode, drag.from, board.toLocal(e.clientX, e.clientY));
      state = Core.replaceVector(state, i, w);
      render();
      e.preventDefault();
    });
    const end = () => { drag = null; };
    hit.node.addEventListener("pointerup", end);
    hit.node.addEventListener("pointercancel", end);
    hit.node.addEventListener("lostpointercapture", end);
    return v;
  }

  function arrowHead(p, q, kind) {
    const dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy);
    if (len < 1 || kind === 0) return { d: "", cls: "vec-head" };
    const ux = dx / len, uy = dy / len;
    const size = kind === 4 ? 10 : Math.max(6, Math.min(26, len * 0.22));
    const bx = q.x - ux * size, by = q.y - uy * size;
    const w = size * 0.45;
    const l = { x: bx - uy * w, y: by + ux * w }, r = { x: bx + uy * w, y: by - ux * w };
    if (kind === 2) {
      return { d: "M" + l.x + " " + l.y + " L" + q.x + " " + q.y + " L" + r.x + " " + r.y, cls: "vec-head open" };
    }
    return { d: "M" + l.x + " " + l.y + " L" + q.x + " " + q.y + " L" + r.x + " " + r.y + " Z", cls: "vec-head" };
  }

  const handlesVisible = () => state.showDrags;

  function vecHandle(i, end) {
    const key = "v" + i + end;
    if (!vecHandle.cache) vecHandle.cache = {};
    if (!vecHandle.cache[key]) {
      vecHandle.cache[key] = board.handle(key, { x: 0, y: 0 }, {
        r: 7,
        step: 3,
        shift: 12,
        cls: "geom-handle vec-handle" + (end === "p" ? " is-tail" : ""),
        layer: handleLayer,
        label: "Vector " + (i + 1) + (end === "p" ? " tail" : " head"),
        describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y) + ". Arrow keys move it.",
        clamp: (q) => Core.clampPoint(q),
        onMove: (p) => { state = Core.moveVectorEnd(state, i, end, p); render(); },
      });
    }
    return vecHandle.cache[key];
  }

  function cornerHandle(k) {
    if (!handlePool[k]) {
      handlePool[k] = board.handle("c" + k, { x: 0, y: 0 }, {
        r: 6,
        step: 3,
        shift: 12,
        cls: "geom-handle corner-handle",
        layer: handleLayer,
        label: "Corner",
        describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y) + ". Arrow keys move it.",
        clamp: (q) => Core.clampPoint(q),
        onMove: (p) => {
          const m = handleMap[k];
          if (!m) return;
          state = Core.moveVertex(state, m.s, m.v, p);
          render();
        },
      });
    }
    return handlePool[k];
  }

  /** A demo has no result: the status line only describes what is on screen. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const num = (x) => String(Math.round(x));
  function describe(vec) {
    const x = Math.round(vec.x), y = Math.round(vec.y);
    const h = x === 0 ? "" : (x > 0 ? "right " : "left ") + Math.abs(x);
    const v = y === 0 ? "" : (y > 0 ? "down " : "up ") + Math.abs(y);
    return h && v ? h + ", " + v : h || v || "no move";
  }

  function syncControls() {
    nInput.value = String(state.n);
    nDecBtn.disabled = state.n <= Core.MIN_VECTORS;
    nIncBtn.disabled = state.n >= Core.MAX_VECTORS;
    const sides = Number(sidesInput.value) || Core.DEFAULT_SIDES;
    sidesDecBtn.disabled = sides <= Core.MIN_SIDES;
    sidesIncBtn.disabled = sides >= Core.MAX_SIDES;
    removeBtn.disabled = state.shapes.length === 0;
    dragsBox.checked = state.showDrags;
    kindSel.value = String(state.kind);
  }

  function render() {
    const lv = Core.levels(state);

    // Polygons: images first (drawn under), then the originals.
    let used = 0;
    const nv = state.vectors.length;
    for (let k = nv; k >= 0; k--) {
      for (let s = 0; s < state.shapes.length; s++) {
        const shape = lv[k][s];
        const el = poly(polyPool, used, "tshape", k === 0 ? shapeLayer : imageLayer);
        el.set(shape.pts);
        el.node.setAttribute("class", k === 0 ? "tshape original" : "tshape image");
        el.node.style.fill = hsl(state.shapes[s].hue, k === 0 ? 58 : 66);
        el.node.style.stroke = hsl(state.shapes[s].hue, 38);
        el.node.style.fillOpacity = k === 0 ? "0.6" : "0.32";
        if (k === 0) el.node.dataset.shape = String(s);
        el.node.dataset.level = String(k);
        el.show(true);
        used++;
      }
    }
    for (let i = used; i < polyPool.length; i++) polyPool[i].show(false);

    // Dragging an original shape by its body: rewire each time by index.
    polyPool.forEach((el) => {
      if (el.node.dataset.level === "0" && !el.node._wired) {
        el.node._wired = true;
        el.node.addEventListener("pointerdown", (e) => {
          const s = Number(el.node.dataset.shape);
          shapeDrag.active = { s, from: board.toLocal(e.clientX, e.clientY), orig: state.shapes[s] };
          el.node.setPointerCapture(e.pointerId);
          e.preventDefault();
        });
        el.node.addEventListener("pointermove", (e) => {
          const d = shapeDrag.active;
          if (!d) return;
          const to = board.toLocal(e.clientX, e.clientY);
          state = Core.replaceShape(state, d.s, Core.slideShape(d.orig, to.x - d.from.x, to.y - d.from.y));
          render();
          e.preventDefault();
        });
        const end = () => { shapeDrag.active = null; };
        el.node.addEventListener("pointerup", end);
        el.node.addEventListener("pointercancel", end);
        el.node.addEventListener("lostpointercapture", end);
      }
    });

    // Dotted links from each shape's first corner to its first image: PP' = V.
    let li = 0;
    for (let k = 0; k < nv; k++) {
      for (let s = 0; s < state.shapes.length; s++) {
        if (!linkPool[li]) linkPool[li] = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "link", linkLayer);
        linkPool[li].set(lv[k][s].pts[0], lv[k + 1][s].pts[0]).show(true);
        li++;
      }
    }
    for (let i = li; i < linkPool.length; i++) linkPool[i].show(false);

    // Vectors.
    for (let i = 0; i < Core.MAX_VECTORS; i++) {
      if (!vecPool[i]) vecPool[i] = makeVector(i);
      const v = vecPool[i];
      const on = i < nv;
      v.hit.show(on); v.body.show(on); v.head.show(on); v.label.show(on);
      if (!on) continue;
      const vec = state.vectors[i];
      v.hit.set(vec.p, vec.q);
      v.body.set(vec.p, vec.q);
      v.body.node.setAttribute("class", "vec-body kind" + state.kind);
      const h = arrowHead(vec.p, vec.q, state.kind);
      v.head.node.setAttribute("d", h.d);
      v.head.node.setAttribute("class", h.cls);
      const mid = Geom.midpoint(vec.p, vec.q);
      v.label.set({ x: mid.x + 6, y: mid.y - 6 }, "V" + (i + 1), 0, 0);
    }

    // Handles.
    for (let i = 0; i < Core.MAX_VECTORS; i++) {
      const on = i < nv && handlesVisible();
      for (const end of ["p", "q"]) {
        if (!on && !(vecHandle.cache && vecHandle.cache["v" + i + end])) continue;
        const h = vecHandle(i, end);
        h.show(on);
        if (on) h.set(state.vectors[i][end]);
      }
    }
    let k = 0;
    handleMap.length = 0;
    for (let s = 0; s < state.shapes.length; s++) {
      for (let v = 0; v < state.shapes[s].pts.length; v++) {
        const h = cornerHandle(k);
        handleMap[k] = { s, v };
        h.show(handlesVisible());
        h.set(state.shapes[s].pts[v]);
        h.node.setAttribute("aria-label", "Shape " + (s + 1) + ", corner " + (v + 1) + ". x " + num(state.shapes[s].pts[v].x) + ", y " + num(state.shapes[s].pts[v].y) + ". Arrow keys move it.");
        k++;
      }
    }
    for (; k < handlePool.length; k++) { handleMap[k] = null; handlePool[k].show(false); }

    syncControls();
    describeState();
    if (window.Track) window.Track.state(state);
  }

  function describeState() {
    const n = state.vectors.length, shapes = state.shapes.length;
    const total = Core.totalVector(state);
    const parts = [];
    parts.push(shapes + (shapes === 1 ? " shape" : " shapes") + " and " + n + (n === 1 ? " vector" : " vectors") + ".");
    if (n >= 1) parts.push("V1 moves each point " + describe(Core.vectorOf(state.vectors[0])) + ".");
    if (n >= 2) {
      parts.push("Each copy is moved on from the one before, so the last copy is the shape moved " + describe(total) +
        ": the sum of all " + n + " vectors, in whatever order they come.");
    }
    if (shapes === 0) parts.push("There is no shape: press Add.");
    say(parts.join(" "));
  }

  function setN(v) {
    const parsed = Number(v);
    if (!Number.isFinite(parsed)) { syncControls(); return; }
    state = Core.setCount(state, parsed, Math.random);
    render();
  }
  nDecBtn.addEventListener("click", () => setN(state.n - 1));
  nIncBtn.addEventListener("click", () => setN(state.n + 1));
  nInput.addEventListener("change", () => setN(nInput.value));

  function setSides(v) {
    const parsed = Math.round(Number(v));
    sidesInput.value = String(Math.max(Core.MIN_SIDES, Math.min(Core.MAX_SIDES, Number.isFinite(parsed) ? parsed : Core.DEFAULT_SIDES)));
    syncControls();
  }
  sidesDecBtn.addEventListener("click", () => setSides(Number(sidesInput.value) - 1));
  sidesIncBtn.addEventListener("click", () => setSides(Number(sidesInput.value) + 1));
  sidesInput.addEventListener("change", () => setSides(sidesInput.value));

  addBtn.addEventListener("click", () => {
    state = Core.addNGon(state, Number(sidesInput.value), Math.random);
    render();
  });
  removeBtn.addEventListener("click", () => {
    const next = Core.removeLast(state);
    if (next) { state = next; render(); }
  });
  dragsBox.addEventListener("change", () => {
    state = Core.setShowDrags(state, dragsBox.checked);
    render();
  });
  kindSel.addEventListener("change", () => {
    state = Core.setKind(state, kindSel.value);
    render();
  });

  Core.KINDS.forEach((name, i) => {
    const o = document.createElement("option");
    o.value = String(i);
    o.textContent = name;
    kindSel.appendChild(o);
  });

  board.onTheme(render);
  render();
})();
