// Translate Circle: a demo. Tick the hint and names, move things with the keyboard
// (focus must stay), drag a vector end to reach 4, 0 and infinitely many solutions,
// press Reset. Run with: NODE_PATH=$(npm root -g) node porting/play.mjs translate-circle
export default async ({ page, first, log, shot, text }) => {
  log("start:", await text("#status"));
  await page.check("#hintBox");
  await page.check("#namesBox");
  log("hint and names on:", await text("#status"));

  // Two keyboard moves on the vector head: focus has to stay on it.
  const head = page.locator('#board .geom-handle[aria-label^="Vector head"]');
  await head.focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Shift+ArrowDown");
  const kept = await head.evaluate((el) => document.activeElement === el);
  if (!kept) throw new Error("Keyboard move lost focus on the vector head");
  log("after keyboard moves:", await text("#status"));
  await shot("hint");
  if (!first) return;

  // Slide circle O' whole with the keyboard, then shrink the arrow to a few pixels (kept answer).
  const move3 = page.locator('#board .geom-handle[aria-label^="Move the whole circle O prime"]');
  await move3.focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press("Shift+ArrowLeft");
  log("circle O' slid:", await text("#status"));

  // Infinitely many: put O' one vector away from O with the same radius, with exact
  // keyboard steps. O = (192,294) r 100; head to (556,52) gives v = (364,0)... so
  // instead O' = O + v: move the head by +36 and O' by -20 from the start.
  await page.click("#resetBtn");
  const press = async (loc, keys) => { await loc.focus(); for (const k of keys) await page.keyboard.press(k); };
  await press(head, ["Shift+ArrowRight", "Shift+ArrowRight", "ArrowRight"]); // head x 520 -> 556: v = (236, 0)
  await press(page.locator('#board .geom-handle[aria-label^="Center O prime"]'), ["Shift+ArrowLeft", "ArrowLeft"]); // O' -> (428,294), radius 100
  log("O + v = O', equal radii:", await text("#status"));
  if (!/Infinitely many/.test(await text("#status"))) throw new Error("expected the infinite case");
  await shot("infinite");

  // A near-concentric case: the applet's own habit of drawing the center twice.
  await press(page.locator('#board .geom-handle[aria-label^="Center O prime"]'), ["ArrowRight", "ArrowRight"]);
  await page.locator('#board .geom-handle[aria-label^="Center O prime"]').evaluate((el) => el.blur());
  log("O' nudged:", await text("#status"));
  await shot("nudged");

  await page.click("#resetBtn");
  await page.uncheck("#hintBox");
  log("hint off after Reset:", await text("#status"));
  await shot("reset");
};
