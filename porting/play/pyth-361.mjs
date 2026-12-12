// Pyth361: explore the dissection, break and restore the right angle, use the
// keyboard alone, and press the one control twice. Run with:
// NODE_PATH=$(npm root -g) node porting/play.mjs pyth-361
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const hasClass = (cls) => page.evaluate((c) =>
    document.getElementById("status").classList.contains(c), cls);
  const cornerShown = () => page.evaluate(() =>
    document.querySelector("#board .right-corner").style.display !== "none");

  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 500) * svg.width,
      svg.y + (target.y / 380) * svg.height,
      { steps: 10 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("right") || !opening.includes("BC² + AB² = CA²"))
    throw new Error("the opening picture did not describe the dissection");
  if (!opening.includes("CA = 103.0")) throw new Error("the opening hypotenuse is wrong");
  if (!(await cornerShown())) throw new Error("the opening right-angle mark is missing");

  // Break the right angle by dragging the free point B away from the crossing
  // of A's row and C's column.
  await drag("B", { x: 330, y: 190 });
  const broken = await text("#status");
  log("B dragged off the right angle:", broken);
  if (!broken.includes("not right") || !broken.includes("no longer match"))
    throw new Error("the status line did not follow B off the right angle");
  if (await cornerShown()) throw new Error("the right-angle mark stayed on");
  if (!(await hasClass("done"))) throw new Error("exploration did not mark the play done");
  await shot("broken");
  if (!first) return; // both themes now have their screenshot

  // Reset restores the exact opening crossing where A's row meets C's column;
  // a pointer drag can only land near it, so the button is the exact check.
  await page.click("#resetBtn");
  const restored = await text("#status");
  log("Reset after the broken angle:", restored);
  if (!restored.includes("right") || !restored.includes("BC² + AB² = CA²"))
    throw new Error("the dissection did not come back with the right angle");
  if (!(await cornerShown())) throw new Error("the right-angle mark did not come back");

  // Keyboard-only movement must leave focus on the moved point after redraw.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.up("Shift");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after keyboard moves:", focused);
  if (!focused.startsWith("Point A.")) throw new Error("keyboard focus left point A");
  const afterKeys = await text("#status");
  log("after keyboard moves:", afterKeys);
  if (!afterKeys.includes("BC =")) throw new Error("the status line lost its measurements");

  // A only slides sideways and C only up and down, so the right angle survives.
  await drag("A", { x: 190, y: 10 });
  await drag("C", { x: 480, y: 80 });
  const constrained = await text("#status");
  log("after dragging A and C:", constrained);
  if (!constrained.includes("right")) throw new Error("A or C broke their constraint");

  // Break it once more with B, then press the only control a third time.
  await drag("B", { x: 315, y: 205 });
  const brokenAgain = await text("#status");
  log("B broken again:", brokenAgain);
  if (!brokenAgain.includes("not right")) throw new Error("the second drag did not break it");
  await page.click("#resetBtn");
  const final = await text("#status");
  log("final Reset:", final);
  if (!final.includes("right") || !final.includes("CA = 103.0"))
    throw new Error("the final Reset did not restore the opening picture");
};
