// RIsoscelesOnQuadri: a picture with nothing to win. The scenario explores it:
// drag a corner, find a meeting of the tips with the keyboard, flip the
// orientation, and press every control both ways.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs right-isosceles-on-quadrilateral
export default async ({ page, first, log, shot, idle, text }) => {
  const corner = (name) => page.locator(`#board [aria-label^="Corner ${name}"]`);
  const keys = async (key, times) => {
    for (let i = 0; i < times; i++) await page.keyboard.press(key);
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");

  // D 36 units left and 42 up, keyboard only: P meets R and Q meets S.
  await corner("D").focus();
  await keys("Shift+ArrowLeft", 3);
  await keys("ArrowLeft", 6);
  await keys("Shift+ArrowUp", 4);
  await keys("ArrowUp", 2);
  log("meeting:", await text("#status"));
  log("status class:", await page.getAttribute("#status", "class"));
  log("focus stays:", await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || ""));
  await page.click("#hint");
  await shot("meet");

  await page.click("#same");
  log("mixed meeting:", await text("#status"));
  await shot("mixed-meet");

  await page.click("#resetBtn");
  log("mixed after Reset:", await text("#status"));
  const drag = async (name, x, y) => {
    const box = await corner(name).boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(x, y, { steps: 10 });
    await page.mouse.up();
  };
  // Far outside the board: the corner stops at the edge.
  await drag("B", 374, 5);
  await drag("C", 40, 330);
  log("after drags:", await text("#status"));
  await shot("dragged");

  if (!first) return;
  await page.click("#names");
  await page.click("#hint");
  await shot("plain");
  await page.click("#names");
  await page.click("#same");
  await page.click("#resetBtn");
  log("after all controls:", await text("#status"));
};
