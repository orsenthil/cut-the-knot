// Possible Impossible: an illustration, so "play" means exploring every view.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs possible-impossible
export default async ({ page, first, log, shot, idle, text }) => {
  const board = () => page.locator("#board");
  const handle = (name) => page.locator(`#board [aria-label^="${name} dial."]`);

  // Drag a dial to a board position, mapping through the SVG's own box.
  const dragDial = async (name, x, y) => {
    const svg = await board().boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(svg.x + (x / 420) * svg.width, svg.y + (y / 380) * svg.height, { steps: 8 });
    await page.mouse.up();
  };

  await idle("#board .dial-handle");
  log("opening:", await text("#status"));
  await shot("opening");

  if (!first) return; // dark needs only the opening screenshot

  // Keyboard only: two arrow presses on the Turn dial must keep focus there.
  await handle("Turn").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowLeft");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after three arrow keys:", focused);
  if (!focused.startsWith("Turn dial.")) throw new Error("keyboard focus left the Turn dial");
  log("after keyboard turns:", await text("#status"));

  // Pointer dragging on a dial, then dragging the paper itself to orbit it.
  await dragDial("Tilt", 360, 362);
  log("after tilting:", await text("#status"));
  const svg = await board().boundingBox();
  await page.mouse.move(svg.x + svg.width * 0.4, svg.y + svg.height * 0.35);
  await page.mouse.down();
  await page.mouse.move(svg.x + svg.width * 0.65, svg.y + svg.height * 0.45, { steps: 8 });
  await page.mouse.up();
  log("after orbiting the paper:", await text("#status"));

  // The wheel on the live page moves towards or away from the screen.
  await page.mouse.wheel(0, -240);
  log("after wheel closer:", await text("#status"));
  await page.mouse.wheel(0, 240);
  log("after wheel farther:", await text("#status"));

  // Press every control, each option in both directions, in player order.
  await page.click("#transparentOn");
  const on = await text("#status");
  log("transparency On:", on);
  if (!on.includes("Transparency On")) throw new Error("On did not turn transparency on");
  await shot("transparent");
  await page.click("#transparentOff");
  const off = await text("#status");
  log("transparency Off:", off);
  if (!off.includes("Transparency Off")) throw new Error("Off did not turn transparency off");
  await page.click("#zoomIn");
  const closer = await text("#viewReadout");
  await page.click("#zoomOut");
  await page.click("#zoomOut");
  const farther = await text("#viewReadout");
  log("zoom buttons:", closer, "then", farther);
  if (closer === farther) throw new Error("zoom buttons did not change the view");
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("Turned -35°") || !reset.includes("transparency Off")) throw new Error("Reset did not restore the opening view");

  // Explore again so the final screenshot shows the illusion after a reset.
  await page.click("#transparentOn");
  await dragDial("Turn", 330, 330);
  await dragDial("Tilt", 285, 362);
  const done = await text("#status");
  log("after exploring:", done);
  if (!done.startsWith("Explored.")) throw new Error("the illustration never marked exploration done");
  await shot("explored");
};
