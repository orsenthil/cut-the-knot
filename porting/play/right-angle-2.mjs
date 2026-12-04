// Right Angle II: change the angle, make steps, show folds/phantom, drag a point,
// use keyboard on a handle, and clear the walk.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs right-angle-2
export default async ({ page, first, log, shot, idle, text }) => {
  const status = () => text("#status");
  const setNum = async (id, value) => {
    await page.locator(`#${id}`).fill(String(value));
    await page.locator(`#${id}`).press("Tab");
  };
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await page.locator(`#board [aria-label^="Point ${name}."]`).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(svg.x + (target.x / 650) * svg.width, svg.y + (target.y / 470) * svg.height, { steps: 8 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  const opening = await status();
  log("opening:", opening);
  if (!opening.includes("angle")) throw new Error("no opening status");
  await shot("opening");

  await page.click("#oneStepBtn");
  let s = await status();
  log("after one step:", s);
  if (!s.includes("step")) throw new Error("step not reported");

  await page.click("#threeStepsBtn");
  s = await status();
  log("after three steps:", s);
  if (!s.includes("4 steps") && !s.includes("steps")) throw new Error("three steps not reported");

  await page.click("#tenStepsBtn");
  s = await status();
  log("after ten steps:", s);
  await shot("stepped");

  await page.locator("#foldsCheck").check();
  s = await status();
  log("folds on:", s);
  if (!s.toLowerCase().includes("folds")) throw new Error("folds not reported");
  await page.locator("#phantomLinesCheck").check();
  s = await status();
  log("phantom on:", s);
  if (!s.toLowerCase().includes("phantom")) throw new Error("phantom not reported");
  await page.locator("#foldsCheck").uncheck();
  await page.locator("#phantomLinesCheck").uncheck();

  await setNum("mInput", 20);
  s = await status();
  log("m=20:", s);
  if (!s.includes("m = 20")) throw new Error("m not reported");
  await setNum("nInput", 60);
  s = await status();
  log("n=60:", s);
  if (!s.includes("n = 60")) throw new Error("n not reported");
  await shot("largest-options");

  await setNum("mInput", 2);
  await setNum("nInput", 5);
  s = await status();
  log("m=2,n=5:", s);
  if (!s.includes("m = 2") || !s.includes("n = 5")) throw new Error("angle change not reported");

  await drag("C", { x: 260, y: 235 });
  s = await status();
  log("after dragging C:", s);
  if (!s.includes("Moved C")) throw new Error("drag not reported");
  const cls = await page.getAttribute("#status", "class") || "";
  log("status class:", cls);
  if (!cls.includes("done")) throw new Error("not marked done after exploration");

  if (!first) return;

  // Keyboard: focus handle A and move with arrows, keep focus.
  await page.locator('#board [aria-label^="Point A."]').focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.up("Shift");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after arrows:", focused);
  if (!focused.startsWith("Point A.")) throw new Error("keyboard focus left point A");
  s = await status();
  log("after keyboard:", s);
  if (!s.includes("Moved A")) throw new Error("arrow keys did not move A");

  await page.click("#resetBtn");
  s = await status();
  log("after clear:", s);
  if (!s.toLowerCase().includes("cleared")) throw new Error("clear not reported");
  await shot("final");
};
