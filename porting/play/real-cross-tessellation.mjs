// Real Cross Tessellation: explore the hinged picture, press every control and
// sweep each slider both ways while keyboard and pointer input keep in sync.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs real-cross-tessellation
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 640) * svg.width,
      svg.y + (target.y / 412) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };
  const setRange = async (id, value) => {
    await page.locator(`#${id}`).evaluate((el, v) => {
      el.value = String(v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, value);
  };

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("two points set the size")) throw new Error("no opening description");
  await shot("opening");

  // Move both hinges: the crosses must be rebuilt around the new hinge.
  await drag("A", { x: 240, y: 260 });
  const movedA = await text("#status");
  log("after dragging A:", movedA);
  if (!movedA.includes("Moved A")) throw new Error("dragging A was not reported");
  await drag("B", { x: 410, y: 150 });
  const movedB = await text("#status");
  log("after dragging B:", movedB);
  if (!movedB.includes("Moved B")) throw new Error("dragging B was not reported");
  const statusClass = await page.getAttribute("#status", "class") || "";
  log("status class after exploring:", statusClass);
  if (!statusClass.includes("done")) throw new Error("exploration did not mark the play finished");
  await shot("explored");

  if (!first) return; // the dark run has all the screenshots it needs

  // Keyboard only: two arrows, one with Shift, keeping focus on the handle.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.up("Shift");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after three arrow keys:", focused);
  if (!focused.startsWith("Point A.")) throw new Error("keyboard focus left point A");
  const keys = await text("#status");
  log("after keyboard moves:", keys);
  if (!keys.includes("Moved A")) throw new Error("arrow keys did not move A");

  // Sweep the hinge scrollbar both ways, saying in words what it does.
  await setRange("rotationRange", 180);
  const far = await text("#status");
  log("hinge at 180:", far);
  if (!far.includes("Opened the hinge to 180 degrees")) throw new Error("hinge did not open to 180");
  if ((await page.inputValue("#rotationRange")) !== "180") throw new Error("turn slider did not reach 180");
  await setRange("rotationRange", 0);
  log("hinge back at 0:", await text("#status"));
  if ((await page.inputValue("#rotationRange")) !== "0") throw new Error("turn slider did not return to 0");

  // Sweep the layer spinner to both ends and back.
  await setRange("layersRange", 0);
  const none = await text("#status");
  log("layers at 0:", none);
  if (!none.includes("Showing 0 layers")) throw new Error("layer spinner did not reach 0");
  await setRange("layersRange", 25);
  const most = await text("#status");
  log("layers at 25:", most);
  if (!most.includes("Showing 25 layers")) throw new Error("layer spinner did not reach 25");
  await shot("max-layers");
  await setRange("layersRange", 4);

  // Press both colour radios and flip each twice.
  await page.click("#layersBtn");
  const rainbow = await text("#status");
  log("colour layers:", rainbow);
  if (!rainbow.includes("Each layer now takes the next colour")) throw new Error("colour layers did not turn on");
  if ((await page.getAttribute("#layersBtn", "aria-pressed")) !== "true") throw new Error("colour layers button did not press");
  await page.click("#oneBtn");
  const single = await text("#status");
  log("one colour:", single);
  if (!single.includes("All crosses now share one colour")) throw new Error("one colour did not turn on");
  if ((await page.getAttribute("#oneBtn", "aria-pressed")) !== "true") throw new Error("one colour button did not press");
  await page.click("#layersBtn");
  if ((await page.getAttribute("#oneBtn", "aria-pressed")) !== "false") throw new Error("one colour did not turn off");

  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("Back to the square hinge")) throw new Error("Reset did not restore the picture");
  if ((await page.inputValue("#layersRange")) !== "4" ||
      (await page.inputValue("#rotationRange")) !== "0") throw new Error("Reset did not restore the controls");
  await shot("final");
};
