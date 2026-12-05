// Shadow: explore the one slider to a finished ("done") state, then put every
// option at its largest value, use the keyboard alone, and press every button.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs shadow
export default async ({ page, first, log, shot, idle, text }) => {
  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");

  // Word picture of the thing the illusion rests on: the balls are pinned and
  // only the shadows move. Read their drawn centres before and after a jump.
  const ballCentres = () => page.$$eval("#board .ball", (els) =>
    els.map((e) => `${e.getAttribute("cx")},${e.getAttribute("cy")}`).join(" | "));
  const shadowCentres = () => page.$$eval("#board .shadow", (els) =>
    els.map((e) => `${e.getAttribute("cx")},${e.getAttribute("cy")}`).join(" | "));
  const beforeBalls = await ballCentres();
  const beforeShadows = await shadowCentres();
  log("balls at the start:", beforeBalls);
  log("shadows at the start:", beforeShadows);

  // The three telling positions, in the order a player would try them. This
  // visits 0, 30 and 50, which finishes the demo's exploration.
  for (const m of ["0", "30", "50"]) {
    await page.click(`[data-move="${m}"]`);
    log(`jumped to ${m}:`, await text("#status"));
  }
  const afterBalls = await ballCentres();
  const afterShadows = await shadowCentres();
  log("balls after the slider:", afterBalls, afterBalls === beforeBalls ? "(unchanged, as the page says)" : "(MOVED - unexpected)");
  log("shadows after the slider:", afterShadows, afterShadows !== beforeShadows ? "(they moved)" : "(did not move - unexpected)");
  log("status classes after visiting both ends and the middle:", await page.getAttribute("#status", "class"));
  log("done state:", (await page.getAttribute("#status", "class")).includes("done") ? "reached" : "NOT reached");
  await shot("done");

  if (!first) return; // the dark run only needs the two screenshots above

  // Every option at its largest value: both slider controls at 50, both
  // drawing switches on. Number and range inputs are set through their DOM
  // events so the page's own clamping is exercised, not bypassed.
  await page.evaluate(() => {
    const r = document.getElementById("moveRange");
    r.value = "50";
    r.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.locator("#moveNum").fill("50");
  await page.locator("#moveNum").evaluate((el) => el.dispatchEvent(new Event("change", { bubbles: true })));
  await page.check("#floorBox");
  await page.check("#guidesBox");
  log("all options largest:", await text("#status"), "| number box:", await page.inputValue("#moveNum"));
  await shot("largest");

  // Change the numeric option in both directions: below Min and above Max.
  // The core clamps to 0..50, so neither value may escape the range.
  await page.locator("#moveNum").fill("-5");
  await page.locator("#moveNum").evaluate((el) => el.dispatchEvent(new Event("change", { bubbles: true })));
  log("a value below Min:", await text("#status"), "| clamped number box:", await page.inputValue("#moveNum"));
  await page.locator("#moveNum").fill("60");
  await page.locator("#moveNum").evaluate((el) => el.dispatchEvent(new Event("change", { bubbles: true })));
  log("a value above Max:", await text("#status"), "| clamped number box:", await page.inputValue("#moveNum"));
  // And the native range, to its minimum and back to its maximum.
  await page.evaluate(() => {
    const r = document.getElementById("moveRange");
    r.value = "0";
    r.dispatchEvent(new Event("input", { bubbles: true }));
  });
  log("range at its minimum:", await text("#status"));
  await page.evaluate(() => {
    const r = document.getElementById("moveRange");
    r.value = "50";
    r.dispatchEvent(new Event("input", { bubbles: true }));
  });
  log("range at its maximum:", await text("#status"));

  // Keyboard only: two arrow keys on the Geom handle, and the focus must
  // still be on that handle afterwards. Start from the middle so both presses
  // have room to move.
  await page.click('[data-move="30"]');
  const handle = page.locator("#board .geom-handle");
  await handle.focus();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowDown");
  const focus = await page.evaluate(() => ({
    cls: document.activeElement?.getAttribute("class") || "",
    label: document.activeElement?.getAttribute("aria-label") || "",
  }));
  log("focus after two arrow keys:", focus.cls || "(none)", "|", focus.label);
  log("status after keyboard:", await text("#status"), "| number box:", await page.inputValue("#moveNum"));
  await shot("keyboard");

  // Press every button the page has, in the order a player would.
  await page.click("#minusBtn");
  log("minus:", await text("#status"), "| number box:", await page.inputValue("#moveNum"));
  await page.click("#plusBtn");
  log("plus:", await text("#status"), "| number box:", await page.inputValue("#moveNum"));
  for (const m of ["0", "30", "50"]) {
    await page.click(`[data-move="${m}"]`);
    log(`preset ${m}:`, await text("#status"));
  }
  await page.click("#newBtn");
  log("Reset:", await text("#status"), "| status classes:", await page.getAttribute("#status", "class"));
  await shot("reset");

  // Both drawing switches, off and back on.
  await page.uncheck("#floorBox");
  await page.uncheck("#guidesBox");
  log("floor tiles and guide lines hidden: both layers stay in the DOM but are switched off");
  await page.check("#floorBox");
  await page.check("#guidesBox");
  log("floor and guides shown again:", await text("#status"));
};
