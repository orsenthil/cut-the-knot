// Napoleon from a Reflected Triangle: an illustration with no win or loss.
// The scenario ticks every box (the largest "option value" the page has),
// drags corners with the centre fixed, then unfixes the centre and drags again.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs nap-from-prop-1
export default async ({ page, first, log, shot, idle, text }) => {
  const corner = (n) => page.locator(`#board [aria-label^="Corner ${n} "]`);
  const drag = async (n, dx, dy) => {
    const box = await corner(n).boundingBox();
    if (!box) throw new Error(`no handle for corner ${n}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };
  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  for (const id of ["napoleon", "rotated", "reflected", "joints"]) await page.check(`#${id}`);
  await drag(1, -30, 20);
  await drag(3, 10, -25);
  log("everything shown, centre fixed:", await text("#status"));
  log("done class:", await page.locator("#status").evaluate((e) => e.className));
  await shot("fixed");

  if (!first) return; // the dark run only needs the screenshot above

  await page.uncheck("#fixCenter");
  await drag(2, 25, 30);
  log("centre free, after a drag:", await text("#status"));
  await shot("free");

  // two keyboard moves; focus must stay on the corner
  await corner(1).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  log("focus after keys:", await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || ""));

  // every box in both directions, then the button
  for (const id of ["fixCenter", "napoleon", "rotated", "reflected", "joints"]) {
    await page.click(`#${id}`);
    await page.click(`#${id}`);
  }
  await page.click("#resetBtn");
  log("after New triangle:", await text("#status"));
};
