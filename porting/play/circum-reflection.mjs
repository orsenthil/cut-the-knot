// Circum Reflection: a drawing, not a game. Make two configurations, turn
// every one of the applet's four switches both ways, move a dot with the
// keyboard alone and press Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs circum-reflection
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
    if (first) await idle();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");

  // Configuration 1: a tidy triangle and P moved well away from the centre.
  await drag("A", 36, -24);
  await drag("P", 52, 30);
  log("configuration 1:", await text("#status"));
  await shot("open");

  if (first) {
    // Every applet switch, both ways: circles off, perpendiculars and
    // cross points on, circles back on, those two off, names off then on.
    await page.uncheck("#circlesBox");
    log("circles off:", await text("#status"));
    await shot("no-circles");
    await page.check("#perpBox");
    await page.check("#crossBox");
    log("perpendiculars and crosses on:", await text("#status"));
    await shot("extras-on");
    await page.check("#circlesBox");
    await page.uncheck("#perpBox");
    await page.uncheck("#crossBox");
    await page.uncheck("#namesBox");
    log("names off:", await text("#status"));
    await page.check("#namesBox");
    log("switches restored:", await text("#status"));

    // Keyboard-only moves: focus must stay on the same handle afterwards.
    await handle("P").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Shift+ArrowLeft");
    const focused = await page.evaluate(() =>
      document.activeElement?.getAttribute("aria-label")?.slice(0, 28) || "");
    log("focus after arrow keys:", focused);
    log("status after keyboard:", await text("#status"));
    await shot("keyboard");
  }

  // Configuration 2: a wide triangle, P moved down-right, extras shown.
  await page.click("#resetBtn");
  await drag("B", -46, 28);
  await drag("C", 48, -6);
  await drag("P", 60, 40);
  log("configuration 2:", await text("#status"));
  await shot("wide");

  if (!first) return; // the dark run only needs the two screenshots above

  await page.check("#perpBox");
  await page.check("#crossBox");
  log("configuration 2 with extras:", await text("#status"));
  await shot("wide-extras");
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};
