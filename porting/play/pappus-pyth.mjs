// Pappus Pyth: reshape the triangle, walk the four shear steps, toggle the
// point names, move with the keyboard alone, then reset the opening picture.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs pappus-pyth
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + ((target.x + 20) / 440) * svg.width,
      svg.y + ((target.y + 20) / 340) * svg.height,
      { steps: 10 },
    );
    await page.mouse.up();
  };
  const move = async () => {
    await page.click("#moveBtn");
    await page.waitForFunction(() => !document.getElementById("moveBtn").disabled, null, { timeout: 8000 });
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"), "|", await text("#readout"));
  await shot("opening");

  // Reshape the opening picture with three of the five handles.
  await drag("C", { x: 165, y: 65 });
  await drag("D", { x: 30, y: 265 });
  await drag("F", { x: 370, y: 265 });
  const reshaped = await text("#readout");
  log("reshaped:", await text("#status"), "|", reshaped);
  const signed = Number(reshaped.match(/signed sum (-?[\d.]+)/)?.[1]);
  if (!Number.isFinite(signed) || Math.abs(signed) > 1) throw new Error("the area identity failed on screen");
  await shot("reshaped");
  if (!first) return; // the dark run has its screenshot of this view

  // Four presses: forward, forward, then the same two slides backwards.
  await move();
  const step1 = await text("#status");
  log("after Move 1:", step1);
  if (!step1.includes("Step 1 of 4")) throw new Error("first slide did not reach the crossing H");
  await shot("step1");

  await move();
  const step2 = await text("#status");
  log("after Move 2:", step2);
  if (!step2.includes("Step 2 of 4")) throw new Error("second slide did not reach side AB");
  await shot("step2");

  // Show names in both directions, and check the pressed state follows.
  await page.click("#namesBtn");
  const named = await text("#status");
  log("names shown:", named);
  if (!named.includes("Point names are shown")) throw new Error("Show names did not switch on");
  if (await page.getAttribute("#namesBtn", "aria-pressed") !== "true")
    throw new Error("Show names lost its pressed state");
  await shot("named");

  // Keyboard-only movement must leave focus on the handle after redraw.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point A.")) throw new Error("keyboard focus left the handle");
  log("after keyboard moves:", await text("#status"));

  await page.click("#namesBtn");
  log("names hidden:", await text("#status"));

  // Backwards halves: stage 3 is the same pair as stage 1, then home.
  await move();
  const step3 = await text("#status");
  log("after Move 3:", step3);
  if (!step3.includes("Step 3 of 4")) throw new Error("third slide did not start");
  await shot("step3");
  await move();
  const home = await text("#status");
  log("after Move 4:", home);
  if (!home.includes("Two parallelograms stand")) throw new Error("the fourth slide did not come home");

  // Exercise the two remaining handles and the Reset control.
  await drag("A", { x: 95, y: 215 });
  await drag("B", { x: 305, y: 215 });
  log("after dragging A and B:", await text("#status"), "|", await text("#readout"));
  await shot("all-handles");

  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("opening picture")) throw new Error("Reset did not restore the picture");
  const done = await page.getAttribute("#status", "class");
  if (!done || !done.includes("done")) throw new Error("the illustration was not recorded as explored");
  await shot("reset");
};
