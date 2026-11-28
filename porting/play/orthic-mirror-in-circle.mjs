// Orthic Mirror In Circle: slide the four diameter points into two configurations.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs orthic-mirror-in-circle
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for point ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 8 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");

  // First configuration: spread Q and R along the diameter. The crossing X
  // slides along the highlighted chord, with CT still passing through it.
  await drag("Q", 0, -24);
  await drag("R", 12, 26);
  log("spread out:", await text("#status"));
  await shot("spread");

  // Second configuration: hint on, and R pulled near P so X moves far out.
  await page.check("#hintBox");
  await drag("R", 0, -42);
  log("near P with hint:", await text("#status"));
  await shot("near-p");

  if (!first) return; // dark run only needs the two configurations

  // Every option in both directions.
  await page.check("#namesBox");
  await page.uncheck("#namesBox");
  await page.uncheck("#hintBox");
  await page.check("#hintBox");
  log("options toggled:", await text("#status"));
  await shot("options");

  // Keyboard only: focus must stay on the handle after two arrow presses.
  await handle("P").focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrows:", focused);
  log("status after keyboard:", await text("#status"));
  await shot("keyboard");

  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};
