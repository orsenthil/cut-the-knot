// Mixtilinear Construction: two triangle configurations with the applet's
// two hint layers, in both colour schemes. There is no win or loss: the
// illustration is "done" once the construction has been explored.
// Run with: export NODE_PATH=$(npm root -g); node porting/play.mjs mixtilinear-construction
export default async ({ page, first, log, shot, text }) => {
  async function drag(index, dx, dy) {
    const handle = page.locator("#board .geom-handle").nth(index);
    const box = await handle.boundingBox();
    if (!box) throw new Error("handle " + index + " is not on the board");
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 14 });
    await page.mouse.up();
  }

  await shot("start");
  log("at the start:", await text("#status"));

  // Configuration 1: a different triangle, with the construction marks shown.
  await page.click("#hint1Chk");
  await drag(2, -42, -26);
  log("after hint 1 and dragging C:", await text("#status"));
  await shot("hint1");

  if (first) {
    // Keyboard alone: move A twice and check the focus is still on the handle.
    const aHandle = page.locator("#board .geom-handle").first();
    await aHandle.focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    const focus = await page.evaluate(() => document.activeElement && document.activeElement.getAttribute("aria-label"));
    log("focus after two arrow keys:", focus);
    log("after keyboard moves:", await text("#status"));
  }

  // Configuration 2: reset, then the inversion-style guide with another corner moved.
  await page.click("#resetBtn");
  await page.click("#hint1Chk");
  await page.click("#hint2Chk");
  await drag(1, 46, -24);
  log("after hint 2 and dragging B:", await text("#status"));
  await shot("hint2");

  await page.click("#namesChk");
  log("with names hidden:", await text("#status"));
  await page.click("#namesChk");
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
};
