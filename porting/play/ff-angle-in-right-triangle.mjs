// Acute Angle Bisectors in a Right Triangle: tick every box, drag C round and
// across AB, drag A and the whole triangle, use the keyboard, push to the
// limits and reset. A demonstration: "done" is the only ending.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs ff-angle-in-right-triangle
export default async ({ page, first, log, shot, text }) => {
  const toClient = async (x, y) => {
    const b = await page.locator("#board").boundingBox();
    return { x: b.x + (b.width * x) / 550, y: b.y + (b.height * y) / 418 };
  };
  const at = (prefix) => page.evaluate((pre) => {
    const el = document.querySelector(`circle[aria-label^="${pre}"]`);
    return { x: Number(el.getAttribute("cx")), y: Number(el.getAttribute("cy")) };
  }, prefix);
  async function drag(from, to) {
    await page.locator("#board").evaluate((el) => el.scrollIntoView({ block: "center" }));
    const a = await toClient(from.x, from.y), b = await toClient(to.x, to.y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 8 });
    await page.mouse.up();
  }
  const C = "Right-angle corner C", A = "Corner A", B = "Corner B";

  log("initial:", await text("#status"));
  await shot("start");

  for (const key of ["names", "premises", "hint", "extra"]) await page.check("#show-" + key);
  await drag(await at(C), { x: 250, y: 80 });
  log("after dragging C (done expected):", await text("#status"), await page.getAttribute("#status", "class"));
  await shot("all-on");
  if (!first) return;

  await drag(await at(A), { x: 40, y: 380 });
  log("A dragged:", JSON.stringify(await at(A)), await text("#status"));
  // inside the triangle, away from the corners
  const t = { a: await at(A), b: await at(B), c: await at(C) };
  const mid = { x: (t.a.x + t.b.x + t.c.x) / 3, y: (t.a.y + t.b.y + t.c.y) / 3 };
  await drag(mid, { x: mid.x, y: mid.y - 150 });
  log("slid up:", JSON.stringify(await at(C)));
  // C across the line AB: the names A and B change places
  const before = { A: await at(A), B: await at(B) };
  await drag(await at(C), { x: before.B.x, y: before.B.y + 80 });
  log("crossed AB:", JSON.stringify({ before, after: { A: await at(A), B: await at(B), C: await at(C) } }));
  await shot("crossed");
  await drag(await at(C), await at(A));
  log("C pushed onto an end:", await text("#status"));
  await shot("limit");

  await page.click("#resetBtn");
  await page.locator(`circle[aria-label^="${C}"]`).focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  log("keyboard on C:", JSON.stringify(await at(C)),
    await page.evaluate(() => document.activeElement.getAttribute("aria-label")));
  await page.locator("#board .inside").focus();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Shift+ArrowLeft");
  log("keyboard on the triangle:", JSON.stringify(await at(A)),
    await page.evaluate(() => document.activeElement.getAttribute("aria-label")));
  await page.locator(`circle[aria-label^="${B}"]`).focus();
  await page.keyboard.press("Shift+ArrowUp");
  log("keyboard on B:", JSON.stringify(await at(B)));
  await page.check("#show-names");
  await shot("keyboard");
  for (const key of ["names", "premises", "hint", "extra"]) {
    await page.check("#show-" + key);
    await page.uncheck("#show-" + key);
  }
  log("all off:", await text("#status"));
};
