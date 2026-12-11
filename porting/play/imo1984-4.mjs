// IMO1984_4: a drawing, not a game.  Exercise both checkboxes in both
// directions, drag every corner to an extreme of the board, move one with the
// keyboard, drag the whole quadrilateral, and reset - then look at the
// combined light/dark phone screenshot.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs imo1984-4
export default async ({ page, first, log, shot, idle, text }) => {
  const client = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);

  const handles = () => page.evaluate(() => [...document.querySelectorAll("#board .geom-handle")]
    .map((h) => ({ x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) })));

  const dragHandle = async (i, to) => {
    const from = (await handles())[i];
    const a = await client(from.x, from.y);
    const b = await client(to.x, to.y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.up();
    await idle();
  };

  const dragShape = async (dx, dy) => {
    const hs = await handles();
    const centre = hs.reduce((p, q) => ({ x: p.x + q.x / 4, y: p.y + q.y / 4 }), { x: 0, y: 0 });
    const a = await client(centre.x, centre.y);
    const b = await client(centre.x + dx, centre.y + dy);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.up();
    await idle();
  };

  if (!first) {
    // The dark run only needs the look: names and hint on.
    await page.click("#names");
    await page.click("#hint");
    await shot("hint");
    return;
  }

  log("start:", await text("#status"));
  await shot("start");

  // Both checkboxes on, then off, then on again.
  await page.click("#names");
  await page.click("#hint");
  log("names and hint on:", await text("#status"));
  await shot("hint");
  await page.click("#names");
  await page.click("#hint");
  log("names and hint off:", await text("#status"));
  await page.click("#names");
  await page.click("#hint");

  // Extremes: every corner to a corner of the board.
  await dragHandle(0, { x: 20, y: 20 });
  await dragHandle(1, { x: 480, y: 20 });
  await dragHandle(2, { x: 480, y: 430 });
  await dragHandle(3, { x: 20, y: 430 });
  log("at the extremes:", await text("#status"));
  log("hint enabled at the extremes:", !(await page.isDisabled("#hint")));
  await shot("extremes");

  // Now the two tangent case: CD level with the bottom of circle (O) and AB
  // level with the top of circle (Q). The applet's guard hides P and R, so
  // the hint switches itself off.
  await dragHandle(2, { x: 480, y: 250 });
  await dragHandle(3, { x: 20, y: 250 });
  log("both circles touched:", await text("#status"));
  log("hint disabled when both circles are touched:", await page.isDisabled("#hint"));
  await shot("tangent");

  // Keyboard: the first handle moves with the arrow keys and keeps focus.
  await page.focus("#board .geom-handle");
  const before = (await handles())[0];
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const after = (await handles())[0];
  const focusKept = await page.evaluate(() =>
    document.activeElement === document.querySelector("#board .geom-handle"));
  log("keyboard:", JSON.stringify(before), "->", JSON.stringify(after), "focus kept:", focusKept);

  // Reset, then drag the whole quadrilateral from inside it.
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
  const p0 = await handles();
  await dragShape(40, 30);
  const p1 = await handles();
  const deltas = p1.map((p, i) => ({ x: p.x - p0[i].x, y: p.y - p0[i].y }));
  log("shape drag moved all four:", JSON.stringify(deltas));
  await shot("shape");

  // Options both ways one last time, then reset.
  await page.click("#names");
  await page.click("#hint");
  log("options off:", await text("#status"));
  await page.click("#resetBtn");
  log("final:", await text("#status"));
};
