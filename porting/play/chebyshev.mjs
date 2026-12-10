// Chebyshev: drag the probe, push the degree range to its limits both
// ways, hide the boxes, then check the claims. There is no win or loss.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs chebyshev
export default async ({ page, first, log, shot, idle, text }) => {
  const probe = page.locator("#board .geom-handle");
  const setNumber = async (selector, value) => {
    await page.fill(selector, String(value));
    await page.keyboard.press("Tab");
  };
  const dragProbe = async (dx) => {
    const box = await probe.boundingBox();
    if (!box) throw new Error("no probe handle");
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y, { steps: 10 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  log("start readout:", await text("#readout"));
  await shot("start");

  // Drag the probe dot right along the axis; the values follow it.
  await dragProbe(48);
  log("after dragging the probe:", await text("#readout"));

  // A few degrees shown on their own.
  await setNumber("#minIn", 4);
  await setNumber("#maxIn", 12);
  log("degrees 4..12:", await text("#readout"));

  // The options pushed both ways: Min above Max draws nothing, values
  // outside 1..100 clamp, and an empty box is refused.
  if (first) {
    await setNumber("#minIn", 50);
    await setNumber("#maxIn", 10);
    log("Min 50, Max 10:", await text("#status"));
    await setNumber("#maxIn", 150);
    log("Max typed as 150:", await text("#status"), "| readout head:", (await text("#readout")).slice(0, 40));
    await setNumber("#minIn", 0);
    log("Min typed as 0:", await text("#status"));
    await setNumber("#minIn", "");
    log("Min emptied:", await text("#status"));
  }

  // The most crowded picture: every degree from 1 to 100.
  await setNumber("#minIn", 1);
  await setNumber("#maxIn", 100);
  log("degrees 1..100:", await text("#readout"));
  await shot("crowded");

  // Degrees 1..30 are where the ghost gaps show most clearly.
  await setNumber("#maxIn", 30);
  log("degrees 1..30:", await text("#readout"));
  await shot("ghosts");
  await setNumber("#maxIn", 100);

  // Hiding the boxes draws degrees 1..25 and disables the Min/Max inputs.
  await page.click("#hideBox");
  log("boxes hidden:", await text("#status"));
  if (first) {
    const disabled = await page.evaluate(() => document.getElementById("minIn").matches(":disabled"));
    log("Min input disabled while hidden:", String(disabled));
  }
  await page.click("#hideBox");
  log("boxes shown again:", await text("#status"));

  // Back to a few curves, moved by keyboard alone; focus stays on the probe.
  await page.click("#newBtn");
  await probe.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowLeft");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after arrow keys:", focused);
  log("readout after arrow keys:", await text("#readout"));

  // The claims check ends the exploration with the done class.
  await page.click("#checkBtn");
  const cls = await page.evaluate(() => document.getElementById("status").className);
  log("after Check the claims:", await text("#status"), "| class:", cls);
  await shot("checked");

  await page.click("#newBtn");
  log("after Reset:", await text("#status"));
  log("readout after Reset:", await text("#readout"));
};
