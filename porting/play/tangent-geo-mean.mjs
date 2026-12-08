// Tangent and the Geometric Mean: turn on every overlay, drag a point so Q
// leaves the chord, use the keyboard on the handles, then turn everything
// back off and reset. Run with: NODE_PATH=$(npm root -g) node porting/play.mjs tangent-geo-mean
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for point ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");

  // Every option on, in the applet's order: names, premises, statement, hint.
  await page.check("#namesBox");
  await page.check("#premiseBox");
  await page.check("#statementBox");
  await page.check("#hintBox");
  log("all overlays:", await text("#status"));
  await shot("overlays");

  // Drag P far to the right: Q falls outside AB and the chord is extended.
  await drag("P", 120, 30);
  log("P dragged:", await text("#status"));
  await shot("outside");

  if (!first) return; // the dark run only needs the screenshots above

  // Two keyboard moves while the handle keeps focus.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrows:", focused);
  log("status after keyboard:", await text("#status"));
  await shot("keyboard");

  // Every option back off, in reverse order.
  await page.uncheck("#hintBox");
  await page.uncheck("#statementBox");
  await page.uncheck("#premiseBox");
  await page.uncheck("#namesBox");
  log("all overlays off:", await text("#status"));
  await shot("plain");

  await page.check("#namesBox");
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};
