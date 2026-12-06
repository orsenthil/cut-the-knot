// Squares And Triangles From Japan is a demonstration: move three points on a
// level line and compare triangle KMN with square BEKH. There is nothing to
// win or lose; the record marks it "done" once explored. The scenario ticks
// both boxes, drags and keys the points to their limits, runs two points
// together, and presses Reset.
// Run with: NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules node porting/play.mjs squares-and-triangles-from-japan
export default async ({ page, first, log, shot, idle, text }) => {
  const status = () => text("#status");
  const done = () => page.evaluate(() => document.getElementById("status").classList.contains("done"));
  const handle = (name) => page.locator(`#board .geom-handle[aria-label^="Point ${name} "]`);
  // Board user units (viewBox 0 0 500 450) -> screen pixels.
  const at = async (x, y) => {
    const b = await page.locator("#board").boundingBox();
    return [b.x + (x / 500) * b.width, b.y + (y / 450) * b.height];
  };
  const drag = async (name, x, y) => {
    await page.locator("#board").scrollIntoViewIfNeeded();
    const h = await handle(name).boundingBox();
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
    await page.mouse.down();
    await page.mouse.move(...(await at(x, y)), { steps: 25 });
    await page.mouse.up();
  };
  const shoot = async (name) => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot(name);
  };

  await idle("#board .geom-handle");
  log("opening:", await status(), "| done =", await done());
  await page.check("#namesCheck");
  await page.check("#hintCheck");
  log("names and hint:", await status(), "| done =", await done());
  await shoot("hinted");
  if (!first) return;

  // The widest figure: pull the outer points as far as they will go.
  await drag("C", 500, 440);
  await drag("A", 0, 440);
  log("widest:", await status());
  await shoot("widest");

  // The tallest: one gap as large as it can be, the other small.
  await page.click("#resetBtn");
  await page.check("#namesCheck");
  await page.check("#hintCheck");
  await drag("B", 292, 422);
  await drag("A", 0, 0);
  log("lopsided, line pushed as high as it goes:", await status());
  await shoot("lopsided");

  // Keyboard, with focus kept on the point.
  await handle("C").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  const focused = await page.evaluate(() => document.activeElement.getAttribute("aria-label") || "");
  log("focus after the keys:", focused);
  if (!focused.startsWith("Point C")) throw new Error("the arrow keys took focus off point C");
  log("after the keyboard:", await status());

  // a = b: F and G meet, and F's name is dropped.
  await page.click("#resetBtn");
  log("after Reset:", await status(), "| done =", await done());
  await page.check("#namesCheck");
  await page.check("#hintCheck");
  await handle("C").focus();
  for (let i = 0; i < 8; i++) await page.keyboard.press("ArrowRight");
  log("nearly a = b:", await status());
  await shoot("equal");

  // B run onto A with the keyboard: a = 0.
  await page.click("#resetBtn");
  await page.check("#namesCheck");
  await page.check("#hintCheck");
  await handle("B").focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press("Shift+ArrowLeft");
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowLeft");
  log("B near A:", await status());
  await drag("B", 183.3333, 375);
  log("B dragged to A:", await status());
  await shoot("tie");

  // C run onto B exactly, five big steps of 10: b = 0, and the status says so.
  await page.click("#resetBtn");
  await page.check("#namesCheck");
  await page.check("#hintCheck");
  await handle("C").focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press("Shift+ArrowLeft");
  log("C on B:", await status());
  if (!/share a spot/.test(await status())) throw new Error("the exact tie was not reported");
  await shoot("exact-tie");

  await page.uncheck("#namesCheck");
  await page.uncheck("#hintCheck");
  log("boxes off:", await status());
  await page.click("#resetBtn");
  log("final Reset:", await status());
  await shoot("final");
};
