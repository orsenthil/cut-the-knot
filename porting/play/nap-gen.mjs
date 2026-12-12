// Napoleon Generalized: an illustration with nothing to win. The scenario puts
// the tip on the line where Kiepert's lines meet (the status goes "done"), then
// shows the other two settings with "Extend lines" on, drives a point with the
// keyboard, and presses Reset.
// Run with: NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules node porting/play.mjs nap-gen
export default async ({ page, first, log, shot, idle, text }) => {
  await idle("#board .geom-handle");
  const where = async (name) => {
    const box = await page.locator(`#board [aria-label^="Point ${name}."]`).boundingBox();
    if (!box) throw new Error(`no handle ${name}`);
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  /** Drag a handle to board coordinates (x, y) of the 400 by 300 board. */
  const dragTo = async (name, x, y) => {
    const from = await where(name);
    const svg = await page.locator("#board").boundingBox();
    const to = { x: svg.x + (x / 400) * svg.width, y: svg.y + (y / 300) * svg.height };
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 10 });
    await page.mouse.up();
  };

  log("start:", await text("#status"));
  // Kiepert: put A2 on the perpendicular bisector of BC (an isosceles tip).
  await dragTo("A two", 242.5, 117.2);
  log("kiepert, isosceles tip:", await text("#status"));
  await shot("meet");
  if (!first) return; // the dark run only needs the screenshot above

  // A tip off the line: the lines miss each other.
  await dragTo("A two", 300, 40);
  log("kiepert, tip off the line:", await text("#status"));

  // Switch settings, extend the lines, then move A, B, C and a tip.
  await page.check("#long");
  await page.check('input[name="mode"][value="1"]');
  log("after choosing isogonal:", await text("#status"));
  await dragTo("A", 90, 200);
  await dragTo("B", 330, 180);
  await dragTo("C", 190, 50);
  await dragTo("A two", 250, 130);
  log("isogonal:", await text("#status"));
  await shot("isogonal");

  await page.check('input[name="mode"][value="2"]');
  await dragTo("A", 120, 215);
  await dragTo("A two", 215, 140);
  log("third kind:", await text("#status"));
  await shot("third");

  // Keyboard: two moves with the arrow keys; focus must stay on the point.
  await page.locator('#board [aria-label^="Point B."]').focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement && document.activeElement.getAttribute("aria-label"));
  log("focus after keys:", focused);
  if (!focused || !focused.startsWith("Point B.")) throw new Error("focus left the point");

  // Drag a point off to a corner of the board and back: the board must keep up.
  await dragTo("A", 10, 10);
  await dragTo("A", 390, 290);
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
  await shot("reset");
};
