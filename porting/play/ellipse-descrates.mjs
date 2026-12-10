// EllipseDescrates: move P and reshape the ellipse in two configurations.
// This is an illustration, so there is no win or loss to play through.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs ellipse-descrates
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (label) => page.locator(`#board [aria-label^="${label}"]`);
  const drag = async (label, dx, dy) => {
    const box = await handle(label).boundingBox();
    if (!box) throw new Error(`no handle for ${label}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 14 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // First configuration: slide P round the ellipse, show everything, check.
  await drag("Point P", 40, 26);
  await page.click("#namesBtn");
  await page.click("#conjBtn");
  await page.click("#checkBtn");
  log("first shape:", await text("#status"));
  await shot("first");

  // Second configuration: reshape the ellipse (conjugate diameters stay on
  // through Reset, and P rides round at its diagonal), and check again.
  await page.click("#resetBtn");
  await drag("Ellipse corner 2", -35, 18);
  await page.click("#checkBtn");
  log("second shape:", await text("#status"));
  await shot("second");

  if (!first) return; // the dark run only needs the two screenshots

  // Two keyboard-only moves: focus must stay on P after the redraw.
  await handle("Point P").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // Press every control in a player's order, in both directions.
  await page.click("#namesBtn");
  await page.click("#namesBtn");
  await page.click("#conjBtn");
  await page.click("#conjBtn");
  await page.click("#checkBtn");
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
};
