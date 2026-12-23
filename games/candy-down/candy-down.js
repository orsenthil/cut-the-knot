"use strict";

/*
 * Candy Down — the page: drawing and input only; the rules are in
 * candy-down-core.js.
 *
 * Students sit on a ring, as evenly spaced as the applet spaced them. Each
 * disc is a Geom handle pinned to its place on the ring: clicking its right
 * side adds one candy and its left side takes one away, and the arrow keys
 * do the same (right/up adds, left/down takes). The pinning clamp means the
 * discs themselves never drag; capture-phase listeners on the board read the
 * side of the disc that was pressed, or the arrow that was pressed, before
 * the handle's own dragging behaviour can act.
 *
 * "One Step" sends a travelling pile from each student to the student who
 * receives it, along the straight line between their places, and lands the
 * new circle when the piles arrive. Controls are disabled while the piles
 * travel, as the applet disabled its panel. Random numbers starts ticked so
 * the page opens on a circle to step rather than on all zeros.
 *
 * The status line reports the moment the circle becomes all equal, or when
 * a circle repeats one seen since the last reset or edit (a loop that will
 * never settle), and Track.state is saved on every render.
 */

(function () {
  const Core = CandyDownCore;
  const board = Geom.board(document.getElementById("board"));
  const stageEl = document.getElementById("stage");
  const statusEl = document.getElementById("status");
  const stepLine = document.getElementById("stepLine");
  const nInput = document.getElementById("nInput");
  const randomInput = document.getElementById("randomInput");
  const symmetricInput = document.getElementById("symmetricInput");
  const stepBtn = document.getElementById("stepBtn");
  const resetBtn = document.getElementById("resetBtn");
  const undoBtn = document.getElementById("undoBtn");

  const CENTER = { x: 200, y: 200 };
  const RING = 150;

  /* Layers in paint order: the ring, the travelling piles, the discs, words. */
  const guides = board.layer("guides");
  const moversLayer = board.layer("movers");
  const handlesLayer = board.layer("handles");
  const labelsLayer = board.layer("labels");
  const ring = board.circle(CENTER, RING, "ring", guides);

  let state = Core.start({ random: true });
  let shown = state.values.slice(); // what the discs currently display
  let undoStack = [];
  let seen = new Map(); // circle -> step number, since the last reset or edit
  let dots = []; // { center, handle, label } per student
  let discR = 30;
  let animating = false;

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const keyOf = (values) => values.join(",");

  function centerAt(i, n) {
    const a = Math.PI / n + (2 * Math.PI * i) / n;
    return { x: CENTER.x + RING * Math.cos(a), y: CENTER.y + RING * Math.sin(a) };
  }

  /* (Re)build the discs for a circle of n students. Existing discs are
     reused across steps and edits, so keyboard focus survives a redraw. */
  function buildDots(n) {
    discR = Math.max(15, Math.min(34, (Math.PI * RING) / n - 3));
    board.clear(handlesLayer);
    board.clear(labelsLayer);
    board.clear(moversLayer);
    dots = [];
    for (let i = 0; i < n; i++) {
      const center = centerAt(i, n);
      const handle = board.handle(String(i + 1), center, {
        r: discR,
        step: 9,
        shift: 9,
        cls: "candy-dot",
        layer: handlesLayer,
        label: `Student ${i + 1}. Right side or right arrow adds one candy, left side or left arrow takes one away.`,
        clamp: () => ({ x: center.x, y: center.y }),
      });
      const label = board.label(center, "", "candy-value", 0, 0, labelsLayer);
      if (discR >= 24) {
        board.label({ x: center.x - discR * 0.66, y: center.y }, "\u2212", "sign", 0, 0, labelsLayer);
        board.label({ x: center.x + discR * 0.66, y: center.y }, "+", "sign", 0, 0, labelsLayer);
      }
      dots.push({ center, handle, label });
    }
  }

  function fontFor(value) {
    const len = String(value).length;
    const scale = len <= 1 ? 0.72 : len === 2 ? 0.58 : 0.44;
    return Math.max(9, Math.round(discR * scale)) + "px";
  }

  function render() {
    ring.set(CENTER, RING);
    dots.forEach((d, i) => {
      d.handle.set(d.center);
      d.label.set(d.center, String(shown[i]));
      d.label.node.style.fontSize = fontFor(shown[i]);
      d.handle.node.classList.toggle("is-zero", shown[i] === 0);
      d.handle.node.setAttribute("aria-label",
        `Student ${i + 1} has ${shown[i]} candies. Right side or right arrow adds 1, left side or left arrow takes 1 away.`);
    });
    stepLine.textContent = `Step ${state.steps}`;
    undoBtn.disabled = animating || undoStack.length === 0;
    if (window.Track) window.Track.state({
      values: state.values.slice(),
      symmetric: state.symmetric,
      steps: state.steps,
    });
  }

  /** Says so when the circle is all equal, or has repeated into a loop. */
  function judge(finished) {
    if (Core.allEqual(state.values)) {
      const v = state.values[0];
      say(state.steps
        ? `All equal after ${state.steps} step${state.steps === 1 ? "" : "s"}: everyone has ${v} candies.`
        : `All equal: everyone has ${v} candies.`,
        state.steps || finished ? "done" : undefined);
      return;
    }
    const key = keyOf(state.values);
    if (seen.has(key) && seen.get(key) !== state.steps) {
      const back = state.steps - seen.get(key);
      say(`This circle came up ${back} step${back === 1 ? "" : "s"} ago: it is in a loop and will never all match.`, "done");
      return;
    }
    say("");
  }

  function pushUndo() {
    undoStack.push({ values: state.values.slice(), steps: state.steps, seen: new Map(seen) });
  }

  function freshSeen() {
    state.steps = 0;
    seen = new Map([[keyOf(state.values), 0]]);
  }

  function edit(i, delta) {
    if (animating) return;
    const next = Core.edit(state.values, i, delta);
    if (!next) return;
    pushUndo();
    state.values = next;
    freshSeen();
    shown = state.values.slice();
    render();
    judge(true);
    dots[i].handle.node.focus();
  }

  function setControls(on) {
    stepBtn.disabled = !on;
    resetBtn.disabled = !on;
    nInput.disabled = !on;
    randomInput.disabled = !on;
    symmetricInput.disabled = !on;
    if (on) undoBtn.disabled = undoStack.length === 0;
  }

  /** Travels the piles of a step, then lands the new circle. */
  function animate(plan, landed) {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || typeof window.requestAnimationFrame !== "function") {
      landed();
      return;
    }
    const pileR = Math.max(9, discR * 0.5);
    const travellers = plan.piles.map((p) => {
      const node = board.el("circle", { r: pileR, cx: dots[p.from].center.x, cy: dots[p.from].center.y }, "pile", moversLayer);
      const text = board.label(dots[p.from].center, String(p.value), "pile-value", 0, 0, moversLayer);
      text.node.style.fontSize = Math.max(8, Math.round(pileR * 0.95)) + "px";
      return { from: p.from, to: p.to, value: p.value, node, text };
    });
    const duration = 600;
    const start = performance.now();
    (function frame(now) {
      const t = Math.min(1, (now - start) / duration);
      for (const tr of travellers) {
        const pos = Geom.lerp(dots[tr.from].center, dots[tr.to].center, t);
        tr.node.setAttribute("cx", pos.x);
        tr.node.setAttribute("cy", pos.y);
        tr.text.set(pos, String(tr.value));
      }
      if (t < 1) window.requestAnimationFrame(frame);
      else {
        board.clear(moversLayer);
        landed();
      }
    })(start);
  }

  function oneStep() {
    if (animating) return;
    pushUndo();
    const plan = Core.plan(state.values, state.symmetric);
    animating = true;
    stageEl.classList.add("busy");
    setControls(false);
    shown = plan.base.slice();
    render();
    say("");
    animate(plan, () => {
      state.values = plan.next;
      state.steps++;
      shown = state.values.slice();
      animating = false;
      stageEl.classList.remove("busy");
      setControls(true);
      render();
      judge(true);
      if (!seen.has(keyOf(state.values))) seen.set(keyOf(state.values), state.steps);
      stepBtn.focus();
    });
  }

  function reset() {
    state.values = Core.fill(Number(nInput.value), randomInput.checked);
    undoStack = [];
    freshSeen();
    shown = state.values.slice();
    if (dots.length !== state.values.length) buildDots(state.values.length);
    render();
    judge(false);
  }

  /* Clicking a disc: its right side adds one, its left side takes one away.
     The hit area is the disc's square, as in the applet. */
  board.root.addEventListener("pointerdown", (e) => {
    if (animating) return;
    const p = board.toLocal(e.clientX, e.clientY);
    let best = -1;
    let bestDist = Infinity;
    dots.forEach((d, i) => {
      if (Math.abs(p.x - d.center.x) <= discR && Math.abs(p.y - d.center.y) <= discR) {
        const dist = Geom.distance(p, d.center);
        if (dist < bestDist) { best = i; bestDist = dist; }
      }
    });
    if (best < 0) return;
    e.preventDefault();
    e.stopPropagation();
    edit(best, p.x > dots[best].center.x ? 1 : -1);
  }, true);

  /* Arrow keys on a focused disc add or take away one candy. */
  board.root.addEventListener("keydown", (e) => {
    if (animating) return;
    const i = dots.findIndex((d) => d.handle.node === e.target);
    if (i < 0) return;
    let delta = 0;
    if (e.key === "ArrowRight" || e.key === "ArrowUp" || e.key === "+") delta = 1;
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown" || e.key === "-") delta = -1;
    else if (e.key === "Enter" || e.key === " ") delta = 1;
    else return;
    e.preventDefault();
    e.stopPropagation();
    edit(i, delta);
  }, true);

  for (let n = Core.MIN_N; n <= Core.MAX_N; n++) {
    const o = document.createElement("option");
    o.value = String(n);
    o.textContent = String(n);
    if (n === Core.DEFAULT_N) o.selected = true;
    nInput.appendChild(o);
  }

  stepBtn.addEventListener("click", oneStep);
  resetBtn.addEventListener("click", reset);
  undoBtn.addEventListener("click", () => {
    const u = undoStack.pop();
    if (!u) return;
    state.values = u.values;
    state.steps = u.steps;
    seen = u.seen;
    shown = state.values.slice();
    render();
    judge(true);
  });
  nInput.addEventListener("change", reset);
  randomInput.addEventListener("change", reset);
  symmetricInput.addEventListener("change", () => {
    state.symmetric = symmetricInput.checked;
    freshSeen();
    render();
    judge(true);
  });

  board.onTheme(render);
  /* Random starts ticked: the page opens on a circle to step. */
  state.values = Core.fill(Number(nInput.value), randomInput.checked);
  buildDots(state.values.length);
  freshSeen();
  shown = state.values.slice();
  render();
  judge(false);
})();
