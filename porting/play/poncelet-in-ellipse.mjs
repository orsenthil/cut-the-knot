// Poncelet in Ellipse: close a triangle, move the start, sweep the gap and press every control.
// This is an illustration, so there is no win or loss to play through.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs poncelet-in-ellipse
export default async ({ page, first, log, shot, idle, text }) => {
  const setRange = async (id, v) => {
    await page.locator("#" + id).evaluate((e, val) => {
      e.value = val;
      e.dispatchEvent(new Event("input", { bubbles: true }));
    }, String(v));
  };
  const handle = (label) => page.locator(`#board [aria-label^="${label}"]`);
  const drag = async (label, dx, dy) => {
    const box = await handle(label).boundingBox();
    if (!box) throw new Error(`no handle for ${label}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 14 });
    await page.mouse.up();
  };
  const done = () => page.evaluate(() =>
    document.getElementById("status").classList.contains("done"));

  await idle("#board .geom-handle");
  log("start:", await text("#status"), "| done =", await done());
  await shot("start");

  // The triangle gap: three tangents close the chain back on the solid point.
  await setRange("gap", 57.081545064);
  await page.click("#addBtn");
  await page.click("#addBtn");
  await page.click("#addBtn");
  const closed = await text("#status");
  if (!/triangle/.test(closed)) throw new Error(`triangle did not close: ${closed}`);
  log("triangle closed:", closed, "| done =", await done());
  await shot("closed-triangle");

  // Poncelet's porism: the same gap closes the chain from a different start.
  await drag("Solid starting point", 24, 18);
  const moved = await text("#status");
  if (!/triangle/.test(moved)) throw new Error(`closure broke after drag: ${moved}`);
  log("after moving the start:", moved);
  await shot("porism-after-drag");

  if (!first) return; // the dark run only needs the screenshots above

  // Sweep the option to both ends and back, with every button in player order.
  await setRange("gap", 10);
  log("gap at minimum:", await text("#status"));
  await page.click("#add5Btn");
  await setRange("gap", 360);
  const impossible = await text("#status");
  if (!/no tangent/.test(impossible)) throw new Error(`expected no tangents: ${impossible}`);
  log("gap at maximum:", impossible);
  await shot("max-options");

  await page.click("#addBtn");
  await page.click("#add5Btn");
  await setRange("gap", 33.577797854);
  log("quadrilateral gap:", await text("#status"));
  await page.click("#removeBtn");
  await page.click("#removeBtn");
  await page.click("#removeAllBtn");
  log("after Remove all:", await text("#status"), "| done =", await done());

  // Reshape the outer ellipse from two different corners, then reset.
  await drag("Box corner 1", 28, -20);
  await drag("Box corner 3", -22, 16);
  log("after corner drags:", await text("#status"));
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));

  // Two keyboard-only moves: focus must stay on the start handle.
  await handle("Solid starting point").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  const focused = await page.evaluate(() =>
    document.activeElement?.getAttribute("aria-label") || "");
  if (!focused.startsWith("Solid starting point")) throw new Error(`focus lost: ${focused}`);
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // Press the remaining controls once more, both directions of the gap.
  await page.click("#addBtn");
  await setRange("gap", 100);
  await setRange("gap", 40);
  await page.click("#add5Btn");
  await page.click("#removeAllBtn");
  await page.click("#resetBtn");
  log("final:", await text("#status"), "| done =", await done());
};
