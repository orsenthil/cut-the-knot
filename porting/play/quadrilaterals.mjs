// Quadrilaterals: drag corners and a whole side, switch all three guides on
// and off, use the keyboard, then reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs quadrilaterals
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
      box.x + (target.x / 400) * box.width,
      box.y + (target.y / 250) * box.height,
      { steps: 10 },
    );
    await page.mouse.up();
  };
  const pressed = async () => Promise.all([
    page.getAttribute("#diagonalsBtn", "aria-pressed"),
    page.getAttribute("#bisectorsBtn", "aria-pressed"),
    page.getAttribute("#perpBtn", "aria-pressed"),
  ]);

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("Quadrilateral is convex")) throw new Error("no opening classification");
  if (await page.locator("#status.done").count()) throw new Error("a fresh picture is already done");

  // Move a corner and then a whole side; each change marks the picture explored.
  await drag("Corner C.", { x: 350, y: 55 });
  const moved = await text("#status");
  log("corner C moved:", moved);
  if (!moved.includes("Quadrilateral is") || !(await page.locator("#status.done").count()))
    throw new Error("the corner drag did not report a classification");
  await shot("corner");
  if (!first) return; // the dark run only needs this screenshot

  await drag("Side AB.", { x: 120, y: 110 });
  log("side AB moved:", await text("#status"));

  // Two arrow keys, one with Shift, must leave focus on the moved corner.
  await handle("Corner A.").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Corner A.")) throw new Error("keyboard focus left the corner");
  log("after keyboard moves:", await text("#status"));

  // Press every guide button on, then off, then on again.
  for (const id of ["#diagonalsBtn", "#bisectorsBtn", "#perpBtn"]) await page.click(id);
  log("all guides on:", (await pressed()).join(","));
  if ((await pressed()).join(",") !== "true,true,true") throw new Error("the guides did not switch on");
  const withGuides = await text("#status");
  if (!withGuides.includes("shown")) throw new Error("the guide buttons did not speak");
  await shot("guides");

  for (const id of ["#diagonalsBtn", "#bisectorsBtn", "#perpBtn"]) await page.click(id);
  log("all guides off:", (await pressed()).join(","));
  if ((await pressed()).join(",") !== "false,false,false") throw new Error("the guides did not switch off");
  await shot("plain");

  for (const id of ["#diagonalsBtn", "#bisectorsBtn", "#perpBtn"]) await page.click(id);
  log("all guides on again:", (await pressed()).join(","));
  if ((await pressed()).join(",") !== "true,true,true") throw new Error("the guides did not come back");

  // Reset restores the starting quadrilateral but keeps the chosen guides.
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("Back to the starting quadrilateral") || !reset.includes("convex"))
    throw new Error("Reset did not restore the opening picture");
  if ((await pressed()).join(",") !== "true,true,true") throw new Error("Reset lost the guides");
  await shot("reset");

  // Sweep the other direction once more, ending with the plain picture.
  for (const id of ["#diagonalsBtn", "#bisectorsBtn", "#perpBtn"]) await page.click(id);
  log("final guides:", (await pressed()).join(","));
  if ((await pressed()).join(",") !== "false,false,false") throw new Error("final sweep failed");
  log("final status:", await text("#status"));
};
