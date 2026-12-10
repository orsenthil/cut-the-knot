// Vecten Collinearity: switch every layer on, drag the corners, then use
// the keyboard. There is nothing to win or lose: the three points must
// stay on their line throughout, and the status line says so.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs vecten-collinearity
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

  await page.check("#outerChk");
  await page.check("#innerChk");
  await page.check("#nineChk");
  log("with every layer on:", await text("#status"));
  await shot("all-on");

  await drag(1, 36, 26);
  log("after dragging B:", await text("#status"));
  await shot("dragged");

  // Keyboard alone: focus A and nudge it with the arrow keys.
  await page.locator("#board .geom-handle").nth(0).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Shift+ArrowRight");
  log("after keyboard nudges to A:", await text("#status"));
  await shot("keyboard");

  if (!first) return;

  // Every option both ways, then back to the starting diagram.
  await page.uncheck("#nineChk");
  await page.uncheck("#outerChk");
  log("with two layers off:", await text("#status"));
  await shot("layers-off");
  await page.click("#resetBtn");
  log("after New diagram:", await text("#status"));
  await shot("reset");
};
