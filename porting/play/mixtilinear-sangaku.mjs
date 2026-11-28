// Mixtilinear Sangaku: two positions of A, with the construction lines
// revealed in the second one. There is no win or loss in this droodle.
// Run with: export NODE_PATH=$(npm root -g); node porting/play.mjs mixtilinear-sangaku
export default async ({ page, first, log, shot, text }) => {
  const handle = page.locator("#board .geom-handle");
  async function drag(dx, dy) {
    const box = await handle.boundingBox();
    if (!box) throw new Error("the A handle is not on the board");
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 14 });
    await page.mouse.up();
  }

  // First configuration: the applet's symmetric start, both checkboxes off.
  await shot("start");
  log("at the start:", await text("#status"));

  // Second configuration: drag A down the arc and reveal the contact chord.
  await drag(62, 26);
  log("after dragging A:", await text("#status"));
  await page.click("#hintChk");
  await page.click("#namesChk");
  log("with hint and names:", await text("#status"));
  await shot("hint");

  if (!first) return;

  // Keyboard alone: focus stays on A after two arrow-key moves.
  await handle.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  const focus = await page.evaluate(() =>
    document.activeElement && document.activeElement.getAttribute("aria-label"));
  log("focus after two arrow keys:", focus);
  log("after keyboard moves:", await text("#status"));

  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
};
