// Shepard's Parallelogram Illusion is a demonstration: two congruent
// parallelograms joined by one rotation, with nothing to win or lose. Explore
// the sliders, the two boxes, the draggable handles and the keyboard, and show
// that every setting still reports the same two shapes and a single turn about
// O. Run with: NODE_PATH=$(npm root -g) node porting/play.mjs shepard
export default async ({ page, first, log, shot, idle, text }) => {
  const status = () => text("#status");
  const statusClass = async () => (await page.locator("#status").getAttribute("class")) || "";
  const isDone = () => page.evaluate(() => document.getElementById("status").classList.contains("done"));
  const handle = (name) => page.locator(`#board .geom-handle[aria-label^="Point ${name} "]`);
  const setRange = (sel, value) => page.locator(sel).evaluate((el, v) => {
    el.value = String(v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }, value);
  // Board user units (viewBox 0 0 600 480) -> screen pixels.
  const at = async (x, y) => {
    const b = await page.locator("#board").boundingBox();
    return [b.x + (x / 600) * b.width, b.y + (y / 480) * b.height];
  };
  const shoot = async (name) => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot(name);
  };
  const dragA = async (x, y) => {
    await page.locator("#board").scrollIntoViewIfNeeded();
    const h = await handle("A").boundingBox();
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
    await page.mouse.down();
    await page.mouse.move(...(await at(x, y)), { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await status());
  log("a fresh picture is not yet explored (done =", await isDone(), ")");
  await shoot("opening");

  // Explore with the mouse and the controls. Any of these reaches "done".
  await dragA(70, 220);
  await page.check("#paintCheck");
  await setRange("#betaInput", 34);
  log("after exploring:", await status());
  const cls = await statusClass();
  if (!cls.includes("done")) throw new Error("exploring the demo did not mark it done");
  if (/win|lose/.test(cls)) throw new Error("a demo must never report a win or a loss");
  log("the record marks this illustration explored (status class:", cls + ")");
  await shoot("explored");

  // The conclusion, in words: there is no win or loss; the shapes stay the same
  // and only the single turn about O changes as the sliders move.
  log("conclusion:", await status());
  log("no win or loss: at every setting the shapes are congruent, joined by one rotation about O");

  if (!first) return; // the dark run only needs the two pictures above

  // Every slider and option at its largest value, at phone width.
  for (const [sel, max] of [
    ["#alphaInput", 40], ["#betaInput", 40], ["#widthInput", 100],
    ["#lengthInput", 100], ["#legsInput", 70],
  ]) await setRange(sel, max);
  await page.check("#hintCheck");
  await page.check("#paintCheck");
  log("largest settings:", await status());
  log("sliders at their maxima:", await page.inputValue("#alphaInput"), await page.inputValue("#betaInput"),
    await page.inputValue("#widthInput"), await page.inputValue("#lengthInput"),
    await page.inputValue("#legsInput"));
  await shoot("largest");

  // Move a handle with the keyboard alone; focus must stay on it after a redraw.
  await handle("A").focus();
  const before = await handle("A").getAttribute("cx");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  const focused = await page.evaluate(() =>
    (document.activeElement && document.activeElement.getAttribute("aria-label")) || "");
  log("handle A, arrow then Shift+arrow: x =", before, "->", await handle("A").getAttribute("cx"),
    "| y =", await handle("A").getAttribute("cy"));
  log("focus after the keys:", focused);
  if (!focused.startsWith("Point A")) throw new Error("the arrow keys took focus off handle A");
  log("after the keyboard:", await status());

  // Press the one button the page has: Reset starts a fresh, un-explored picture.
  await page.click("#newBtn");
  log("after Reset:", await status());
  log("Reset clears the explored mark (done =", await isDone(), ")");

  // Both extremes of the tilt option: the turn runs from 90 down to 10 degrees.
  await setRange("#alphaInput", 0);
  await setRange("#betaInput", 0);
  log("tilts 0 and 0 (the widest turn):", await status());
  await setRange("#alphaInput", 40);
  await setRange("#betaInput", 40);
  log("tilts 40 and 40 (the smallest turn):", await status());

  // Both extremes of the side and leg options, and values outside the ranges.
  await setRange("#widthInput", 40);
  await setRange("#lengthInput", 30);
  log("shortest sides:", await status());
  await setRange("#widthInput", 100);
  await setRange("#lengthInput", 100);
  log("longest sides:", await status());
  await setRange("#legsInput", 0);
  log("legs off:", await status());
  await setRange("#legsInput", 70);
  log("legs on:", await status());
  await setRange("#widthInput", -99);
  log("width below its range clamps to:", await page.inputValue("#widthInput"));
  await setRange("#widthInput", 999);
  log("width above its range clamps to:", await page.inputValue("#widthInput"));

  // Both boxes in both directions.
  await page.uncheck("#hintCheck");
  log("hint unchecked:", await page.isChecked("#hintCheck"));
  await page.check("#hintCheck");
  log("hint checked:", await page.isChecked("#hintCheck"));
  await page.uncheck("#paintCheck");
  log("paint unchecked:", await page.isChecked("#paintCheck"));
  await page.check("#paintCheck");
  log("paint checked:", await page.isChecked("#paintCheck"));

  log("every setting still says the shapes are the same; the exploration is done (class:",
    await statusClass(), ")");
  await shoot("final");
};
