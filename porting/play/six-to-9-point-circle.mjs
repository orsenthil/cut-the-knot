// 6 to 9 Point Circle is a demonstration: nothing is won or lost; exploring the
// picture marks it "done". The scenario ticks both boxes, drags each corner into
// special shapes (obtuse, right angle, collinear), moves one with the keyboard,
// presses Reset and unticks the boxes again.
// Run with: NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules node porting/play.mjs six-to-9-point-circle
export default async ({ page, first, log, shot, idle, text }) => {
  const status = () => text("#status");
  const done = () => page.evaluate(() => document.getElementById("status").classList.contains("done"));
  const handle = (n) => page.locator(`#board .geom-handle[aria-label^="Corner ${n} "]`);
  const at = async (x, y) => {
    const b = await page.locator("#board").boundingBox();
    return [b.x + (x / 500) * b.width, b.y + (y / 450) * b.height];
  };
  const drag = async (n, x, y) => {
    await page.locator("#board").scrollIntoViewIfNeeded();
    const h = await handle(n).boundingBox();
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
    await page.mouse.down();
    await page.mouse.move(...(await at(x, y)), { steps: 12 });
    await page.mouse.up();
  };
  const shoot = async (name) => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot(name);
  };

  await idle("#board .geom-handle");
  log("opening:", await status(), "| done =", await done());
  await shoot("opening");

  await page.check("#namesCheck");
  await page.check("#hintCheck");
  log("names and hint:", await status());
  if (!(await done())) throw new Error("exploring did not mark the demo done");
  await shoot("names-and-hint");

  await drag("C", 230, 220);
  log("obtuse:", await status());
  await shoot("obtuse");

  if (!first) return;

  // Keyboard only, with focus kept on the corner.
  await handle("A").focus();
  const before = await handle("A").getAttribute("cx");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  const focused = await page.evaluate(() => document.activeElement.getAttribute("aria-label") || "");
  log("keyboard moved A:", before, "->", await handle("A").getAttribute("cx"), "| focus:", focused);
  if (!focused.startsWith("Corner A ")) throw new Error("focus left corner A");

  // Close to a right angle at A.
  await page.click("#newBtn");
  log("after Reset:", await status(), "| done =", await done(),
    "| names", await page.isChecked("#namesCheck"), "hint", await page.isChecked("#hintCheck"));
  await page.check("#namesCheck");
  await page.check("#hintCheck");
  await drag("A", 100, 360);
  await drag("B", 420, 360);
  await drag("C", 100, 60);
  log("near a right angle:", await status());
  await shoot("right-angle");

  // Three corners in a line.
  await drag("A", 60, 300);
  await drag("B", 440, 300);
  await drag("C", 250, 300);
  log("collinear:", await status());
  await shoot("collinear");

  // All corners together.
  await drag("A", 250, 300);
  await drag("B", 250, 300);
  log("coincident:", await status());

  await page.click("#newBtn");
  await page.check("#namesCheck");
  await page.uncheck("#namesCheck");
  await page.check("#hintCheck");
  await page.uncheck("#hintCheck");
  log("boxes off again:", await status());
  // Isosceles, near enough, with names and hint.
  await page.check("#namesCheck");
  await drag("A", 80, 390);
  await drag("B", 420, 390);
  await drag("C", 250, 40);
  log("isosceles:", await status());
  await shoot("isosceles");
};
