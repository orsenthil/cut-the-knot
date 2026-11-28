// Parallel Chords in Ellipse: explore the construction, press every control
// and try the keyboard. Run with:
//   NODE_PATH=$(npm root -g) node porting/play.mjs parallel-chords-in-ellipse
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (label) => page.locator(`#board [aria-label^="${label}."]`);
  const drag = async (label, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(label).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${label}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 560) * svg.width,
      svg.y + (target.y / 500) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));

  // Rotate the first chord, then slide the second one; KeepLinesParallel
  // copies the first line's direction into its partner.
  await drag("Blue line AB, end P2", { x: 540, y: 350 });
  const rotated = await text("#status");
  log("after rotating AB:", rotated);
  await drag("Blue line CD, middle", { x: 260, y: 300 });
  const explored = await text("#status");
  log("after sliding CD:", explored);
  if (!explored.includes("red line")) throw new Error("no midline reported");
  await shot("construction");
  if (!first) return; // the dark run has taken its screenshot of this view

  // The names toggle, in both directions.
  await page.click("#namesBtn");
  const hidden = await text("#status");
  log("names hidden:", hidden);
  if (!hidden.includes("Names hidden")) throw new Error("names button did not hide labels");
  if (await page.getAttribute("#namesBtn", "aria-pressed") !== "false")
    throw new Error("names button lost its pressed state");
  await page.click("#namesBtn");
  log("names shown:", await text("#status"));
  if (await page.getAttribute("#namesBtn", "aria-pressed") !== "true")
    throw new Error("names button did not come back");

  // Resize the ellipse by a corner, then try the applet's centre guard.
  await drag("Ellipse frame, bottom-right corner", { x: 510, y: 450 });
  log("after resizing the ellipse:", await text("#status"));
  const centreGuard = handle("Ellipse frame, bottom-left corner");
  await centreGuard.focus();
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("Shift+ArrowRight");
  const guardStatus = await text("#status");
  log("after a keyboard drag near the centre:", guardStatus);

  // Keyboard-only movement of a blue line must leave focus on that handle.
  const middle = handle("Blue line AB, middle");
  await middle.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Blue line AB, middle.")) throw new Error("keyboard focus left the line");
  log("after keyboard moves:", await text("#status"));

  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("Back to the opening ellipse")) throw new Error("Reset did not restore the picture");
};
