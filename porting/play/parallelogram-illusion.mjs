// Parallelogram Illusion: explore the picture, press both checkboxes in both
// directions, sweep all three scrollbars to both ends, drag the two dots and
// make keyboard-only moves, then reset. Run with:
//   NODE_PATH=$(npm root -g) node porting/play.mjs parallelogram-illusion
export default async ({ page, first, log, shot, idle, text }) => {
  const setRange = (id, value) => page.$eval(`#${id}`, (el, v) => {
    el.value = String(v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!svg || !dot) throw new Error(`no dot for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 500) * svg.width,
      svg.y + (target.y / 350) * svg.height,
      { steps: 10 },
    );
    await page.mouse.up();
  };

  await idle("#board .ctrl-handle");
  log("opening:", await text("#status"));
  await shot("opening");
  if (!first) return; // the dark run only needs the opening screenshot

  // Shift high, Width low: the far-F branch, where EF is drawn twice and
  // ABFE is the larger parallelogram.
  await setRange("shift", 400);
  await setRange("width", 40);
  await setRange("height", 100);
  const far = await text("#status");
  log("shift max, width min, height max:", far);
  if (!/the same length/.test(far)) throw new Error("the equal-length report is missing");
  if ((await text("#shiftVal")) !== "0.400" || (await text("#widthVal")) !== "0.08" ||
      (await text("#heightVal")) !== "1.00") throw new Error("a slider readout did not follow");
  await shot("far-branch");

  // The applet's two checkboxes, first one way, then the other.
  await page.click("#showLine");
  await page.click("#showHint");
  const hinted = await text("#status");
  log("Show line off, Show hint on:", hinted);
  if ((await page.isChecked("#showLine")) !== false || (await page.isChecked("#showHint")) !== true)
    throw new Error("the checkboxes did not stay set");
  if (!/pink line drops from E/.test(hinted)) throw new Error("the hint explanation is missing");
  await shot("hint");

  // Keyboard-only movement must leave focus on the dot that moved.
  await handle("B").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point B.")) throw new Error("keyboard focus left point B");
  log("after keyboard moves:", await text("#status"));

  // Pointer dragging B changes Shift and Height; dragging C changes Width.
  await drag("B", { x: 180, y: 240 });
  log("after dragging B:", await text("#status"));
  await drag("C", { x: 430, y: 175 });
  log("after dragging C:", await text("#status"));
  await shot("dragged");

  // The other end of every scrollbar, plus both checkboxes back again.
  await setRange("shift", 0);
  await setRange("width", 500);
  await setRange("height", 20);
  log("shift min, width max, height min:", await text("#status"));
  await page.click("#showLine");
  await page.click("#showHint");
  if ((await page.isChecked("#showLine")) !== true || (await page.isChecked("#showHint")) !== false)
    throw new Error("the checkboxes did not clear");
  await shot("near-branch");

  const beforeReset = (await page.getAttribute("#status", "class")) || "";
  if (!/\bdone\b/.test(beforeReset)) throw new Error("the picture never reported itself explored");

  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if ((await text("#shiftVal")) !== "0.285" || (await text("#widthVal")) !== "0.85" ||
      (await text("#heightVal")) !== "0.50") throw new Error("Reset did not restore the sliders");
  if (!/204\.3 and CE 204\.3/.test(reset)) throw new Error("Reset did not restore the opening picture");
  await shot("reset");
};
