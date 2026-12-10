// Wundt Block: a demo with no win or loss, so the scenario moves both
// laminas by keyboard and by dragging, then sweeps every slider to both
// ends of its range and resets.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs wundt-block
export default async ({ page, first, log, shot, idle, text }) => {
  const setRange = async (id, value) => {
    await page.locator(`#${id}`).evaluate((el, v) => {
      el.value = String(v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, value);
  };
  const grip = (which) => page.locator(`#board [aria-label^="${which} lamina grip"]`);

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  await shot("opening");

  // Keyboard alone: two steps on the upper grip, one on the lower.
  await grip("Upper").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await grip("Lower").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after keyboard moves:", focused);
  log("after keyboard moves:", await text("#status"));
  await shot("moved");

  // Drag the lower lamina by its body, down and to the right.
  const box = await page.locator("#board .lamina-1").boundingBox();
  if (box) {
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + 45, cy + 35, { steps: 6 });
    await page.mouse.up();
  }
  log("after dragging the lower lamina:", await text("#status"));
  await shot("dragged");

  // Every slider at its largest, then at its smallest.
  for (const [id, value] of [["radius", 398], ["gap", 55], ["sweep", 150], ["lower", 95]]) {
    await setRange(id, value);
  }
  log("all sliders at their largest:", await text("#status"));
  await shot("max-all");

  for (const [id, value] of [["radius", 20], ["gap", 1], ["sweep", 20], ["lower", 80]]) {
    await setRange(id, value);
  }
  log("all sliders at their smallest:", await text("#status"));
  await shot("min-all");

  if (!first) return; // the dark run only needs the screenshots above

  // Every slider in both directions, and focus surviving arrow keys.
  const ranges = [
    ["radius", 20, 398], ["gap", 1, 55], ["sweep", 20, 150], ["lower", 80, 95],
  ];
  for (const [id, lo, hi] of ranges) {
    await setRange(id, hi);
    await setRange(id, lo);
  }
  log("all sliders swept both ways:", await text("#status"));

  await grip("Upper").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  const stillFocused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two more arrow keys:", stillFocused);

  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};
