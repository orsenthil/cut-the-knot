#!/usr/bin/env node
"use strict";

/*
 * Browser test for the player's record, end to end:
 *
 *   NODE_PATH=$(npm root -g) node porting/check-profile-ui.mjs [screenshot-dir]
 *
 * Plays Coins in a Row to the end (a page that reports its own plays), wins
 * the Tower of Hanoi (a page that reports nothing: its #status is watched),
 * then checks the profile page and the home page show both, at phone width,
 * with no page errors and no sideways scrolling.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { serveRepo, launch } from "./lib/browser.mjs";

const shots = process.argv[2] || null;
const { server, port } = await serveRepo();
const base = `http://127.0.0.1:${port}`;
const browser = await launch();
let failed = false;

function check(label, ok, detail = "") {
  if (ok) console.log(`ok   ${label}`);
  else {
    console.error(`FAIL ${label}${detail ? `: ${detail}` : ""}`);
    failed = true;
  }
}

const readRecord = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("coolmaths-profile-v1") || "null"));

try {
  const context = await browser.newContext({ viewport: { width: 375, height: 800 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  /* ---- coins: reports its own plays and positions ---- */

  await page.goto(`${base}/games/coins/`);
  await page.waitForSelector(".coin.end");
  for (let guard = 0; guard < 30; guard++) {
    if (await page.evaluate(() => over)) break;
    const end = page.locator(".coin.end").first();
    if (await end.count()) await end.click();
    await page.waitForTimeout(150);
  }
  check("coins: the game was played to the end", await page.evaluate(() => over));
  await page.evaluate(() => Track.flush());

  let record = await readRecord(page);
  const coins = record.progress.coins;
  check("coins: one visit, one play", coins.opens === 1 && coins.plays === 1, JSON.stringify(coins));
  check("coins: the outcome is one of win, loss or draw", ["win", "loss", "draw"].includes(record.sessions[0].outcome));
  check("coins: the options were kept", coins.lastOptions && coins.lastOptions.coins >= 2);
  check(
    "coins: the last position is the finished board",
    record.live.slug === "coins" && record.live.state.left.every((x) => x === 0) && /You \d+/.test(record.live.status),
    JSON.stringify(record.live),
  );
  check(
    "coins: the saved scores match the page",
    await page.evaluate((s) => game.scores.x === s.x && game.scores.y === s.y, record.live.state.scores),
  );

  /* ---- hanoi: reports nothing itself ---- */

  await page.goto(`${base}/games/hanoi/`);
  await page.waitForFunction(() => window.Track);
  // Whatever the page does, a win shows as #status.win; that is all Track sees.
  await page.evaluate(() => document.getElementById("status").classList.add("win"));
  await page.waitForFunction(() => {
    const r = JSON.parse(localStorage.getItem("coolmaths-profile-v1") || "{}");
    return r.progress && r.progress.hanoi && r.progress.hanoi.wins === 1;
  });
  await page.evaluate(() => document.getElementById("status").classList.remove("win"));
  await page.evaluate(() => document.getElementById("status").classList.add("lose"));
  await page.waitForFunction(() => JSON.parse(localStorage.getItem("coolmaths-profile-v1")).progress.hanoi.losses === 1);
  record = await readRecord(page);
  const hanoi = record.progress.hanoi;
  check("hanoi: a win and a loss were seen from #status", hanoi.plays === 2 && hanoi.completed === 1, JSON.stringify(hanoi));

  /* ---- favorite & share on game page ---- */

  await page.click(".fav-btn");
  await page.waitForFunction(() => document.querySelector(".fav-btn")?.getAttribute("aria-pressed") === "true");
  record = await readRecord(page);
  check("hanoi: favoriting saves to Track", record.progress.hanoi.favorite === true);

  await page.click(".share-btn");
  await page.waitForSelector(".share-backdrop:not([hidden])");
  const shareUrl = await page.inputValue("#shareUrlInput");
  check("share: uses canonical direct-play URL", shareUrl === "https://coolmaths.ai/games/hanoi/", shareUrl);
  const socialHrefs = await page.locator(".share-social").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  check(
    "share: links to social platforms with encoded game URL",
    socialHrefs.length >= 5 && socialHrefs.every((h) => h.includes(encodeURIComponent("https://coolmaths.ai/games/hanoi/"))),
    socialHrefs.join(" "),
  );
  await page.click(".share-close");
  await page.waitForSelector(".share-backdrop[hidden]", { state: "attached" });

  /* ---- pages with no win or loss ---- */

  const progressOf = (slug) => page.evaluate((s) => (JSON.parse(localStorage.getItem("coolmaths-profile-v1")).progress || {})[s], slug);

  // A demo counts as finished once it has been explored: 30 seconds and
  // three touches of the play area. The clock is the browser's, moved by hand.
  await page.clock.install();
  await page.goto(`${base}/games/ducci/`);
  await page.waitForFunction(() => window.Track);
  await page.clock.fastForward(40_000);
  check("demo: time alone does not finish it", ((await progressOf("ducci")) || {}).completed === 0);
  for (let i = 0; i < 3; i++) await page.locator(".stage").first().dispatchEvent("pointerdown");
  await page.clock.fastForward(2_000);
  await page.waitForFunction(() => JSON.parse(localStorage.getItem("coolmaths-profile-v1")).progress.ducci.completed === 1);
  for (let i = 0; i < 5; i++) await page.locator(".stage").first().dispatchEvent("pointerdown");
  await page.clock.fastForward(60_000);
  check("demo: explored counts once per visit", (await progressOf("ducci")).completed === 1 && (await progressOf("ducci")).plays === 1);

  // A game is never finished just by being looked at.
  await page.goto(`${base}/games/kayles/`);
  await page.waitForFunction(() => window.Track);
  for (let i = 0; i < 5; i++) await page.locator(".stage").first().dispatchEvent("pointerdown");
  await page.clock.fastForward(120_000);
  check("game: poking at it for two minutes is not finishing it", (await progressOf("kayles")).completed === 0 && (await progressOf("kayles")).plays === 0);

  // The quiz has no end: ten answers make a play, and the best streak is kept.
  await page.goto(`${base}/games/maths-quiz/`);
  await page.waitForFunction(() => window.Track);
  for (let i = 0; i < 10; i++) {
    await page.fill("#answer", String(await page.evaluate(() => problem.answer)));
    await page.keyboard.press("Enter");
  }
  await page.waitForFunction(() => (JSON.parse(localStorage.getItem("coolmaths-profile-v1")).progress["maths-quiz"] || {}).completed === 1);
  const quiz = await progressOf("maths-quiz");
  check("quiz: ten answers are one finished play with a streak of ten", quiz.plays === 1 && quiz.best && quiz.best.streak === 10, JSON.stringify(quiz));

  /* ---- the profile page ---- */

  for (const scheme of ["light", "dark"]) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(`${base}/profile/`);
    await page.waitForSelector(".pick");
    if (shots) await page.screenshot({ path: join(shots, `profile-${scheme}.png`), fullPage: true });
  }
  check("profile: five pages played", (await page.textContent("#statTried")).startsWith("5 of "));
  check("profile: all are listed", (await page.locator(".tried tbody tr").count()) === 5);
  // Hanoi, the demo and the quiz for certain; coins only if the player won it.
  check("profile: the finished ones are counted", Number(await page.textContent("#statDone")) >= 3, await page.textContent("#statDone"));
  check("profile: three suggestions", (await page.locator("#next .pick").count()) === 3);
  const suggested = await page.locator("#next .pick h3 a").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  check("profile: nothing played is suggested", !suggested.some((h) => /\/(coins|hanoi)\//.test(h)), suggested.join(" "));
  check("profile: favorited game appears in Favorite games", (await page.locator('#favorites .pick h3 a[href$="hanoi/index.html"]').count()) === 1);
  check("profile: leagues section stays hidden before 10 plays", await page.locator("#leaguesSection").isHidden());

  // Seed Bronze (10), Silver (100), and Gold (1000) play counts and verify rendering
  await page.evaluate(() => {
    const r = JSON.parse(localStorage.getItem("coolmaths-profile-v1"));
    r.progress.hanoi.plays = 12;
    r.progress.coins.plays = 120;
    r.progress.kayles.plays = 1005;
    localStorage.setItem("coolmaths-profile-v1", JSON.stringify(r));
  });
  await page.reload();
  await page.waitForSelector("#leaguesSection:not([hidden])");
  check("profile: Gold League shows kayles", (await page.locator('.league-group.gold a[href$="kayles/index.html"]').count()) === 1);
  check("profile: Silver League shows coins", (await page.locator('.league-group.silver a[href$="coins/index.html"]').count()) === 1);
  check("profile: Bronze League shows hanoi", (await page.locator('.league-group.bronze a[href$="hanoi/index.html"]').count()) === 1);
  check("profile: played table shows league pills", (await page.locator(".tried .league-pill").count()) === 3);
  check("profile: the header links here", (await page.locator('.site-header nav a[href$="profile/index.html"]').count()) === 1);
  check(
    "profile: no sideways scrolling at 375px",
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  );

  /* ---- the home page ---- */

  await page.goto(`${base}/`);
  await page.waitForSelector("#forYou:not([hidden])");
  check("home: suggests a next game", /Next for you/.test(await page.textContent("#forYou")));
  check("home: no sideways scrolling at 375px", await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  if (shots) await page.screenshot({ path: join(shots, "home.png") });

  /* ---- a copy of the record ---- */

  await page.goto(`${base}/profile/`);
  const [download] = await Promise.all([page.waitForEvent("download"), page.click("#download")]);
  const saved = JSON.parse(readFileSync(await download.path(), "utf8"));
  check("download: the file is named for what it is", download.suggestedFilename() === "coolmaths-record.json");
  check("download: it holds both games and the plays", saved.progress.coins && saved.progress.hanoi && saved.sessions.length >= 2 && saved.keptIn === "this browser");
  check("profile: links to the privacy page", (await page.locator('a[href$="privacy/index.html"]').count()) >= 1);

  await page.goto(`${base}/privacy/`);
  check("privacy: the page loads with the site's header", (await page.locator(".site-header").count()) === 1 && /Privacy/.test(await page.textContent("h1")));
  check("privacy: no sideways scrolling at 375px", await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  if (shots) await page.screenshot({ path: join(shots, "privacy.png"), fullPage: true });

  /* ---- forgetting ---- */

  await page.goto(`${base}/profile/`);
  page.once("dialog", (d) => d.accept());
  await page.click("#forget");
  await page.waitForSelector("#tried .empty");
  record = await readRecord(page);
  check("profile: forgetting empties the record", Object.keys(record.progress).length === 0 && record.live === null);

  check("no page errors", errors.length === 0, errors.join(" | "));
  await context.close();
} finally {
  await browser.close();
  server.close();
}
process.exit(failed ? 1 : 0);
