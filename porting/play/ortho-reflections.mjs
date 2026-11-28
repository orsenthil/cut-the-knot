// Ortho Reflections: a drawing, not a game. Make two configurations, show
// both the applet's boxes, move a dot with the keyboard alone and press Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs ortho-reflections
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

  // Configuration 1: a tidy acute triangle and a line crossing two sides.
  await drag("A", 42, -28);
  await drag("M", -34, 14);
  log("configuration 1:", await text("#status"));
  await shot("acute");

  if (first) {
    // Both applet switches, on and then off again.
    await page.check("#namesBox");
    await page.check("#altitudesBox");
    log("boxes on:", await text("#status"));
    await shot("boxes-on");
    await page.uncheck("#namesBox");
    await page.uncheck("#altitudesBox");
    log("boxes off:", await text("#status"));

    // Keyboard-only moves: focus must stay on the same handle afterwards.
    await handle("M").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    const focused = await page.evaluate(() =>
      document.activeElement?.getAttribute("aria-label")?.slice(0, 28) || "");
    log("focus after two arrow keys:", focused);
    log("status after keyboard:", await text("#status"));
    await shot("keyboard");
  }

  // Configuration 2: a wide triangle and a line aimed near a sideline.
  await page.click("#resetBtn");
  await drag("C", 62, 56);
  await drag("B", -46, -18);
  await drag("M", 58, -6);
  log("configuration 2:", await text("#status"));
  await shot("wide");

  if (!first) return; // the dark run only needs the two screenshots above

  await page.check("#namesBox");
  await page.check("#altitudesBox");
  await shot("wide-with-names");
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};
