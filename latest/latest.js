"use strict";

/*
 * The latest games: the catalogue, newest first, grouped by the day each
 * game was added (its "added" date in meta.json). Within a day the game
 * added last, the one with the largest "order", comes first.
 *
 * Like the home page it is written for a catalogue of a thousand or more:
 * it shows FIRST games and "Show earlier games" adds the next FIRST, so a
 * long list is never built in one go. A day with more games than that
 * simply continues under the same heading.
 */

(function () {
  const FIRST = 30; // games on the page at the start, and added by each press
  const days = new Map();
  const order = new Map(window.COOLMATHS.games.map((g, i) => [g, i]));
  const sorted = window.COOLMATHS.games
    .slice()
    .sort((a, b) => b.added.localeCompare(a.added) || order.get(b) - order.get(a));
  for (const g of sorted) {
    if (!days.has(g.added)) days.set(g.added, []);
    days.get(g.added).push(g);
  }

  const daysEl = document.getElementById("days");
  const moreEl = document.getElementById("more");
  let shown = 0;

  function dayLabel(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(undefined, {
      weekday: "long", year: "numeric", month: "long", day: "numeric", timeZone: "UTC",
    });
  }

  function card(game) {
    const li = document.createElement("li");
    const img = document.createElement("img");
    img.src = `../games/${game.slug}/thumb.svg`;
    img.alt = "";
    img.width = 320;
    img.height = 200;
    img.loading = "lazy";
    const body = document.createElement("div");
    const h3 = document.createElement("h3");
    const a = document.createElement("a");
    a.href = `../games/${game.slug}/index.html`;
    a.textContent = game.title;
    h3.appendChild(a);
    const p = document.createElement("p");
    p.textContent = game.blurb;
    body.append(h3, p);
    li.append(img, body);
    return li;
  }

  /** The list of the day being filled, so a day split across presses continues. */
  let currentDay = null;
  let currentList = null;

  function startDay(iso) {
    const section = document.createElement("section");
    const h2 = document.createElement("h2");
    const time = document.createElement("time");
    time.dateTime = iso;
    time.textContent = dayLabel(iso);
    const count = document.createElement("span");
    const n = days.get(iso).length;
    count.textContent = n === 1 ? "1 game" : `${n} games`;
    h2.append(time, count);
    currentList = document.createElement("ul");
    currentList.className = "added";
    section.append(h2, currentList);
    daysEl.appendChild(section);
    currentDay = iso;
  }

  /** Add the next FIRST games, starting a new day's heading as the date changes. */
  function showMore() {
    for (const g of sorted.slice(shown, shown + FIRST)) {
      if (g.added !== currentDay) startDay(g.added);
      currentList.appendChild(card(g));
    }
    shown = Math.min(sorted.length, shown + FIRST);
    moreEl.hidden = shown >= sorted.length;
  }

  moreEl.addEventListener("click", showMore);
  showMore();
})();
