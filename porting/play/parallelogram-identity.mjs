// Parallelogram Identity: move the corners and the whole shape, switch both
// dissections and the colours on and off, use the keyboard, then reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs parallelogram-identity
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (prefix) => page.locator(`#board [aria-label^="${prefix}"]`);
  const boardBox = () => page.locator("#board").boundingBox();
  const drag = async (prefix, target) => {
    const box = await boardBox();
    const dot = await handle(prefix).boundingBox();
    if (!dot || !box) throw new Error(`no handle for ${prefix}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      box.x + (target.x / 600) * box.width,
      box.y + (target.y / 500) * box.height,
      { steps: 10 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!/Four sides squared: \d+\. Two diagonals squared: \d+ — the same/.test(opening))
    throw new Error("the opening status did not report matching square totals");

  // Move one corner: its neighbour follows so the box stays a parallelogram.
  await drag("Corner A.", { x: 220, y: 130 });
  const moved = await text("#status");
  log("corner A moved:", moved);
  if (!/the same/.test(moved) || !(await page.locator("#status.done").count()))
    throw new Error("a corner drag did not finish the illustration");
  await shot("corner-moved");
  if (!first) return; // the dark run has taken its screenshot of this view

  // Both dissections and the coloured pieces, in both directions.
  await page.click("#show2");
  await page.click("#showColors");
  let flags = await Promise.all([
    page.isChecked("#show1"), page.isChecked("#show2"), page.isChecked("#showColors"),
  ]);
  log("checkboxes on:", flags.join(","));
  if (flags.join(",") !== "true,true,true") throw new Error("the checkboxes did not stay on");
  await shot("two-views");

  // Slide the whole parallelogram; the second picture moves to the other side.
  await drag("Move whole parallelogram.", { x: 420, y: 260 });
  const slid = await text("#status");
  log("whole shape moved:", slid);
  if (!/units (left|right)/.test(slid)) throw new Error("the second picture did not shift");
  await shot("shifted");

  // Two arrow keys and a Shift-step must leave focus on the same corner.
  await handle("Corner A.").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Corner A.")) throw new Error("keyboard focus left the corner");
  log("after keyboard moves:", await text("#status"));

  // Drag the other three corners; the applet keeps the parallelogram shape.
  await drag("Corner B.", { x: 390, y: 140 });
  await drag("Corner C.", { x: 360, y: 370 });
  await drag("Corner D.", { x: 180, y: 340 });
  const corners = await text("#status");
  log("after four corner drags:", corners);
  if (!/the same/.test(corners)) throw new Error("the identity failed after a corner drag");

  // Press every control again in the other direction, then press Reset.
  await page.click("#show1");
  await page.click("#show2");
  await page.click("#showColors");
  flags = await Promise.all([
    page.isChecked("#show1"), page.isChecked("#show2"), page.isChecked("#showColors"),
  ]);
  log("checkboxes off:", flags.join(","));
  if (flags.join(",") !== "false,false,false") throw new Error("the checkboxes did not clear");
  await shot("plain-lines");

  await page.click("#show1");
  await page.click("#show2");
  await page.click("#showColors");
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (reset !== opening) throw new Error("Reset did not restore the opening picture");
  flags = await Promise.all([
    page.isChecked("#show1"), page.isChecked("#show2"), page.isChecked("#showColors"),
  ]);
  if (flags.join(",") !== "true,true,true") throw new Error("Reset lost the panel choices");
  await shot("reset");
};
