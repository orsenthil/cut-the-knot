// Squares in Circles: a drawing, not a game. Tick every statement and hint in
// both directions, drag M to both ends and outside AB, squeeze and stretch the
// base to its limits, press every control and move a handle with the keyboard.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs imo1959-5
export default async ({ page, first, log, shot, idle, text }) => {
  const client = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);

  // The handles are A, B and M; find them by their accessible names.
  const handlePos = (name) => page.evaluate((n) => {
    const h = [...document.querySelectorAll("#board .geom-handle")]
      .find((e) => e.getAttribute("aria-label").startsWith(`Point ${n}`));
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  }, name);

  const drag = async (name, to) => {
    await page.locator("#board").scrollIntoViewIfNeeded();
    const from = await handlePos(name);
    const a = await client(from.x, from.y);
    const b = await client(to.x, to.y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.up();
    await idle();
  };

  const focus = () => page.evaluate(() => {
    const el = document.activeElement;
    return el && el.classList && el.classList.contains("geom-handle")
      ? `still on the board (${el.getAttribute("aria-label")})`
      : `focus LOST (${el ? el.tagName : "nothing"})`;
  });

  log("at the start:", await text("#status"));
  await shot("start");

  // Every statement on, one at a time, then the hint and the names off and on.
  for (const id of ["#s1Box", "#s2Box", "#s3Box", "#extraBox"]) {
    await page.check(id);
    log(`${id} on:`, await text("#status"));
  }
  await shot("all-statements");
  await page.uncheck("#hintBox");
  log("hint off:", await text("#status"));
  await shot("no-hint");
  await page.check("#hintBox");
  await page.uncheck("#namesBox");
  await shot("no-names");
  await page.check("#namesBox");
  for (const id of ["#s1Box", "#s2Box", "#s3Box", "#extraBox"]) await page.uncheck(id);
  log("all statements off again:", await text("#status"));

  if (!first) {
    await page.check("#s2Box");
    await shot("dark-statements");
    return;
  }

  // Extremes of M: exactly on A, then on B, then outside AB on both sides.
  await drag("M", { x: 150, y: 380 });
  log("M dragged onto A:", await text("#status"));
  await shot("m-on-a");
  await drag("M", { x: 450, y: 380 });
  log("M dragged onto B:", await text("#status"));
  await shot("m-on-b");
  await page.check("#s2Box");
  await drag("M", { x: 40, y: 380 });
  log("M outside, left of A:", await text("#status"));
  await shot("m-left");
  await drag("M", { x: 560, y: 380 });
  log("M outside, right of B:", await text("#status"));
  await shot("m-right");

  // Base extremes: A pushed up to B (shortest) and B pushed out (longest).
  await drag("A", { x: 560, y: 380 });
  let base = await page.evaluate(() => {
    const h = [...document.querySelectorAll("#board .geom-handle")];
    const at = (n) => h.find((e) => e.getAttribute("aria-label").startsWith(`Point ${n}`));
    return Number(at("B").getAttribute("cx")) - Number(at("A").getAttribute("cx"));
  });
  log("shortest base:", base);
  await shot("base-short");
  await drag("A", { x: 40, y: 380 });
  await drag("B", { x: 590, y: 380 });
  base = await page.evaluate(() => {
    const h = [...document.querySelectorAll("#board .geom-handle")];
    const at = (n) => h.find((e) => e.getAttribute("aria-label").startsWith(`Point ${n}`));
    return Number(at("B").getAttribute("cx")) - Number(at("A").getAttribute("cx"));
  });
  log("longest base:", base);
  await shot("base-long");

  // Every checkbox both ways once more, in the applet's order.
  for (const id of ["#s1Box", "#s2Box", "#s3Box", "#extraBox", "#hintBox", "#namesBox",
    "#namesBox", "#hintBox", "#extraBox", "#s3Box", "#s2Box", "#s1Box"]) {
    await page.click(id);
  }
  log("after every box, both ways:", await text("#status"));

  // Keyboard: two arrow moves and a shifted one, focus must stay on the board.
  await page.evaluate(() => {
    [...document.querySelectorAll("#board .geom-handle")]
      .find((e) => e.getAttribute("aria-label").startsWith("Point M")).focus();
  });
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  log("after two ArrowLefts on M:", await focus());
  await page.keyboard.press("Shift+ArrowRight");
  log("after Shift+ArrowRight:", await focus());
  log("status after the keyboard moves:", await text("#status"));
  await shot("keyboard");

  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};
