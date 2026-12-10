// Angle Bisectors in Ellipse II: drag B round the ellipse, check the angles,
// reveal the hint ellipse from the start position, resize from a corner, turn
// every display toggle both ways, and move a handle with the keyboard.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs angle-bisectors-in-ellpse-2
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (labelStart) => page.locator(`#board [aria-label^="${labelStart}"]`);
  const drag = async (labelStart, dx, dy) => {
    const box = await handle(labelStart).boundingBox();
    if (!box) throw new Error(`no handle starting ${labelStart}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");

  // Move B a little way round the ellipse; the two marked angles stay equal.
  await drag("Point B", 26, 14);
  log("after dragging B:", await text("#status"));
  await shot("moved-b");

  await page.click("#checkBtn");
  log("after Check the angles:", await text("#status"));
  await shot("checked");

  // Back to the start, then reveal the confocal ellipse through S.
  await page.click("#newBtn");
  await page.click("#hintBtn");
  log("after Show hint:", await text("#status"), "hint pressed:",
    await page.getAttribute("#hintBtn", "aria-pressed"));
  await shot("hint");
  await page.click("#hintBtn");
  await page.click("#statementBtn");
  await page.click("#statementBtn");
  await page.click("#namesBtn");
  await page.click("#namesBtn");
  log("after toggling hint, statement and names both ways:", await text("#status"));

  // Resize the ellipse from its top-right corner, making it taller.
  await drag("Ellipse corner 3", -16, -12);
  log("after dragging a corner:", await text("#status"));
  await shot("corner");

  await page.click("#newBtn");
  log("after Reset:", await text("#status"));

  if (!first) return; // the dark run only needs the screenshots above

  // Keyboard movement keeps focus on the handle; the drawing follows.
  await handle("Point A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Shift+ArrowRight");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after three arrow keys:", focused);
  log("status after keyboard:", await text("#status"));
  await shot("keyboard");

  await page.click("#checkBtn");
  log("after checking again:", await text("#status"));

  // Largest resize: pull the top-right corner towards the board edge.
  await page.click("#newBtn");
  await drag("Ellipse corner 3", 64, -52);
  log("after the largest corner drag:", await text("#status"));
  await shot("big-corner");

  // Dead end: drag B to the point exactly opposite A. The tangents are then
  // parallel, S vanishes, and checking says so instead of giving angles.
  await page.click("#newBtn");
  const boardBox = await page.locator("#board").boundingBox();
  const aBox = await handle("Point A").boundingBox();
  const bBox = await handle("Point B").boundingBox();
  if (!boardBox || !aBox || !bBox) throw new Error("missing board or handle box");
  const aBoardX = ((aBox.x + aBox.width / 2 - boardBox.x) / boardBox.width) * 400;
  const aBoardY = ((aBox.y + aBox.height / 2 - boardBox.y) / boardBox.height) * 300;
  const targetX = boardBox.x + ((400 - aBoardX) / 400) * boardBox.width;
  const targetY = boardBox.y + ((300 - aBoardY) / 300) * boardBox.height;
  await page.mouse.move(bBox.x + bBox.width / 2, bBox.y + bBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(targetX, targetY, { steps: 16 });
  await page.mouse.up();
  log("at the antipode of A:", await text("#status"));
  await shot("parallel");
  await page.click("#checkBtn");
  log("checking at the antipode:", await text("#status"));

  await page.click("#newBtn");
  log("after final Reset:", await text("#status"));
  await shot("reset");
};
