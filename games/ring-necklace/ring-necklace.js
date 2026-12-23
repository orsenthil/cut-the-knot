"use strict";

/*
 * The page for Necklace Multiplication: drawing and input only; the ring
 * arithmetic is in ring-necklace-core.js. Two necklaces of beads placed on
 * a circle, bead 0 at the top and going clockwise: a (read only) and the
 * secret s (buttons that cycle 0, 1, -1). Under them the product a * s next
 * to the target, and a table of the turned copies of a that make it, with
 * the beads that wrapped around (and changed sign) in red.
 */

(function () {
  const Core = RingNecklaceCore;
  const neckA = document.getElementById("neckA");
  const neckS = document.getElementById("neckS");
  const compare = document.querySelectorAll(".compare tr");
  const rowsEl = document.getElementById("rows");
  const statusEl = document.getElementById("status");
  const puzzleEl = document.getElementById("puzzle");

  let state = Core.start();

  Core.PUZZLES.forEach((p, n) => {
    const o = document.createElement("option");
    o.value = String(n); o.textContent = `${n + 1} (${p.a.length} beads)`;
    puzzleEl.appendChild(o);
  });

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const fmt = (v) => (v < 0 ? `−${-v}` : String(v));
  const place = (b, i, n) => {
    const ang = (2 * Math.PI * i) / n;
    b.style.left = `${50 + 38 * Math.sin(ang)}%`;
    b.style.top = `${50 - 38 * Math.cos(ang)}%`;
  };

  function beads(box, values, editable) {
    box.textContent = "";
    values.forEach((v, i) => {
      const b = document.createElement(editable ? "button" : "span");
      b.className = `bead${editable && v !== 0 ? " on" : ""}`;
      b.innerHTML = `<small>x${i ? `<sup>${i}</sup>` : "⁰"}</small>`;
      b.append(fmt(v));
      place(b, i, values.length);
      if (editable) {
        b.type = "button"; b.dataset.i = String(i);
        b.setAttribute("aria-label", `Secret bead ${i}, for x to the ${i}: ${v}`);
      }
      box.appendChild(b);
    });
    if (!editable) box.setAttribute("aria-label", `Necklace a: ${values.map(fmt).join(", ")}`);
  }

  function row(tr, values, cls) {
    while (tr.cells.length > 1) tr.deleteCell(1);
    values.forEach((v, i) => { const td = tr.insertCell(); td.textContent = fmt(v); if (cls) td.className = cls(i); });
  }

  function render() {
    const p = Core.PUZZLES[state.puzzle], n = p.a.length;
    const prod = Core.product(state), t = Core.target(p);
    beads(neckA, p.a, false);
    beads(neckS, state.s, true);
    row(compare[0], prod, (i) => (prod[i] === t[i] ? "match" : "miss"));
    row(compare[1], t);
    rowsEl.textContent = "";
    for (const r of Core.rows(p.a, state.s)) {
      const tr = rowsEl.insertRow();
      const th = document.createElement("th");
      th.scope = "row";
      th.innerHTML = `${r.coef > 0 ? "+" : "−"} x${r.i ? `<sup>${r.i}</sup>` : "⁰"}·a`;
      tr.appendChild(th);
      // bead k of x^i * a came from bead k - i; it wrapped (changed sign) when k < i
      r.row.forEach((v, k) => { const td = tr.insertCell(); td.textContent = fmt(v); if (k < r.i) td.className = "wrapped"; });
    }
    if (rowsEl.rows.length) {
      const tr = rowsEl.insertRow(); tr.className = "sum";
      const th = document.createElement("th"); th.scope = "row"; th.textContent = "sum"; tr.appendChild(th);
      prod.forEach((v) => { tr.insertCell().textContent = fmt(v); });
    }
    const right = prod.filter((v, i) => v === t[i]).length;
    if (Core.result(state) === "win") say(`Found it! The secret is ${state.s.map(fmt).join(", ")}, in ${state.clicks} click${state.clicks === 1 ? "" : "s"}.`, "win");
    else say(`${right} of ${n} numbers match the target.`);
    if (window.Track) window.Track.state({ puzzle: state.puzzle, s: state.s, clicks: state.clicks });
  }

  neckS.addEventListener("click", (e) => {
    const b = e.target.closest("button.bead");
    if (!b) return;
    const i = Number(b.dataset.i);
    state = Core.toggle(state, i) || state;
    render();
    neckS.querySelector(`[data-i="${i}"]`).focus();
  });
  puzzleEl.addEventListener("change", () => { state = Core.start({ puzzle: Number(puzzleEl.value) }); render(); });
  document.getElementById("resetBtn").addEventListener("click", () => { state = Core.start({ puzzle: state.puzzle }); render(); });

  render();
})();
