// Lemoine is a drawing to explore, so there is no win: the scenario starts both
// walks, steps and animates them, toggles every box both ways, drags the
// corners to their extremes and moves P with the keyboard.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs lemoine
export default async ({ page, first, log, shot, idle, text }) => {
  const settled = () => document.querySelector("#status").classList.contains("done");

  log("initial:", await text("#status"));

  // Every option, on and off again.
  for (const id of ["#redBox", "#blueBox", "#circleBox", "#reflectionBox"]) {
    await page.check(id);
    await page.uncheck(id);
  }
  await page.check("#circleBox");
  await page.check("#reflectionBox");
  await page.check("#blueBox");
  await page.check("#redBox");
  await shot("options");

  // A click on the empty board starts both walks there, as in the applet.
  await page.click("#board", { position: { x: 150, y: 110 } });
  for (let i = 0; i < 6; i++) await page.click("#stepBtn");
  log("after six steps:", await text("#status"));

  // Animate until the walks settle into their cycles.
  await page.click("#runBtn");
  await idle(settled);
  log("settled:", await text("#status"));
  await shot("settled");

  // The Animate button both ways.
  await page.click("#runBtn");
  await page.click("#runBtn");

  // Keyboard: move P with the arrows, then Enter starts the walks from it.
  const start = page.locator("#board .start-handle");
  await start.focus();
  for (const key of ["ArrowRight", "ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"]) {
    await page.keyboard.press(key);
  }
  await page.keyboard.press("Enter");
  const focus = await page.evaluate(() => ({
    tag: document.activeElement.tagName,
    label: document.activeElement.getAttribute("aria-label"),
  }));
  log("focus after keyboard start:", JSON.stringify(focus));
  await page.click("#stepBtn");
  log("after keyboard start:", await text("#status"));
  await shot("keyboard");

  // Drag every corner to an extreme; the clamp keeps them on the board.
  const boardBox = await page.locator("#board").boundingBox();
  const corners = page.locator("#board .geom-handle:not(.start-handle)");
  const targets = [
    { x: boardBox.x + 15, y: boardBox.y + boardBox.height - 15 },
    { x: boardBox.x + boardBox.width - 15, y: boardBox.y + boardBox.height - 15 },
    { x: boardBox.x + boardBox.width / 2, y: boardBox.y + 15 },
  ];
  for (let i = 0; i < 3; i++) {
    const box = await corners.nth(i).boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(targets[i].x, targets[i].y, { steps: 6 });
    await page.mouse.up();
  }
  log("after dragging the corners:", await text("#status"));

  // Toggle everything off and on once more, then reset.
  for (const id of ["#redBox", "#blueBox", "#circleBox", "#reflectionBox"]) {
    await page.uncheck(id);
    await page.check(id);
  }
  await page.click("#newBtn");
  log("after New triangle:", await text("#status"));
  await shot("final");
};
