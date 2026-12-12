// Graph of a Polynomial: raise and lower a coefficient, change the degree both
// ways, move each window bound both ways, then play with the keyboard and a drag.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs polynomial-test
export default async ({ page, first, log, shot, text }) => {
  /** Click the left or right half of a number button. */
  const press = async (sel, side) => {
    await page.locator(sel).scrollIntoViewIfNeeded();
    const b = await page.locator(sel).boundingBox();
    await page.mouse.click(b.x + b.width * (side === "up" ? 0.8 : 0.2), b.y + b.height / 2);
  };

  log("opening:", await text("#status"));
  await press('#formula .coef[data-power="3"]', "up");
  log("leading coefficient up:", await text("#status"));
  await press('#formula .coef[data-power="0"]', "down");
  log("constant term down:", await text("#status"));

  await press("#degree", "up");
  log("degree up:", await text("#status"), "|", await text("#formula"));
  await press("#degree", "down");
  log("degree down:", await text("#status"));

  await press("#maxX", "up");
  await press("#minY", "down");
  log("window changed:", await text("#status"));

  // Keyboard: two moves, and the focus must stay on the number.
  await page.focus('#formula .coef[data-power="1"]');
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowLeft");
  log("keyboard:", await text("#status"), "| focus:", await page.evaluate(() => document.activeElement.dataset.power));
  await page.focus("#degree");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowLeft");
  log("degree by keyboard:", await text("#status"), "| focus:", await page.evaluate(() => document.activeElement.id));
  await page.focus("#maxY");
  await page.keyboard.press("ArrowDown");
  log("bound by keyboard:", await text("#status"), "| focus:", await page.evaluate(() => document.activeElement.id));

  // Drag: every pointermove is one more step, as in the applet.
  await page.locator('#formula .coef[data-power="2"]').scrollIntoViewIfNeeded();
  const b = await page.locator('#formula .coef[data-power="2"]').boundingBox();
  await page.mouse.move(b.x + b.width * 0.6, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.9, b.y + b.height / 2, { steps: 6 });
  await page.mouse.up();
  log("after a drag:", await text("#status"));
  await shot("changed");

  // Every option at its largest: degree 10, a wide window.
  for (let i = 0; i < 10; i++) await press("#degree", "up");
  log("degree at the top:", await text("#status"), "|", await text("#formula"));
  for (let i = 0; i < 6; i++) await press("#maxX", "up");
  for (let i = 0; i < 6; i++) await press("#minY", "down");
  log("window at its widest:", await text("#status"));
  await shot("everything-large");

  if (!first) return; // the dark run only needs the screenshots above

  // Three degrees down, then a fresh polynomial and the opening window.
  for (let i = 0; i < 3; i++) await press("#degree", "down");
  log("three degrees down:", await text("#status"));
  await page.click("#newBtn");
  log("new polynomial:", await text("#status"), "|", await text("#formula"));
  await page.click("#resetView");
  log("reset view:", await text("#status"));
  await shot("reset");
};
