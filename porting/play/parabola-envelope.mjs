// Parabola Envelope: explore the construction, every control and the keyboard.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs parabola-envelope
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(
    name === "F" ? '#board [aria-label^="Focus F."]' : '#board [aria-label^="Foot T on the given line."]');
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 400) * svg.width,
      svg.y + (target.y / 300) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };
  const setN = async (n) => {
    await page.evaluate((value) => {
      const el = document.getElementById("nRange");
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
      setter.call(el, String(value));
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, n);
  };

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("Focus F is 50 units") || !opening.includes("5 blue tangents"))
    throw new Error("the opening picture is not the applet's");
  const done = await page.getAttribute("#status", "class");
  if (done && done.includes("done")) throw new Error("a fresh illustration must not be explored yet");

  // Raise the focus and slide T; the tangent and the curve redraw from them.
  await drag("F", { x: 200, y: 170 });
  await drag("T", { x: 320, y: 260 });
  const moved = await text("#status");
  log("after dragging F and T:", moved);
  if (!moved.includes("Focus F is 90 units") || !moved.includes("120 units right"))
    throw new Error("the handles did not update the position");
  if (!(await page.getAttribute("#status", "class")).includes("done"))
    throw new Error("exploring should mark the illustration done");
  await shot("explore");
  if (!first) return; // dark run has taken its screenshot of this view

  // The checkbox and both ends of the line-count control.
  await page.click("#focalBox");
  const focal = await text("#status");
  log("focal lines on:", focal);
  if (!focal.includes("Show focal lines:") || !(await page.isChecked("#focalBox")))
    throw new Error("the focal-lines checkbox did not switch on");
  await setN(10);
  const most = await text("#status");
  log("maximum lines:", most);
  if (!most.includes("10 blue tangents") || (await page.textContent("#nValue")) !== "10")
    throw new Error("the maximum line count did not apply");
  await shot("maximum");
  await setN(1);
  log("minimum lines:", await text("#status"));
  if ((await page.textContent("#nValue")) !== "1") throw new Error("the minimum line count did not apply");
  await setN(5);
  await page.click("#focalBox");
  log("focal lines off:", await text("#status"));
  if (await page.isChecked("#focalBox")) throw new Error("the checkbox did not switch off");

  // Keyboard-only moves must keep focus on the handle after each redraw.
  await handle("F").focus();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Focus F.")) throw new Error("keyboard focus left the focus handle");
  log("after keyboard moves:", await text("#status"));
  await handle("T").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  const footFocused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  if (!footFocused.startsWith("Foot T on the given line.")) throw new Error("keyboard focus left T");
  log("after moving T by keyboard:", await text("#status"));

  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("Back to the opening picture")) throw new Error("Reset did not restore the picture");
  if ((await page.textContent("#nValue")) !== "5" || (await page.isChecked("#focalBox")))
    throw new Error("Reset did not restore the controls");
};
