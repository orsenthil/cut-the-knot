// Pyth By Swivel: explore the right triangle, then watch the four-step swivel.
// Run with: export NODE_PATH=$(npm root -g) && node porting/play.mjs pyth-by-swivel
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 450) * svg.width,
      svg.y + (target.y / 400) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };
  const step = async (label) => {
    await page.click("#stepBtn");
    await idle("#stepBtn:not([disabled])");
    const status = await text("#status");
    log(label + ":", status);
    return status;
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  if (first) {
    const opening = await text("#status");
    if (!opening.includes("Step 1 of 4")) throw new Error("the opening step was not described");
  }

  // Move C around its circle, then move an endpoint: the angle at A is kept.
  await drag("C", { x: 245, y: 250 });
  await drag("A", { x: 100, y: 300 });
  const dragged = await text("#status");
  log("after dragging C and A:", dragged);
  if (!dragged.includes("point A")) throw new Error("the drag was not spoken");
  await shot("triangle");

  // Keyboard-only movement must leave focus on the same point after redraw.
  await handle("B").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point B.")) throw new Error("keyboard focus left the point");

  // Both directions of the only option (Show names).
  await page.check("#namesBtn");
  const namesOn = await text("#status");
  log("names on:", namesOn);
  if (!namesOn.includes("names shown")) throw new Error("Show names on was not spoken");
  await page.uncheck("#namesBtn");
  const namesOff = await text("#status");
  log("names off:", namesOff);
  if (!namesOff.includes("names hidden")) throw new Error("Show names off was not spoken");

  // Press Step at every stage, including the last one that cycles back to 0.
  const s1 = await step("step 1");
  if (!s1.includes("Step 2 of 4")) throw new Error("stage 1 did not advance");
  const s2 = await step("step 2");
  if (!s2.includes("Step 3 of 4")) throw new Error("stage 2 did not advance");
  const s3 = await step("step 3");
  if (!s3.includes("Step 4 of 4")) throw new Error("stage 3 did not advance");
  const final = await text("#status");
  log("final square:", final);
  await shot("final-square");
  const s4 = await step("step 4");
  if (!s4.includes("Step 1 of 4")) throw new Error("stage 3 did not cycle back");

  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("opening right triangle")) throw new Error("Reset did not restore the picture");
  await shot("reset");
};
