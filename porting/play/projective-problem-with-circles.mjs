// Projective Problem with Circles: drag P, check the claims, work the slider
// and all four labels in both directions, then reach the degenerate dead end.
// Run with: export NODE_PATH=$(npm root -g) && node porting/play.mjs projective-problem-with-circles
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = () => page.locator('#board [aria-label^="Point P on the circle"]');
  const drag = async (target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle().boundingBox();
    if (!dot || !svg) throw new Error("no P handle on the board");
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 500) * svg.width,
      svg.y + (target.y / 450) * svg.height,
      { steps: 10 },
    );
    await page.mouse.up();
  };
  const slider = async (value) => {
    await page.locator("#dy").evaluate((el, v) => {
      el.value = v;
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, String(value));
  };

  await idle("#board .p-handle");
  log("opening:", await text("#status"));

  // Move P down to the bottom of its circle: A jumps to the other side of MN.
  const pBefore = await page.locator("#board .p-handle").getAttribute("cy");
  await drag({ x: 250, y: 287.5 });
  const pAfter = await page.locator("#board .p-handle").getAttribute("cy");
  if (pBefore === pAfter) throw new Error("dragging P did not move the handle");
  const moved = await text("#status");
  log("after dragging P:", moved);
  if (!/Angle MPN/.test(moved) || !/180 degrees/.test(moved)) throw new Error("the angle claim is not reported");
  const done = await page.locator("#status.done").count();
  if (!done) throw new Error("exploration did not mark the picture done");

  // Press every label: Names starts on, so turn it off and back on, then
  // switch the other three on for the screenshot.
  await page.click("#namesBtn");
  if ((await page.getAttribute("#namesBtn", "aria-pressed")) !== "false") throw new Error("Names did not switch off");
  await page.click("#namesBtn");
  if ((await page.getAttribute("#namesBtn", "aria-pressed")) !== "true") throw new Error("Names did not switch back on");
  for (const id of ["premiseBtn", "statementBtn", "hintBtn"]) {
    await page.click(`#${id}`);
    const on = await page.getAttribute(`#${id}`, "aria-pressed");
    if (on !== "true") throw new Error(`${id} did not switch on`);
    log(`${id} on:`, await text("#status"));
  }
  await slider(-60);
  log("slider at -60:", await text("#status"));
  if (!(await text("#status")).includes("Offset -60")) throw new Error("slider did not reach its minimum");
  await slider(65);
  log("slider at 65:", await text("#status"));
  if (!(await text("#status")).includes("Offset 65")) throw new Error("slider did not reach its maximum");
  await slider(0);
  if (!(await text("#status")).includes("Offset 0")) throw new Error("slider did not return to zero");
  await shot("explore");
  if (!first) return; // the dark run has taken its screenshot

  // Keyboard-only movement keeps focus on P after each redraw.
  await handle().focus();
  const cxBefore = await page.locator("#board .p-handle").getAttribute("cx");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const cxAfter = await page.locator("#board .p-handle").getAttribute("cx");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point P on the circle")) throw new Error("keyboard focus left P");
  if (cxBefore === cxAfter) throw new Error("arrow keys did not move P");
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.up("Shift");
  log("after a Shift-arrow move:", await text("#status"));

  // Press every label again in the other direction.
  for (const id of ["hintBtn", "statementBtn", "premiseBtn", "namesBtn"]) {
    await page.click(`#${id}`);
    const off = await page.getAttribute(`#${id}`, "aria-pressed");
    if (off !== "false") throw new Error(`${id} did not switch off`);
  }
  log("after turning all labels off:", await text("#status"));

  // Dead end: P exactly on N makes PM/PN too short, so Compute stops.
  await drag({ x: 312.5, y: 225 });
  const dead = await text("#status");
  log("dead end:", dead);
  if (!/too close/.test(dead)) throw new Error("the degenerate picture was not reported");
  await shot("dead-end");

  // Reset restores the starting picture but keeps the exploration recorded.
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset picture:", reset);
  if (!reset.includes("Offset 0") || !/180 degrees/.test(reset)) throw new Error("reset did not restore the picture");
  if (!(await page.locator("#status.done").count())) throw new Error("reset lost the finished state");
};
