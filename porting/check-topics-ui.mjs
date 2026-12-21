#!/usr/bin/env node
"use strict";

/*
 * Browser test for the dense single-page Topic Directory (topics/index.html).
 *
 *   NODE_PATH=$(npm root -g) node porting/check-topics-ui.mjs [screenshot-dir]
 */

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

try {
  /* ------------------------------------------------- 1. Desktop (1280px) */

  const desktopCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await desktopCtx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  const t0 = Date.now();
  await page.goto(`${base}/topics/index.html`);
  await page.waitForSelector("details.topic");
  const loadMs = Date.now() - t0;

  check("desktop: loads within 2 seconds", loadMs < 2000, `${loadMs} ms`);
  check("desktop: has one <main>, a <search>, and a skip link", (await page.locator("main").count()) === 1 && (await page.locator("search").count()) === 1 && (await page.locator(".skip-link").count()) === 1);
  check("desktop: renders all 5 mathematical branches", (await page.locator("section.branch").count()) === 5);
  check("desktop: left outline is visible with >= 30 topics", (await page.locator("#outline a[data-jump-topic]").count()) >= 30);

  // Lazy hydration: Triangles is collapsed on initial load (not hydrated yet)
  const triHydratedBefore = await page.getAttribute("#topic-triangles", "data-hydrated");
  check("desktop: large topics are lazily hydrated (Triangles starts unhydrated)", triHydratedBefore !== "1");

  // Click Triangles in outline -> opens and hydrates with difficulty sub-groups
  await page.click('#outline a[data-jump-topic="triangles"]');
  await page.waitForSelector('#topic-triangles[data-hydrated="1"] .item');
  const triSubgroups = await page.locator("#topic-triangles .subgroup-title").count();
  check("desktop: clicking outline opens & hydrates Triangles with difficulty sub-groups", triSubgroups >= 2, `subgroups=${triSubgroups}`);

  // Live search across 1,276+ games
  const tSearch = Date.now();
  await page.fill("#topicSearch", "hex 7");
  await page.waitForFunction(() => /Hex 7/i.test(document.getElementById("directory").textContent));
  check("desktop: instant search finds Hex 7 in < 500ms", Date.now() - tSearch < 500);
  check("desktop: search updates URL ?q=", new URL(page.url()).searchParams.get("q") === "hex 7");

  // Clear search and test Expand all / Collapse all
  await page.fill("#topicSearch", "");
  await page.waitForTimeout(200);
  await page.click("#toggleAll");
  const allOpen = await page.evaluate(() => [...document.querySelectorAll("details.topic")].every((d) => d.open));
  check("desktop: Expand all opens every topic", allOpen);
  await page.click("#toggleAll");
  const allClosed = await page.evaluate(() => [...document.querySelectorAll("details.topic")].every((d) => !d.open));
  check("desktop: Collapse all closes every topic", allClosed);

  check("desktop: no sideways scrolling", await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  check("desktop: no page errors", errors.length === 0, errors.join(" | "));
  if (shots) {
    await page.goto(`${base}/topics/index.html`);
    await page.waitForSelector("details.topic");
    await page.screenshot({ path: join(shots, "topics-desktop.png") });
  }
  await desktopCtx.close();

  /* --------------------------------------------------- 2. Mobile (375px) */

  const mobileCtx = await browser.newContext({ viewport: { width: 375, height: 800 } });
  const mPage = await mobileCtx.newPage();
  const mErrors = [];
  mPage.on("pageerror", (e) => mErrors.push(e.message));
  mPage.on("console", (m) => m.type() === "error" && mErrors.push(m.text()));

  await mPage.goto(`${base}/topics/index.html`);
  await mPage.waitForSelector("details.topic");
  const mobileOpen = await mPage.evaluate(() => [...document.querySelectorAll("details.topic")].filter((d) => d.open).length);
  check("mobile: topics start collapsed for fast thumb scanning", mobileOpen === 0, `open=${mobileOpen}`);
  check("mobile: branch jump strip is visible", await mPage.locator("#branchStrip").isVisible());
  check("mobile: no sideways scrolling at 375px", await mPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));

  // Deep link opens the linked topic on mobile
  await mPage.goto(`${base}/topics/index.html#game-strategy`);
  await mPage.waitForSelector('#topic-game-strategy[open] .item');
  check("mobile: #game-strategy deep link opens and hydrates that topic", (await mPage.locator("#topic-game-strategy .item").count()) >= 20);

  // Double text size check at 375px
  await mPage.evaluate(() => { document.documentElement.style.fontSize = "32px"; });
  await mPage.waitForTimeout(100);
  check("mobile: no sideways scrolling at 2x text size", await mPage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  check("mobile: no page errors", mErrors.length === 0, mErrors.join(" | "));

  if (shots) {
    await mPage.evaluate(() => { document.documentElement.style.fontSize = ""; });
    await mPage.goto(`${base}/topics/index.html`);
    await mPage.waitForSelector("details.topic");
    await mPage.screenshot({ path: join(shots, "topics-mobile.png") });
  }
  await mobileCtx.close();
} finally {
  await browser.close();
  server.close();
}

process.exit(failed ? 1 : 0);
