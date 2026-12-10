// TwoPairsOfParallelsInQuadrilateral: drag the corners to two different
// quadrilaterals, showing the hint angles and names.  This is an
// illustration, so there is no win or loss to play through.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs two-pairs-of-parallels-in-quadrilateral
export default async ({ page, first, log, shot, idle, text }) => {
  const corner = (name) => page.locator(`#board [aria-label^="Corner ${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await corner(name).boundingBox();
    if (!box) throw new Error(`no handle for corner ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // First configuration: pull B up and turn on the hint angles.
  await drag("B", 6, -34);
  await page.click("#hint");
  log("first shape:", await text("#status"));
  await shot("first");

  // Second configuration: reset, turn the hint off, and pull C in/up.
  await page.click("#resetBtn");
  await page.click("#hint");
  await drag("C", -28, -30);
  log("second shape:", await text("#status"));
  await shot("second");

  if (!first) return; // the dark run only needs the two screenshots

  // Two keyboard-only moves: focus must stay on the moved corner, and the
  // green EF line must stay parallel to BC (the status says so).
  await corner("C").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // Press every control in a player's order, in both directions.
  await page.click("#names");
  await page.click("#names");
  await page.click("#hint");
  await page.click("#hint");
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
};
