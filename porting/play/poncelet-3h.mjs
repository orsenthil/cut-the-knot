// Poncelet 3H: an illustration, so there is no win or loss to play through.
// Drag A, sweep the distance slider both ways, press every button and toggle
// every checkbox in both directions, and check keyboard focus after moving A.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs poncelet-3h
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = page.locator('#board [aria-label^="Point A on the big circle."]');
  const dragTo = async (target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle.boundingBox();
    if (!svg || !dot) throw new Error("no handle for A");
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(svg.x + (target.x / 500) * svg.width,
      svg.y + (target.y / 450) * svg.height, { steps: 12 });
    await page.mouse.up();
  };
  const setSlider = async (value) => page.locator("#distSlider").evaluate((el, v) => {
    el.value = String(v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  await shot("start");

  // Configuration 1: move A right and down, show all three overlays, check.
  await dragTo({ x: 420, y: 300 });
  await page.click("#namesBox");
  await page.click("#altitudesBox");
  await page.click("#mediansBox");
  await page.click("#checkBtn");
  const firstStatus = await text("#status");
  log("after checking:", firstStatus);
  if (!/Checked:/.test(firstStatus)) throw new Error(`unexpected status: ${firstStatus}`);
  const doneClass = await page.locator("#status").getAttribute("class");
  if (!/done/.test(doneClass || "")) throw new Error("the illustration was not marked explored");
  await shot("explored");

  if (!first) return; // the dark run only needs the screenshots above

  // Configuration 2: every control, in the order a player would use them.
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await setSlider(142);
  log("slider at maximum:", await text("#status"));
  await setSlider(0);
  log("slider at minimum:", await text("#status"));
  await setSlider(70);
  await page.click("#newBtn");
  log("after New triangle:", await text("#status"));
  await page.click("#namesBox");
  await page.click("#altitudesBox");
  await page.click("#mediansBox");
  log("overlays hidden:", await text("#status"));
  await page.click("#namesBox");
  await page.click("#altitudesBox");
  await page.click("#mediansBox");
  await setSlider(40);
  await page.click("#checkBtn");
  log("checked at d = 40:", await text("#status"));

  // Two keyboard-only moves: focus must stay on A after each redraw.
  await handle.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Shift+ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after three arrow keys:", focused);
  if (!focused.startsWith("Point A on the big circle.")) throw new Error(`focus lost: ${focused}`);
  log("status after keyboard:", await text("#status"));

  // Sweep the slider both ways one more time, then leave the board tidy.
  await page.locator("#distSlider").focus();
  await page.keyboard.press("End");
  await page.keyboard.press("Home");
  await page.keyboard.press("End");
  log("slider swept to maximum again:", await text("#status"));
  await page.click("#resetBtn");
  log("after final Reset:", await text("#status"));
  await shot("final");
};
