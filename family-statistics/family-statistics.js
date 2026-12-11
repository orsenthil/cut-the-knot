"use strict";

/*
 * The page for Family Statistics: drawing and input only; the random
 * families and the counting are in family-statistics-core.js. The play area
 * is the applet's table (families by number of children and number of
 * boys) with its totals and averages underneath. This is a demonstration:
 * nothing is won or lost, and the experiment counts as done once a
 * thousand families have been added.
 */

(function () {
  const Core = FamilyStatisticsCore;
  const bodyEl = document.getElementById("rows");
  const lastEl = document.getElementById("last");
  const statusEl = document.getElementById("status");
  const addButtons = Array.from(document.querySelectorAll("button[data-add]"));
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* One cell per possible family; the cells a family cannot reach (more
     boys than children) stay empty. */
  const cells = [];
  const sizeCells = [];
  for (let n = 0; n <= Core.MAX_CHILDREN; n++) {
    const tr = document.createElement("tr");
    const th = document.createElement("th");
    th.scope = "row";
    th.textContent = String(n);
    tr.appendChild(th);
    const row = [];
    for (let b = 0; b <= Core.MAX_CHILDREN; b++) {
      const td = document.createElement("td");
      if (b > n) td.className = "none";
      else row.push(td);
      tr.appendChild(td);
    }
    const total = document.createElement("td");
    total.className = "total";
    tr.appendChild(total);
    bodyEl.appendChild(tr);
    cells.push(row);
    sizeCells.push(total);
  }

  const put = (id, value) => {
    document.getElementById(id).textContent = String(value);
  };

  function render() {
    const t = Core.totals(state);
    const a = Core.averages(state);

    state.rows.forEach((row, n) => {
      row.forEach((count, b) => {
        cells[n][b].textContent = String(count);
        cells[n][b].classList.toggle("newest",
          t.families > 0 && state.last.b === b && state.last.b + state.last.g === n);
      });
      sizeCells[n].textContent = String(t.sizes[n]);
    });

    put("families", t.families);
    put("children", t.children);
    put("avgChildren", Core.format3(a.children));
    put("boys", t.boys);
    put("avgBoys", Core.format3(a.boys));
    put("girls", t.girls);
    put("avgGirls", Core.format3(a.girls));
    put("sisBoy", Core.format3(a.sistersPerBoy));
    put("sisGirl", Core.format3(a.sistersPerGirl));
    lastEl.textContent = `(Last family: boys ${state.last.b}, girls ${state.last.g})`;

    if (window.Track) window.Track.state(state);
  }

  /** What the newest press did, in words. */
  function report(count) {
    const t = Core.totals(state);
    const a = Core.averages(state);
    const added = count === 1
      ? `Added 1 family with ${state.last.b} ${state.last.b === 1 ? "boy" : "boys"} and ${state.last.g} ${state.last.g === 1 ? "girl" : "girls"}.`
      : `Added ${count} families.`;
    const all = ` ${t.families} in all.`;
    const boy = t.boys ? `a boy has ${Core.format3(a.sistersPerBoy)}` : "there is no boy yet";
    const girl = t.girls ? `a girl has ${Core.format3(a.sistersPerGirl)}` : "there is no girl yet";
    say(`${added}${all} Average sisters so far: ${boy}, ${girl}.`, Core.result(state));
  }

  for (const button of addButtons) {
    button.addEventListener("click", () => {
      const count = Number(button.dataset.add);
      const next = Core.run(state, count);
      if (!next) return;
      state = next;
      render();
      report(count);
    });
  }

  resetBtn.addEventListener("click", () => {
    state = Core.start();
    render();
    say("All counts are back to zero. Add some families.", null);
  });

  render();
  say("Add some families, then compare the sisters of a boy with the sisters of a girl.", null);
})();
