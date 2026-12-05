// Shutrick Simson: a demonstration — turn on every overlay, drag the points,
// and confirm the illustration is recorded as explored (status .done).
// Run with: NODE_PATH=<linuxbrew global modules> node porting/play.mjs shutrick-simson
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name} on the circle"]`);
  const drag = async (name, dx, dy) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // Every option on (the fullest picture), then two drags to explore.
  await page.check("#namesBox");
  await page.check("#perpsBox");
  await page.check("#hintBox");
  await drag("P", 44, -30);
  await drag("A", -20, 18);
  const done = await page.evaluate(() =>
    document.getElementById("status").classList.contains("done"));
  log("explored (status gained .done):", done);
  log("after the two drags:", await text("#status"));
  await shot("explored");

  if (!first) return; // the dark run only needs the screenshot above

  // Two keyboard-only moves: focus must stay on the moved handle.
  await handle("Q").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused.slice(0, 50));
  log("after keyboard:", await text("#status"));

  // Every option in both directions, and the Reset button.
  for (const id of ["#namesBox", "#perpsBox", "#hintBox"]) {
    await page.uncheck(id);
    await page.check(id);
  }
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
};
