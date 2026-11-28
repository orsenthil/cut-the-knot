// PTOHI120: explore the 120° and 60° arcs, every switch in both directions,
// the degenerate spots, keyboard movement and Reset. This is a demonstration
// with no win or loss, so the final status is "done".
// Run with: export NODE_PATH=$(npm root -g) && node porting/play.mjs ptohi-120
export default async ({ page, first, log, shot, text }) => {
  const handle = page.locator('#board [aria-label^="Point P."]');
  const drag = async (target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle.boundingBox();
    if (!svg || !dot) throw new Error("no P handle on the board");
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 500) * svg.width,
      svg.y + (target.y / 450) * svg.height,
      { steps: 10 },
    );
    await page.mouse.up();
  };
  const status = async () => text("#status");
  const pressed = async (id) => page.getAttribute(`#${id}`, "aria-pressed");

  await handle.waitFor();
  const opening = await status();
  log("opening:", opening);
  if (!opening.includes("120°") || !opening.includes("PI runs alongside"))
    throw new Error("the opening 120° claim is missing");
  await shot("opening");

  // Show all three applet overlays, then press each switch again to turn it
  // off: every control must follow both directions.
  for (const id of ["namesBtn", "statementBtn", "premisesBtn"]) {
    await page.click(`#${id}`);
    if ((await pressed(id)) !== "true") throw new Error(`${id} did not switch on`);
  }
  log("all overlays:", await status());
  await shot("overlays");
  for (const id of ["namesBtn", "statementBtn", "premisesBtn"]) {
    await page.click(`#${id}`);
    if ((await pressed(id)) !== "false") throw new Error(`${id} did not switch off`);
  }
  log("overlays off:", await status());

  // The other arc: I lands on PN and the angle at P becomes 60°.
  await drag({ x: 140, y: 340 });
  const sixty = await status();
  log("on the 60° arc:", sixty);
  if (!sixty.includes("60°") || !sixty.includes("I sits on PT"))
    throw new Error("the 60° claim is missing");
  await shot("sixty");

  // Back to the starting arc: PI is parallel to OH instead.
  await drag({ x: 300, y: 180 });
  const hundredTwenty = await status();
  log("on the 120° arc:", hundredTwenty);
  if (!hundredTwenty.includes("120°") || !hundredTwenty.includes("PI runs alongside"))
    throw new Error("the 120° claim did not come back");
  await shot("hundred-twenty");

  // Keyboard-only moves must leave focus on the handle after each redraw.
  await handle.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Shift+ArrowRight");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after three arrow keys:", focused);
  if (!focused.startsWith("Point P.")) throw new Error("keyboard focus left P");
  const classes = await page.getAttribute("#status", "class");
  log("status class:", classes, "|", await status());
  if (!classes.includes("done")) throw new Error("exploring did not mark the play done");

  if (!first) return; // the dark run has taken the same screenshots

  // The equilateral apex collapses the Euler line; Q collapses the triangle.
  await drag({ x: 250, y: 410 });
  const equilateral = await status();
  log("at the equilateral apex:", equilateral);
  if (!equilateral.includes("Euler line has no direction"))
    throw new Error("the equilateral degeneracy was not reported");
  await shot("equilateral");
  await drag({ x: 142, y: 225 });
  const collapsed = await status();
  log("on Q:", collapsed);
  if (!collapsed.includes("collapsed")) throw new Error("the collapsed triangle was not reported");

  // Reset restores P while the show choices stay put.
  await page.click("#namesBtn");
  await page.click("#resetBtn");
  const reset = await status();
  log("after Reset:", reset);
  if (!reset.includes("starting spot")) throw new Error("Reset did not speak");
  if ((await pressed("namesBtn")) !== "true") throw new Error("Reset lost the Show names choice");
  await shot("reset");
};
