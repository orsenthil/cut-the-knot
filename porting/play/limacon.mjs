// Limacon: a drawing, not a game. Drag dots to the corners, tick and untick
// Circles, move a dot with the keyboard, then press Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs limacon
export default async ({ page, first, log, shot, idle, text }) => {
  const client = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);

  const handlePos = (i) => page.evaluate((idx) => {
    const h = [...document.querySelectorAll("#board .geom-handle")][idx];
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  }, i);

  const drag = async (i, to) => {
    const from = await handlePos(i);
    const a = await client(from.x, from.y);
    const b = await client(to.x, to.y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.up();
    await idle();
  };

  log("opening status:", await text("#status"));
  await shot("start");

  // The one option, both ways.
  await page.check("#circles");
  log("circles on:", await text("#status"));
  await shot("circles-on");
  await page.uncheck("#circles");
  log("circles off:", await text("#status"));

  if (!first) return; // the dark run only needs the screenshots above

  // Extremes: drag the first dot to the top-left corner and the last to the
  // bottom-right corner. Both are clamped to the canvas edge.
  await drag(0, { x: -100, y: -100 });
  await drag(7, { x: 999, y: 999 });
  log("dot 1 at", JSON.stringify(await handlePos(0)), "dot 8 at", JSON.stringify(await handlePos(7)));
  await page.check("#circles");
  log("status after the corner drags:", await text("#status"));
  await shot("corners");

  // Keyboard alone: focus the fifth dot and move it three times.
  const handle = page.locator("#board .geom-handle").nth(4);
  await handle.focus();
  const before = await handlePos(4);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Shift+ArrowLeft");
  const after = await handlePos(4);
  const focus = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("keyboard: dot 5", JSON.stringify(before), "->", JSON.stringify(after), "| focus stays:", focus);

  // Reset puts every dot back.
  await page.click("#resetBtn");
  await page.uncheck("#circles");
  log("after reset:", await text("#status"), JSON.stringify(await handlePos(0)));
  await shot("reset");
};
