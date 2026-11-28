// No-Pedal Collinearity: a drawing, not a game. Show two configurations —
// names on with the triangle and crossing line moved, then Reset with O moved
// off the centre and the line turned the other way.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs no-pedal-collinearity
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
    await page.mouse.move(b.x, b.y, { steps: 14 });
    await page.mouse.up();
    await idle();
  };

  // Configuration 1: the proof's names shown, a squatter triangle, the line
  // turned at one end and slid with its middle handle. Indices: A, B, C, O,
  // line1, line2, lineMid.
  await page.click("#names");
  await drag(2, { x: 420, y: 290 });
  await drag(4, { x: 8, y: 120 });
  await drag(6, { x: 255, y: 205 });
  log("configuration 1:", await text("#status"));
  await shot("names");

  // Configuration 2: Reset keeps the names box; move O off the centre,
  // reshape the triangle and rotate the other end of the line.
  await page.click("#resetBtn");
  await drag(1, { x: 125, y: 345 });
  await drag(0, { x: 235, y: 45 });
  await drag(3, { x: 270, y: 155 });
  await drag(5, { x: 495, y: 175 });
  log("configuration 2:", await text("#status"));
  await shot("moved-points");

  if (!first) return;
  // Keyboard alone on a triangle corner and on O; focus must stay on a
  // handle after redraw. Then press every control in both directions.
  await page.evaluate(() => document.querySelectorAll("#board .geom-handle")[0].focus());
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowRight");
  const kept = await page.evaluate(() =>
    document.activeElement?.classList.contains("geom-handle"));
  log("keyboard focus kept:", String(kept));
  await page.evaluate(() => document.querySelectorAll("#board .geom-handle")[3].focus());
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowLeft");
  await page.click("#names");
  await page.click("#names");
  await page.click("#resetBtn");
  log("after keyboard, toggles and reset:", await text("#status"));
};
