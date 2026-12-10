// Webster's Apportionment Method demo: change a population with the
// keyboard, then nudge the divisor down until the rounded quotas add up.
// No win or loss — reaching the exact total is the goal of the hunt.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs webster

export default async ({ page, first, log, shot, text }) => {
  log("initial:", await text("#status"));
  await shot("start");

  // Keyboard: focus the first population handle and move it with arrows.
  const handle = page.locator("#board .geom-handle").first();
  await handle.focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowRight");
  log("after 5 ArrowRight on the handle:", await handle.getAttribute("aria-label"));
  log("focus is still on the handle:", await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || ""));
  await shot("keyboard");

  // Back to the starting country, then hunt the divisor down by hundredths.
  await page.click("#resetBtn");
  log("after reset:", await text("#status"), "| divisor:", await page.inputValue("#divisorInput"));
  for (let i = 0; i < 6; i++) await page.click("#divisorLess");
  log("after 6 smaller-divisor clicks:", await text("#status"), "| divisor:", await page.inputValue("#divisorInput"));
  log("status class:", await page.getAttribute("#status", "class"));
  await shot("exact");

  if (first) {
    // The divisor at both ends of its range.
    await page.fill("#divisorInput", "1");
    await page.locator("#divisorInput").press("Tab");
    log("divisor 1:", await text("#status"), "| rounded total:", await page.locator(".apportion-table tr.totals td").last().textContent());
    log("smaller-divisor button disabled at the minimum:", await page.locator("#divisorLess").isDisabled());
    await shot("divisor-min");

    await page.fill("#divisorInput", "1000");
    await page.locator("#divisorInput").press("Tab");
    log("divisor 1000:", await text("#status"));
    log("larger-divisor button disabled at the maximum:", await page.locator("#divisorMore").isDisabled());
    await shot("divisor-max");

    // Drag the first handle with the pointer.
    await page.click("#resetBtn");
    const box = await handle.boundingBox();
    if (box) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2, { steps: 5 });
      await page.mouse.up();
      log("after dragging the handle:", await handle.getAttribute("aria-label"));
      await shot("dragged");
    }

    // Seats down to the minimum and back, states up to the maximum and back.
    await page.click("#resetBtn");
    for (let i = 0; i < 22; i++) await page.click("#seatsLess");
    log("seats at minimum:", await text("#seatsOut"), "| fewer-seats disabled:", await page.locator("#seatsLess").isDisabled(), "|", await text("#status"));
    for (let i = 0; i < 22; i++) await page.click("#seatsMore");
    log("seats restored:", await text("#seatsOut"));

    for (let i = 0; i < 23; i++) await page.click("#statesMore");
    log("states at maximum:", await text("#statesOut"), "| more-states disabled:", await page.locator("#statesMore").isDisabled());
    await shot("max-states");
    for (let i = 0; i < 23; i++) await page.click("#statesLess");
    log("states restored:", await text("#statesOut"), "|", await text("#status"));
    await shot("options");

    // Finish on the exact total again.
    await page.click("#resetBtn");
    for (let i = 0; i < 6; i++) await page.click("#divisorLess");
    log("final:", await text("#status"));
    await shot("refitted");
  }
};
