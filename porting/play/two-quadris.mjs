// Two Quadris: drag the points on the circle to two different configurations.
// This is an illustration, so there is no win or loss to play through.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs two-quadris
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (label) => page.locator(`#board [aria-label^="${label}"]`);
  const drag = async (label, dx, dy) => {
    const box = await handle(label).boundingBox();
    if (!box) throw new Error(`no handle for ${label}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // First configuration: pull A round the circle, with diagonals off.
  await drag("Point A", 6, 28);
  await page.click("#diagonals");
  log("first shape:", await text("#status"));
  await shot("first");

  // Second configuration: reset, resize with R, move the centre a little,
  // and turn the extended lines off to show plain segments.
  await page.click("#resetBtn");
  await drag("Radius point R", 0, 16);
  await drag("Point D", 16, -8);
  await page.click("#extendLines");
  log("second shape:", await text("#status"));
  await shot("second");

  if (!first) return; // the dark run only needs the two screenshots

  // Two keyboard-only moves: focus must stay on the moved point.
  await handle("Point A").focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // Press every control in a player's order, in both directions.
  await page.click("#extendLines");
  await page.click("#names");
  await page.click("#names");
  await page.click("#diagonals");
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
};
