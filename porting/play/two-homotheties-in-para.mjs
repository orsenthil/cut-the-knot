// Two Homotheties in a Parallelogram: slide the small copy to A, then drag
// M off the diagonal segment and bring the picture back. There is no win or
// loss: this is an interactive proof.
// Run with: NODE_PATH=/home/senthil/.local/share/mise/installs/node/26.13.0/lib/node_modules node porting/play.mjs two-homotheties-in-para
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (prefix) => page.locator("#board [aria-label^='" + prefix + "']");
  const drag = async (prefix, dx, dy) => {
    const box = await handle(prefix).boundingBox();
    if (!box) throw new Error(`no handle for ${prefix}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };
  const waitLanded = () => page.waitForFunction(
    () => document.getElementById("status").textContent.includes("has slid to ATUS"),
    null, { timeout: 15000 });

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // Names on, then slide the small parallelogram across to A: U lands on AC.
  await page.click("#names");
  await page.click("#slideBtn");
  await waitLanded();
  log("after the slide:", await text("#status"));
  await shot("landed-on-ac");

  // Drag M past D along the diagonal line: the small copy is hidden and
  // the slide button is switched off.
  await drag("Point M", -90, -90);
  log("M off the segment:", await text("#status"));
  log("slide disabled:", await page.locator("#slideBtn").isDisabled());
  await shot("off-the-diagonal");

  if (!first) return; // the dark run only needs the two screenshots

  // Two keyboard-only moves: focus must stay on point M.
  await handle("Point M").focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowRight");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // Press every control in the order a player would, in both directions:
  // slide again is impossible while M is off BD, then reset brings it back.
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
  await page.click("#names");
  log("names off:", await text("#status"));
  await page.click("#names");
  log("names on again:", await text("#status"));
  await drag("Corner A", 45, 0);
  log("corner A dragged sideways:", await text("#status"));
  await page.click("#slideBtn");
  await waitLanded();
  log("after the second slide:", await text("#status"));
};
