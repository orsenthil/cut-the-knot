// Wundt Illusion: two configurations of an illustration with no win or loss.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs wundt-illusion
export default async ({ page, first, log, shot, idle, text }) => {
  const setRange = async (id, value) => {
    await page.locator(`#${id}`).evaluate((el, v) => {
      el.value = String(v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, value);
  };
  const bandHandle = () => page.locator('#board [aria-label^="Blue band."]');
  const fanHandle = () => page.locator('#board [aria-label^="Fan spacing dot"]');

  await idle("#board .geom-handle");
  log("starting picture:", await text("#status"));
  await shot("default");

  if (first) {
    // Two keyboard moves on the band handle; focus must stay on it.
    await bandHandle().focus();
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowLeft");
    const bandFocused = await page.evaluate(() =>
      document.activeElement?.getAttribute("aria-label") || "");
    log("band focus after two arrow keys:", bandFocused.slice(0, 48));
    log("after keyboard on the band:", await text("#status"));

    // Two keyboard moves on the fan handle; focus must stay on it.
    await fanHandle().focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    const fanFocused = await page.evaluate(() =>
      document.activeElement?.getAttribute("aria-label") || "");
    log("fan focus after two arrow keys:", fanFocused.slice(0, 48));
    log("after keyboard on the fan dot:", await text("#status"));
  }

  // Second configuration: every option at its largest usable value, the
  // densest fan and the widest blue gap.
  await setRange("n", 49);
  await setRange("diff", 195);
  log("all options at maximum:", await text("#status"));
  await shot("max-options");

  if (!first) return; // the dark run only needs the two screenshots

  // Move every slider in both directions, as a player would.
  for (const [id, values] of [
    ["n", [5, 49, 25]],
    ["diff", [0, 195, 80]],
  ]) {
    for (const value of values) await setRange(id, value);
  }
  log("after every slider both ways:", await text("#status"));

  // Drag the blue band up, then the fan dot right.
  const bandBox = await bandHandle().boundingBox();
  if (bandBox) {
    await page.mouse.move(bandBox.x + bandBox.width / 2, bandBox.y + bandBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(bandBox.x + bandBox.width / 2, bandBox.y - 30, { steps: 8 });
    await page.mouse.up();
    log("after dragging the band:", await text("#status"));
  }
  const fanBox = await fanHandle().boundingBox();
  if (fanBox) {
    await page.mouse.move(fanBox.x + fanBox.width / 2, fanBox.y + fanBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(fanBox.x + fanBox.width / 2 + 24, fanBox.y + fanBox.height / 2, { steps: 8 });
    await page.mouse.up();
    log("after dragging the fan dot:", await text("#status"));
  }
  await page.click("#newBtn");
  log("after Reset:", await text("#status"));
  log("reset sliders:", await Promise.all(["n", "diff"]
    .map((id) => page.locator(`#${id}`).inputValue())));
};
