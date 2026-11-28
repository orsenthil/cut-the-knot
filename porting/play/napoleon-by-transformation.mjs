// Napoleon by Transformation: two configurations of the illustration.
// There is no win or loss. The first puts P near B and presses the page's
// A′ → B′ → C′ sequence; the second changes the triangle and presses the
// first two turns, whose product is a 240° turn about C′.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs napoleon-by-transformation
export default async ({ page, first, log, shot, idle, text }) => {
  const corner = (name) => page.locator(`#board [aria-label^="Corner ${name}"]`);
  const pHandle = page.locator('#board [aria-label^="Fourth point P"]');

  async function pointToClient(p) {
    return page.evaluate((q) => {
      const svg = document.getElementById("board");
      const at = svg.createSVGPoint();
      at.x = q.x; at.y = q.y;
      const s = at.matrixTransform(svg.getScreenCTM());
      return { x: s.x, y: s.y };
    }, p);
  }

  async function drag(locator, to) {
    const box = await locator.boundingBox();
    if (!box) throw new Error("missing drag handle");
    const target = await pointToClient(to);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(target.x, target.y, { steps: 12 });
    await page.mouse.up();
  }

  /** Board-unit centre of a named handle, read from its SVG attributes. */
  async function handlePoint(locator) {
    return locator.evaluate((el) => ({ x: Number(el.getAttribute("cx")), y: Number(el.getAttribute("cy")) }));
  }

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // Configuration 1: drop P on B, then use the three cyclic turns.
  await drag(pHandle, await handlePoint(corner("B")));
  for (const id of ["rotA", "rotB", "rotC"]) await page.click(`#${id}`);
  log("three turns with P at B:", await text("#status"));
  log("turns readout:", await text("#turnsOut"));
  await shot("nbt-three-turns");

  // Keyboard alone: two arrow presses on P; the focus must stay on P.
  await pHandle.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() =>
    document.activeElement && document.activeElement.getAttribute("aria-label"));
  log("focus after two arrow keys:", focused);
  if (!/Fourth point P/.test(focused || "")) throw new Error("focus left P after arrow keys");

  // Configuration 2: reset, reshape ABC, then two turns (A′ then B′).
  await page.click("#resetBtn");
  await drag(corner("C"), { x: 265, y: 55 });
  await drag(corner("A"), { x: 85, y: 175 });
  await page.click("#rotA");
  await page.click("#rotB");
  log("two turns after reshaping:", await text("#status"));
  log("turns readout:", await text("#turnsOut"));
  await shot("nbt-two-turns");

  if (!first) return; // the dark run only needs the two screenshots

  // Every button in a player's order, including Pop at both ends of the stack.
  await page.click("#resetBtn");
  log("Pop disabled on a fresh diagram:", !(await page.locator("#popBtn").isEnabled()));
  for (const id of ["rotC", "rotA", "rotB", "rotC", "rotA"]) await page.click(`#${id}`);
  log("five turns:", await text("#turnsOut"));
  for (let i = 0; i < 5; i++) await page.click("#popBtn");
  log("after five Pops:", await text("#turnsOut"));
  log("Pop disabled when empty:", !(await page.locator("#popBtn").isEnabled()));
  await page.keyboard.press("r");
  log("after keyboard reset:", await text("#status"));
};
