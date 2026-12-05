// Six Point Circle is a demonstration: there is nothing to win or lose.
// Exploring (a drag, a key, a choice) marks it done. The scenario tries every
// quadrilateral with the names on, moves corners by mouse and keyboard into
// right, isosceles, obtuse and flat triangles, and presses Reset.
// Run with: NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules node porting/play.mjs six-point-circle
export default async ({ page, first, log, shot, idle, text }) => {
  const status = () => text("#status");
  const handle = (name) => page.locator(`#board .geom-handle[aria-label^="Corner ${name}."]`);
  const pick = (view) => page.check(`input[name="view"][value="${view}"]`);
  const shoot = async (name) => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot(name);
  };
  // Board user units (viewBox 0 0 500 350) -> screen pixels.
  const drag = async (name, x, y) => {
    await page.locator("#board").scrollIntoViewIfNeeded();
    const h = await handle(name).boundingBox();
    const b = await page.locator("#board").boundingBox();
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + (x / 500) * b.width, b.y + (y / 350) * b.height, { steps: 10 });
    await page.mouse.up();
  };
  const isDone = () => page.evaluate(() => document.getElementById("status").classList.contains("done"));

  await idle("#board .geom-handle");
  log("opening:", await status(), "| done =", await isDone());
  await shoot("opening");

  await page.check("#namesCheck");
  await pick("All3");
  if (!(await isDone())) throw new Error("exploring did not mark the demo done");
  log("All 3 with names:", await status());
  await shoot("all3-names");

  await pick("CABH");
  await drag("A", 160, 60);
  log("CABH after a drag:", await status());
  await shoot("cabh");
  if (!first) {
    await pick("BCAH");
    await drag("A", 70, 230);
    await shoot("obtuse");
    return;
  }

  // Keyboard alone: a right angle at C (A straight above C), focus kept.
  await page.click("#resetBtn");
  await page.check("#namesCheck");
  await handle("A").focus();
  for (let i = 0; i < 10; i++) await page.keyboard.press("Shift+ArrowRight");
  const focused = () => page.evaluate(() => document.activeElement.getAttribute("aria-label") || "");
  log("A after ten Shift+Right:", await focused());
  if (!(await focused()).startsWith("Corner A.")) throw new Error("focus left corner A");
  log("right angle:", await status());
  await shoot("right");

  // A straight line: A left to the middle, then down to the level of B and C.
  for (let i = 0; i < 8; i++) await page.keyboard.press("Shift+ArrowLeft");
  for (let i = 0; i < 11; i++) await page.keyboard.press("Shift+ArrowDown");
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowDown");
  log("A is now", await focused());
  log("flat:", await status());
  await shoot("flat");
  // One step off the line: a sliver, with H far off the board.
  await page.keyboard.press("ArrowUp");
  log("sliver:", await status());
  await shoot("sliver");

  // Two corners on top of each other.
  await drag("A", 20, 310);
  log("A on B:", await status());

  // Isosceles, then obtuse.
  await page.click("#resetBtn");
  await page.check("#namesCheck");
  await drag("A", 240, 30);
  log("isosceles:", await status());
  await shoot("isosceles");
  await pick("BCAH");
  await drag("A", 70, 230);
  log("obtuse:", await status());
  await shoot("obtuse");

  await pick("ABCH");
  await page.uncheck("#namesCheck");
  log("ABCH, names off:", await status());
  await page.click("#resetBtn");
  log("after Reset:", await status(), "| done =", await isDone(),
    "| ABCH =", await page.isChecked('input[value="ABCH"]'), "| names =", await page.isChecked("#namesCheck"));
  await shoot("reset");
};
