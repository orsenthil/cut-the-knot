// Conway Circle: a demonstration with no win or loss. Reach the two
// special slider positions (x = 0, and the incircle), drag a corner,
// toggle the hint both ways, and start a new triangle.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs conway-circle
export default async ({ page, first, log, shot, idle, text }) => {
  const slider = () => page.locator('#board [aria-label^="Extra length"]');
  const corner = (name) => page.locator(`#board [aria-label^="Corner ${name}"]`);

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // Keyboard: bring the extra length from -16 up to 0, one step at a time.
  await slider().focus();
  for (let i = 0; i < 16; i++) await page.keyboard.press("ArrowRight");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after the arrow keys:", focused);
  log("at x = 0:", await text("#status"));
  await shot("zero");

  if (!first) return; // the dark run only needs the screenshot above

  // The hint: bisectors and the incenter appear, then hide again.
  await page.check("#hintBox");
  log("hint on:", await text("#status"));
  await shot("hint");
  await page.uncheck("#hintBox");

  // Drag a corner: the six points stay on their circle.
  const box = await corner("A").boundingBox();
  if (!box) throw new Error("no handle for corner A");
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 45, y + 30, { steps: 10 });
  await page.mouse.up();
  log("after dragging A:", await text("#status"));

  // The slider to both ends of its rail with Shift steps, back to 0 with
  // the button, then a new triangle.
  await slider().focus();
  await page.keyboard.down("Shift");
  for (let i = 0; i < 25; i++) await page.keyboard.press("ArrowLeft");
  await page.keyboard.up("Shift");
  log("at the left end of the rail:", await text("#status"));
  await shot("left-end");
  await page.keyboard.down("Shift");
  for (let i = 0; i < 45; i++) await page.keyboard.press("ArrowRight");
  await page.keyboard.up("Shift");
  log("at the right end of the rail:", await text("#status"));
  await page.click("#zeroBtn");
  log("after the button:", await text("#status"));

  await page.click("#newBtn");
  log("after New triangle:", await text("#status"));
  await shot("new");
};
