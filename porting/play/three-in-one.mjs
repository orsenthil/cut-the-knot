// Three in One: the plain picture, keyboard and pointer moves, every proof
// option in both directions, and the reset button, with a screenshot of each.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs three-in-one
export default async ({ page, first, log, shot, idle, text }) => {
  await idle();
  log("start:", await text("#status"));
  await shot("plain");

  // Keyboard: focus K, move it twice, and check that focus survives the redraw.
  const k = page.locator('#board .geom-handle[aria-label^="Ceva point K"]');
  await k.focus();
  const before = await k.getAttribute("cx");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowUp");
  const after = await k.getAttribute("cx");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("keyboard K:", before, "->", after, "| focus stays:", focused.slice(0, 20));
  if (first && (before === after || !/Ceva point K/.test(focused))) {
    throw new Error("the keyboard did not move K, or focus was lost");
  }
  await shot("keyboard");

  // Pointer: drag corner A right and down, then back left and up.
  const a = page.locator('#board .geom-handle[aria-label^="Corner A"]');
  const box = await a.boundingBox();
  if (!box) throw new Error("the A handle is missing");
  const ax = Number(await a.getAttribute("cx")), ay = Number(await a.getAttribute("cy"));
  const drag = async (dx, dy) => {
    const b = await a.boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2 + dx, b.y + b.height / 2 + dy, { steps: 8 });
    await page.mouse.up();
    await idle();
    return [Number(await a.getAttribute("cx")), Number(await a.getAttribute("cy"))];
  };
  const right = await drag(40, 25);
  const left = await drag(-40, -25);
  log("pointer A:", [ax, ay], "->", right, "->", left);
  if (first && !(right[0] > ax && left[0] < right[0])) throw new Error("A did not follow the pointer both ways");
  await shot("pointer");

  // Every proof option, in both directions.
  for (const [value, name] of [["1", "proof1"], ["2", "proof2"], ["0", "plain-again"], ["1", "proof1-again"], ["0", "plain-last"]]) {
    await page.check(`input[name="proof"][value="${value}"]`);
    await idle();
    const checked = await page.evaluate(() => document.querySelector('input[name="proof"]:checked').value);
    const status = await text("#status");
    log(`proof ${value}:`, checked, "|", status);
    if (first && checked !== value) throw new Error(`the Proof radio did not switch to ${value}`);
    await shot(name);
  }

  // Reset: K was moved, then the button puts every dot back.
  const moved = await k.getAttribute("cx");
  await page.click("#newBtn");
  await idle();
  const reset = await k.getAttribute("cx");
  log("reset K x:", moved, "->", reset);
  if (first && moved === reset) throw new Error("Reset did not move K back");
  await shot("reset");
};
