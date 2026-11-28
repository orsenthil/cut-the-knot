// Para And Angle Bisector: slide G onto the solution circle, then away again.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs para-and-angle-bisector
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 500) * svg.width,
      svg.y + (target.y / 400) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));

  // The solution for the opening parallelogram: CG + CB = CD puts E on the
  // circle through B, C and D, and the two arcs at A become equal.
  await drag("G", { x: 335.2, y: 82.8 });
  const solved = await text("#status");
  log("on the circle:", solved);
  if (!solved.includes("splits angle DAB")) throw new Error("no bisector reported");
  if (await page.isDisabled("#hintBtn")) throw new Error("Hint stayed disabled after the solution");
  await shot("solved");
  if (!first) return; // the dark run has taken its screenshot of the solution

  // The two checkboxes of the original panel, in player order.
  await page.click("#namesBtn");
  log("names hidden:", await text("#status"));
  await page.click("#namesBtn");
  log("names shown:", await text("#status"));
  await page.click("#hintBtn");
  const hint = await text("#status");
  log("hint on:", hint);
  if (!hint.includes("Hint shown")) throw new Error("the hint did not appear");
  await shot("hint");
  await page.click("#hintBtn");
  log("hint off:", await text("#status"));

  // Keyboard-only movement must leave focus on the moved point after redraw.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.up("Shift");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after three arrow keys:", focused);
  if (!focused.startsWith("Point A.")) throw new Error("keyboard focus left the point");

  // Reset restores the opening parallelogram with both checkbox choices.
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("opening parallelogram")) throw new Error("reset did not restore the picture");
  if (await page.isDisabled("#hintBtn")) log("Hint is disabled again after Reset (as in the applet)");
  else throw new Error("Hint should be disabled away from the solution");

  // Leave the solution: E drops off the circle and the angle arcs no longer
  // match. G stays on line BC throughout.
  await drag("G", { x: 326, y: 25 });
  const off = await text("#status");
  log("off the circle:", off);
  if (!off.includes("still off the circle")) throw new Error("no off-circle report");
  await shot("off-circle");

  // Press Reset once more so the last picture is the one a player sees first.
  await page.click("#resetBtn");
  log("final:", await text("#status"));
};
