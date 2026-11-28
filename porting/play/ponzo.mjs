// Ponzo: explore the illusion, sweep all five sliders to both ends, drag both
// blocks, move one with the keyboard alone, and press Reset. Run with:
//   NODE_PATH=$(npm root -g) node porting/play.mjs ponzo
export default async ({ page, first, log, shot, idle, text }) => {
  const setRange = (id, value) => page.$eval(`#${id}`, (el, v) => {
    el.value = String(v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
  const readout = (id) => text(`#val-${id}`);
  const handle = (name) => page.locator(`#board [aria-label^="${name} block."]`);
  const drag = async (name, target) => {
    // The sticky header can cover a board scrolled out of view after pressing
    // a button below it, so bring the board back before using the pointer.
    await page.locator("#board").scrollIntoViewIfNeeded();
    const top = await page.locator("#board").boundingBox();
    if (top && top.y < 170) {
      await page.evaluate((dy) => window.scrollBy(0, -dy), Math.ceil(170 - top.y));
    }
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!svg || !dot) throw new Error(`no dot for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 400) * svg.width,
      svg.y + (target.y / 328) * svg.height,
      { steps: 12 },
    );
    await page.mouse.up();
  };

  await idle("#board .rail");
  log("opening:", await text("#status"));
  await shot("opening");
  if (!first) return; // the dark run only needs the opening screenshot

  // Every scrollbar to its largest value: the fan is narrow, the two equal
  // blocks become 400 by 328 and overhang the board, as in the applet.
  await setRange("opt-N", 30);
  await setRange("opt-Diff", 400);
  await setRange("opt-W", 100);
  await setRange("opt-H", 100);
  await setRange("opt-Gap", 100);
  const max = await text("#status");
  log("all sliders at max:", max);
  if (!/each red block is 400 by 328 board units — the same size/.test(max))
    throw new Error("the equal-size report is missing at the maximum");
  const maxValues = await Promise.all(["N", "Diff", "W", "H", "Gap"].map(readout));
  if (maxValues.join(",") !== "30,400,100,100,100") throw new Error("a slider readout did not follow");
  const visibleRails = () => page.evaluate(() =>
    [...document.querySelectorAll("#board .rail")].filter((e) => e.style.display !== "none").length);
  if ((await visibleRails()) !== 30)
    throw new Error("the guide lines did not follow the N slider");
  await shot("max");

  // Every scrollbar to its smallest value: parallel rails, zero-size blocks.
  await setRange("opt-N", 5);
  await setRange("opt-Diff", 0);
  await setRange("opt-W", 0);
  await setRange("opt-H", 0);
  await setRange("opt-Gap", 0);
  const min = await text("#status");
  log("all sliders at min:", min);
  if (!/guide lines are parallel here/.test(min) || !/0 by 0 board units — the same size/.test(min))
    throw new Error("the parallel-line report is missing at the minimum");
  if ((await visibleRails()) !== 5)
    throw new Error("the guide lines did not shrink with N");
  await shot("min");

  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  if ((await Promise.all(["N", "Diff", "W", "H", "Gap"].map(readout))).join(",") !== "25,400,2,60,30")
    throw new Error("Reset did not restore the sliders");
  if (!/each red block is 8 by 196 board units — the same size/.test(await text("#status")))
    throw new Error("Reset did not restore the opening picture");

  // Drag the left block with a pointer; only its centre changes.
  await drag("Left", { x: 190, y: 250 });
  const dragged = await text("#status");
  log("after dragging the left block:", dragged);
  if (!/You moved the left block/.test(dragged) || !/the same size/.test(dragged))
    throw new Error("the drag did not move the left block or lost the equal-size report");
  await shot("dragged");

  // Two keyboard-only moves; focus must stay on the same focusable block.
  await handle("Right").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Right block.")) throw new Error("keyboard focus left the right block");
  const keyed = await text("#status");
  log("after keyboard moves:", keyed);
  if (!/the same size/.test(keyed)) throw new Error("keyboard movement lost the equal-size report");

  // The right block also moves with a pointer, not only with the keyboard.
  await drag("Right", { x: 320, y: 120 });
  log("after dragging the right block:", await text("#status"));

  const beforeReset = (await page.getAttribute("#status", "class")) || "";
  if (!/\bdone\b/.test(beforeReset)) throw new Error("the picture never reported itself explored");
  await page.click("#resetBtn");
  if (!/Back to the opening picture/.test(await text("#status")))
    throw new Error("the second Reset did not speak");
  await shot("reset");
};
