// Lagrange: an illustration, so there is no win or loss. The scenario takes
// both number fields to their extremes in both directions, presses every
// button at its limit, moves a dot with the keyboard and drags one with the
// pointer, and shows the applet's stale-polynomial quirk.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs lagrange
export default async ({ page, first, log, shot, idle, text }) => {
  const setNumber = async (selector, value) => {
    await page.fill(selector, String(value));
    await page.press(selector, "Enter");
    await idle();
  };
  const dots = () => page.evaluate(() =>
    [...document.querySelectorAll("#board .geom-handle")].filter((h) => h.style.display !== "none").length);
  const handleAttr = (name) => page.evaluate((attr) =>
    document.querySelector("#board .geom-handle").getAttribute(attr), name);

  log("start:", await text("#status"), "| dots shown:", await dots());
  await shot("start");
  if (!first) return; // the dark run only needs the opening picture

  // The dot count to its maximum and back to its minimum through the field.
  await setNumber("#nInput", 25);
  log("25 dots:", await text("#status"), "| handles:", await dots());
  await shot("25-dots");
  await setNumber("#nInput", 1);
  log("1 dot:", await text("#status"), "| handles:", await dots());
  await shot("1-dot");

  // The buttons at the limits: fewer than 1 does nothing, more makes 2.
  await page.click("#nMinus");
  log("minus at the minimum:", await page.inputValue("#nInput"));
  await page.click("#nPlus");
  log("plus from the minimum:", await page.inputValue("#nInput"));

  // The polynomial number, both directions and both extremes.
  await setNumber("#lInput", 1);
  log("polynomial 1:", await text("#status"));
  await shot("poly-1");
  await page.click("#lPlus");
  log("plus:", await page.inputValue("#lInput"));
  await page.click("#lMinus");
  await page.click("#lMinus");
  log("minus twice:", await page.inputValue("#lInput"), "|", await text("#status"));
  await setNumber("#lInput", 25); // capped at the dot count, which is 2
  log("polynomial 25 with 2 dots:", await page.inputValue("#lInput"), "|", await text("#status"));

  // Keyboard: focus the first dot and move it with the arrow keys.
  const before = await handleAttr("cy");
  await page.focus("#board .geom-handle");
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowRight");
  const focused = await page.evaluate(() => document.activeElement?.classList.contains("geom-handle"));
  log("keyboard move:", before, "->", await handleAttr("cy"), "| focus kept:", focused);

  // Pointer: drag the first dot up and to the left.
  const box = await page.locator("#board .geom-handle").first().boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  const xBefore = await handleAttr("cx");
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx - 48, cy - 40, { steps: 10 });
  await page.mouse.up();
  await idle();
  log("drag:", xBefore, "->", await handleAttr("cx"), "|", await text("#status"));
  await shot("dragged");

  // Reset puts the dots back where the shown polynomial starts.
  await page.click("#resetBtn");
  log("after reset:", await text("#status"), "| y:", await handleAttr("cy"));

  // The applet's quirk: shrinking N clamps the number shown but the curve is
  // still drawn with the old polynomial number, so every dot sits at 0.
  await setNumber("#nInput", 11);
  await setNumber("#lInput", 5);
  await setNumber("#nInput", 3);
  log("stale number:", await page.inputValue("#lInput"), "|", await text("#status"));
  await shot("stale-number");
  await setNumber("#lInput", 0);
  log("recovered:", await text("#status"));

  // Both fields at their maximum, then the reset.
  await setNumber("#nInput", 25);
  await setNumber("#lInput", 25);
  await page.click("#nPlus");
  await page.click("#lPlus");
  log("both at the maximum:", await page.inputValue("#nInput"), await page.inputValue("#lInput"));
  await shot("max");
};
