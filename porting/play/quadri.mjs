// Quadri: explore the construction, check keyboard focus and press every
// control, sweeping both hints and the names in both directions.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs quadri
export default async ({ page, first, log, shot, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Corner ${name}."]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!svg || !dot) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 640) * svg.width,
      svg.y + (target.y / 460) * svg.height,
      { steps: 10 },
    );
    await page.mouse.up();
  };
  const pressed = (id) => page.getAttribute(`#${id}`, "aria-pressed");

  await page.waitForSelector("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("stay on one blue line")) throw new Error("the starting picture has no collinear claim");

  // Move two corners and watch the construction follow them.
  await drag("D", { x: 520, y: 210 });
  await drag("C", { x: 300, y: 310 });
  const explored = await text("#status");
  log("after dragging D and C:", explored);
  if (!explored.includes("midpoints still line up")) throw new Error("the status did not report the moved construction");
  if ((await page.getAttribute("#status", "class")) === null ||
      !(await page.locator("#status").getAttribute("class")).includes("done"))
    throw new Error("exploring a picture did not mark it done");
  await shot("explored");
  if (!first) return; // the dark run only needs the picture

  // Two keyboard-only moves must leave focus on the moved handle.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  let focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Corner A.")) throw new Error("keyboard focus left corner A");
  log("after keyboard moves:", await text("#status"));

  // Hint #1: on, off. It adds V, H and the two parallelograms.
  await page.click("#hint1Btn");
  const h1on = await text("#status");
  log("hint #1 on:", h1on);
  if ((await pressed("hint1Btn")) !== "true" || !h1on.includes("Hint #1 on")) throw new Error("Hint #1 did not switch on");
  await shot("hint1");
  await page.click("#hint1Btn");
  const h1off = await text("#status");
  log("hint #1 off:", h1off);
  if ((await pressed("hint1Btn")) !== "false" || !h1off.includes("Hint #1 off")) throw new Error("Hint #1 did not switch off");

  // Hint #2: on, off. It adds P, Q, R and the medial triangle.
  await page.click("#hint2Btn");
  const h2on = await text("#status");
  log("hint #2 on:", h2on);
  if ((await pressed("hint2Btn")) !== "true" || !h2on.includes("Hint #2 on")) throw new Error("Hint #2 did not switch on");
  await shot("hint2");
  await page.click("#hint2Btn");
  const h2off = await text("#status");
  log("hint #2 off:", h2off);
  if ((await pressed("hint2Btn")) !== "false" || !h2off.includes("Hint #2 off")) throw new Error("Hint #2 did not switch off");

  // Names: on, off.
  await page.click("#namesBtn");
  const namesOn = await text("#status");
  log("names on:", namesOn);
  if ((await pressed("namesBtn")) !== "true" || !namesOn.includes("Names on")) throw new Error("Show names did not switch on");
  await page.click("#namesBtn");
  const namesOff = await text("#status");
  log("names off:", namesOff);
  if ((await pressed("namesBtn")) !== "false" || !namesOff.includes("Names off")) throw new Error("Show names did not switch off");

  // Everything on at once: the largest option setting on a phone screen.
  await page.click("#hint1Btn");
  await page.click("#hint2Btn");
  await page.click("#namesBtn");
  log("all options on:", await text("#status"));
  if ((await pressed("hint1Btn")) !== "true" || (await pressed("hint2Btn")) !== "true" ||
      (await pressed("namesBtn")) !== "true") throw new Error("the options cannot all be on together");
  await shot("all-on");

  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("Back to the starting quadrilateral")) throw new Error("Reset did not restore the picture");
  if ((await pressed("hint1Btn")) !== "true" || (await pressed("hint2Btn")) !== "true" ||
      (await pressed("namesBtn")) !== "true") throw new Error("Reset switched an option off");
  await shot("reset");
};
