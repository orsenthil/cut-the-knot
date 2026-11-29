// Pyth In Para: explore the drawing, then walk Step 0 to Step 4 and Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs pyth-in-para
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

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("19,440")) throw new Error("the opening areas are not reported");

  // Move two outer corners to make the slant bigger; both slide sideways only.
  await drag("Mm", { x: 60, y: 300 });
  await drag("Pm", { x: 400, y: 100 });
  log("after two corner drags:", await text("#status"));
  if (await page.isEnabled("#step1Btn")) throw new Error("a drag did not reset the proof");

  // Move the riders in both directions along their sides.
  await drag("A", { x: 200, y: 180 });
  await drag("B", { x: 240, y: 300 });
  log("after rider drags:", await text("#status"));
  await shot("explored");
  if (!first) return; // the dark run has taken the screenshot of the picture

  // Keyboard-only movement must leave focus on the moved point after redraw.
  await handle("Nm").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowLeft");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point Nm.")) throw new Error("keyboard focus left the handle");
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.up("Shift");
  log("after Shift+ArrowRight:", await text("#status"));

  // Press every step button in the order the applet allows, and say in words
  // what each one shows.  Each status line must name its pair of shapes.
  const expectations = [
    ["#step0Btn", "Step 0"],
    ["#step1Btn", "Step 1"],
    ["#step2Btn", "Step 2"],
    ["#step3Btn", "Step 3"],
    ["#step4Btn", "Step 4"],
  ];
  for (const [sel, label] of expectations) {
    if (!(await page.isEnabled(sel))) throw new Error(`${label} is not enabled in order`);
    await page.click(sel);
    const status = await text("#status");
    log(label + ":", status);
    if (!status.includes(label) || !status.includes("area")) throw new Error(`${label} did not speak its equal areas`);
  }
  await shot("proof");
  if (!(await page.isEnabled("#resetBtn"))) throw new Error("Reset stayed disabled after Step 4");

  // Show names on and off, and verify the pressed state of the step buttons.
  await page.check("#namesChk");
  log("names on:", await text("#status"));
  if (!(await text("#status")).includes("Point names are on")) throw new Error("Show names did not turn on");
  await page.uncheck("#namesChk");
  log("names off:", await text("#status"));
  if (!(await text("#status")).includes("Point names are off")) throw new Error("Show names did not turn off");
  const pressed = await page.getAttribute("#step4Btn", "aria-pressed");
  if (pressed !== "true") throw new Error("Step 4 lost its pressed state");

  // Reset restores Step 0, keeps the picture, and lets the whole walk repeat.
  await page.click("#resetBtn");
  const afterReset = await text("#status");
  log("after Reset:", afterReset);
  if (!afterReset.includes("Proof restarted") || !(await page.isEnabled("#step0Btn")))
    throw new Error("Reset did not restart the proof");
  await page.click("#step0Btn");
  log("back to Step 0:", await text("#status"));
};
