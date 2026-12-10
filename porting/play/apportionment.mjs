// Apportionment demo: set known populations, tune the divisor until the
// rounded-down column is exact, work every control both ways, push the
// state count and the divisor to their maxima, then start again.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs apportionment

export default async ({ page, first, log, shot, text }) => {
  const downwardTotal = () =>
    page.locator(".app-table tr.totals td:last-child").textContent();
  log("start:", await text("#status"), "| rounded down:", await downwardTotal());
  await shot("start");

  // Known populations: 86, 270 and 85 people, 23 seats.
  for (const [index, value] of [[0, "86"], [1, "270"], [2, "85"]]) {
    const input = page.locator(`input[data-part="population"][data-index="${index}"]`);
    await input.fill(value);
    await input.press("Enter");
  }
  log("after editing populations:", await text("#status"), "| rounded down:", await downwardTotal());

  if (first) {
    // The edited field keeps the focus after the table is redrawn.
    const focused = await page.evaluate(() => document.activeElement.dataset?.part || "");
    log("focus after a keyboard edit:", focused || "(none)");
  }

  await page.fill("#divisorInput", "17.21");
  await page.press("#divisorInput", "Enter");
  log("at divisor 17.21:", await text("#status"), "| rounded down:", await downwardTotal());
  await shot("exact");

  await page.click("#seatsMore");
  await page.click("#seatsLess");
  await page.click("#statesMore");
  await page.click("#statesLess");
  await page.click("#divisorLess");
  await page.click("#divisorMore");
  await page.click("#standardBtn");
  log("after every stepper and the standard divisor:", await text("#status"),
    "| rounded down:", await downwardTotal());
  await shot("controls");

  if (first) {
    // Largest options: 26 states (A to Z) and a divisor of 1000.
    while ((await text("#statesOut")) !== "26") {
      await page.click("#statesMore");
    }
    await page.fill("#divisorInput", "1000");
    await page.press("#divisorInput", "Enter");
    log("at the maxima:", await text("#status"), "| states:", await text("#statesOut"),
      "| divisor:", await page.inputValue("#divisorInput"));
    await shot("maxima");
    await page.click("#statesLess");
    await page.fill("#divisorInput", "1");
    await page.press("#divisorInput", "Enter");
    log("back at the minima:", await text("#status"), "| divisor:", await page.inputValue("#divisorInput"));
  }

  await page.click("#newBtn");
  log("after new populations:", await text("#status"), "| rounded down:", await downwardTotal());
  await shot("reset");
};
