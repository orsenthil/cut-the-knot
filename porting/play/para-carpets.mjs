// Para Carpets: explore the parallelogram, show both options, then restore it.
// Run with: export NODE_PATH=$(npm root -g) && node porting/play.mjs para-carpets
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(
    name === "M" ? '#board [aria-label^="Point M on diagonal BD."]'
      : `#board [aria-label^="Corner ${name}."]`);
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

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("60%") || !opening.includes("AMB and CMB both cover"))
    throw new Error("the opening readout did not describe the equal pairs");

  // Pull two corners to their widest settings and slide M towards D.
  await drag("B", { x: 300, y: 240 });
  await drag("C", { x: 380, y: 60 });
  await drag("M", { x: 340, y: 65 });
  const slid = await text("#status");
  log("after dragging corners and M:", slid);
  if (!slid.includes("along BD") || !slid.includes("AMD and CMD both cover"))
    throw new Error("the equal-area readout did not follow the drags");
  await shot("explored");
  if (!first) return; // the dark run has taken its screenshot of the picture

  // Keyboard-only movement must leave focus on the moved handle after redraw.
  await handle("M").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point M on diagonal BD.")) throw new Error("keyboard focus left M");
  log("after keyboard moves:", await text("#status"));

  // Drag A past B: the applet's dcmpg branch swaps the drawn labels and the
  // matching pairs change, and the readout must describe that honestly.
  await drag("A", { x: 390, y: 240 });
  const crossed = await text("#status");
  log("corners crossed:", crossed);
  if (!crossed.includes("have crossed") || !crossed.includes("AMB matches AMD"))
    throw new Error("the crossed-corner pairing was not explained");
  await page.click("#resetBtn");

  // Sweep both options in both directions; the readout must speak each change.
  await page.click("#names");
  const namesOn = await text("#status");
  log("names on:", namesOn);
  if (!namesOn.includes("A, B, C, D and M")) throw new Error("names were not shown");
  await page.click("#hint");
  const hintOn = await text("#status");
  log("hint on:", hintOn);
  if (!hintOn.includes("AE and CF are perpendicular")) throw new Error("hint was not shown");
  await shot("options-on");
  await page.click("#hint");
  const hintOff = await text("#status");
  log("hint off:", hintOff);
  if (!hintOff.includes("Hint hidden")) throw new Error("hint did not switch off");
  await page.click("#names");
  const namesOff = await text("#status");
  log("names off:", namesOff);
  if (!namesOff.includes("Names hidden")) throw new Error("names did not switch off");
  await page.click("#names");
  await page.click("#hint");
  checked(await page.isChecked("#names"), "names is on again");
  checked(await page.isChecked("#hint"), "hint is on again");

  // Drag M past D: the applet hides all four carpets and says so.
  await drag("M", { x: 399, y: 299 });
  const outside = await text("#status");
  log("M beyond D:", outside);
  if (!outside.includes("past the diagonal")) throw new Error("no warning outside BD");
  await shot("outside");

  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("fresh parallelogram")) throw new Error("reset did not restore the picture");
  checked(await page.isChecked("#names"), "Reset kept the names checkbox");
  checked(await page.isChecked("#hint"), "Reset kept the hint checkbox");
};

function checked(condition, message) {
  if (!condition) throw new Error(message);
}
