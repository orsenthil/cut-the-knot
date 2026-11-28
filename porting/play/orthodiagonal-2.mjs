// Orthodiagonal 2: an illustration, so there is no win or loss. This scenario
// shows the opening configuration, then lines Mc up with P and Q using only
// the keyboard, then disturbs it again and presses both buttons.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs orthodiagonal-2
export default async ({ page, first, log, shot, text }) => {
  const named = () => page.locator("#board .point-label:visible").count();
  const focus = () => page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");

  log("opening:", await text("#status"));
  log("opening areas:", await text("#readout"));
  await shot("start");

  await page.click("#namesBtn");
  log("show names pressed:", await named(), "labels visible");

  // The shared point Mc is the second handle. Four arrow presses move it
  // from y=270 to y=250, onto the line through P and Q.
  await page.locator("#board .geom-handle").nth(1).focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowUp");
  log("after four ArrowUp on Mc:", await text("#status"));
  log("pythagorean areas:", await text("#readout"));
  log("focus after keyboard moves:", (await focus()).slice(0, 45));
  await shot("pythagorean");

  if (!first) return;

  // A second, general configuration: drag Q and break the special case.
  const handle = page.locator("#board .geom-handle").nth(2);
  const box = await handle.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 26, box.y + box.height / 2 + 18, { steps: 10 });
  await page.mouse.up();
  log("after dragging Q:", await text("#status"));
  log("general areas:", await text("#readout"));
  await shot("general");

  await page.click("#namesBtn");
  log("hide names pressed:", await named(), "labels visible");
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};
