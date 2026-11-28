// Perspective Illusion: explore the room, drag both figures, move with the
// keyboard, sweep all seven sliders both ways and press Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs perspective-2
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="${name} figure."]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 360) * svg.width,
      svg.y + (target.y / 460) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };
  const setRange = async (id, value) => {
    await page.locator(id).evaluate((el, v) => {
      el.value = String(v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, value);
  };
  const knobs = [
    ["#opt-NLinesWH", 0, 22, 10], ["#opt-NLinesWV", 0, 22, 8],
    ["#opt-NLinesCF", 1, 22, 3], ["#opt-NLinesCFA", 0, 22, 8],
    ["#opt-XPos", 0, 110, 60], ["#opt-YPos", 0, 110, 25],
    ["#opt-RelSize", 0, 110, 10],
  ];

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (first && !opening.includes("identical figures")) throw new Error("no opening description");

  // Exploration: put the near figure in the foreground and the far one at the
  // little back wall. Both pictures stay the same size on the page.
  await drag("Near", { x: 80, y: 330 });
  await drag("Far", { x: 180, y: 70 });
  const moved = await text("#status");
  log("both figures moved:", moved);
  if (first && !moved.includes("You moved the far figure")) throw new Error("drag was not reported");
  const done = await page.locator("#status.done").count();
  if (first && !done) throw new Error("exploration did not mark the play done");
  await shot("explore");
  if (!first) return; // the dark run has its screenshot of the explored room

  // Keyboard-only moves must leave focus on the moved figure after a redraw.
  await handle("Far").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Shift+ArrowLeft");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after three arrow keys:", focused);
  if (!focused.startsWith("Far figure.")) throw new Error("keyboard focus left the figure");
  log("after keyboard moves:", await text("#status"));

  // Press the only button in the order a player would: back to the opening.
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("opening room")) throw new Error("Reset did not restore the room");
  if ((await page.locator("#opt-RelSize").inputValue()) !== "10") throw new Error("Reset lost Wall size");

  // Every knob, both directions: below min and above max must follow the
  // scrollbar ranges rather than taking a value the applet never allowed.
  for (const [id, lo, hi, initial] of knobs) {
    await setRange(id, lo - 5);
    const low = await page.locator(id).inputValue();
    if (Number(low) !== lo) throw new Error(`${id} ignored its minimum: ${low}`);
    await setRange(id, hi + 5);
    const high = await page.locator(id).inputValue();
    if (Number(high) !== hi) throw new Error(`${id} ignored its maximum: ${high}`);
    await setRange(id, initial);
  }
  log("all seven knobs swept to both ends and back:", await text("#status"));

  // Largest possible room, then smallest, each with a screenshot-worthy state.
  for (const [id, , hi] of knobs) await setRange(id, hi);
  const big = await text("#status");
  log("all knobs at maximum:", big);
  if (!big.includes("far wall is")) throw new Error("the room status is missing");
  await shot("max");

  for (const [id, lo] of knobs) await setRange(id, lo);
  const small = await text("#status");
  log("all knobs at minimum:", small);
  await page.click("#resetBtn");
  log("final Reset:", await text("#status"));
};
