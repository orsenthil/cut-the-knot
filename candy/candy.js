"use strict";

/*
 * The page for Candy: drawing and input only; the step lives in
 * candy-core.js.
 *
 * Dots sit on a fixed circle. A dot is a Geom handle clamped to its own
 * place, so the handle supplies focus, pointer capture and arrow keys
 * without the dot ever moving: the arrows mean "+1 / -1" here, and a
 * pointer press on the right half of a dot adds 1 while the left half
 * takes 1 away, decided through the board's own coordinate transform.
 *
 * One step animates the halved packets travelling from dot to dot, as
 * the dots keep their retained halves on show, then lands the new
 * numbers. Undo is a stack pushed before every edit and every step.
 *
 * One change from the applet it ports: Random starts ticked, so the
 * page opens on a circle of candies to step rather than on all zeros.
 */

(function () {
  const Core = CandyCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const stepLine = document.getElementById("stepLine");
  const nInput = document.getElementById("nInput");
  const randomInput = document.getElementById("randomInput");
  const symInput = document.getElementById("symInput");
  const stepBtn = document.getElementById("stepBtn");
  const undoBtn = document.getElementById("undoBtn");
  const resetBtn = document.getElementById("resetBtn");

  const C = { x: 200, y: 200 };
  const RING = 150;
  const MAX_DOTS = Core.MAX_N;

  let values = Core.fill(Core.DEFAULT_N, true);
  let symmetric = false;
  let steps = 0;
  let undoStack = [];
  let seen = new Map([[values.join(","), 0]]);
  let animating = false;
  let animDisplay = null; // numbers shown while packets travel
  let radius = 24;

  function centre(i) {
    const n = values.length;
    const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
    return { x: C.x + RING * Math.cos(a), y: C.y + RING * Math.sin(a) };
  }
  const shown = (i) => (animDisplay ? animDisplay[i] : values[i]);

  const shapes = board.layer("shapes");
  const handlesLayer = board.layer("handles");
  const marks = board.layer("marks");
  const movingLayer = board.layer("moving");
  board.circle(C, RING, "ring", shapes);

  const handles = [];
  const labels = [];
  for (let i = 0; i < MAX_DOTS; i++) {
    const at = centre(i);
    const handle = board.handle(String(i + 1), at, {
      r: radius,
      step: 1,
      shift: 5,
      layer: handlesLayer,
      label: `Dot ${i + 1}. Press the right side or the right arrow key to add 1, the left side or the left arrow key to take 1 away.`,
      describe: () => (values[i] === undefined ? "" : `It has ${shown(i)} candies.`),
      clamp: (q, name) => centre(Number(name) - 1),
      onMove: () => {},
    });
    handle.node.addEventListener("pointerdown", (e) => {
      if (animating) return;
      const p = board.toLocal(e.clientX, e.clientY);
      edit(i, p.x > centre(i).x ? 1 : -1);
    });
    handle.node.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowUp" || e.key === "+") { e.preventDefault(); edit(i, 1); }
      else if (e.key === "ArrowLeft" || e.key === "ArrowDown" || e.key === "-") { e.preventDefault(); edit(i, -1); }
    });
    handles.push(handle);
    labels.push(board.label(at, "", "dot-label", 0, 0, marks));
  }

  const movePoints = [];
  const moveLabels = [];
  for (let i = 0; i < 2 * MAX_DOTS; i++) {
    const pt = board.point(C, "moving-dot", 8, movingLayer);
    pt.show(false);
    movePoints.push(pt);
    const lb = board.label(C, "", "moving-label", 0, 0, movingLayer);
    lb.show(false);
    moveLabels.push(lb);
  }

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const n = values.length;
    radius = Math.max(13, Math.min(30, (Math.PI * RING) / n - 4));
    for (let i = 0; i < MAX_DOTS; i++) {
      const on = i < n;
      const at = centre(i);
      const v = shown(i);
      handles[i].show(on);
      labels[i].show(on);
      if (!on) continue;
      handles[i].node.setAttribute("r", radius);
      handles[i].node.classList.toggle("zero", v === 0);
      handles[i].set(at);
      labels[i].set(at, String(v));
      labels[i].node.classList.toggle("zero", v === 0);
      const len = Math.max(1, String(v).length);
      labels[i].node.style.fontSize = `${Math.max(9, Math.min(radius * 0.8, (radius * 2.2) / len))}px`;
    }
    for (let i = 0; i < movePoints.length; i++) {
      movePoints[i].node.setAttribute("r", Math.max(5, radius * 0.42));
      moveLabels[i].node.style.fontSize = `${Math.max(9, radius * 0.62)}px`;
    }
    stepLine.textContent = `Step ${steps} · ${n} dots`;
    undoBtn.disabled = animating || undoStack.length === 0;
    stepBtn.disabled = animating;
    resetBtn.disabled = animating;
    nInput.disabled = animating;
    randomInput.disabled = animating;
    symInput.disabled = animating;

    if (animating) {
      say("", null);
    } else if (Core.isAllEqual(values)) {
      const v = values[0];
      if (steps > 0) say(`All ${n} dots have ${v} after ${steps} step${steps === 1 ? "" : "s"}!`, "done");
      else say(`All dots have ${v}. Press One step, or change a number.`, null);
    } else if (seen.has(values.join(",")) && seen.get(values.join(",")) !== steps) {
      const back = steps - seen.get(values.join(","));
      say(`This circle came up ${back} step${back === 1 ? "" : "s"} ago: it is looping and will never become all the same.`, "lose");
    } else {
      say("", null);
    }
    if (window.Track) window.Track.state({
      n: n, values: values.slice(), symmetric: symmetric,
      random: randomInput.checked, steps: steps,
    });
  }

  function pushUndo() {
    undoStack.push({ values: values.slice(), steps: steps, seen: new Map(seen) });
  }

  function edit(i, delta) {
    if (animating) return;
    pushUndo();
    values = Core.withValue(values, i, delta);
    steps = 0;
    seen = new Map([[values.join(","), 0]]);
    render();
    handles[i].node.focus();
  }

  function finishStep(next) {
    values = next;
    steps++;
    animDisplay = null;
    animating = false;
    render();
    const key = values.join(",");
    if (!seen.has(key)) seen.set(key, steps);
    stepBtn.focus();
  }

  function oneStep() {
    if (animating) return;
    pushUndo();
    const packets = Core.moves(values, symmetric);
    const next = Core.step(values, symmetric);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { finishStep(next); return; }
    animating = true;
    animDisplay = Core.retained(values, symmetric);
    render();
    packets.forEach((pk, idx) => {
      movePoints[idx].show(true);
      moveLabels[idx].show(true);
      movePoints[idx].set(centre(pk.from));
      moveLabels[idx].set(centre(pk.from), String(pk.value));
    });
    const duration = 650;
    const t0 = performance.now();
    const frame = (now) => {
      const t = Math.min(1, (now - t0) / duration);
      packets.forEach((pk, idx) => {
        const a = centre(pk.from);
        const b = centre(pk.to);
        const p = Geom.lerp(a, b, t);
        movePoints[idx].set(p);
        moveLabels[idx].set(p, String(pk.value));
      });
      if (t < 1) requestAnimationFrame(frame);
      else {
        packets.forEach((pk, idx) => { movePoints[idx].show(false); moveLabels[idx].show(false); });
        finishStep(next);
      }
    };
    requestAnimationFrame(frame);
  }

  function resetAll() {
    values = Core.fill(Number(nInput.value), randomInput.checked);
    steps = 0;
    undoStack = [];
    seen = new Map([[values.join(","), 0]]);
    animDisplay = null;
    animating = false;
    render();
  }

  for (let n = Core.MIN_N; n <= Core.MAX_N; n++) {
    const o = document.createElement("option");
    o.value = String(n);
    o.textContent = String(n);
    if (n === Core.DEFAULT_N) o.selected = true;
    nInput.appendChild(o);
  }
  stepBtn.addEventListener("click", oneStep);
  undoBtn.addEventListener("click", () => {
    const u = undoStack.pop();
    if (!u) return;
    values = u.values;
    steps = u.steps;
    seen = u.seen;
    render();
  });
  resetBtn.addEventListener("click", resetAll);
  nInput.addEventListener("change", resetAll);
  randomInput.addEventListener("change", resetAll);
  symInput.addEventListener("change", () => {
    symmetric = symInput.checked;
    seen = new Map([[values.join(","), steps]]);
    render();
  });

  board.onTheme(render);
  render();
})();
