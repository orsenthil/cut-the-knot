// Symmetry in a Circle: drag every handle, toggle names, reset, and use the keyboard.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs symmetry-in-circle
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

  await page.check("#namesBox");
  await drag("C", 38, -26);
  log("names on, C dragged:", await text("#status"));
  await shot("names-c-drag");

  await drag("A", -46, 34);
  log("A dragged:", await text("#status"));
  await drag("R", 22, -34);
  await drag("O", -24, 16);
  log("radius and centre dragged:", await text("#status"));
  await shot("moved");

  await page.uncheck("#namesBox");
  await page.click("#resetBtn");
  log("names off, new picture:", await text("#status"));
  await shot("reset");

  if (!first) return; // the dark run only needs the screenshots above

  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Shift+ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after three arrow keys:", focused);
  log("status after keyboard:", await text("#status"));
  await shot("keyboard");

  await handle("C").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown");
  log("status after moving C by keyboard:", await text("#status"));

  await page.check("#namesBox");
  await drag("C", -52, 24);
  await page.uncheck("#namesBox");
  await page.click("#resetBtn");
  log("final:", await text("#status"));
  await shot("final");
};
