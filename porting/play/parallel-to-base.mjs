// Two Circles on Angle Bisector: find Unger's position, then try every control.
// Run with: export NODE_PATH=$(npm root -g) && node porting/play.mjs parallel-to-base
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 560) * svg.width,
      svg.y + (target.y / 500) * svg.height,
      { steps: 12 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));

  // Unger's position for the default triangle: P at board (348.5, 114.4).
  await drag("P", { x: 348.5, y: 114.4 });
  const matched = await text("#status");
  log("two circles:", matched);
  if (!matched.includes("coincide")) throw new Error("the two circles did not merge");
  await shot("matched");
  if (!first) return;

  // Drag a vertex away and back: P follows the new bisector.
  await drag("C", { x: 420, y: 330 });
  log("after moving C:", await text("#status"));
  await drag("C", { x: 446.7, y: 333 });
  await drag("A", { x: 340, y: 55 });

  // Keyboard-only movement, with Shift steps; the focus must stay on the point.
  await handle("B").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point B.")) throw new Error("keyboard focus left the board");
  log("after keyboard moves:", await text("#status"));

  // Press every option in both directions.
  await page.click("#namesBtn");
  if (await page.getAttribute("#namesBtn", "aria-pressed") !== "true")
    throw new Error("Names did not turn on");
  log("names on:", await text("#status"));
  await page.click("#hintBtn");
  if (await page.getAttribute("#hintBtn", "aria-pressed") !== "true")
    throw new Error("Hint did not turn on");
  log("hint on:", await text("#status"));
  await shot("explored");
  await page.click("#namesBtn");
  await page.click("#hintBtn");
  if (await page.getAttribute("#namesBtn", "aria-pressed") !== "false" ||
      await page.getAttribute("#hintBtn", "aria-pressed") !== "false")
    throw new Error("the two options did not turn off again");
  log("both off:", await text("#status"));
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after reset:", reset);
  if (!reset.includes("New triangle")) throw new Error("reset did not restore the picture");
};
