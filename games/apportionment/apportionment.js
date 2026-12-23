"use strict";

/*
 * Apportionment page: a table of states whose populations you can edit,
 * with the standard quota, its rounded-down value, and the quota and
 * rounded-down value at the divisor you choose. The rules and the ranges
 * are in apportionment-core.js. Lowering the divisor grows every quota;
 * the aim is a divisor whose rounded-down column adds up to the seats.
 */

(function () {
  const Core = ApportionmentCore;
  const stageEl = document.getElementById("stage");
  const statusEl = document.getElementById("status");
  const seatsLess = document.getElementById("seatsLess");
  const seatsMore = document.getElementById("seatsMore");
  const seatsOut = document.getElementById("seatsOut");
  const statesLess = document.getElementById("statesLess");
  const statesMore = document.getElementById("statesMore");
  const statesOut = document.getElementById("statesOut");
  const divisorInput = document.getElementById("divisorInput");
  const divisorLess = document.getElementById("divisorLess");
  const divisorMore = document.getElementById("divisorMore");
  const standardBtn = document.getElementById("standardBtn");
  const newBtn = document.getElementById("newBtn");

  let state = null;
  let focusKey = null;

  const fmt = (x) => x.toFixed(2);

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    if (!focusKey) {
      const el = document.activeElement;
      if (el && el.dataset && el.dataset.part) {
        focusKey = { part: el.dataset.part, index: el.dataset.index };
      }
    }
    const a = Core.analyze(state);
    stageEl.replaceChildren();

    const table = document.createElement("table");
    table.className = "app-table";
    const head = document.createElement("tr");
    for (const title of ["State", "Population", "Standard Q", "Lower Q", "Modified Q", "Downward Q"]) {
      const th = document.createElement("th");
      th.scope = "col";
      th.textContent = title;
      head.appendChild(th);
    }
    table.appendChild(head);

    a.letters.forEach((letter, i) => {
      const tr = document.createElement("tr");
      const cells = [
        letter,
        "",
        fmt(a.standardQuotas[i]),
        String(a.lower[i]),
        fmt(a.quotas[i]),
        String(a.downward[i]),
      ];
      cells.forEach((text, col) => {
        const td = document.createElement("td");
        if (col === 1) {
          const input = document.createElement("input");
          input.type = "number";
          input.min = "0";
          input.max = String(Core.MAX_POP);
          input.step = "1";
          input.inputMode = "numeric";
          input.value = String(state.populations[i]);
          input.dataset.part = "population";
          input.dataset.index = String(i);
          input.setAttribute("aria-label", `Population of state ${letter}`);
          const apply = () => {
            const next = Core.setPopulation(state, i, Number(input.value));
            if (next.populations[i] === state.populations[i]) return;
            focusKey = { part: "population", index: String(i) };
            state = next;
            render();
          };
          // Enter in a number field commits it, which fires change.
          input.addEventListener("change", apply);
          td.appendChild(input);
        } else {
          td.textContent = text;
        }
        tr.appendChild(td);
      });
      table.appendChild(tr);
    });

    const totals = document.createElement("tr");
    totals.className = "totals";
    const totalCells = [
      "Total",
      String(a.total),
      String(state.seats),
      String(a.lowerTotal),
      "",
      String(a.downwardTotal),
    ];
    totalCells.forEach((text, col) => {
      const td = document.createElement("td");
      td.textContent = text;
      if (col === 5 && a.exact) td.className = "exact";
      totals.appendChild(td);
    });
    table.appendChild(totals);
    stageEl.appendChild(table);

    seatsOut.textContent = String(state.seats);
    statesOut.textContent = String(state.states);
    if (document.activeElement !== divisorInput) {
      divisorInput.value = fmt(state.divisor);
    }
    seatsLess.disabled = state.seats <= Core.MIN_SEATS;
    seatsMore.disabled = state.seats >= Core.MAX_SEATS;
    statesLess.disabled = state.states <= Core.MIN_STATES;
    statesMore.disabled = state.states >= Core.MAX_STATES;
    divisorLess.disabled = state.divisor <= Core.MIN_DIVISOR;
    divisorMore.disabled = state.divisor >= Core.MAX_DIVISOR;

    if (a.total === 0) {
      say("Nobody lives in any state yet. Give a state a population.");
    } else if (a.exact) {
      say(
        `Rounded down adds to ${a.downwardTotal} seats — exact! Divisor ${fmt(state.divisor)} does the job.`,
        "done",
      );
    } else if (a.downwardTotal < state.seats) {
      say(
        `Rounded down adds to ${a.downwardTotal} of ${state.seats} seats. ` +
          "Lower the divisor and every quota grows.",
      );
    } else {
      say(
        `Rounded down adds to ${a.downwardTotal} of ${state.seats} seats — too many. ` +
          "Raise the divisor and every quota shrinks.",
      );
    }

    if (window.Track) {
      window.Track.state({
        seats: state.seats,
        states: state.states,
        populations: state.populations.slice(),
        divisor: state.divisor,
        standardDivisor: a.standardDivisor,
        downward: a.downward.slice(),
        downwardTotal: a.downwardTotal,
        exact: a.exact,
      });
    }

    if (focusKey) {
      const target = stageEl.querySelector(
        `[data-part="${focusKey.part}"][data-index="${focusKey.index}"]`,
      );
      if (target) {
        focusKey = null;
        target.focus();
      }
    }
  }

  seatsLess.addEventListener("click", () => {
    state = Core.setSeats(state, state.seats - 1);
    render();
  });
  seatsMore.addEventListener("click", () => {
    state = Core.setSeats(state, state.seats + 1);
    render();
  });
  statesLess.addEventListener("click", () => {
    state = Core.setStates(state, state.states - 1);
    render();
  });
  statesMore.addEventListener("click", () => {
    state = Core.setStates(state, state.states + 1);
    render();
  });
  divisorLess.addEventListener("click", () => {
    state = Core.setDivisor(state, state.divisor - Core.DIVISOR_STEP);
    render();
  });
  divisorMore.addEventListener("click", () => {
    state = Core.setDivisor(state, state.divisor + Core.DIVISOR_STEP);
    render();
  });
  // Enter in the divisor field commits it, which fires change.
  divisorInput.addEventListener("change", () => {
    const next = Core.setDivisor(state, Number(divisorInput.value));
    if (next.divisor === state.divisor) return;
    state = next;
    render();
  });
  standardBtn.addEventListener("click", () => {
    state = Core.useStandardDivisor(state);
    render();
  });
  newBtn.addEventListener("click", () => {
    focusKey = null;
    state = Core.start({ seats: state.seats, states: state.states });
    render();
  });

  state = Core.start({});
  render();
})();
