// Lemoine Homothety: an illustration, so no win or loss. The scenario drags
// the three corners, moves the stretch to both ends and through 0, 0.5 and 1,
// presses every box on and off again and resets the page.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs lemoine-homothety
export default async ({ page, first, log, shot, idle, text }) => {
  const client = (x, y) => page.evaluate(([px, py]) => {
    const svg = document.getElementById("board");
    const m = svg.getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);

  const handlePoint = (i) => page.evaluate((index) => {
    const h = [...document.querySelectorAll("#board .geom-handle")][index];
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  }, i);

  const drag = async (index, to) => {
    const from = await handlePoint(index);
    const a = await client(from.x, from.y);
    const b = await client(to.x, to.y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.up();
    await idle();
  };

  // Set the range input to a value the way a script would, for the values
  // that would take hundreds of arrow presses; the ends use the keyboard.
  const setStretch = (value) => page.evaluate((v) => {
    const el = document.getElementById("tSlider");
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setter.call(el, String(v));
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);

  log("start:", await text("#status"));
  await shot("start");

  // Drag all three corners into a scalene triangle.
  await drag(0, { x: 430, y: 300 });
  await drag(1, { x: 180, y: 400 });
  await drag(2, { x: 240, y: 120 });
  log("after dragging A, B, C:", await text("#status"));

  // Keyboard-only move: focus a corner and press arrows; focus must stay.
  await page.focus("#board .geom-handle");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() =>
    document.activeElement && document.activeElement.classList.contains("geom-handle"));
  log("focus after keyboard moves:", focused);
  if (!focused) throw new Error("the corner lost focus after a keyboard move");

  // Every box on, then the busiest picture at phone width.
  for (const id of ["#homothetyChk", "#circleChk", "#tuckerChk", "#triangleChk"]) {
    await page.click(id);
  }
  log("all boxes on:", await text("#status"));
  await shot("all-on");

  // Both ends of the stretch with the keyboard, then the special values.
  await page.focus("#tSlider");
  await page.keyboard.press("End");
  log("stretch at its largest:", await text("#status"));
  await shot("stretch-max");
  await page.keyboard.press("Home");
  log("stretch at its smallest:", await text("#status"));
  await shot("stretch-min");

  for (const value of [0, 0.5, 1]) {
    await setStretch(value);
    log(`stretch ${value}:`, await text("#status"));
    if (first && value === 0.5) await shot("stretch-half");
  }

  if (first) {
    // Every box off again, and the only button.
    for (const id of ["#homothetyChk", "#circleChk", "#tuckerChk", "#triangleChk"]) {
      await page.click(id);
    }
    log("all boxes off:", await text("#status"));
    await page.click("#resetBtn");
    log("after reset:", await text("#status"));
    const t = await page.evaluate(() => document.getElementById("tSlider").value);
    log("slider after reset:", t);
    await shot("reset");
  }
};
