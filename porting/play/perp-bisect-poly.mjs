// Perp Bisect Poly: drag corners, sweep every option in both directions,
// toggle bisectors, move by keyboard and start a new polygon. There is no
// win or loss; exploration marks the picture done.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs perp-bisect-poly
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Corner ${name}."]`);
  const setRange = async (sel, value) => {
    await page.evaluate(({ sel, value }) => {
      const el = document.querySelector(sel);
      el.value = String(value);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, { sel, value });
    const shown = await page.textContent(sel === "#nRange" ? "#nValue" :
      sel === "#kRange" ? "#kValue" : "#lValue");
    if (Number(shown) !== value) throw new Error(`${sel} did not follow to ${value}`);
  };
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for corner ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 660) * svg.width,
      svg.y + (target.y / 480) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("Raise Total iterates")) throw new Error("the opening status did not explain the options");

  // The applet draws no iterates at its default K=0; raise K and L first.
  await setRange("#kRange", 6);
  await setRange("#lRange", 6);
  log("six iterates:", await text("#status"));

  await drag("1", { x: 180, y: 90 });
  await drag("3", { x: 500, y: 390 });
  const moved = await text("#status");
  log("after two drags:", moved);
  if (!moved.includes("Corner 3 moved") || !moved.includes("bisectors")) throw new Error("the drags did not report the rebuilt construction");
  if (!(await page.getAttribute("#status", "class")).includes("done"))
    throw new Error("exploration was not recorded as done");
  if (!(await page.locator("#board .iter-0").count())) throw new Error("no coloured iterate was drawn");
  await shot("four-sided iterates");
  if (!first) return; // the dark pass has its screenshot of this view

  // Keyboard-only movement: Geom re-sets the same focusable node.
  await handle("1").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Corner 1.")) throw new Error("keyboard focus left the corner");
  const keys = await text("#status");
  log("after keyboard moves:", keys);
  if (!keys.includes("Corner 1 moved")) throw new Error("the arrow keys did not move the corner");

  // Checkbox both ways, with a distinct spoken message each time.
  const toggle = page.locator("#bisectToggle");
  await toggle.uncheck();
  const off = await text("#status");
  log("bisectors off:", off);
  if (!off.includes("Bisectors hidden")) throw new Error("hiding bisectors gave the wrong message");
  await toggle.check();
  const on = await text("#status");
  log("bisectors on:", on);
  if (!on.includes("Bisectors shown")) throw new Error("showing bisectors gave the wrong message");

  // Sweep every spinner below its minimum, then above its maximum, then back.
  await setRange("#kRange", 0);
  const zero = await text("#status");
  log("total iterates at minimum:", zero);
  if (!zero.includes("Total iterates set to 0")) throw new Error("K did not follow to its minimum");
  await setRange("#kRange", 20);
  log("total iterates at maximum:", await text("#status"));
  await setRange("#lRange", 0);
  log("iterates shown at minimum:", await text("#status"));
  await setRange("#lRange", 20);
  log("iterates shown at maximum:", await text("#status"));
  await setRange("#nRange", 4);
  log("corners at minimum:", await text("#status"));
  await setRange("#nRange", 16);
  const many = await text("#status");
  log("corners at maximum:", many);
  if (!many.includes("Now 16 corners") || !(await handle("16").isVisible()))
    throw new Error("N did not grow to sixteen handles");
  await shot("largest options");
  await setRange("#nRange", 5);
  const five = await text("#status");
  log("corners back to five:", five);
  if (!five.includes("Now 5 corners")) throw new Error("N did not come back down");
  if (await handle("6").isVisible()) throw new Error("a hidden corner is still on the board");

  // New polygon keeps the options and speaks in words.
  await page.click("#newBtn");
  const fresh = await text("#status");
  log("new polygon:", fresh);
  if (!fresh.includes("New polygon") || !fresh.includes("options are kept"))
    throw new Error("New polygon did not describe the fresh picture");
  await shot("new polygon");
};
