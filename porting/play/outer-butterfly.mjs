// Outer Butterfly: the starting butterfly, where MX = MY although M is
// outside the circle, and then a broken drawing with M and the grey line
// dragged apart. Run with: NODE_PATH=$(npm root -g) node porting/play.mjs outer-butterfly
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle named ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });
    await page.mouse.up();
  };

  await idle();
  log("start:", await text("#status"));

  // Configuration 1: the applet's starting position, with M outside the circle.
  await page.click("#checkBtn");
  log("aligned butterfly:", await text("#status"));
  await shot("outer-aligned");

  // Configuration 2: slide the classifier off M and push M to one side.
  await page.click("#showPoints"); // the applet hides its handles until asked
  await drag("Classifier line", 0, 26);
  await drag("Nexus M", 28, 0);
  await page.click("#checkBtn");
  log("dragged apart:", await text("#status"));
  await shot("outer-dragged-apart");

  if (!first) return; // the dark run only needs the two screenshots

  // Every panel control works in both directions; XOR stays tied to colour.
  await page.click("#showPoints"); // off, then back on
  await page.click("#showPoints");
  await page.click("#colorIt");
  await page.click("#xor");
  log("colour and XOR on:", await page.$eval("#xor", (el) => String(el.disabled)));
  await page.click("#colorIt");
  log("XOR disabled with colour off:", await page.$eval("#xor", (el) => String(el.disabled)));

  // Keyboard alone: move M and keep focus on it after the redraw.
  await handle("Nexus M").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // Shortcuts, then Reset restores a fresh starting butterfly.
  await page.keyboard.press("c");
  await page.keyboard.press("r");
  log("after Check and Reset shortcuts:", await text("#status"));
};
