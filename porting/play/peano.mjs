// Peano: walk all five levels, both curve checkboxes, all four authors and
// the board's keyboard controls. Then show the densest maze at level 5.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs peano
export default async ({ page, first, log, shot, idle, text }) => {
  await idle("#board .curve");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("level 1 of 5") || !opening.includes("Peano"))
    throw new Error("the page did not start at Peano level 1");
  if (await page.locator("#status.done").count())
    throw new Error("a fresh picture must not be marked done");
  await page.locator("#board").scrollIntoViewIfNeeded();
  await shot("open");

  // Click the picture and the Next button: the level climbs 1..5 then wraps.
  await page.click("#board", { position: { x: 40, y: 40 } });
  log("after a click on the board:", await text("#status"));
  for (let level = 3; level <= 5; level++) {
    await page.click("#nextBtn");
    const now = await text("#status");
    log(`after Next to ${level}:`, now.slice(0, 110));
    if (!now.includes(`level ${level} of 5`)) throw new Error(`level ${level} was not reached`);
  }
  const dense = await page.locator("#board .curve").getAttribute("d");
  if (!dense || dense.length < 100000) throw new Error("the level-5 curve is missing");
  await page.click("#nextBtn");
  const wrapped = await text("#status");
  log("after wrapping:", wrapped.slice(0, 110));
  if (!wrapped.includes("level 1 of 5")) throw new Error("the level did not wrap to 1");

  if (first) {
    // Change every option in both directions. A different author returns the
    // picture to level 1, exactly as SetAuthor does in the applet.
    for (const [value, label] of [["w1", "Wunderlich 1"], ["w2", "Wunderlich 2"], ["w3", "Wunderlich 3"], ["peano", "Peano"]]) {
      await page.check(`input[name="author"][value="${value}"]`);
      const now = await text("#status");
      log(`author ${value}:`, now.slice(0, 100));
      if (!now.includes(label) || !now.includes("level 1 of 5"))
        throw new Error(`author ${value} did not switch and reset`);
    }
    await page.uncheck("#curveBox");
    log("curve off:", await text("#status"));
    if ((await page.locator("#board .curve").getAttribute("d")) !== "")
      throw new Error("the blue curve did not disappear");
    await page.check("#curveBox");
    await page.uncheck("#mazeBox");
    log("maze off:", await text("#status"));
    await page.check("#mazeBox");
    log("maze on:", await text("#status"));
    if ((await page.locator("#board .wall").getAttribute("d")) === "")
      throw new Error("the maze walls did not appear");

    // Two keyboard moves must leave focus on the board after the redraw.
    await page.locator("#board").focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("ArrowUp");
    const focused = await page.evaluate(() => document.activeElement?.id || "");
    log("focus after two keyboard moves:", focused);
    if (focused !== "board") throw new Error("keyboard focus left the board");
    log("after keyboard moves:", (await text("#status")).slice(0, 110));
  }

  // Largest option values: Wunderlich 3, both drawings on, level 5.
  await page.check('input[name="author"][value="w3"]');
  await page.check("#curveBox");
  await page.check("#mazeBox");
  for (let i = 0; i < 4; i++) await page.click("#nextBtn");
  const densest = await text("#status");
  log("largest options:", densest.slice(0, 130));
  if (!densest.includes("Wunderlich 3") || !densest.includes("level 5 of 5"))
    throw new Error("the largest options were not reached");
  if (!(await page.locator("#status.done").count()))
    throw new Error("an explored picture must be marked done");
  await page.locator("#board").scrollIntoViewIfNeeded();
  await shot("level5-maze");

  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset.slice(0, 110));
  if (!reset.includes("Wunderlich 3") || !reset.includes("level 1 of 5"))
    throw new Error("Reset did not return to level 1 keeping the author");
};
