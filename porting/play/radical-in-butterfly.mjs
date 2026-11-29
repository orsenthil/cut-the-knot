/* Radical In Butterfly: explore to the midpoint configuration and press every
 * control in both directions. Run with:
 *   NODE_PATH=$(npm root -g) node porting/play.mjs radical-in-butterfly
 */
export default async ({ page, first, log, shot, text }) => {
  const CX = 210, CY = 176, R = 320 / 3.5;
  const M = { x: CX, y: CY + 30 };
  const onRay = (deg) => {
    const t = deg * Math.PI / 180;
    const u = { x: Math.cos(t), y: Math.sin(t) };
    const f = { x: M.x - CX, y: M.y - CY };
    const b = 2 * (f.x * u.x + f.y * u.y);
    const k = f.x * f.x + f.y * f.y - R * R;
    const root = Math.sqrt(b * b - 4 * k);
    return [
      { x: M.x + (-b + root) / 2 * u.x, y: M.y + (-b + root) / 2 * u.y },
      { x: M.x + (-b - root) / 2 * u.x, y: M.y + (-b - root) / 2 * u.y },
    ];
  };
  const [A, B] = onRay(200);
  const [C, D] = onRay(340);

  const rect = await page.locator("#board").evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height };
  });
  const client = (p) => ({
    x: rect.left + p.x / 420 * rect.width,
    y: rect.top + p.y / 320 * rect.height,
  });

  const drag = async (name, target) => {
    const handle = page.locator(`#board circle[role="button"][aria-label^="Point ${name} "]`).first();
    const cur = await handle.evaluate((el) => ({ x: +el.getAttribute("cx"), y: +el.getAttribute("cy") }));
    const from = client(cur), to = client(target);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 10 });
    await page.mouse.up();
  };

  log("start:", await text("#status"));
  await shot("start");

  await page.click("#namesBox");
  log("names on:", await text("#status"));
  await page.click("#reflectionsBox");
  log("reflections on; axes disabled:", await page.locator("#radicalsBox").isDisabled());
  await page.click("#radicalsBox");
  log("overlays on:", await text("#status"));
  await shot("overlays");

  for (const [name, target] of [["A", A], ["B", B], ["C", C], ["D", D]]) {
    await drag(name, target);
  }
  const explored = await text("#status");
  const marked = await page.locator("#status").getAttribute("class");
  log("after the four drags:", explored, "| status class:", marked);
  await shot("midpoint");

  if (!first) {
    await page.click("#resetBtn");
    log("dark reset:", await text("#status"));
    await shot("reset");
    return;
  }

  /* Keyboard alone: the moved handle keeps focus. */
  await page.locator('#board circle[role="button"][aria-label^="Point A "]').first().focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  const focused = await page.evaluate(() =>
    (document.activeElement?.getAttribute("aria-label") || "").slice(0, 32));
  log("keyboard focus after two arrow moves:", focused);
  log("after keyboard:", await text("#status"));

  /* Sweep every control the other way, then back. */
  await page.click("#namesBox");
  log("names off:", await text("#status"));
  await page.click("#reflectionsBox");
  log("reflections off; axes disabled:", await page.locator("#radicalsBox").isDisabled());
  await page.click("#reflectionsBox");
  await page.click("#radicalsBox");
  log("axes back off:", await text("#status"));
  await page.click("#radicalsBox");
  await page.click("#namesBox");
  await page.click("#resetBtn");
  log("after reset:", await text("#status"), "| status class:", await page.locator("#status").getAttribute("class"));
  await shot("reset");
};
