// Symmedian: drag the corners, show the hint, reach a right angle at C, use the keyboard.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs symmedian
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for point ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");

  await page.check("#hintBox");
  await drag("A", 30, -20);
  log("hint on, A moved:", await text("#status"));
  await shot("hint");

  await page.click("#resetBtn");
  if (!first) return; // the dark run only needs the screenshots above

  await handle("B").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));
  await shot("keyboard");

  await page.uncheck("#namesBox");
  log("names off:", await text("#status"));
  await shot("names-off");
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};
