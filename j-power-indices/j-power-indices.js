"use strict";

/*
 * The page for the power index calculator: the table, the inputs and the
 * messages. The counting is in j-power-indices-core.js.
 *
 * A weighted vote has named players with weights and a quota. This page shows
 * one row per player with an editable weight, and after Compute the critical
 * (or pivotal) count and the power share, for the Banzhaf or the
 * Shapley-Shubik index. Changing anything clears the old answer, as the
 * applet does, and the totals row shows the sum of the counts (Banzhaf) or
 * n! (Shapley-Shubik).
 */

(function () {
  const Core = JPowerIndicesCore;
  const setSel = document.getElementById("setSel");
  const quotaIn = document.getElementById("quotaIn");
  const tbody = document.querySelector("#table tbody");
  const countHead = document.getElementById("countHead");
  const powerHead = document.getElementById("powerHead");
  const totalCountEl = document.getElementById("totalCount");
  const totalPowerEl = document.getElementById("totalPower");
  const noteEl = document.getElementById("note");
  const statusEl = document.getElementById("status");
  const computeBtn = document.getElementById("computeBtn");
  const addBtn = document.getElementById("addBtn");
  const modeButtons = { Banzhaf: document.getElementById("modeBanzhaf"), SS: document.getElementById("modeSS") };

  let state = Core.start({});
  let result = null;

  for (const name of [...Core.SAMPLES.map((s) => s.name), Core.CUSTOM]) {
    const option = document.createElement("option");
    option.value = name;
    option.textContent = name;
    setSel.append(option);
  }

  /**
   * Shows a line under the game. `kind` is "win", "lose", "done" or nothing;
   * those three classes are also how the player's record learns that a play
   * has ended (assets/progress.js), so use them for that and nothing else.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /** 1234567 -> "1,234,567"; very long counts in scientific notation. */
  const SUP = ["\u2070", "\u00b9", "\u00b2", "\u00b3", "\u2074", "\u2075", "\u2076", "\u2077", "\u2078", "\u2079"];
  const group = (n) => {
    const s = String(n);
    if (s.length <= 15) return s.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    const [mantissa, exponent] = Number(n).toExponential(3).split("e");
    const power = String(Number(exponent)).replace("-", "\u207b").split("").map((ch) => SUP[+ch] ?? ch).join("");
    return `${mantissa} \u00d7 10${power}`;
  };

  /** A share as the applet's PercentFormat shows it: four fraction digits at most. */
  const pct = (x) => {
    const s = (100 * x).toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
    return `${s}%`;
  };

  const indexName = (mode) => (mode === "SS" ? "Shapley\u2013Shubik" : "Banzhaf");

  function row(player, i) {
    const tr = document.createElement("tr");
    const idx = document.createElement("td");
    idx.className = "idx";
    idx.textContent = String(i + 1);
    const name = document.createElement("th");
    name.scope = "row";
    name.textContent = player[0];

    const wTd = document.createElement("td");
    const w = document.createElement("input");
    w.type = "number";
    w.min = "0";
    w.max = String(Core.MAX_WEIGHT);
    w.step = "1";
    w.inputMode = "numeric";
    w.value = player[1] === null ? "" : String(player[1]);
    w.setAttribute("aria-label", `Weight of ${player[0]}`);
    w.addEventListener("change", () => {
      state = Core.move(state, { type: "weight", index: i, value: w.value === "" ? null : Number(w.value) }) || state;
      result = null;
      render(`Weight of ${player[0]}`);
    });
    wTd.append(w);

    const countTd = document.createElement("td");
    countTd.className = "num";
    const powerTd = document.createElement("td");
    powerTd.className = "num";
    if (result && result.ok) {
      countTd.textContent = group(result.counts[i].toString());
      powerTd.textContent = pct(result.powers[i]);
      if (result.counts[i] === 0n) tr.classList.add("dummy");
    } else {
      countTd.textContent = "\u2013";
      powerTd.textContent = "\u2013";
    }

    const xTd = document.createElement("td");
    const x = document.createElement("button");
    x.type = "button";
    x.className = "remove";
    x.textContent = "\u00d7";
    x.setAttribute("aria-label", `Remove ${player[0]}`);
    x.addEventListener("click", () => {
      state = Core.move(state, { type: "remove", index: i }) || state;
      result = null;
      render();
    });
    xTd.append(x);

    tr.append(idx, name, wTd, countTd, powerTd, xTd);
    return tr;
  }

  function render(refocus) {
    setSel.value = state.set;
    quotaIn.value = String(state.quota);
    for (const [mode, button] of Object.entries(modeButtons)) button.setAttribute("aria-pressed", String(state.mode === mode));
    countHead.textContent = state.mode === "SS" ? "Pivotal count" : "Critical count";
    powerHead.textContent = `${indexName(state.mode)} power`;

    tbody.replaceChildren(...state.players.map(row));

    if (result && result.ok) {
      totalCountEl.textContent = group(result.total.toString());
      totalPowerEl.textContent = pct(result.powers.reduce((a, b) => a + b, 0));
    } else {
      totalCountEl.textContent = "\u2013";
      totalPowerEl.textContent = "\u2013";
    }

    const votes = Core.total(state);
    let note = `${state.players.length} player${state.players.length === 1 ? "" : "s"}, ${votes} votes in all; the quota is ${state.quota}${votes ? ` (${pct(state.quota / votes)} of the votes)` : ""}.`;
    if (result && result.ok) {
      if (!result.reached) note += " No coalition reaches the quota.";
      else if (state.mode === "SS") note += ` ${group(result.total.toString())} orders in all, each with exactly one pivotal player.`;
      else note += ` ${group(result.total.toString())} critical votes in all.`;
      const dummies = state.players.filter((_, i) => result.counts[i] === 0n).map((p) => p[0]);
      if (dummies.length && result.reached) note += ` No power at all: ${dummies.join(", ")}.`;
    }
    noteEl.textContent = note;

    if (!result) {
      statusEl.textContent = "";
      statusEl.classList.remove("win", "lose", "done");
    }

    if (refocus) {
      const el = [...tbody.querySelectorAll("input")].find((e) => e.getAttribute("aria-label") === refocus);
      if (el) el.focus();
    }

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function compute() {
    result = Core.compute(state);
    render();
    if (!result.ok) {
      const e = result.errors[0];
      say(`${e.caption}: ${e.message}`);
    } else if (!result.reached) {
      say(`No coalition reaches the quota of ${state.quota}.`, "done");
    } else {
      say(`${indexName(state.mode)} power computed.`, "done");
    }
  }

  setSel.addEventListener("change", () => {
    state = Core.move(state, { type: "set", name: setSel.value }) || state;
    result = null;
    render();
  });
  quotaIn.addEventListener("change", () => {
    state = Core.move(state, { type: "quota", value: Number(quotaIn.value) }) || state;
    result = null;
    render();
  });
  for (const [mode, button] of Object.entries(modeButtons)) {
    button.addEventListener("click", () => {
      state = Core.move(state, { type: "mode", mode }) || state;
      result = null;
      render();
    });
  }
  computeBtn.addEventListener("click", compute);
  addBtn.addEventListener("click", () => {
    state = Core.move(state, { type: "add" }) || state;
    result = null;
    render();
  });

  render();
})();
