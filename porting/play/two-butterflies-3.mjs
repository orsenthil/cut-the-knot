/* Two Butterflies 3: drag every kind of handle, then chain the red
 * butterfly through the blue dots so all four pairs overlay on the
 * black (radical-axis) line. Run with:
 *   NODE_PATH=$(npm root -g) node porting/play.mjs two-butterflies-3
 */
export default async ({ page, first, log, shot, text }) => {
  const rect = await page.locator("#board").evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height };
  });
  const client = (p) => ({
    x: rect.left + p.x / 400 * rect.width,
    y: rect.top + p.y / 300 * rect.height,
  });
  const pos = (label) => page.locator(
    `#board circle[role="button"][aria-label^="${label} "]`).first()
    .evaluate((el) => ({ x: +el.getAttribute("cx"), y: +el.getAttribute("cy") }));
  const drag = async (label, target) => {
    const cur = await pos(label);
    const from = client(cur), to = client(target);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 12 });
    await page.mouse.up();
  };

  log("start:", await text("#status"));
  await shot("start");

  /* Keyboard alone on a blue point: focus must stay on the board. */
  await page.locator('#board circle[role="button"][aria-label^="Blue point 1 "]').first().focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  log("keyboard focus after two arrow moves:",
    await page.evaluate(() => (document.activeElement?.getAttribute("aria-label") || "").slice(0, 40)));
  log("after keyboard:", await text("#status"));

  /* Drag every handle kind a little: a red point, and B/C of both circles. */
  await drag("Red point 2", { x: 170, y: 210 });
  log("after dragging a red point:", await text("#status"));
  await drag("Blue rim point B", { x: 120, y: 150 });
  log("after dragging blue B (radius shrinks):", await text("#status"));
  await drag("Blue centre C", { x: 215, y: 150 });
  log("after dragging blue C:", await text("#status"));
  await drag("Red rim point B", { x: 330, y: 150 });
  await drag("Red centre C", { x: 240, y: 150 });
  log("after dragging red B and C:", await text("#status"));
  await shot("dragged");

  await page.click("#resetBtn");
  log("after reset:", await text("#status"));

  /* The overlay construction, computed here from the opening geometry:
   * blue circle (200,150) r100, red (230,150) r90, radical line x=740/3,
   * blue points at 31/101/220/317 degrees. Chain the red points through
   * the first three blue dots; the theorem forces the fourth. */
  const on = (c, r, deg) => {
    const a = deg * Math.PI / 180;
    return { x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) };
  };
  const other = (p, through, c, r) => {
    const dx = through.x - p.x, dy = through.y - p.y;
    const fx = p.x - c.x, fy = p.y - c.y;
    const A = dx * dx + dy * dy;
    const B = 2 * (fx * dx + fy * dy);
    const Cc = fx * fx + fy * fy - r * r;
    const disc = B * B - 4 * A * Cc;
    const sq = Math.sqrt(disc);
    const t1 = (-B + sq) / (2 * A), t2 = (-B - sq) / (2 * A);
    const t = Math.abs(t1) > Math.abs(t2) ? t1 : t2;
    return { x: p.x + t * dx, y: p.y + t * dy };
  };
  const CP = { x: 200, y: 150 }, CQ = { x: 230, y: 150 };
  const x0 = 740 / 3;
  const Bp = [31, 101, 220, 317].map((a) => on(CP, 100, a));
  const pairs = [[0, 1], [1, 3], [3, 2], [2, 0]];
  const dots = pairs.map(([i, j]) => {
    const t = (x0 - Bp[i].x) / (Bp[j].x - Bp[i].x);
    return { x: x0, y: Bp[i].y + t * (Bp[j].y - Bp[i].y) };
  });
  const q0 = on(CQ, 90, 20);
  const q1 = other(q0, dots[0], CQ, 90);
  const q3 = other(q1, dots[1], CQ, 90);
  const q2 = other(q3, dots[2], CQ, 90);
  const targets = [q0, q1, q2, q3];
  for (let i = 0; i < 4; i++) {
    await drag("Red point " + (i + 1), targets[i]);
    log("dragged red point " + (i + 1) + ":", await text("#status"));
  }
  log("after chaining all four red points:", await text("#status"),
    "| status class:", await page.locator("#status").getAttribute("class"));
  await shot("overlay");

  if (!first) {
    await page.click("#resetBtn");
    log("dark reset:", await text("#status"));
    await shot("reset");
    return;
  }

  /* Nudge a red point with the keyboard: it stays focused, and the
   * done flag from the overlay persists until Reset. */
  await page.locator('#board circle[role="button"][aria-label^="Red point 1 "]').first().focus();
  await page.keyboard.press("ArrowRight");
  log("keyboard focus after nudge:",
    await page.evaluate(() => (document.activeElement?.getAttribute("aria-label") || "").slice(0, 40)));
  log("after nudge:", await text("#status"));

  await page.click("#resetBtn");
  log("after final reset:", await text("#status"),
    "| status class:", await page.locator("#status").getAttribute("class"));
  await shot("reset");
};
