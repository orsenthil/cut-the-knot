// Two Intersecting Circles: a drawing, not a game. Drag the points to
// two different shapes, showing the hint feet first and then C outside
// segment AB. Run with:
//   NODE_PATH=$(npm root -g) node porting/play.mjs two-intersecting-circles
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

  // Configuration 1: hint lines on, names off and back on, A and D moved.
  await page.click("#hint");
  await page.click("#names"); // off
  await page.click("#names"); // and back on
  await drag(0, { x: 70, y: 190 }); // A; B slides along its circle
  await drag(3, { x: 160, y: 90 }); // D
  log("configuration 1:", await text("#status"));
  await shot("hint");

  if (!first) return;

  // Configuration 2: reset, hint off again, B and C moved so that C
  // lands past B on their line, then D below the line.
  await page.click("#resetBtn");
  await page.click("#hint"); // off
  await drag(1, { x: 285, y: 175 }); // B, A slides along its circle
  await drag(2, { x: 335, y: 150 }); // C towards past-B along line AB
  await drag(3, { x: 250, y: 70 }); // D, still above the line
  log("configuration 2:", await text("#status"));
  await shot("moved");

  // Keyboard alone: focus A and nudge it; focus must stay on A.
  const focused = await page.evaluate(() => {
    const h = document.querySelectorAll("#board .geom-handle")[0];
    h.focus();
    return document.activeElement === h;
  });
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await idle();
  log("keyboard:", focused, await text("#status"));
  await shot("keyboard");
};
