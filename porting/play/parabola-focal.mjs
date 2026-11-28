// Parabola Focal: a picture with no win or loss. Drag A, sweep the slider to
// both ends, toggle all six Show switches, use the keyboard, then reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs parabola-focal
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = () => page.locator('#board [aria-label^="Point A."]');
  const dragA = async (target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle().boundingBox();
    if (!dot || !svg) throw new Error("no handle for A");
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 400) * svg.width,
      svg.y + (target.y / 300) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };
  const setSlider = async (value) => {
    await page.locator("#tSlider").evaluate((el, v) => {
      el.value = String(v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, value);
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));

  // Dragging A along the curve is the same move as the applet's slider.
  await dragA({ x: 330, y: 95 });
  const dragged = await text("#status");
  log("after dragging A:", dragged);
  if (!dragged.includes("A is at position 130") || !dragged.includes("equal angles"))
    throw new Error("dragging A did not move the slider to 130");
  const doneClass = await page.getAttribute("#status", "class");
  if (!doneClass || !doneClass.includes("done")) throw new Error("the picture was not marked explored");
  if (first) await shot("explored");

  // Two moves with the keyboard alone: focus must stay on the handle.
  await handle().focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point A.")) throw new Error("keyboard focus left the point");
  log("after keyboard moves:", await text("#status"));
  if ((await text("#tValue")) !== "132") throw new Error("the two arrow keys did not move A twice");

  // The slider's two extremes, in the order a player would try them.
  await setSlider(260);
  log("slider at maximum:", await text("#status"));
  if ((await text("#tValue")) !== "260") throw new Error("slider maximum not shown");
  if (first) await shot("maximum");
  await setSlider(-250);
  log("slider at minimum:", await text("#status"));
  if ((await text("#tValue")) !== "-250") throw new Error("slider minimum not shown");

  // Every Show switch, on and off; the status says in words what changed.
  const names = ["names", "focus", "axes", "directrix", "tangent", "statement"];
  for (const name of names) {
    const id = "#show" + name[0].toUpperCase() + name.slice(1);
    await page.click(id);
    const on = await text("#status");
    log(name, "on:", on);
    if (!on.includes("Show " + name + " turned on")) throw new Error(name + " did not switch on");
  }
  // Every option at its largest value in one picture, as the gate asks.
  await setSlider(260);
  const everything = await text("#status");
  log("all switches on at the slider maximum:", everything);
  if (!everything.includes("position 260") || !everything.includes("Showing: names, focus, axes, directrix, tangent, statement"))
    throw new Error("the largest settings were not reached");
  if (first) await shot("all-on-max");
  for (const name of names) {
    const id = "#show" + name[0].toUpperCase() + name.slice(1);
    await page.click(id);
    const off = await text("#status");
    log(name, "off:", off);
    if (!off.includes("Show " + name + " turned off")) throw new Error(name + " did not switch off");
  }

  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("back at position 50") || (await text("#tValue")) !== "50")
    throw new Error("Reset did not restore the slider");
  if (first) await shot("reset");
};
