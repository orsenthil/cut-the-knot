// PythFromBottema: explore the Bottema picture, press every control and sweep
// both checkboxes in both directions. Run with:
//   export NODE_PATH=$(npm root -g) && node porting/play.mjs pyth-from-bottema
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = () => page.locator('#board [aria-label^="Point C."]');
  const drag = async (target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle().boundingBox();
    if (!svg || !dot) throw new Error("no C handle on the board");
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 450) * svg.width,
      svg.y + (target.y / 368) * svg.height,
      { steps: 10 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("ABC is right-angled at C") || !opening.includes("midpoint of the arc"))
    throw new Error("the opening status does not describe the construction");
  await shot("opening");
  if (!first) return; // the dark run has taken its screenshot of the opening

  // C is constrained to the circle: drag it to the lower right, where the
  // apex M jumps to the lower arc midpoint.
  await drag({ x: 300, y: 245 });
  const moved = await text("#status");
  log("after dragging C to the lower right:", moved);
  if (!moved.includes("M stays at the arc midpoint")) throw new Error("drag did not move C");
  await shot("dragged");

  // Keyboard-only movement must leave focus on the handle after the redraw.
  await handle().focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.up("Shift");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after three arrow keys:", focused);
  if (!focused.startsWith("Point C.")) throw new Error("keyboard focus left the C handle");
  log("after keyboard moves:", await text("#status"));

  // Press every control in player order, sweeping each option both ways.
  await page.click("#namesBtn");
  let pressed = await page.getAttribute("#namesBtn", "aria-pressed");
  log("names on:", await text("#status"), "| pressed:", pressed);
  if (pressed !== "true") throw new Error("Show names did not switch on");
  if (!(await text("#status")).includes("Point names are shown"))
    throw new Error("the status does not say the names are shown");
  await shot("names");

  await page.click("#extraBtn");
  pressed = await page.getAttribute("#extraBtn", "aria-pressed");
  log("extra lines on:", await text("#status"), "| pressed:", pressed);
  if (pressed !== "true") throw new Error("Show extra lines did not switch on");
  if (!(await text("#status")).includes("Dashed lines MA and MB"))
    throw new Error("the status does not say the dashed lines are shown");
  const dashed = await page.locator("#board .line-extra").count();
  if (dashed !== 2) throw new Error(`expected two dashed lines, found ${dashed}`);

  await page.click("#namesBtn");
  await page.click("#extraBtn");
  const bothOff = await page.evaluate(() => [
    document.getElementById("namesBtn").getAttribute("aria-pressed"),
    document.getElementById("extraBtn").getAttribute("aria-pressed"),
  ]);
  log("both options off:", bothOff.join(","));
  if (bothOff.join(",") !== "false,false") throw new Error("the checkboxes did not switch off");

  // Switch them back on, then press Reset: C returns to the arc midpoint and
  // the two checkbox choices stay exactly as the player left them.
  await page.click("#namesBtn");
  await page.click("#extraBtn");
  await page.click("#resetBtn");
  const afterReset = await text("#status");
  log("after Reset:", afterReset);
  if (!afterReset.includes("back at the top of the circle"))
    throw new Error("Reset did not restore C");
  const at = await page.evaluate(() => {
    const h = document.querySelector('#board [aria-label^="Point C."]');
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  });
  log("C after Reset:", JSON.stringify(at));
  if (Math.abs(at.x - 225) > 0.01 || Math.abs(at.y - 109) > 0.01)
    throw new Error("Reset did not put C back at (225, 109)");
  await shot("reset");
};
