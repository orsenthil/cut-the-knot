// Orthocenters of two triangles on one circle: a demo with no win or loss.
// Make two configurations, show the statement/premise/hint layers, then press
// every control in both directions. The status line reports the measured claim.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs orthocenters-in-two-triangles

export default async ({ page, first, log, shot, text }) => {
  const handle = (name) => page.locator(`[aria-label^="Point ${name} of triangle"]`);
  const drag = async (name, fx, fy) => {
    const board = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(board.x + board.width * fx, board.y + board.height * fy, { steps: 10 });
    await page.mouse.up();
  };

  log("opening:", await text("#status"));
  await shot("start");

  // First configuration: two triangles, names and the claim's tick marks.
  await page.click("#namesBox");
  await page.click("#statementBox");
  await drag("C", 0.27, 0.13);
  await drag("D", 0.79, 0.21);
  log("configuration 1 (C and D moved, names and statement shown):", await text("#status"));
  await shot("two-triangles");

  // Second configuration: one triangle with the premise and the hint, so the
  // medial triangle, the right angles and CH = 2 OM are all on screen.
  await page.click("#modeOne");
  await page.click("#premiseBox");
  await page.click("#hintBox");
  await drag("A", 0.26, 0.78);
  log("configuration 2 (one triangle, premise and hint shown):", await text("#status"));
  await shot("one-triangle");

  if (first) {
    // Two keyboard moves must leave the focus on the same handle.
    await handle("C").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowUp");
    const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
    log("focus after two arrow keys:", focused);
    log("after keyboard move:", await text("#status"));
    await shot("keyboard");

    // The only button, then both modes and all four boxes in both directions.
    await page.click("#resetBtn");
    log("after Reset:", await text("#status"));
    await page.click("#modeTwo");
    await page.click("#modeOne");
    await page.click("#modeTwo");
    for (const id of ["#namesBox", "#statementBox", "#premiseBox", "#hintBox"]) {
      await page.click(id);
      await page.click(id);
    }
    log("every control pressed both ways:", await text("#status"));
    await shot("controls");
  }

  await shot("final");
};
