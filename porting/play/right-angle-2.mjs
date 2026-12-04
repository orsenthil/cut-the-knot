// Right Angle II: a walk that closes, one that gets stuck, all six boxes, the
// largest and smallest m and n, dragging C onto O, the keyboard, and clearing
// by the button and by a click on the picture.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs right-angle-2
export default async ({ page, first, log, shot, idle, text }) => {
  const status = () => text("#status");
  const expect = async (label, part) => {
    const s = await status();
    log(`${label}: ${s}`);
    if (!s.includes(part)) throw new Error(`${label}: expected "${part}"`);
  };
  const setNum = async (id, value) => {
    await page.locator(`#${id}`).fill(String(value));
    await page.locator(`#${id}`).press("Tab");
  };
  const handle = (name) => page.locator(`#board [aria-label^="${name}."]`);
  const onScreen = async (x, y) => {
    await page.locator("#board").scrollIntoViewIfNeeded();
    const box = await page.locator("#board").boundingBox();
    return { x: box.x + (x / 650) * box.width, y: box.y + (y / 470) * box.height };
  };
  const drag = async (label, x, y) => {
    await handle(label).scrollIntoViewIfNeeded();
    const from = await handle(label).boundingBox();
    const to = await onScreen(x, y);
    const now = await handle(label).boundingBox();
    await page.mouse.move(now.x + from.width / 2, now.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 40 });
    await page.mouse.up();
  };
  const boxes = ["folds", "phantomLines", "steps", "phantomSteps", "distances", "phantomDistances"];

  await idle("#board .geom-handle");
  await expect("opening", "No walk yet. The lines meet at 60°");
  await shot("opening");

  await page.click("#oneStepBtn");
  await expect("one step", "1 step: from C to D");
  await page.click("#threeStepsBtn");
  await expect("three steps", "4 steps");
  await page.click("#tenStepsBtn");
  await expect("ten steps", "Happily back where started! 6 steps");
  if (!(await page.getAttribute("#status", "class")).includes("done")) throw new Error("not done");
  await page.click("#oneStepBtn");
  await expect("step after the end", "This walk is over.");
  for (const name of boxes) await page.check(`#${name}Check`);
  await expect("all boxes", "Showing phantom distances.");
  await page.locator("#board").scrollIntoViewIfNeeded();
  await shot("closed-all-boxes");

  const size = await handle("Point C").boundingBox();
  log("C touch target px:", size.width.toFixed(1));
  if (size.width < 30) throw new Error("touch target too small");

  // A fan dot moves without clearing the walk.
  await drag("Fan of distances", 480, 380);
  await expect("fan drag", "Moved the distances fan. Happily back");
  for (const name of boxes.slice(2)) await page.uncheck(`#${name}Check`);

  // A click on an empty part of the picture clears the walk.
  const empty = await onScreen(600, 420);
  await page.mouse.click(empty.x, empty.y);
  await expect("click picture", "You clicked the picture. The walk is cleared.");

  await setNum("mInput", 2);
  await setNum("nInput", 5);
  await expect("m=2 n=5", "(m = 2, n = 5)");
  await page.click("#tenStepsBtn");
  await expect("star", "Happily back where started! 10 steps with the lines at 72°");
  await shot("star");

  // Drag C onto O (it snaps), and the star closes in five steps.
  await drag("Point C", 325, 236);
  await expect("C to O", "Moved C onto O");
  await page.click("#tenStepsBtn");
  await expect("star from O", "Happily back where started! 5 steps");
  await shot("star-from-O");

  // Stuck: from O with q even.
  await setNum("mInput", 1);
  await setNum("nInput", 4);
  await page.click("#tenStepsBtn");
  await expect("stuck", "Attempt to retrace! After 2 steps");
  await page.click("#resetBtn");
  await expect("clear button", "You pressed Clear walk.");

  // The largest and smallest options, and values outside them.
  await setNum("mInput", 20);
  await setNum("nInput", 60);
  await expect("largest", "(m = 20, n = 60)");
  await setNum("mInput", 99);
  await setNum("nInput", 999);
  await expect("above range", "(m = 20, n = 60)");
  for (let i = 0; i < 13; i++) await page.click("#tenStepsBtn");
  await page.locator("#board").scrollIntoViewIfNeeded();
  await shot("largest");
  await setNum("mInput", 20);
  await setNum("nInput", 0);
  await expect("smallest n", "(m = 20, n = 2)");
  await expect("coinciding lines", "lie on top of each other");
  await page.click("#tenStepsBtn");
  await expect("flat walk", "10 steps.");
  // A fresh page, so that C and D are where the maths section says.
  await page.reload();
  await idle("#board .geom-handle");
  await setNum("mInput", 4);
  await setNum("nInput", 21);
  await page.click("#tenStepsBtn");
  await expect("near miss", "near miss, 0.55 of a pixel from C. An exact walk is not back before step 42");
  await setNum("mInput", 19);
  await setNum("nInput", 59);
  await page.check("#foldsCheck");
  await expect("59 folds", "Showing 59 fold lines");
  await shot("folds");
  await page.uncheck("#foldsCheck");

  if (!first) return;

  // Keyboard alone: slide C, step twice from the buttons, slide D.
  await setNum("mInput", 1);
  await setNum("nInput", 3);
  await handle("Point C").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowLeft");
  await expect("keys on C", "Moved C to");
  let focused = await page.evaluate(() => document.activeElement.getAttribute("aria-label"));
  if (!focused.startsWith("Point C.")) throw new Error("focus left C");
  await page.locator("#oneStepBtn").focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await expect("two steps by keyboard", "2 steps. The last one hopped to line OA");
  focused = await page.evaluate(() => document.activeElement.id);
  if (focused !== "oneStepBtn") throw new Error("focus left the button");
  await handle("Point D").focus();
  await page.keyboard.press("ArrowUp");
  await expect("keys on D", "Moved D to");
  focused = await page.evaluate(() => document.activeElement.getAttribute("aria-label"));
  if (!focused.startsWith("Point D.")) throw new Error("focus left D");

  // Pressing on C without moving clears the walk, as in the applet.
  await page.click("#threeStepsBtn");
  await handle("Point C").scrollIntoViewIfNeeded();
  const c = await handle("Point C").boundingBox();
  await page.mouse.click(c.x + c.width / 2, c.y + c.height / 2);
  await expect("press C", "You picked up C. The walk is cleared.");
};
