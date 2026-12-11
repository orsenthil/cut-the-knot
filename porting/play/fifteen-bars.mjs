// Fifteen Bars: a demonstration with no win or loss. Swivel by keyboard and
// mouse, shrink ABC to a point, set up a new linkage, turn on every option.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs fifteen-bars
export default async ({ page, first, log, shot, idle, text }) => {
  const joint = (n) => page.locator(`#board [aria-label^="${n.length > 1 ? n : "Joint " + n}"]`);
  const drag = async (target, dx, dy) => {
    await target.scrollIntoViewIfNeeded();
    const box = await target.boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };

  await idle('#board [aria-label^="Joint 1"]');
  log("start:", await text("#status"));

  // Keyboard: swing joint 1 round, then check the focus stayed on it.
  await joint("1").focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("ArrowLeft");
  log("focus:", await page.evaluate(() => document.activeElement?.getAttribute("aria-label")));
  log("after swinging 1:", await text("#status"));
  await page.check("#colorBox");
  await shot("swung");
  if (!first) {
    await page.check("#abcBox");
    await page.check("#outlineBox");
    await shot("all-options");
    return;
  }

  await drag(joint("3"), -40, 30);
  log("after dragging 3:", await text("#status"));
  await page.check("#abcBox");
  await page.check("#outlineBox");
  await shot("all-options");

  // From the start, 567 half way round shrinks ABC to a point.
  await page.click("#newBtn");
  await joint("5").focus();
  for (let i = 0; i < 12; i++) await page.keyboard.press("Shift+ArrowRight");
  log("567 half way round:", await text("#status"));
  await shot("point");

  await page.click("#newBtn");
  await page.check('input[value="setup"]');
  log("set up:", await text("#status"));
  await drag(joint("Corner A"), -40, 10);
  await drag(joint("Point 7"), 10, -20);
  log("after moving A and 7:", await text("#status"));
  await joint("Corner B").focus();
  await page.keyboard.press("Shift+ArrowUp");
  await page.uncheck("#namesBox");
  await page.check("#namesBox");
  await shot("setup");
  await page.check('input[value="swivel"]');
  await drag(joint("6"), 30, 25);
  log("after swinging 6:", await text("#status"));
  await shot("swivel-6");
};
