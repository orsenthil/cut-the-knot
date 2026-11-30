"use strict";

/*
 * How Fast Is Quasi-Polynomial?: an original demo for the Lattice
 * Cryptography path. Plots the number of decimal digits of three step
 * counts against the size n = 2, 4, ..., 4096 (log scale on both axes):
 *
 *   polynomial        n^3                digits 3 log10 n
 *   quasi-polynomial  2^((log2 n)^c)     digits (log2 n)^c log10 2
 *   exponential       2^n                digits n log10 2
 *
 * with a dashed line at 10^36 steps (10^18 steps a second for the age of
 * the universe, about 4.4 x 10^17 seconds). Digits are computed directly,
 * never the huge numbers themselves.
 */

(function () {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.getElementById("chart");
  const rowsEl = document.getElementById("rows");
  const statusEl = document.getElementById("status");
  const lognEl = document.getElementById("logn");
  const cEl = document.getElementById("c");
  const L2 = Math.log10(2), YMAX = 120, UNIVERSE = 36;
  const X0 = 48, X1 = 540, Y0 = 310, Y1 = 14;

  const KINDS = [
    { key: "poly", name: "Polynomial, n³", digits: (k) => 3 * k * L2 },
    { key: "quasi", name: "Quasi-polynomial", digits: (k, c) => Math.pow(k, c) * L2 },
    { key: "expo", name: "Exponential, 2ⁿ", digits: (k) => Math.pow(2, k) * L2 },
  ];

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }
  function el(name, attrs, text) {
    const e = document.createElementNS(NS, name);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text !== undefined) e.textContent = text;
    svg.appendChild(e);
    return e;
  }

  const sx = (k) => X0 + ((k - 1) / 11) * (X1 - X0);
  const sy = (d) => Y0 - (Math.min(d, YMAX) / YMAX) * (Y0 - Y1);

  /** "about 10^d" in words a reader can take in. */
  function steps(d) {
    if (d < 6) return Math.round(Math.pow(10, d)).toLocaleString("en");
    const e = Math.floor(d), m = Math.pow(10, d - e);
    return `${m.toFixed(1)} × 10^${e.toLocaleString("en")}`;
  }

  function draw(k, c) {
    svg.textContent = "";
    for (let d = 0; d <= YMAX; d += 20) {
      el("line", { class: "grid", x1: X0, y1: sy(d), x2: X1, y2: sy(d) });
      el("text", { class: "axis-label", x: X0 - 6, y: sy(d) + 4, "text-anchor": "end" }, String(d));
    }
    for (let j = 1; j <= 12; j += j < 4 ? 1 : 2) el("text", { class: "axis-label", x: sx(j), y: Y0 + 18, "text-anchor": "middle" }, String(2 ** j));
    el("text", { class: "axis-label", x: X0, y: Y1 - 2 }, "digits in the step count");
    el("line", { class: "universe", x1: X0, y1: sy(UNIVERSE), x2: X1, y2: sy(UNIVERSE) });
    el("text", { class: "universe-t", x: X0 + 6, y: sy(UNIVERSE) - 6 }, "age of the universe");
    el("line", { class: "now", x1: sx(k), y1: Y0, x2: sx(k), y2: Y1 });
    for (const K of KINDS) {
      const pts = [];
      for (let j = 1; j <= 12; j += 0.05) {
        const d = K.digits(j, c);
        pts.push(`${sx(j).toFixed(1)},${sy(d).toFixed(1)}`);
        if (d > YMAX) break;
      }
      el("polyline", { class: `curve ${K.key}`, points: pts.join(" ") });
      const d = K.digits(k, c);
      if (d <= YMAX) el("circle", { class: `${K.key}-t`, cx: sx(k), cy: sy(d), r: 5 });
    }
    // direct labels at the right end, or where the curve leaves the chart
    const label = (K, x, y) => el("text", { class: `lbl ${K.key}-t`, x, y, "text-anchor": "end" }, K.key === "poly" ? "n³" : K.key === "expo" ? "2ⁿ" : `2^((log n)^${c})`);
    label(KINDS[0], X1, sy(KINDS[0].digits(12, c)) - 8);
    const qEnd = KINDS[1].digits(12, c);
    if (qEnd <= YMAX) label(KINDS[1], X1, sy(qEnd) - 8);
    else { let j = 12; while (KINDS[1].digits(j, c) > YMAX) j -= 0.05; label(KINDS[1], sx(j) - 6, Y1 + 14); }
    let je = 1; while (KINDS[2].digits(je, c) <= YMAX) je += 0.05;
    label(KINDS[2], sx(je) - 8, Y1 + 14);
  }

  function render() {
    const k = Number(lognEl.value), c = Number(cEl.value), n = 2 ** k;
    document.getElementById("nOut").textContent = n.toLocaleString("en");
    document.getElementById("cOut").textContent = String(c);
    draw(k, c);
    rowsEl.textContent = "";
    for (const K of KINDS) {
      const tr = rowsEl.insertRow(), d = K.digits(k, c);
      const th = document.createElement("th");
      th.scope = "row";
      th.innerHTML = `<span class="swatch" style="background: var(--${K.key === "poly" ? "good" : K.key === "quasi" ? "accent" : "bad"})"></span>${K.key === "quasi" ? `Quasi-polynomial, 2^((log₂ n)^${c})` : K.name}`;
      tr.appendChild(th);
      tr.insertCell().textContent = steps(d);
    }
    const q = KINDS[1].digits(k, c), p = KINDS[0].digits(k, c), e = KINDS[2].digits(k, c);
    const beyond = [q > UNIVERSE ? "the quasi-polynomial" : null, e > UNIVERSE ? "the exponential" : null].filter(Boolean);
    say(`At n = ${n.toLocaleString("en")}: the quasi-polynomial is ${q > p + 1e-9 ? "above" : q < p - 1e-9 ? "below" : "level with"} n³ and ${e > q ? "below" : "not below"} 2ⁿ. ${beyond.length ? `Beyond the age of the universe: ${beyond.join(" and ")}.` : "All three are still within reach."}`, "done");
    svg.setAttribute("aria-label", `At size ${n}: polynomial about ${steps(p)} steps, quasi-polynomial about ${steps(q)}, exponential about ${steps(e)}`);
  }

  lognEl.addEventListener("input", render);
  cEl.addEventListener("input", render);
  document.getElementById("resetBtn").addEventListener("click", () => { lognEl.value = "8"; cEl.value = "2"; render(); });
  render();
})();
