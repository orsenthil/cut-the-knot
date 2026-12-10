// Unexpected Median: drag P to two configurations and check the claim.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs unexpected-median
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for point ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // First configuration: the starting picture, with every overlay shown.
  await page.click("#statementChk");
  await page.click("#premiseChk");
  await page.click("#hintChk");
  await page.click("#checkBtn");
  log("after checking the starting picture:", await text("#status"));
  await shot("checked");

  // Second configuration: drag P to a new spot on B's side of A.
  await page.click("#newBtn");
  await drag("P", -52, 44);
  log("after dragging P:", await text("#status"));
  await page.click("#checkBtn");
  log("after checking the dragged picture:", await text("#status"));
  await shot("dragged");

  if (!first) return; // the dark run only needs the screenshots above

  // Keyboard movement keeps focus on the handle; the picture follows.
  await handle("A").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // Drag P across A to the far side: the equal-length claim should fail.
  await page.click("#newBtn");
  await drag("P", 150, 10);
  log("P across A:", await text("#status"));
  await page.click("#checkBtn");
  log("after checking across A:", await text("#status"));
  await shot("across");

  await page.click("#namesChk");
  await page.click("#namesChk");
  await page.click("#statementChk");
  await page.click("#statementChk");
  await page.click("#premiseChk");
  await page.click("#premiseChk");
  await page.click("#hintChk");
  await page.click("#hintChk");
  await page.click("#checkBtn");
  log("after toggling every checkbox twice and checking:", await text("#status"));
  await page.click("#newBtn");
  log("after Reset:", await text("#status"));
};
