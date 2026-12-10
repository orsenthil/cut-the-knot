// Zollner: two configurations of an illustration with no win or loss.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs zollner
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (which) => page.locator(`#board [aria-label^="End ${which}"]`);
  const setRange = async (sel, value) => {
    await page.locator(sel).evaluate((el, v) => {
      el.value = String(v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, value);
  };
  const dragTo = async (which, boardX, boardY) => {
    const h = handle(which);
    const box = await h.boundingBox();
    const svg = await page.locator("#board").boundingBox();
    if (!box || !svg) throw new Error("no test-line handle or board");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(svg.x + (boardX * svg.width) / 400,
      svg.y + (boardY * svg.height) / 300, { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("at the start, test line on a long line:", await text("#status"));
  await shot("coincident");

  // Turn the test line away from the long lines: the status must give the angle.
  await dragTo("B", 384, 105);
  log("test line dragged:", await text("#status"));
  await shot("turned");

  // Largest settings: fastest interval, longest short lines, fullest grid.
  await setRange("#interval", 195);
  await page.selectOption("#dir", "vertical");
  await page.selectOption("#rotDir", "checker");
  await setRange("#side", 35);
  await setRange("#nx", 18);
  await setRange("#ny", 18);
  await page.uncheck("#running");
  log("largest settings, test line laid afresh:", await text("#status"));
  log("interval disabled while paused:", await page.locator("#interval").isDisabled());
  await shot("max");

  if (!first) return; // the dark run only needs the screenshots above

  // Two arrow-key moves keep the focus on the dot.
  await handle("B").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() =>
    document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused.slice(0, 50));
  log("after keyboard:", await text("#status"));

  // Every option in both directions.
  await page.selectOption("#dir", "horizontal");
  await page.selectOption("#dir", "slanted");
  log("slanted long lines:", await text("#status"));
  await page.selectOption("#rotDir", "alternate");
  await page.selectOption("#rotDir", "same");
  await setRange("#side", 0);
  await setRange("#side", 35);
  await setRange("#nx", 0);
  await setRange("#nx", 18);
  await setRange("#ny", 0);
  await setRange("#ny", 18);
  await setRange("#interval", 0);
  log("slowest interval:", await page.locator("#intervalVal").textContent());
  await page.check("#running");
  log("interval enabled while running:", await page.locator("#interval").isEnabled());
  await page.uncheck("#running");

  await page.click("#stepBtn");
  log("after stepping the turn by hand:", await text("#status"));

  await page.click("#newBtn");
  log("after Reset:", await text("#status"));
  log("reset dir:", await page.locator("#dir").inputValue());
  log("reset side:", await page.locator("#sideVal").textContent());
  log("reset columns/rows:", await page.locator("#nxVal").textContent(),
    await page.locator("#nyVal").textContent());
  log("reset interval:", await page.locator("#intervalVal").textContent());
};
