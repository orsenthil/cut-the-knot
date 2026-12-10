// Two Equilateral Triangles: slide D along BC, show every layer, check the
// claim, visit both ends of BC, and reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs two-equilateral-triangles
export default async ({ page, first, log, shot, idle, text }) => {
  const handleD = page.locator('#board [aria-label^="Point D"]');
  const dragD = async (dx, dy) => {
    const box = await handleD.boundingBox();
    if (!box) throw new Error("no handle for point D");
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // Every layer on: premises, statement (CE against AB) and the hint (C').
  await page.check("#premisesChk");
  await page.check("#statementChk");
  await page.check("#hintChk");
  log("all layers on:", await text("#status"));
  await shot("layers");

  // Slide D toward B with the mouse; E and the dashed line follow.
  await dragD(-72, 10);
  log("after dragging D:", await text("#status"));
  await shot("dragged");

  if (!first) return; // the dark run only needs the two screenshots above

  // Keyboard: focus stays on the D handle through arrow-key moves.
  await handleD.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // The claim checks out at this position.
  await page.click("#checkBtn");
  log("after Check CE ∥ AB:", await text("#status"));
  await shot("checked");

  // Far end: D at C, so E is C' itself. (Refocus D: the Check button took focus.)
  await handleD.focus();
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("Shift+ArrowRight");
  log("at C:", await text("#status"));
  await shot("atC");

  // Near end: D at B, E on top of C, no line CE.
  for (let i = 0; i < 16; i++) await page.keyboard.press("Shift+ArrowLeft");
  log("at B:", await text("#status"));
  await shot("atB");
  await page.click("#checkBtn");
  log("check at B:", await text("#status"));

  // Every option back the other way, then reset.
  await page.uncheck("#premisesChk");
  await page.uncheck("#statementChk");
  await page.uncheck("#hintChk");
  await page.uncheck("#namesChk");
  log("names off:", await text("#status"));
  await page.check("#namesChk");
  await page.click("#newBtn");
  const focusAfterReset = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("after Reset, focus:", focusAfterReset);
  log("after Reset:", await text("#status"));
  await shot("reset");
};
