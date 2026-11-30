"use strict";

/*
 * The page for Lattice Secret Message: drawing and input only; the rounding
 * is in lattice-secret-core.js. An SVG shows the lattice's dots, the two
 * arrows of the chosen key from the origin, the six sent points, and for the
 * picked point its rounding cell, the dot it rounds to (green if right, red
 * if wrong) and a ring on the dot it really came from. A row of buttons
 * picks a point and shows right or wrong for each.
 */

(function () {
  const Core = LatticeSecretCore;
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.getElementById("board");
  const pointsEl = document.getElementById("points");
  const readout = document.getElementById("readout");
  const statusEl = document.getElementById("status");
  const noiseEl = document.getElementById("noise");
  const noiseOut = document.getElementById("noiseOut");
  const V = Core.VIEW;

  let state = Core.start();
  let msg = Core.message(state.seed, state.noise);

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function el(name, attrs) {
    const e = document.createElementNS(NS, name);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    svg.appendChild(e);
    return e;
  }
  const xy = (p) => [p[0], -p[1]];

  function draw() {
    svg.textContent = "";
    const B = Core.BASES[state.basis], m = msg[state.pick];
    const read = Core.babai(B, m.c), ok = Core.same(read, m.v);
    el("polygon", { class: "cell", points: Core.cell(B, read).map(xy).join(" ") });
    for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) {
      const p = Core.combo(Core.G, [i, j]);
      if (Math.abs(p[0]) <= V && Math.abs(p[1]) <= V) { const [x, y] = xy(p); el("circle", { class: "dot", cx: x, cy: y, r: 0.28 }); }
    }
    for (const b of B) { const [x, y] = xy(b); el("line", { class: "arrow", x1: 0, y1: 0, x2: x, y2: y }); }
    const [tx, ty] = xy(m.v);
    el("circle", { class: "safe", cx: tx, cy: ty, r: Core.safeRadius(Core.G) });
    el("circle", { class: "truth", cx: tx, cy: ty, r: 0.75 });
    const [rx, ry] = xy(read), [cx, cy] = xy(m.c);
    el("line", { class: "link", x1: cx, y1: cy, x2: rx, y2: ry });
    el("circle", { class: ok ? "read-ok" : "read-bad", cx: rx, cy: ry, r: 0.5 });
    msg.forEach((q, k) => {
      const [x, y] = xy(q.c), s = k === state.pick ? 0.6 : 0.4;
      el("rect", { class: `sent${k === state.pick ? " picked" : ""}`, x: x - s, y: y - s, width: 2 * s, height: 2 * s, transform: `rotate(45 ${x} ${y})` });
    });
    svg.setAttribute("aria-label", `Point ${state.pick + 1} rounds ${ok ? "back to the dot it came from" : "to the wrong dot"} with the ${state.basis === "good" ? "short" : "long"} arrows`);
    return ok;
  }

  function render() {
    const ok = draw();
    const good = Core.score(msg, "good"), bad = Core.score(msg, "bad");
    pointsEl.textContent = "";
    msg.forEach((q, k) => {
      const b = document.createElement("button");
      const right = Core.same(Core.babai(Core.BASES[state.basis], q.c), q.v);
      b.type = "button"; b.textContent = `${k + 1} ${right ? "✓" : "✗"}`;
      b.setAttribute("aria-pressed", String(k === state.pick));
      b.setAttribute("aria-label", `Point ${k + 1}, read ${right ? "right" : "wrong"}`);
      b.addEventListener("click", () => { state = { ...state, pick: k }; render(); pointsEl.children[k].focus(); });
      pointsEl.appendChild(b);
    });
    const name = state.basis === "good" ? "short arrows" : "long arrows";
    readout.textContent = `Point ${state.pick + 1}: the ${name} round it ${ok ? "back to the dot it came from." : "to the wrong dot."}`;
    say(`Short arrows read ${good} of ${Core.COUNT} right; long arrows read ${bad} of ${Core.COUNT} right.`, "done");
    if (window.Track) window.Track.state({ ...state });
  }

  document.querySelectorAll('input[name="basis"]').forEach((r) => r.addEventListener("change", () => { state = { ...state, basis: r.value }; render(); }));
  noiseEl.addEventListener("input", () => {
    state = { ...state, noise: Core.clampNoise(noiseEl.value) };
    noiseOut.textContent = String(state.noise);
    msg = Core.message(state.seed, state.noise);
    render();
  });
  document.getElementById("newBtn").addEventListener("click", () => {
    state = { ...state, seed: state.seed + 1, pick: 0 };
    msg = Core.message(state.seed, state.noise);
    render();
  });
  svg.addEventListener("click", (e) => {
    const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM().inverse());
    let best = 0, bd = Infinity;
    msg.forEach((q, k) => { const d = Math.hypot(q.c[0] - p.x, -q.c[1] - p.y); if (d < bd) { bd = d; best = k; } });
    state = { ...state, pick: best }; render();
  });

  render();
})();
