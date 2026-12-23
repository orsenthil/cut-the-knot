"use strict";

/*
 * The page for Same Grid, Different Arrows: drawing and input only; the
 * arithmetic is in lattice-basis-core.js. An SVG shows the lattice's dots
 * around the origin, the parallelogram the arrows span, and the arrows a
 * (accent colour) and b (ink). Four buttons make the moves. The view zooms
 * to keep both arrows in sight.
 */

(function () {
  const Core = LatticeBasisCore;
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.getElementById("board");
  const readout = document.getElementById("readout");
  const statusEl = document.getElementById("status");
  const puzzleEl = document.getElementById("puzzle");

  let state = Core.start();

  Core.PUZZLES.forEach((p, n) => {
    const o = document.createElement("option");
    o.value = String(n); o.textContent = `${n + 1} (par ${p.par})`;
    puzzleEl.appendChild(o);
  });

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function el(name, attrs, parent) {
    const e = document.createElementNS(NS, name);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    (parent || svg).appendChild(e);
    return e;
  }

  /** An arrow from the origin to v; s scales the stroke, the head and the label with the view. */
  function arrow(v, cls, label, r, s) {
    const g = el("g", { class: `arrow ${cls}` });
    const L = Math.hypot(v[0], v[1]), ux = v[0] / L, uy = -v[1] / L, h = Math.min(0.5 * s, L / 2), w = h * 0.6;
    const tip = [v[0], -v[1]], base = [tip[0] - ux * h, tip[1] - uy * h];
    el("line", { x1: 0, y1: 0, x2: base[0], y2: base[1], "stroke-width": 0.14 * s }, g);
    el("polygon", { points: `${tip} ${base[0] - uy * w},${base[1] + ux * w} ${base[0] + uy * w},${base[1] - ux * w}` }, g);
    const tx = Math.max(-r + 0.5 * s, Math.min(r - 0.5 * s, tip[0] + ux * 0.6 * s));
    const ty = Math.max(-r + 0.8 * s, Math.min(r - 0.2 * s, tip[1] + uy * 0.6 * s + 0.3 * s));
    el("text", { x: tx, y: ty, "text-anchor": "middle", "font-size": 0.8 * s }, g).textContent = label;
  }

  function draw() {
    const { a, b } = state;
    const far = Math.max(...a.map(Math.abs), ...b.map(Math.abs), Math.abs(a[0] + b[0]), Math.abs(a[1] + b[1]));
    const r = Math.min(16, Math.max(4, Math.ceil(far + 1))), s = r / 6;
    svg.setAttribute("viewBox", `${-r} ${-r} ${2 * r} ${2 * r}`);
    svg.textContent = "";
    el("line", { class: "axis", x1: -r, y1: 0, x2: r, y2: 0, "stroke-width": 0.04 * s });
    el("line", { class: "axis", x1: 0, y1: -r, x2: 0, y2: r, "stroke-width": 0.04 * s });
    el("polygon", { class: "cell", points: `0,0 ${a[0]},${-a[1]} ${a[0] + b[0]},${-(a[1] + b[1])} ${b[0]},${-b[1]}`, "stroke-width": 0.04 * s });
    for (const p of Core.points(a, b, r)) el("circle", { class: "dot", cx: p[0], cy: -p[1], r: 0.13 * s });
    arrow(b, "arrow-b", "b", r, s);
    arrow(a, "arrow-a", "a", r, s);
    svg.setAttribute("aria-label", `The grid of dots with arrow a = (${a[0]}, ${a[1]}) and arrow b = (${b[0]}, ${b[1]})`);
  }

  function render(note) {
    draw();
    const { a, b } = state, la = Core.len2(a), lb = Core.len2(b);
    const len = (q) => (Number.isInteger(Math.sqrt(q)) ? String(Math.sqrt(q)) : `√${q}`);
    readout.textContent = `a = (${a[0]}, ${a[1]}), length ${len(la)}\nb = (${b[0]}, ${b[1]}), length ${len(lb)}\nparallelogram area ${Math.abs(Core.det(a, b))}`;
    const par = Core.PUZZLES[state.puzzle].par;
    if (Core.result(state) === "win") {
      say(state.moves <= par ? `Shortest arrows in ${state.moves} moves: that is par!` : `Shortest arrows in ${state.moves} moves (par is ${par}). Undo and try for par?`, "win");
    } else say(note || `Moves: ${state.moves}. Par: ${par}.`);
    if (window.Track) window.Track.state({ puzzle: state.puzzle, a, b, moves: state.moves });
  }

  document.querySelectorAll("[data-move]").forEach((btn) =>
    btn.addEventListener("click", () => { state = Core.move(state, btn.dataset.move); render(); }));
  document.getElementById("hintBtn").addEventListener("click", () => {
    const h = Core.hint(state);
    if (!h) { render("These are already the shortest arrows."); return; }
    const [x, op, y] = [h[0], h[1], h[2]];
    render(`Hint: ${x} ← ${x} ${op === "+" ? "+" : "−"} ${y}. ${op === "-" ? `They point the same way, so taking ${y} away` : `They point apart, so adding ${y}`} shortens ${x}.`);
  });
  document.getElementById("undoBtn").addEventListener("click", () => { state = Core.undo(state) || state; render(); });
  document.getElementById("resetBtn").addEventListener("click", () => { state = Core.start({ puzzle: state.puzzle }); render(); });
  puzzleEl.addEventListener("change", () => { state = Core.start({ puzzle: Number(puzzleEl.value) }); render(); });

  render();
})();
