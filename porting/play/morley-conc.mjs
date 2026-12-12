// Morley Conc: an illustration with nothing to win. The scenario drags a corner,
// picks two triangles whose joining lines meet, then two that do not, ticks every
// box, drives a corner with the keyboard, pushes both numbers to their limit and
// presses Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs morley-conc
export default async ({ page, first, log, shot, idle, text }) => {
  await idle("#board .geom-handle");

  const where = async (name) => {
    const box = await page.locator(`#board [aria-label^="Point ${name} of triangle ABC."]`).boundingBox();
    if (!box) throw new Error(`no handle ${name}`);
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  /** Drag a corner to board coordinates (x, y) of the 400 by 250 board. */
  const dragTo = async (name, x, y) => {
    const from = await where(name);
    const svg = await page.locator("#board").boundingBox();
    const to = { x: svg.x + (x / 400) * svg.width, y: svg.y + (y / 250) * svg.height };
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 10 });
    await page.mouse.up();
  };
  const pick = async (id, index) => {
    await page.selectOption(id, String(index));
  };

  log("start:", await text("#status"));
  await shot("start");

  // A lopsided triangle, then a pair that is in perspective: PQR and AAA (ABC-PQR).
  await dragTo("A", 70, 60);
  await dragTo("B", 340, 180);
  await dragTo("C", 120, 220);
  await pick("#tri1", 1);
  await pick("#tri2", 8);
  log("PQR against AAA (ABC-PQR):", await text("#status"));
  await shot("perspective");
  if (!first) return; // the dark run only needs the screenshot above

  // A pair the page says is NOT in perspective: ABC and HHH (AQR).
  await pick("#tri1", 0);
  await pick("#tri2", 23);
  log("ABC against HHH (AQR):", await text("#status"));
  await shot("not-perspective");

  // Every checkbox on, then Extend lines off again.
  for (const id of ["#second", "#extend", "#details", "#area"]) await page.check(id);
  await page.uncheck("#extend");
  log("all details on, lines not extended:", await text("#status"));
  await shot("details");

  // Keyboard: two moves with the arrow keys; focus must stay on the corner.
  await page.locator('#board [aria-label^="Point A of triangle ABC."]').focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement && document.activeElement.getAttribute("aria-label"));
  log("focus after keys:", focused);
  if (!focused || !focused.startsWith("Point A of triangle ABC.")) throw new Error("focus left the corner");

  // Both numbers to their largest value, one step back down, then Reset.
  for (let i = 0; i < 100; i++) await page.click("#numUp");
  for (let i = 0; i < 100; i++) await page.click("#denUp");
  log("numbers at their limit:", await page.textContent("#numOut"), "/", await page.textContent("#denOut"), "-", await text("#status"));
  await shot("max");
  // The applet's numbers are clickable too: the right half raises, the left lowers.
  await page.click("#numOut", { position: { x: 2, y: 5 } });
  await page.click("#denOut", { position: { x: 20, y: 5 } });
  log("after clicking the left half of the numerator and the right half of the denominator:",
    await page.textContent("#numOut"), "/", await page.textContent("#denOut"));
  await page.click("#numDown");
  await page.click("#denDown");
  log("one step down:", await page.textContent("#numOut"), "/", await page.textContent("#denOut"));

  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
  await shot("reset");
};
