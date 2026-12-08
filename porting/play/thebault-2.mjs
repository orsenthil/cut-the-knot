// Thebault 2: an illustration, so there is no win or loss. Reach the applet's
// own "eyes open" state from outside and then from inside, break it again,
// move every handle both ways, press Reset and show the largest square. The
// applet has no opponent: the eyes are its only feedback.
// Run with: NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules node porting/play.mjs thebault-2
export default async ({ page, first, log, shot, idle, text }) => {
  const point = (name) => page.locator(`#board [aria-label^="Point ${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await point(name).boundingBox();
    if (!box) throw new Error(`no handle for point ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 8 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");

  // Keyboard alone: 44 steps up put E at the outside equilateral height.
  // The handle must keep focus while the figure redraws on every step.
  await point("E").focus();
  for (let i = 0; i < 44; i++) await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after 44 arrow keys:", focused);
  if (!focused.startsWith("Point E")) throw new Error("keyboard focus left the board");
  const outside = await text("#status");
  log("outside solution:", outside);
  if (!/eyes are open/i.test(outside)) throw new Error("the outside equilateral state was not reached");
  await shot("outside");

  // Drag E back: the angle leaves 60 degrees and the eyes close again.
  await drag("E", 0, 46);
  log("after dragging E down:", await text("#status"));
  await shot("closed");

  // Every handle in both directions. A glides along the diagonal; E and F
  // only move on their own fixed axes, which is what the applet allows.
  await point("F").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.press("Shift+ArrowRight");
  await point("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.press("Shift+ArrowDown");
  log("every handle moved both ways:", await text("#status"));
  await shot("mixed");

  // Reset, then reach the second solution: both triangles inside the square.
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await point("E").focus();
  for (let i = 0; i < 164; i++) await page.keyboard.press("ArrowDown");
  const inside = await text("#status");
  log("inside solution:", inside);
  if (!/eyes are open/i.test(inside)) throw new Error("the inside equilateral state was not reached");
  await shot("inside");

  if (!first) return; // the dark run already has its screenshots

  // The largest square this page's board can show, to check the phone layout
  // at the extreme position (there are no option controls in the applet).
  await page.click("#resetBtn");
  await point("A").focus();
  for (let i = 0; i < 8; i++) await page.keyboard.press("Shift+ArrowRight");
  log("largest square:", await text("#status"));
  await shot("largest");
};
