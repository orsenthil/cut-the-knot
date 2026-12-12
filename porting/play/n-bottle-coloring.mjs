// NBottle Coloring: an illustration, so there is no win or loss. Drag a
// floor bottle, move one with the keyboard, take every option both ways,
// click the second-row bottles to colour the proof chain (with the pointer
// and with Enter), clear it, and Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs n-bottle-coloring

const setN = (page, n) => page.evaluate((v) => {
  const el = document.getElementById("nInput");
  el.value = String(v);
  el.dispatchEvent(new Event("change", { bubbles: true }));
}, n);

const setPercent = (page, p) => page.evaluate((v) => {
  const el = document.getElementById("percentInput");
  el.value = String(v);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}, p);

/* A point in the board's viewBox coordinates, in client pixels. */
const toClient = (page, x, y) => page.evaluate(([px, py]) => {
  const m = document.getElementById("board").getScreenCTM();
  return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
}, [x, y]);

const handleCentre = (page, i) => page.evaluate((n) => {
  const h = document.querySelectorAll("#board .geom-handle")[n];
  return h ? { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) } : null;
}, i);

export default async ({ page, first, log, shot, idle, text }) => {
  await idle("#board .geom-handle");
  log("at the start:", await text("#status"));
  await shot("opening");

  // Drag the second floor bottle to the right with the pointer.
  const from = await handleCentre(page, 1);
  const a = await toClient(page, from.x, from.y);
  const b = await toClient(page, from.x + 22, from.y);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 10 });
  await page.mouse.up();
  await idle();
  log("after dragging a floor bottle:", await text("#status"));

  // Keyboard: two arrow presses move it and focus must stay on it.
  await page.evaluate(() => document.querySelectorAll("#board .geom-handle")[1].focus());
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await idle();
  const focused = await page.evaluate(() => {
    const el = document.activeElement;
    return el ? (el.getAttribute("aria-label") || "").split(".")[0] : "none";
  });
  log("focus after two arrow keys:", focused);

  // Every option both ways.
  await setN(page, 10);
  log("N at its largest:", await text("#status"));
  await setN(page, 3);
  log("N at its smallest:", await text("#status"));
  await setN(page, 99);
  log("N driven past the top clamps to:", await page.inputValue("#nInput"));
  await setN(page, 1);
  log("N driven past the bottom clamps to:", await page.inputValue("#nInput"));
  await setN(page, 4);

  await setPercent(page, 0);
  log("smallest bottles:", await text("#status"));
  await setPercent(page, 100);
  log("largest bottles:", await text("#status"));
  await setPercent(page, 50);

  await page.check("#statementBox");
  log("statement on:", await text("#status"));
  await page.uncheck("#statementBox");
  log("statement off:", await text("#status"));

  // Click a second-row bottle with the pointer: the chain appears.
  const pick = await page.evaluate(() => {
    const el = document.querySelectorAll("#board .pick")[1];
    return el ? { x: Number(el.getAttribute("cx")), y: Number(el.getAttribute("cy")) } : null;
  });
  const at = await toClient(page, pick.x, pick.y);
  await page.mouse.click(at.x, at.y);
  log("after clicking a second-row bottle:", await text("#status"));
  await shot("chain");

  // Click another one, then empty space clears it.
  const pick2 = await page.evaluate(() => {
    const el = document.querySelectorAll("#board .pick")[2];
    return el ? { x: Number(el.getAttribute("cx")), y: Number(el.getAttribute("cy")) } : null;
  });
  const at2 = await toClient(page, pick2.x, pick2.y);
  await page.mouse.click(at2.x, at2.y);
  log("after clicking another:", await text("#status"));
  await page.locator("#board").click({ position: { x: 4, y: 4 } });
  log("after clicking empty space:", await text("#status"));

  // The keyboard alone can pick a bottle too.
  await page.evaluate(() => document.querySelectorAll("#board .pick")[0].focus());
  await page.keyboard.press("Enter");
  log("after Enter on a second-row bottle:", await text("#status"));

  // Reset, and the one button.
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));

  if (!first) return; // the dark run only needs the screenshots above
  await shot("reset");
};
