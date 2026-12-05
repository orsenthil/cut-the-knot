// Simple Pascal: a picture, not a game. Visit all three circles and drag a
// vertex so the illustration is marked "done", slide the whole circle, try
// the keyboard and press every control in both directions.
// Run with:
//   NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules node porting/play.mjs simple-pascal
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

  const status = () => text("#status");
  log("opens on:", await status());
  log("in words: six dots sit on a ring and three crossings share one straight line.");

  if (first) {
    // Largest options: the biggest case number plus both checkboxes switched on.
    await page.click('input[name="case"][value="2"]');
    await page.check("#names");
    await page.check("#angles");
    log("all options on (circle 2, names, angles):", await status());
    log("in words: the added circle, the point names and the equal-angle marks are drawn.");
    await shot("all-options");
    // And back the other way, so each option is pressed in both directions.
    await page.uncheck("#names");
    await page.uncheck("#angles");
  }

  // Exploring every case marks it "seen"; the order 1, 2, 0 fires a change
  // event for all three radios whatever the starting selection is.
  await page.click('input[name="case"][value="1"]');
  await page.click('input[name="case"][value="2"]');
  await page.click('input[name="case"][value="0"]');
  log("visited circles 1, 2 and 0:", await status());

  // Dragging a vertex marks the picture "moved"; with all cases seen that is
  // the illustration's "done" state.
  await drag(0, { x: 300, y: 78 });
  log("dragged vertex A0:", await status());
  log("the picture is marked done:", await page.evaluate(
    () => document.getElementById("status").classList.contains("done")));

  // Slide the whole base circle using its centre handle (the seventh handle).
  await drag(6, { x: 214, y: 168 });
  log("slid the whole circle right and down:", await status());
  log("in words: the six dots moved together and the three crossings stayed on the red line.");

  // Two moves with the keyboard alone; focus must remain on the board.
  const before = await handlePos(0);
  await page.locator("#board .geom-handle").first().focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  const after = await handlePos(0);
  await idle();
  log("arrow keys moved the focused vertex:", before.x !== after.x || before.y !== after.y);
  log("focus stayed on the board:", await page.evaluate(
    () => !!document.activeElement && document.activeElement.classList.contains("geom-handle")));
  log("status after the keyboard:", await status());

  await shot("explored");

  // Press every button and change every option in both directions, in the
  // order a player would. Nothing the status asks for is switched off.
  await page.click("#names");   // on
  await page.click("#names");   // off
  await page.click("#angles");  // on
  await page.click("#angles");  // off
  await page.click('input[name="case"][value="0"]');
  await page.click('input[name="case"][value="1"]');
  await page.click('input[name="case"][value="2"]');
  await page.click("#resetBtn");
  log("after Reset the picture is back at the start:", await status());
  log("reset cleared the done mark:", await page.evaluate(
    () => !document.getElementById("status").classList.contains("done")));
};
