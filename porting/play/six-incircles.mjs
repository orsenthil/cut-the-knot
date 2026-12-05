// Six Incircles is a picture to explore: nothing is won or lost, and moving M
// or ticking a box marks it "done". The scenario ticks both boxes, drags M to
// a side, a corner and outside, moves it with the keyboard alone, and presses
// Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs six-incircles
export default async ({ page, first, log, shot, idle, text }) => {
  const status = () => text("#status");
  const handle = page.locator("#board .geom-handle");
  const cls = async () => (await page.locator("#status").getAttribute("class")) || "";
  const shoot = async (name) => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot(name);
  };
  // Board units (viewBox 40 0 520 450) to screen pixels.
  const drag = async (x, y) => {
    await page.locator("#board").scrollIntoViewIfNeeded();
    const b = await page.locator("#board").boundingBox();
    const h = await handle.boundingBox();
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + ((x - 40) / 520) * b.width, b.y + (y / 450) * b.height, { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await status(), "| class:", await cls());
  await shoot("opening");

  await page.check("#namesBox");
  await page.check("#hintBox");
  log("both boxes ticked:", await status(), "| class:", await cls());
  if (!(await cls()).includes("done")) throw new Error("exploring did not mark the demo done");
  await shoot("all-on");

  await drag(300, 270);
  log("near the centre:", await status());
  await shoot("centre");

  if (!first) return;

  await drag(250, 374);
  log("next to the bottom side:", await status());
  await shoot("side");
  await drag(99, 374);
  log("near corner A:", await status());
  await shoot("corner");
  await drag(480, 100);
  log("outside:", await status());
  await shoot("outside");
  await drag(5000, 5000);
  log("dragged far off the board:", await status(), "| handle", await handle.getAttribute("cx"), await handle.getAttribute("cy"));

  await page.click("#resetBtn");
  log("after Reset:", await status(), "| names", await page.isChecked("#namesBox"), "hint", await page.isChecked("#hintBox"));

  await handle.focus();
  const before = await handle.getAttribute("cx");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Shift+ArrowUp");
  const focused = await page.evaluate(() => document.activeElement.getAttribute("aria-label") || "");
  if (!focused.startsWith("Point M")) throw new Error("the arrow keys took focus off M");
  log("keyboard: x", before, "->", await handle.getAttribute("cx"), "| y", await handle.getAttribute("cy"), "| focus kept");
  for (let i = 0; i < 12; i++) await page.keyboard.press("Shift+ArrowDown");
  log("keyboard down past the base:", await status());
  await shoot("keyboard-outside");

  await page.check("#namesBox");
  await page.uncheck("#namesBox");
  await page.check("#hintBox");
  await page.uncheck("#hintBox");
  await page.click("#resetBtn");
  await page.check("#hintBox");
  log("hint without names:", await status());
  await shoot("hint-only");
};
