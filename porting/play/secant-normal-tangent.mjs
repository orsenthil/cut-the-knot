// Secant, Normal, Tangent: find both touching places, by finger and by keyboard,
// then the dead ends. Run with: NODE_PATH=$(npm root -g) node porting/play.mjs secant-normal-tangent
export default async ({ page, first, log, shot, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}"]`);
  const toClient = (p) => page.evaluate((q) => {
    const m = document.getElementById("board").getScreenCTM();
    const r = new DOMPoint(q.x, q.y).matrixTransform(m);
    return { x: r.x, y: r.y };
  }, p);
  const drag = async (name, target) => {
    await page.locator("#board").scrollIntoViewIfNeeded();
    const dot = await handle(name).boundingBox();
    const to = await toClient(target);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 8 });
    await page.mouse.up();
  };
  const isDone = () => page.evaluate(() => document.getElementById("status").classList.contains("done"));

  log("on opening:", await text("#status"));
  log("handle size in screen px:", String((await handle("S").boundingBox()).width));
  await shot("start");
  await drag("S", { x: 285, y: 177 }); // close to the spot nearer P
  log("finger near the P spot:", await text("#status"));
  if (!(await isDone())) throw new Error("the P spot was not reached");
  await shot("nearP");
  await drag("S", { x: 216, y: 361 });
  log("finger near the Q spot:", await text("#status"));
  if (!(await isDone())) throw new Error("the Q spot was not reached");
  await shot("nearQ");
  if (!first) return;

  // Keyboard only: turn S until it touches, and check focus stays.
  await page.click("#resetBtn");
  await handle("S").focus();
  let presses = 0;
  for (; presses < 80 && !(await isDone()); presses++) {
    const t = await text("#status");
    const off = Number((t.match(/OS is ([\d.]+)/) || [])[1]);
    await page.keyboard.press(off > 8 ? "Shift+ArrowRight" : "ArrowRight");
  }
  log("keyboard presses:", String(presses), await text("#status"));
  if (!(await isDone())) throw new Error("the keyboard did not reach a spot");
  const focus = await page.evaluate(() => document.activeElement.getAttribute("aria-label"));
  if (!focus.startsWith("Point S")) throw new Error("focus left S: " + focus);
  await handle("P").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  log("after moving P by keys:", await text("#status"));
  const focusP = await page.evaluate(() => document.activeElement.getAttribute("aria-label"));
  if (!focusP.startsWith("Point P")) throw new Error("focus left P");

  // Adjust circle: S goes anywhere; three points in a line leave no circle.
  await page.click("#resetBtn");
  await page.check('input[value="adjust"]');
  await drag("S", { x: 440, y: 120 });
  log("adjusted circle:", await text("#status"));
  await shot("adjusted");
  await drag("S", { x: 378, y: 170 });
  log("S moved towards the line:", await text("#status"));
  await drag("P", { x: 320, y: 340 });
  log("P onto Q:", await text("#status"));
  await page.click("#resetBtn");
  await drag("S", { x: 400, y: 420 });
  await drag("Q", { x: 20, y: 20 });
  log("Q dragged far:", await text("#status"));
  await shot("far");
  await page.check('input[value="circle"]');
  await page.click("#namesBox");
  await shot("nonames");
  await page.click("#namesBox");
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
};
