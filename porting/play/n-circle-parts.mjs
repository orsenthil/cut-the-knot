// NCircle Parts: a drawing with an N spinner, not a game. Show the opening
// four-part picture with the curve centres, then the largest setting (100
// parts) with a middle piece highlighted, then the keyboard and every button.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs n-circle-parts
export default async ({ page, first, log, shot, idle, text }) => {
  const probe = page.locator("#board .probe-handle");
  const drag = async (dx) => {
    const box = await probe.boundingBox();
    if (!box) throw new Error("no probe handle");
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y, { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .probe-handle");
  log("opening:", await text("#status"));
  await shot("configuration-1");

  // Configuration 1: four parts, a highlighted piece and the collinear centres.
  await page.click("#centresBox");
  await drag(-126); // walk left from the rightmost piece into the middle
  log("four parts:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
  await shot("four-parts");

  // Configuration 2: the spinner's maximum, a middle piece highlighted.
  await page.fill("#nInput", "100");
  await page.locator("#nInput").dispatchEvent("change");
  await drag(-123); // pick a piece near the middle of the 100
  log("hundred parts:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
  await shot("configuration-2");

  if (!first) return; // the dark run only needs the screenshots above

  // Keyboard alone: two arrow presses must leave focus on the probe.
  await probe.focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowRight");
  log("after keyboard:", await text("#status"), "| focus:", await page.evaluate(() =>
    document.activeElement?.getAttribute("aria-label") || ""));

  // Every button, in the order a player would meet them, in both directions.
  await page.click("#minusBtn");
  await page.click("#plusBtn");
  await page.click("#prevBtn");
  await page.click("#nextBtn");
  await page.click("#centresBox");
  await page.click("#centresBox");
  await page.fill("#nInput", "1");
  await page.locator("#nInput").dispatchEvent("change");
  log("below minimum:", await text("#status"));
  await page.fill("#nInput", "1000");
  await page.locator("#nInput").dispatchEvent("change");
  log("above maximum:", await text("#status"));
  await page.click("#resetBtn");
  log("after reset:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
};
