// Translated Triangles: look at S and T, tick every box (the largest view), move a corner and
// the whole triangle with the keyboard, make the triangle flat, and press New triangle.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs translated-triangles
export default async ({ page, first, log, shot, text }) => {
  log("start:", await text("#status"));
  await page.check("#hintBox");

  // Move corner A with the keyboard; focus must stay on it.
  const a = page.locator("#board .vertex-handle").first();
  await a.focus();
  await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.press("ArrowUp");
  if (!(await a.evaluate((el) => document.activeElement === el))) throw new Error("focus lost on corner A");
  log("after keyboard moves:", await text("#status"));
  await shot("hint-on");
  if (!first) return;

  // Slide the whole triangle with its middle handle.
  const mv = page.locator("#board .move-handle");
  await mv.focus();
  await page.keyboard.press("Shift+ArrowDown");
  if (!(await mv.evaluate((el) => document.activeElement === el))) throw new Error("focus lost on the middle handle");

  // Each checkbox, both ways.
  for (const id of ["#incBox", "#circBox"]) {
    await page.uncheck(id);
    log("after unticking " + id + ":", await text("#status"));
  }
  await page.check("#incBox");
  log("incenters only:", await text("#status"));
  await page.check("#circBox");
  await page.uncheck("#namesBox");
  await page.check("#namesBox");

  // Flat triangle: drag all corners onto one line with the keyboard is long; set them through the board instead.
  const box = await page.locator("#board").boundingBox();
  const hs = page.locator("#board .vertex-handle");
  const ys = box.y + box.height * 0.5;
  for (let i = 0; i < 3; i++) {
    const b = await hs.nth(i).boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * (0.2 + 0.3 * i), ys, { steps: 4 });
    await page.mouse.up();
  }
  log("flat:", await text("#status"));
  await shot("flat");

  await page.click("#resetBtn");
  log("after New triangle:", await text("#status"));
};
