// Three Similar Triangles is a demonstration: two directly similar triangles
// and a third, divided triangle that keeps their shape. There is nothing to
// win or lose. Explore the handles, the slider and the Hint box; the record
// marks the illustration "done" once it has been explored. The scenario also
// checks the largest option, the keyboard with focus kept, every button and
// both directions of every option.
// Run with: NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules node porting/play.mjs similar-triangles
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
  // Board user units (viewBox 0 0 480 360) -> screen pixels.
  const at = async (x, y) => {
    const b = await page.locator("#board").boundingBox();
    return [b.x + (x / 480) * b.width, b.y + (y / 360) * b.height];
  };
  const shoot = async (name) => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot(name);
  };
  const drag = async (name, x, y) => {
    await page.locator("#board").scrollIntoViewIfNeeded();
    const h = await handle(name).boundingBox();
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
    await page.mouse.down();
    await page.mouse.move(...(await at(x, y)), { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await status());
  log("a fresh picture is not yet explored (done =", await isDone(), ")");
  await shoot("opening");

  // Explore: drag a corner, move the slider, tick Hint. Any of these marks
  // the illustration done.
  await drag("A1", 200, 150);
  await setRange("#lambdaInput", 150);
  await page.check("#hintCheck");
  log("after exploring:", await status());
  const cls = await statusClass();
  if (!cls.includes("done")) throw new Error("exploring the demo did not mark it done");
  if (/win|lose/.test(cls)) throw new Error("a demo must never report a win or a loss");
  log("the record marks this illustration explored (status class:", cls + ")");
  await shoot("explored");

  // In words: there is no win or loss; the two given triangles and the divided
  // red triangle keep the same shape at every setting.
  log("conclusion:", await status());
  log("no win or loss: the two given triangles and the red divided triangle stay the same shape throughout");

  if (!first) return; // the dark run only needs the two pictures above

  // The largest option: slider at its maximum, angle marks on.
  await setRange("#lambdaInput", 200);
  await page.check("#hintCheck");
  log("largest settings:", await status());
  log("slider at its maximum:", await page.inputValue("#lambdaInput"),
    "-> lambda", await text("#lambdaOut"));
  await shoot("largest");

  // Move a handle with the keyboard alone; focus must stay on it after a redraw.
  await handle("A1").focus();
  const before = await handle("A1").getAttribute("cx");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  const focused = await page.evaluate(() =>
    (document.activeElement && document.activeElement.getAttribute("aria-label")) || "");
  log("handle A1, arrow then Shift+arrow: x =", before, "->",
    await handle("A1").getAttribute("cx"), "| y =", await handle("A1").getAttribute("cy"));
  log("focus after the keys:", focused);
  if (!focused.startsWith("Point A1")) throw new Error("the arrow keys took focus off handle A1");
  log("after the keyboard:", await status());

  // Press the one button the page has: Reset starts a fresh, un-explored picture.
  await page.click("#newBtn");
  log("after Reset:", await status());
  log("Reset clears the explored mark (done =", await isDone(), ")");

  // Both extremes of the slider (the applet's scrollbar runs 0..200), and
  // values beyond the range, which the browser and the core clamp.
  await setRange("#lambdaInput", 0);
  log("slider at its minimum (third triangle on the second):", await status());
  await setRange("#lambdaInput", 200);
  log("slider at its maximum (third triangle on the first):", await status());
  await setRange("#lambdaInput", -50);
  log("a value below the range clamps to:", await page.inputValue("#lambdaInput"));
  await setRange("#lambdaInput", 999);
  log("a value above the range clamps to:", await page.inputValue("#lambdaInput"));

  // Both directions of the Hint box.
  await page.uncheck("#hintCheck");
  log("angle marks off:", await page.isChecked("#hintCheck"));
  await page.check("#hintCheck");
  log("angle marks on:", await page.isChecked("#hintCheck"));

  // Drag a corner of the SECOND triangle too: the other triangle follows, so
  // the page's rule (keep the two shapes equal) holds for both drags. The
  // applet's buggy second branch does something else; the port follows the page.
  await drag("B2", 200, 215);
  log("after dragging a corner of the second triangle:", await status());
  log("every setting still keeps the same three shapes; exploration is done (class:",
    await statusClass(), ")");
  await shoot("final");
};
