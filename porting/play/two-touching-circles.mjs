// Two Touching Circles: show the hint and statement, drag every kind of
// dot, use the keyboard, and reset. A picture with no win or loss.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs two-touching-circles
export default async ({ page, first, log, shot, text }) => {
  async function drag(index, dx, dy) {
    const handle = page.locator("#board .geom-handle").nth(index);
    const box = await handle.boundingBox();
    if (!box) throw new Error("handle " + index + " is not on the board");
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  }

  await shot("start");

  await page.click("#hintBox");
  log("after showing the hint:", await text("#status"));
  await shot("hint");

  await page.click("#statementBox");
  log("after showing the statement:", await text("#status"));
  await shot("statement");

  // Swing the line round by its aiming dot (handle 3), then slide A (handle 2)
  // along the line of centres by dragging it away from that line.
  await drag(3, -70, 60);
  log("after swinging the line:", await text("#status"));
  await shot("swung");

  await drag(2, 30, -50);
  log("after dragging A:", await text("#status"));
  await shot("drag-a");

  // Keyboard alone: focus A and press ArrowRight twice; focus must stay put.
  const aHandle = page.locator("#board .geom-handle").nth(2);
  await aHandle.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  log("after two keyboard moves:", await text("#status"));
  log("focused handle:", await page.evaluate(() => {
    const el = document.activeElement;
    return el ? el.getAttribute("aria-label") : "(none)";
  }));
  await shot("keyboard");

  // The centres themselves drag too (handles 0 and 1); A follows at its share.
  await drag(0, -24, 18);
  log("after dragging P:", await text("#status"));
  await drag(1, 18, -24);
  log("after dragging Q:", await text("#status"));
  await shot("drag-centres");

  // Every switch both ways, ending back at the opening picture.
  await page.click("#hintBox");
  await page.click("#statementBox");
  await page.click("#namesBox");
  log("with the names off:", await text("#status"));
  await page.click("#namesBox");
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
  await shot("reset");

  if (!first) return;
  log("handles on the board:", await page.locator("#board .geom-handle").count());
};
