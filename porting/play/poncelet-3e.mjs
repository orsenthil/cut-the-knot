// Poncelet 3E: explore the family of triangles, then sweep every option both
// ways. This is an illustration, so there is no win or loss to play through.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs poncelet-3e
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = page.locator('#board [aria-label^="Point A on the big circle."]');
  const svgBox = async () => page.locator("#board").boundingBox();
  const dragA = async (x, y) => {
    const svg = await svgBox();
    const dot = await handle.boundingBox();
    if (!svg || !dot) throw new Error("no handle for A");
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (x / 500) * svg.width,
      svg.y + (y / 450) * svg.height,
      { steps: 12 },
    );
    await page.mouse.up();
  };
  const setRange = async (value) => {
    await page.locator("#ioRange").evaluate((el, v) => {
      el.value = String(v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, value);
  };
  const expect = async (fragment, label) => {
    const status = await text("#status");
    log(label, status);
    if (!status.includes(fragment)) throw new Error(`status did not mention ${fragment}: ${status}`);
  };

  await idle("#board .geom-handle");
  await expect("excircle", "opening:");
  await shot("start");

  // Move A round the big circle; the same centre and corner stay put.
  await dragA(120, 130);
  await expect("keep the same centre G and corner H", "after dragging A:");
  await page.click("#namesBtn");
  await page.click("#altitudesBtn");
  await page.click("#mediansBtn");
  await expect("Dashed altitudes meet at H.", "all overlays on:");
  await expect("Dashed medians meet at G.", "medians confirmed:");
  await shot("explored");
  if (!first) return; // the dark run has taken its screenshot of this view

  // Two keyboard-only moves. Focus must stay on A after each redraw.
  await handle.focus();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowRight"); // no modifier: a small step
  await page.keyboard.press("Shift+ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after four arrow keys:", focused);
  if (!focused.startsWith("Point A on the big circle.")) throw new Error("keyboard focus left A");
  await expect("keep the same centre G and corner H", "after keyboard moves:");

  // Sweep the circle distance from one end of the slider to the other and back.
  await setRange(5);
  await expect("Circle centres 5 units apart", "slider at minimum:");
  await setRange(280);
  await expect("Circle centres 280 units apart", "slider at maximum:");
  await dragA(262, 225); // A inside the large excircle: the Java skips tangents
  await expect("too close to the excircle", "impossible position:");
  await setRange(200);
  await expect("Circle centres 200 units apart", "slider back at the start:");

  // Press every remaining control, in both directions where that has meaning.
  await page.click("#shuffleBtn");
  await expect("A fresh triangle", "new triangle:");
  await page.click("#namesBtn"); // names off
  await page.click("#namesBtn"); // names back on
  await page.click("#altitudesBtn");
  await page.click("#mediansBtn");
  await expect("Triangle ABC has the second circle", "overlays off except names:");
  await page.click("#namesBtn");
  await expect("Switch on names to label the points.", "names off again:");
  await page.click("#namesBtn");
  await page.click("#altitudesBtn");
  await page.click("#mediansBtn");
  await page.click("#resetBtn");
  await expect("Back to the opening circles", "after Reset:");
  const doneClass = await page.getAttribute("#status", "class");
  log("record class after exploration:", doneClass);
  if (!doneClass || !doneClass.includes("done")) throw new Error("illustration was not marked done");
};
