// Trig Ceva: the classic concurrent start, a drag and keyboard steps away
// from it, the diagonal hint, and both ends of the 10..36 size range.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs trig-ceva
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (letter) => page.locator(`#board [aria-label^="Point ${letter}"]`);
  const drag = async (letter, dx, dy) => {
    const box = await handle(letter).boundingBox();
    if (!box) throw new Error(`no handle for point ${letter}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("classic");

  // Drag D away from its mark (mostly sideways along the circle): the
  // lines should stop meeting.
  await drag("D", 10, -64);
  log("after dragging D:", await text("#status"));

  // Keyboard alone: two steps on D, focus must stay put.
  await handle("D").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // The hint draws every diagonal of the polygon.
  await page.click("#hintBtn");
  log("hint on, sides:", await text("#nLabel"));
  await shot("hint");
  await page.click("#hintBtn");

  // Both ends of the applet's 10..36 range.
  for (let i = 0; i < 18; i++) await page.click("#moreBtn");
  log("at maximum:", await text("#nLabel"), "more disabled:",
    await page.evaluate(() => document.getElementById("moreBtn").disabled));
  await shot("max");
  for (let i = 0; i < 26; i++) await page.click("#fewerBtn");
  log("at minimum:", await text("#nLabel"), "fewer disabled:",
    await page.evaluate(() => document.getElementById("fewerBtn").disabled));
  await shot("min");

  if (!first) return; // the dark run only needs the screenshots above

  // Back to 18 sides and reset: the classic concurrent arrangement returns.
  for (let i = 0; i < 8; i++) await page.click("#moreBtn");
  await page.click("#newBtn");
  log("after reset to 18-gon:", await text("#status"));
  const focusAfterReset = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after reset:", focusAfterReset);
  await shot("reset");
};
