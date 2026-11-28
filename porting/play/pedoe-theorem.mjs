// Pedoe Theorem: bring the two crossings onto the board, show every overlay,
// move all the handles, sweep the checkboxes both ways and reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs pedoe-theorem
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="${name}"]`);
  const boardBox = () => page.locator("#board").boundingBox();
  const drag = async (label, target) => {
    const box = await boardBox();
    const dot = await handle(label).boundingBox();
    if (!dot || !box) throw new Error(`no handle for ${label}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      box.x + (target.x / 450) * box.width,
      box.y + (target.y / 360) * box.height,
      { steps: 10 },
    );
    await page.mouse.up();
  };
  const checks = () => Promise.all([
    page.isChecked("#showNames"), page.isChecked("#showCircle"),
    page.isChecked("#showLine"), page.isChecked("#showSecondBisector"),
  ]).then((v) => v.join(","));

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("does not reach the diagonal")) throw new Error("the opening picture should miss the diagonal");
  if (!(await page.locator("#showCircle").isDisabled())) throw new Error("Show circle should start disabled");
  await shot("no-crossings");
  if (!first) return; // the dark run has taken its screenshot of this view

  // Drag M along the bisector until the first circle crosses BD.
  await drag("Point M.", { x: 229, y: 193 });
  const crossed = await text("#status");
  log("M dragged to the crossings:", crossed);
  if (!crossed.includes("E and F lie on both circles")) throw new Error("no crossings were reported");
  if (!(await page.locator("#status.done").count())) throw new Error("exploring did not finish the illustration");
  if (await page.locator("#showCircle").isDisabled()) throw new Error("Show circle stayed disabled");
  await shot("crossings");

  // Every checkbox on, then a screenshot with all overlays.
  for (const id of ["#showNames", "#showCircle", "#showLine", "#showSecondBisector"]) {
    await page.click(id);
  }
  log("all overlays on:", await checks());
  if ((await checks()) !== "true,true,true,true") throw new Error("the checkboxes did not stay on");
  await shot("all-overlays");

  // Drag every corner; the page keeps ABCD a parallelogram.
  for (const [name, target] of [
    ["Corner Am.", { x: 90, y: 320 }],
    ["Corner Bm.", { x: 280, y: 320 }],
    ["Corner Cm.", { x: 380, y: 60 }],
    ["Corner Dm.", { x: 190, y: 60 }],
  ]) {
    await drag(name, target);
  }
  const corners = await text("#status");
  log("after four corner drags:", corners);
  await shot("corners-moved");

  // Two keyboard moves must leave focus on the same handle.
  await handle("Corner Am.").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Corner Am.")) throw new Error("keyboard focus left the corner");
  log("after keyboard moves:", await text("#status"));

  // Sweep every option back off and on again, then reset.
  for (const id of ["#showNames", "#showCircle", "#showLine", "#showSecondBisector"]) {
    await page.click(id);
  }
  log("all overlays off:", await checks());
  if ((await checks()) !== "false,false,false,false") throw new Error("the checkboxes did not clear");
  await shot("plain");

  for (const id of ["#showNames", "#showCircle", "#showLine", "#showSecondBisector"]) {
    await page.click(id);
  }
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("Back to the first picture")) throw new Error("Reset did not restore the first picture");
  if (!(await page.locator("#showCircle").isDisabled())) throw new Error("Reset did not clear the crossings");
  log("options after Reset:", await checks());
  if ((await checks()) !== "true,true,true,true") throw new Error("Reset lost the checkbox choices");
  await shot("reset");
};
