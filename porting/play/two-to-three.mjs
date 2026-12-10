// Two To Three: slide P, check the thirds, then push P to A where they fail.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs two-to-three
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (label) => page.locator(`#board [aria-label^="${label}"]`);
  const drag = async (label, dx, dy) => {
    const box = await handle(label).boundingBox();
    if (!box) throw new Error(`no handle for ${label}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // Slide P along AC and pull B right, making a lopsided triangle.
  await drag("Point P", -45, 0);
  await drag("Corner B", 35, 12);
  log("after dragging P and B:", await text("#status"));
  await shot("moved");

  // The hint shows the full medians with O, Q and R.
  await page.click("#hintChk");
  log("after Show hint on:", await text("#status"));
  await shot("hint");

  await page.click("#checkBtn");
  log("after Check the thirds:", await text("#status"));
  await shot("checked");

  if (!first) return; // the dark run only needs the screenshots above

  // Keyboard sliding of P keeps focus on the P handle.
  await handle("Point P").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // Every toggle, off and on again.
  await page.click("#namesChk");
  await page.click("#namesChk");
  await page.click("#statementChk");
  await page.click("#statementChk");
  await page.click("#hintChk");
  await page.click("#hintChk");
  log("after toggling every option both ways:", await text("#status"));
  await shot("toggled");

  // Push P all the way to A: EF becomes the median AK and the thirds fail.
  await handle("Point P").focus();
  for (let i = 0; i < 24; i++) await page.keyboard.press("Shift+ArrowLeft");
  log("with P pushed to A:", await text("#status"));
  await page.click("#checkBtn");
  log("after Check the thirds at A:", await text("#status"));
  await shot("endpoint");

  // Reset restores the starting triangle; the thirds check passes again.
  await page.click("#newBtn");
  log("after Reset:", await text("#status"));
  await page.click("#checkBtn");
  log("after checking again:", await text("#status"));
  await shot("reset-checked");
};
