// The Same Pieces: explore every handle, the whole-triangle drag, the names
// switch both ways, the keyboard and Reset. There is no win or loss, so the
// scenario ends with the picture explored and its record marked done.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs pyth-72-pww
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const pieces = () => page.locator("#board .piece:visible").count();
  const labels = () => page.locator("#board .point-label:visible").count();
  const status = () => text("#status");

  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 400) * svg.width,
      svg.y + (target.y / 300) * svg.height,
      { steps: 10 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  const opening = await status();
  log("opening:", opening);
  if (!opening.includes("a =") || !opening.includes("c ="))
    throw new Error("the opening status did not report the three sides");
  if ((await pieces()) < 10) throw new Error("the pieces or their copies are not drawn");

  // The isosceles band: CollectEqual is empty, so no pieces are drawn.
  await drag("C", { x: 200, y: 102 });
  const equal = await status();
  log("after dragging C to equal legs:", equal);
  if (!equal.includes("legs are equal")) throw new Error("the equal-legs band was not reported");
  if ((await pieces()) !== 0) throw new Error("pieces were drawn in the equal-legs band");
  await page.click("#resetBtn");

  // Crossing AB turns the triangle over: the applet swaps A and B.
  await drag("C", { x: 233, y: 235 });
  const crossed = await status();
  log("after dragging C below AB:", crossed);
  if (!crossed.includes("swapped")) throw new Error("the orientation swap was not reported");
  if ((await pieces()) < 10) throw new Error("the pieces vanished after the swap");

  // Both other handles, and the whole triangle by its interior.
  await drag("A", { x: 150, y: 230 });
  await drag("B", { x: 310, y: 230 });
  const moved = await status();
  log("after dragging A and B:", moved);
  if (!moved.includes("a =")) throw new Error("the status lost the sides after the drags");
  if (!(await page.locator("#status.done").count())) throw new Error("exploring did not finish the demo");

  const geo = await page.evaluate(() => {
    const svg = document.getElementById("board");
    const box = svg.getBoundingClientRect();
    const at = (n) => {
      const dot = svg.querySelector(`[aria-label^="Point ${n}."]`);
      return { x: Number(dot.getAttribute("cx")), y: Number(dot.getAttribute("cy")) };
    };
    const a = at("A"), b = at("B"), c = at("C");
    return {
      x: box.left + (((a.x + b.x + c.x) / 3) / 400) * box.width,
      y: box.top + (((a.y + b.y + c.y) / 3) / 300) * box.height,
    };
  });
  await page.mouse.move(geo.x, geo.y);
  await page.mouse.down();
  await page.mouse.move(geo.x + 16, geo.y + 10, { steps: 6 });
  await page.mouse.up();
  log("after dragging the triangle:", await status());

  // Names on and off again.
  await page.click("#namesBox");
  if (!(await page.isChecked("#namesBox"))) throw new Error("Show names did not switch on");
  if ((await labels()) !== 3) throw new Error("the three names are not drawn");
  log("names on:", await status());
  await page.click("#namesBox");
  if (await page.isChecked("#namesBox")) throw new Error("Show names did not switch off");
  if ((await labels()) !== 0) throw new Error("the names stayed after switching off");
  log("names off:", await status());

  await shot("explored");
  if (!first) return; // the dark run has its screenshot of the full picture

  // Two keyboard-only moves must leave focus on the moved handle.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point A.")) throw new Error("keyboard focus left point A");
  log("after keyboard moves:", await status());

  // Reset restores the opening picture and keeps the names switch off.
  await page.click("#resetBtn");
  const reset = await status();
  log("after Reset:", reset);
  if (!reset.includes("Back to the opening right triangle")) throw new Error("Reset did not speak");
  if (!reset.includes("a =")) throw new Error("Reset left a broken picture");
  if ((await pieces()) < 10) throw new Error("Reset did not bring the pieces back");
};
