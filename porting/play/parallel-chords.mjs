// Parallel Chords: explore the parallel-line claim, then unlock the chords.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs parallel-chords
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name} "]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 400) * svg.width,
      svg.y + (target.y / 300) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));

  // Move a chord endpoint: the applet keeps AB and CD parallel by moving D.
  await drag("A", { x: 170, y: 105 });
  const parallel = await text("#status");
  log("after dragging A:", parallel);
  if (!parallel.includes("parallel to both")) throw new Error("parallel claim not reported");
  await shot("parallel");
  if (!first) return; // the dark run has taken the screenshot of this view

  // Names and hint, then keyboard-only movement with focus retained.
  await page.check("#names");
  await page.check("#hint");
  const hint = await text("#status");
  log("hint on:", hint);
  if (!hint.startsWith("Hint:")) throw new Error("hint did not appear");
  await shot("hint");
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Shift+ArrowRight");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after three arrow keys:", focused);
  if (!focused.startsWith("Point A ")) throw new Error("keyboard focus left point A");

  // Uncheck hold: the applet disables and clears Hint, and Z comes in.
  await page.uncheck("#hold");
  const free = await text("#status");
  log("chords unlocked:", free);
  if (!free.includes("Z") || await page.isChecked("#hint") || await page.isDisabled("#hint") === false)
    throw new Error("unlocking did not clear and disable the hint");
  await drag("C", { x: 165, y: 115 });
  await drag("D", { x: 245, y: 165 });
  await shot("free");

  // Every control in the other direction, in the order a player would use.
  await page.check("#hold");
  const relocked = await text("#status");
  log("chords relocked:", relocked);
  if (!relocked.includes("locked parallel")) throw new Error("hold did not relock the chords");
  await page.check("#hint");
  log("hint again:", await text("#status"));
  await page.uncheck("#hint");
  log("hint off:", await text("#status"));
  await page.uncheck("#names");
  log("names off:", await text("#status"));
  await page.check("#names");
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("New picture")) throw new Error("reset did not restore the picture");
  if (await page.isChecked("#hold") === false) throw new Error("Reset lost the hold switch");
};
