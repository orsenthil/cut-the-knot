// Speranza's Pythagoras is a demonstration: nothing to win or lose; exploring
// it marks it "done". The scenario ticks every box, drags each corner (also to
// the limits and to a flat triangle), uses the keyboard alone and presses Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs speranza-pyth
export default async ({ page, first, log, shot, idle, text }) => {
  const status = () => text("#status");
  const cls = async () => (await page.locator("#status").getAttribute("class")) || "";
  const handle = (name) => page.locator(`#board .geom-handle[aria-label^="Point ${name}."]`);
  const xy = async (name) => [Number(await handle(name).getAttribute("cx")), Number(await handle(name).getAttribute("cy"))];
  // Board user units (viewBox 0 0 500 468) -> screen pixels.
  const at = async (x, y) => {
    const b = await page.locator("#board").boundingBox();
    return [b.x + (x / 500) * b.width, b.y + (y / 468) * b.height];
  };
  const drag = async (name, x, y) => {
    await page.locator("#board").scrollIntoViewIfNeeded();
    const h = await handle(name).boundingBox();
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
    await page.mouse.down();
    await page.mouse.move(...(await at(x, y)), { steps: 12 });
    await page.mouse.up();
  };
  const shoot = async (name) => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot(name);
  };

  await idle("#board .geom-handle");
  log("opening:", await status());
  if ((await cls()).includes("done")) throw new Error("a fresh picture must not be done");
  await shoot("opening");

  for (const box of ["#namesCheck", "#hintCheck", "#colorCheck"]) await page.check(box);
  log("all boxes ticked:", await status());
  if (!(await cls()).includes("done")) throw new Error("exploring did not mark the demo done");
  await shoot("all-on");
  if (!first) return;

  await drag("B", 130, 0);
  log("B dragged left:", await status(), "B =", await xy("B"));
  await drag("A", 0, 100);
  log("A dragged up:", await status(), "A =", await xy("A"));
  await shoot("large");

  await drag("B", -300, 0);
  log("B pulled far off the board stops at the edge:", await xy("B"), await status());
  await shoot("limit");

  await page.click("#resetBtn");
  await page.check("#namesCheck");
  await page.check("#colorCheck");
  await page.check("#hintCheck");
  await drag("A", 0, 380);
  await drag("B", 320, 0);
  log("A below C and B to the right (mirrored):", await status(), await xy("A"), await xy("B"));
  await shoot("mirrored");

  await page.click("#resetBtn");
  await page.check("#namesCheck");
  await page.check("#colorCheck");
  await drag("B", 238, 0);
  log("a thin triangle:", await status());
  await shoot("sliver");
  await drag("B", 250, 0);
  log("flat:", await status(), "B =", await xy("B"));
  if (!/flat/.test(await status())) throw new Error("expected a flat triangle");
  await shoot("flat");
  await handle("B").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Shift+ArrowLeft");
  log("reopened by keyboard:", await status());

  await page.click("#resetBtn");
  log("after Reset:", await status(), "| class:", await cls());
  for (const [name, keys] of [["A", ["ArrowUp", "Shift+ArrowUp", "ArrowLeft"]], ["B", ["Shift+ArrowLeft", "ArrowDown"]], ["C", ["ArrowRight", "Shift+ArrowDown"]]]) {
    await handle(name).focus();
    for (const k of keys) await page.keyboard.press(k);
    const focused = await page.evaluate(() => document.activeElement.getAttribute("aria-label"));
    if (!focused.startsWith(`Point ${name}.`)) throw new Error("focus lost from " + name);
    log(name, "by keyboard:", await xy(name), await status());
  }
  await drag("C", 300, 220);
  log("C dragged:", await xy("A"), await xy("B"), await xy("C"), await status());
  for (const box of ["#namesCheck", "#hintCheck", "#colorCheck"]) {
    await page.check(box);
    await page.uncheck(box);
  }
  log("boxes on and off again:", await status());
  await page.click("#resetBtn");
  await page.check("#hintCheck");
  await shoot("hint-only");
};
