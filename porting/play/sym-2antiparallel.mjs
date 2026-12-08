// Symmedian and 2 Antiparallels: the opening picture, T dragged along the
// symmedian, a corner dragged, T sent to the symmedian point K, the options
// switched off, then Reset. Run with:
//   NODE_PATH=$(npm root -g) node porting/play.mjs sym-2antiparallel
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (label) => page.locator(`#board [aria-label^="${label}"]`);
  const drag = async (loc, dx, dy) => {
    const box = await loc.boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");

  await drag(handle("Point T"), 12, 25);
  log("T moved:", await text("#status"));
  await page.click("#kBtn");
  log("T at K:", await text("#status"));
  await shot("symmedian-point");
  if (!first) return;

  // Keyboard alone: arrow presses on T, and focus stays on it.
  await handle("Point T").focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  log("focus:", await page.evaluate(() => document.activeElement?.getAttribute("aria-label")));
  log("after keys:", await text("#status"));

  await drag(handle("Corner A"), 30, -40);
  log("A moved:", await text("#status"));
  await page.uncheck("#hintBox");
  await page.uncheck("#namesBox");
  log("options off:", await text("#status"));
  await shot("plain");
  await page.click("#newBtn");
  log("after Reset:", await text("#status"));
  log("options back:", await page.isChecked("#hintBox"), await page.isChecked("#namesBox"));
  // A corner dragged onto the line through the other two: a flat triangle.
  await drag(handle("Corner C"), 0, 200);
  log("after C pulled down:", await text("#status"));
};
