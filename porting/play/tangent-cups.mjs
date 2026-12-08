// Tangent Cups: show the statement, drag the handles, use the keyboard, reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs tangent-cups
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (i) => page.locator("#board .vertex-handle").nth(i);
  const drag = async (i, dx, dy) => {
    const box = await handle(i).boundingBox();
    if (!box) throw new Error(`no handle ${i}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 8 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");

  await page.check("#statementBox");
  log("statement on:", await text("#status"));
  await shot("statement");

  // Drag the left size dot; in the applet a vertical drag moves all four dots.
  await drag(1, 16, -14);
  log("after dragging the left size dot:", await text("#status"));
  await shot("drag");

  // Two keyboard moves on the right centre dot, with focus checked afterwards.
  await handle(2).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() =>
    document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));
  await shot("keyboard");

  // The one checkbox, in both directions.
  await page.uncheck("#statementBox");
  log("statement off:", await text("#status"));
  await shot("off");
  await page.check("#statementBox");
  log("statement on again:", await text("#status"));

  // The only button.
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");

  if (!first) return; // the dark run has its screenshots already

  // End on a representative four-tangent figure with the statement marked.
  await page.check("#statementBox");
  await drag(3, -10, 8);
  log("final:", await text("#status"));
  await shot("final");
};
