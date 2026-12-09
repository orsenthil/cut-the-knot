// Triangle Rectangle: a demo. Tick Colorful and hint, drag a corner with the mouse,
// move one with the keyboard, drag the whole triangle, reach each of the three plans,
// and press Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs triangle-rectangle
export default async ({ page, first, log, shot, idle, text }) => {
  const corner = (n) => page.locator(`#board [aria-label^="Corner ${n}"]`);
  const drag = async (loc, dx, dy) => {
    const box = await loc.boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await page.check("#colorBox");
  await page.check("#hintBox");
  await shot("plan1-colorful-hint");
  if (!first) return; // the dark run only needs the screenshot above

  // Keyboard: two moves of corner C, focus must stay on it.
  const c = corner("C");
  await c.focus();
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("Shift+ArrowRight");
  if (!(await c.evaluate((el) => document.activeElement === el))) throw new Error("focus left corner C");
  log("after keyboard moves:", await text("#status"));

  // Pull C far to the right: the foot of the altitude leaves the midline (a sliding plan).
  await drag(corner("C"), 70, 0);
  log("apex pulled right:", await text("#status"));
  await shot("plan2");

  // Pull C to the left to reach the mirror image.
  await drag(corner("C"), -330, 0);
  log("apex pulled left:", await text("#status"));
  await shot("plan3");

  // An obtuse triangle where the applet's own choice of base fails.
  await page.click("#newBtn");
  await drag(corner("A"), 100, -190);
  log("flat obtuse:", await text("#status"));
  await shot("obtuse");

  // Drag the whole triangle by its inside.
  await page.click("#newBtn");
  const box = await page.locator("#board .body").boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.8);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 30, box.y + box.height * 0.8 - 20, { steps: 6 });
  await page.mouse.up();
  log("triangle slid:", await text("#status"));

  // Turn the options off and on again, then Reset.
  await page.uncheck("#colorBox");
  await page.uncheck("#hintBox");
  await page.check("#hintBox");
  await page.click("#newBtn");
  log("after Reset:", await text("#status"));
};
