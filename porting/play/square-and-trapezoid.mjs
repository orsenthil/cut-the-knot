// Square, Similarity and Slopes: a drawing, nothing to win or lose. Slide E
// through the three configurations and onto both corners, switch every box both
// ways, move the square by mouse and keyboard, press Reset.
// Run with: NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules node porting/play.mjs square-and-trapezoid
export default async ({ page, first, log, shot, idle, text }) => {
  const status = () => text("#status");
  const handle = page.locator("#board .geom-handle").first();
  const square = page.locator("#board .square");
  const shoot = async (name) => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot(name);
  };
  const client = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return [m.a * px + m.e, m.d * py + m.f];
  }, [x, y]);
  const attr = async (loc, a) => Number(await loc.getAttribute(a));
  const dragE = async (x) => {
    await page.locator("#board").scrollIntoViewIfNeeded();
    await page.mouse.move(...(await client(await attr(handle, "cx"), await attr(handle, "cy"))));
    await page.mouse.down();
    await page.mouse.move(...(await client(x, await attr(handle, "cy"))), { steps: 8 });
    await page.mouse.up();
  };
  const dragSquare = async (from, to) => {
    await page.locator("#board").scrollIntoViewIfNeeded();
    await page.mouse.move(...(await client(...from)));
    await page.mouse.down();
    await page.mouse.move(...(await client(...to)), { steps: 8 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await status());
  await shoot("opening");

  // Every box on (the most there is to draw).
  await page.check("#statementCheck");
  await page.check("#extraCheck");
  log("all boxes:", await status());
  await shoot("beyond-B");

  await dragE(145);
  log("E between A and B:", await status());
  await shoot("between");

  // Beyond A, after moving the square to the right to make room.
  await dragSquare([90, 220], [300, 220]);
  const a = await page.evaluate(() => Number(document.querySelector("#board .square").getAttribute("points").split(",")[0]));
  await dragE(a - 130);
  log("E beyond A:", await status());
  await shoot("beyond-A");

  if (!first) return;

  // Keyboard alone: onto B and onto A in whole steps, focus kept.
  await page.click("#newBtn");
  log("after Reset:", await status());
  await handle.focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press("Shift+ArrowLeft");
  log("six Shift+Left (E on B):", await status());
  await shoot("on-B");
  for (let i = 0; i < 9; i++) await page.keyboard.press("Shift+ArrowLeft");
  log("nine more (E on A):", await status());
  await shoot("on-A");
  await page.keyboard.press("ArrowLeft");
  log("one more:", await status());
  const focused = await page.evaluate(() => document.activeElement.getAttribute("aria-label") || "");
  if (!focused.startsWith("Point E")) throw new Error("focus left E: " + focused);

  // The square by keyboard, keeping focus.
  await square.focus();
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("ArrowUp");
  const f2 = await page.evaluate(() => document.activeElement.getAttribute("class"));
  if (f2 !== "square") throw new Error("focus left the square: " + f2);
  log("square moved:", await square.getAttribute("aria-label"));

  // Extremes: E to both ends of the picture, square to the corners.
  await page.click("#newBtn");
  await page.check("#extraCheck");
  await page.check("#statementCheck");
  await dragE(9999);
  log("E far right:", await status());
  await shoot("far-right");
  await dragE(-9999);
  log("E far left:", await status());
  await shoot("far-left");
  await dragE(176);
  log("E just beyond B:", await status());
  await shoot("near-B");
  await dragE(59);
  log("E just beyond A, near it:", await status());
  await shoot("near-A");
  await dragSquare([100, 250], [900, -300]);
  log("square pushed to a corner:", await square.getAttribute("aria-label"), "|", await status());
  await shoot("square-corner");

  for (const id of ["#namesCheck", "#statementCheck", "#extraCheck"]) {
    await page.uncheck(id);
  }
  log("all boxes off:", await status());
  await shoot("bare");
  for (const id of ["#namesCheck", "#statementCheck", "#extraCheck"]) await page.check(id);
  await page.click("#newBtn");
  log("after Reset:", await status(), "| statement box:", await page.isChecked("#statementCheck"));
  const cls = (await page.locator("#status").getAttribute("class")) || "";
  if (/win|lose|done/.test(cls)) throw new Error("Reset should clear the explored mark");
};
