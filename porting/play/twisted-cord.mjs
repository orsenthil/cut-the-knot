// Twisted Cord: a picture, not a game — there is no win or loss to reach.
// Move the two handles with the mouse and the keyboard, drive every slider
// and checkbox both ways, set every option to its largest value, then reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs twisted-cord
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

  const setRange = async (id, value) => {
    await page.evaluate(([sel, v]) => {
      const el = document.querySelector(sel);
      el.value = String(v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, [id, value]);
    await idle();
  };

  log("start:", await text("#status"));
  await shot("start");

  if (!first) {
    // Dark run: largest options that still fit the canvas (all four maxima
    // together make the strips wider than the canvas, as in the applet).
    await setRange("#linesInput", 20);
    await setRange("#stepsInput", 8);
    await setRange("#lenInput", 20);
    await setRange("#widthInput", 2);
    await page.check("#cheatCheck");
    await page.check("#alternateCheck");
    log("largest (dark):", await text("#status"));
    await shot("largest");
    return;
  }

  // Keyboard alone: focus the Cords handle, move it right, then back left.
  await page.focus("#board .geom-handle");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowLeft");
  const focusTag = await page.evaluate(() => {
    const el = document.activeElement;
    return el && el.classList && el.classList.contains("geom-handle") ? "still on a handle" : "LOST (" + (el && el.id || el && el.tagName) + ")";
  });
  log("after arrow keys:", await text("#status"), "| focus:", focusTag);
  await shot("keyboard");

  // Mouse drag on the Step handle, toward the short end.
  await drag(1, { x: 140, y: 348 });
  log("after dragging Step:", await text("#status"));

  // Every option both ways: each slider to its minimum, then its maximum.
  for (const [id, lo, hi] of [
    ["#linesInput", 1, 20],
    ["#stepsInput", 2, 8],
    ["#lenInput", 5, 20],
    ["#widthInput", 1, 10],
  ]) {
    await setRange(id, lo);
    log(id, "at min:", await text("#status"));
    await setRange(id, hi);
    log(id, "at max:", await text("#status"));
  }
  await page.check("#cheatCheck");
  log("cheat on:", await text("#status"));
  await page.uncheck("#cheatCheck");
  await page.check("#alternateCheck");
  log("alternate on:", await text("#status"));
  await page.uncheck("#alternateCheck");

  // Largest option values that still fit the canvas, phone width: all four
  // maxima together overflow it (the applet's arithmetic, faithfully kept).
  await setRange("#linesInput", 20);
  await setRange("#stepsInput", 8);
  await setRange("#lenInput", 20);
  await setRange("#widthInput", 2);
  await page.check("#cheatCheck");
  await page.check("#alternateCheck");
  log("largest:", await text("#status"));
  await shot("largest");

  // The one button: reset to the applet's starting values.
  await page.click("#newBtn");
  log("after reset:", await text("#status"));
  await shot("reset");
};
