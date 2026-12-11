// Incircle In Segment 2: two configurations of a geometry illustration.
// There is no win or loss; each screenshot shows the green circle touching
// both the big circle and the inverted line, with and without the Hint lines.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs incircle-in-segment-2
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // First configuration: drag M far to one side and C right out of the big
  // circle (AdjustC pulls it back onto the rim), then switch Hint on.
  await drag("M", 200, -120);
  await drag("C", 260, 260);
  await page.click("#hintChk");
  log("first shape:", await text("#status"));
  await shot("first");

  // Second configuration: drag M to the other extreme, C back inside, Hint off.
  await drag("M", -320, 160);
  await drag("C", -120, -120);
  await page.click("#hintChk");
  log("second shape:", await text("#status"));
  await shot("second");

  if (!first) return; // the dark run only needs the two screenshots

  // Two keyboard-only moves: the focus must stay on the moved handle.
  await handle("C").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // Every control, both ways, in the order a player would use them.
  await page.click("#hintChk");
  await page.click("#hintChk");
  await page.click("#newBtn");
  await page.click("#resetBtn");
  log("after New diagram and Reset:", await text("#status"));
  await shot("reset");
};
