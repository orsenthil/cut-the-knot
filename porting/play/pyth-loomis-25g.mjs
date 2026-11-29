// Versluys' dissection: explore with every handle, toggle Hint both ways,
// drag the whole triangle, use the keyboard, then Reset.  Run with:
//   export NODE_PATH=$(npm root -g) && node porting/play.mjs pyth-loomis-25g
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 550) * svg.width,
      svg.y + (target.y / 500) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };
  const status = async () => text("#status");

  await idle("#board .geom-handle");
  const opening = await status();
  log("opening:", opening);
  if (!opening.includes("five coloured pieces")) throw new Error("no dissection summary in the status");
  if (await page.locator("#board .piece:visible").count() !== 5 ||
      await page.locator("#board .copy:visible").count() !== 5)
    throw new Error("the five pieces and their copies are not drawn");

  // C crosses the hypotenuse: the applet swaps A and B, and says so.
  await drag("C", { x: 220, y: 370 });
  const crossed = await status();
  log("after dragging C below AB:", crossed);
  if (!crossed.includes("swapped A and B")) throw new Error("the orientation swap was not reported");

  await drag("A", { x: 130, y: 235 });
  await drag("B", { x: 420, y: 250 });
  const moved = await status();
  log("after dragging A and B:", moved);
  if (!moved.includes("small squares add to")) throw new Error("no area bookkeeping after the drags");
  if (!(await page.locator("#status.done").count())) throw new Error("exploring did not finish the demo");

  // The only checkbox the applet adds, on at its fullest drawing.
  await page.click("#hintBox");
  const withHint = await status();
  log("hint on:", withHint);
  if (!(await page.isChecked("#hintBox"))) throw new Error("Hint did not stay on");
  if (!withHint.includes("extra lines")) throw new Error("the hint was not spoken");
  if (!(await page.locator("#board .hint-line:visible").count())) throw new Error("hint lines are not drawn");
  await shot("pyth-loomis-25g");
  if (!first) return; // the dark run has taken the screenshot of the full picture

  // Two keyboard-only moves must leave focus on the moved handle.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point A.")) throw new Error("keyboard focus left point A");
  log("after keyboard moves:", await status());

  // Drag the triangle by its interior, as the applet's MoShapes allows.
  const geo = await page.evaluate(() => {
    const svg = document.getElementById("board");
    const box = svg.getBoundingClientRect();
    const at = (n) => {
      const dot = svg.querySelector(`[aria-label^="Point ${n}."]`);
      return { x: Number(dot.getAttribute("cx")), y: Number(dot.getAttribute("cy")) };
    };
    const a = at("A"), b = at("B"), c = at("C");
    return {
      x: box.left + ((a.x + b.x + c.x) / 3 / 550) * box.width,
      y: box.top + ((a.y + b.y + c.y) / 3 / 500) * box.height,
    };
  });
  await page.mouse.move(geo.x, geo.y);
  await page.mouse.down();
  await page.mouse.move(geo.x + 18, geo.y + 12, { steps: 6 });
  await page.mouse.up();
  log("after dragging the triangle:", await status());

  // The hint goes off again, and Reset restores the opening picture.
  await page.click("#hintBox");
  if (await page.isChecked("#hintBox")) throw new Error("Hint did not turn off again");
  if (await page.locator("#board .hint-line:visible").count()) throw new Error("hint lines stayed visible");
  log("hint off:", await status());
  await page.click("#resetBtn");
  const reset = await status();
  log("after Reset:", reset);
  if (!reset.includes("opening triangle")) throw new Error("Reset did not speak");
  if (!reset.includes("five coloured pieces")) throw new Error("Reset left a broken picture");
};
