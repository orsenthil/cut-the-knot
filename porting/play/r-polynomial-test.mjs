// Taylor Series of cos x: raise N, lower it, move each window bound both
// ways, then use the keyboard and a drag.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs r-polynomial-test
export default async ({ page, first, log, shot, text }) => {
  /** Click the left or right half of a number button. */
  const press = async (sel, side) => {
    await page.locator(sel).scrollIntoViewIfNeeded();
    const b = await page.locator(sel).boundingBox();
    await page.mouse.click(b.x + b.width * (side === "up" ? 0.8 : 0.2), b.y + b.height / 2);
  };

  log("opening:", await text("#status"), "|", await text("#nHint"));
  await press("#nBtn", "up");
  await press("#nBtn", "up");
  log("N up twice:", await text("#status"));
  await press("#nBtn", "down");
  log("N down:", await text("#status"));

  await press("#minX", "up");
  await press("#maxX", "down");
  await press("#minY", "up");
  await press("#maxY", "down");
  log("window changed:", await text("#status"));
  await press("#minX", "down");
  await press("#maxX", "up");
  await press("#minY", "down");
  await press("#maxY", "up");
  log("window back:", await text("#status"));

  // Keyboard: two moves, and the focus must stay on the number.
  await page.focus("#nBtn");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowLeft");
  log("keyboard N:", await text("#status"), "| focus:", await page.evaluate(() => document.activeElement.id));
  await page.focus("#maxY");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowDown");
  log("keyboard bound:", await text("#status"), "| focus:", await page.evaluate(() => document.activeElement.id));

  // Drag: every pointermove is one more step, as in the applet.
  await page.locator("#nBtn").scrollIntoViewIfNeeded();
  const b = await page.locator("#nBtn").boundingBox();
  await page.mouse.move(b.x + b.width * 0.6, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.9, b.y + b.height / 2, { steps: 4 });
  await page.mouse.up();
  log("after a drag:", await text("#status"));
  await shot("changed");

  // Every option at its largest: N = 11 and a window well past the wave.
  for (let i = 0; i < 10; i++) await press("#nBtn", "up");
  log("N at the top:", await text("#status"), "|", await text("#nHint"));
  for (let i = 0; i < 10; i++) await press("#maxX", "up");
  for (let i = 0; i < 10; i++) await press("#minX", "down");
  log("window at its widest:", await text("#status"));
  await shot("everything-large");

  if (!first) return; // the dark run only needs the screenshots above

  for (let i = 0; i < 4; i++) await press("#nBtn", "down");
  log("four down:", await text("#status"));
  await page.click("#resetView");
  log("reset view:", await text("#status"));
  await shot("reset");
};
