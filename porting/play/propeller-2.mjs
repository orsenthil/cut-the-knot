// Asymmetric Propeller: drag a corner and a propeller point, move a handle
// with the keyboard, then press Reset and New shape. It is a demonstration,
// so there is no win or loss -- only the "done" mark after the first move.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs propeller-2
export default async ({ page, first, log, shot, idle, text }) => {
  const client = (x, y) => page.evaluate(([px, py]) => {
    const svg = document.getElementById("board");
    const m = svg.getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);

  const handlePoint = (name) => page.evaluate((n) => {
    const h = [...document.querySelectorAll("#board .geom-handle")]
      .find((el) => (el.getAttribute("aria-label") || "").startsWith("Point " + n));
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  }, name);

  const drag = async (from, to) => {
    const a = await client(from.x, from.y);
    const b = await client(to.x, to.y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.up();
    await idle();
  };

  // A corner of the central triangle, dragged with the mouse.
  const a0 = await handlePoint("A0");
  await drag(a0, { x: a0.x + 40, y: a0.y - 30 });
  log("after dragging A0:", await text("#status"));
  await shot("dragged-corner");

  if (!first) return; // the dark run only needs the screenshot above

  // An outer propeller point.
  const p0 = await handlePoint("P0");
  await drag(p0, { x: p0.x - 50, y: p0.y + 40 });
  log("after dragging P0:", await text("#status"));
  await shot("dragged-propeller-point");

  // Keyboard: focus A1, move it, and check that focus survives the redraw.
  const a1Before = await handlePoint("A1");
  const a1 = page.locator("#board .geom-handle").nth(1);
  await a1.focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  const a1After = await handlePoint("A1");
  const stillFocused = await page.evaluate(() =>
    document.activeElement && document.activeElement.classList.contains("geom-handle"));
  log("A1 moved by keyboard:", JSON.stringify(a1Before), "->", JSON.stringify(a1After),
    "| focus kept:", stillFocused);
  await shot("keyboard");

  // Reset restores the opening picture exactly.
  await page.click("#resetBtn");
  const a0Reset = await handlePoint("A0");
  log("Reset puts A0 back:", JSON.stringify(a0Reset), "was", JSON.stringify(a0));
  await shot("reset");

  // New shape draws fresh random numbers, so the picture changes.
  await page.click("#newBtn");
  const a0New = await handlePoint("A0");
  log("New shape moves A0:", JSON.stringify(a0New));
  await shot("new-shape");
};
