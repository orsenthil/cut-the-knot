"use strict";

/*
 * Browser UI for Webster's apportionment method. The arithmetic is in
 * webster-core.js; this file draws a population bar for each state and the
 * quota table, and takes input.
 *
 * Drag a state's round handle (or focus it and use the arrow keys) to change
 * its population. The table then shows the standard quota at the standard
 * divisor, the lower quota, the modified quota at the current divisor and
 * that quota rounded to the nearest seat. Nudge the divisor — the buttons
 * and the box move it a hundredth at a time, between 1 and 1000 — until the
 * rounded quotas add up to the number of seats.
 */

(() => {
  const C = WebsterCore;
  const svg = document.getElementById("board");
  const tableHolder = document.getElementById("tableHolder");
  const status = document.getElementById("status");
  const seatsLess = document.getElementById("seatsLess");
  const seatsMore = document.getElementById("seatsMore");
  const seatsOut = document.getElementById("seatsOut");
  const statesLess = document.getElementById("statesLess");
  const statesMore = document.getElementById("statesMore");
  const statesOut = document.getElementById("statesOut");
  const divisorLess = document.getElementById("divisorLess");
  const divisorMore = document.getElementById("divisorMore");
  const divisorInput = document.getElementById("divisorInput");
  const resetBtn = document.getElementById("resetBtn");

  /* Population bars in board units: 1000 people reaches x = 56 + 240. */
  const X0 = 56;
  const SCALE = 0.24;
  const TRACK_END = X0 + C.MAX_POP * SCALE;
  const ROW_H = 24;
  const TOP_Y = 20;
  const rowY = (i) => TOP_Y + i * ROW_H;
  const popFromX = (x) => Math.max(0, Math.min(C.MAX_POP, Math.round((x - X0) / SCALE)));

  const board = Geom.board(svg);
  const shapes = board.layer("shapes");
  const handlesLayer = board.layer("handles");
  const rows = [];
  for (let i = 0; i < C.MAX_STATES; i++) {
    const letter = C.LETTERS[i];
    const track = board.segment({ x: X0, y: rowY(i) }, { x: TRACK_END, y: rowY(i) }, "pop-track", shapes);
    const bar = board.segment({ x: X0, y: rowY(i) }, { x: X0, y: rowY(i) }, "pop-bar", shapes);
    const letterLabel = board.label({ x: 24, y: rowY(i) }, letter, "bar-label", 0, 4, shapes);
    const popLabel = board.label({ x: TRACK_END + 8, y: rowY(i) }, "", "pop-label", 0, 4, shapes);
    const handle = board.handle(letter, { x: X0, y: rowY(i) }, {
      r: 10,
      step: SCALE,
      shift: SCALE * 10,
      layer: handlesLayer,
      label: `Population of state ${letter}. Drag it, or focus it and use the arrow keys to change the population.`,
      describe: (p, name) => `State ${name} has population ${popFromX(p.x)}.`,
      clamp: (q) => ({
        x: Math.max(X0, Math.min(TRACK_END, q.x)),
        y: rowY(i),
      }),
      onMove: (p) => {
        if (!state) return;
        const pop = popFromX(p.x);
        if (pop !== state.populations[i]) state = C.setPopulation(state, i, pop);
        render();
      },
    });
    rows.push({ track, bar, letterLabel, popLabel, handle });
  }

  let state = null;
  let note = "";

  function say(text, kind) {
    status.textContent = text;
    status.classList.remove("win", "lose", "done");
    if (kind) status.classList.add(kind);
  }

  function render() {
    const a = C.analyze(state);
    const n = state.populations.length;
    svg.setAttribute("viewBox", `0 0 360 ${14 + n * ROW_H}`);

    rows.forEach((row, i) => {
      const on = i < n;
      row.track.show(on);
      row.bar.show(on);
      row.letterLabel.show(on);
      row.popLabel.show(on);
      row.handle.show(on);
      if (!on) return;
      const y = rowY(i);
      const pop = state.populations[i];
      row.track.set({ x: X0, y }, { x: TRACK_END, y });
      row.bar.set({ x: X0, y }, { x: X0 + pop * SCALE, y });
      row.letterLabel.set({ x: 24, y }, C.LETTERS[i]);
      row.popLabel.set({ x: TRACK_END + 8, y }, String(pop));
      row.handle.set({ x: X0 + pop * SCALE, y });
    });

    tableHolder.replaceChildren();
    const table = document.createElement("table");
    table.className = "apportion-table";
    const head = document.createElement("tr");
    for (const title of ["State", "Population", "Standard Q", "Lower Q", "Modified Q", "Rounded Q"]) {
      const th = document.createElement("th");
      th.scope = "col";
      th.textContent = title;
      head.appendChild(th);
    }
    table.appendChild(head);

    a.rows.forEach((r) => {
      const tr = document.createElement("tr");
      for (const text of [r.letter, String(r.population), r.standard.toFixed(2),
        String(r.lower), r.modified.toFixed(2), String(r.rounded)]) {
        const td = document.createElement("td");
        td.textContent = text;
        tr.appendChild(td);
      }
      table.appendChild(tr);
    });

    const totals = document.createElement("tr");
    totals.className = "totals";
    [ "Totals", String(a.totals.population), String(state.seats), String(a.totals.lower),
      a.totals.modified.toFixed(2), String(a.totals.rounded),
    ].forEach((text, col) => {
      const td = document.createElement("td");
      td.textContent = text;
      if (col === 5 && a.exact) td.className = "exact";
      totals.appendChild(td);
    });
    table.appendChild(totals);
    tableHolder.appendChild(table);

    seatsOut.textContent = String(state.seats);
    statesOut.textContent = String(state.states);
    seatsLess.disabled = state.seats <= C.MIN_SEATS;
    seatsMore.disabled = state.seats >= C.MAX_SEATS;
    statesLess.disabled = state.states <= C.MIN_STATES;
    statesMore.disabled = state.states >= C.MAX_STATES;
    divisorLess.disabled = a.divisor <= C.MIN_DIVISOR;
    divisorMore.disabled = a.divisor >= C.MAX_DIVISOR;
    if (document.activeElement !== divisorInput) divisorInput.value = a.divisor.toFixed(2);

    const rounded = a.totals.rounded;
    if (note) {
      say(note);
    } else if (a.exact) {
      say(`The rounded quotas add to ${state.seats} — this divisor works.`, "done");
    } else if (a.totals.population === 0) {
      say("Nobody has been counted yet, so every quota is 0. Drag a handle to give a state a population.");
    } else if (rounded < state.seats) {
      say(`The rounded quotas add to ${rounded}, short of ${state.seats}. Make the divisor a little smaller so a quota crosses the next half.`);
    } else {
      say(`The rounded quotas add to ${rounded}, too many for ${state.seats}. Make the divisor a little larger so a quota drops back below a half.`);
    }

    if (window.Track) {
      window.Track.state({
        seats: state.seats,
        states: state.states,
        populations: state.populations.slice(),
        divisor: a.divisor,
        rounded: a.rows.map((r) => r.rounded),
        roundedTotal: rounded,
      });
    }
  }

  function setDivisor(value) {
    note = "";
    state = C.setDivisor(state, value);
    render();
  }

  seatsLess.addEventListener("click", () => { note = ""; state = C.setSeats(state, state.seats - 1); render(); });
  seatsMore.addEventListener("click", () => { note = ""; state = C.setSeats(state, state.seats + 1); render(); });
  statesLess.addEventListener("click", () => { note = ""; state = C.setStates(state, state.states - 1); render(); });
  statesMore.addEventListener("click", () => { note = ""; state = C.setStates(state, state.states + 1); render(); });
  divisorLess.addEventListener("click", () => setDivisor(state.divisor - C.DIVISOR_STEP));
  divisorMore.addEventListener("click", () => setDivisor(state.divisor + C.DIVISOR_STEP));
  divisorInput.addEventListener("change", () => setDivisor(Number(divisorInput.value)));
  resetBtn.addEventListener("click", () => {
    note = "";
    state = C.start({ seats: state.seats, states: state.states });
    render();
  });

  state = C.start();
  render();
})();
