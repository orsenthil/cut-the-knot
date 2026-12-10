// Corner the Lady: win with the keyboard, drag the marker, finish by
// clicking cold squares, show the largest board, then try to lose.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs withoff

const PHI = (1 + Math.sqrt(5)) / 2;
const isCold = (i, j) =>
  Math.min(i, j) === Math.floor(Math.abs(i - j) * PHI);

export default async ({ page, first, log, shot, idle, text }) => {
  const pos = async () => {
    const m = (await text("#posLine")).match(/column (\d+), row (\d+)/);
    return { i: Number(m[1]), j: Number(m[2]) };
  };
  const parseLabel = (label) => {
    const m = label.match(/column (\d+), row (\d+)$/);
    return { i: Number(m[1]), j: Number(m[2]), label };
  };
  const legalDests = async () => {
    const labels = await page.evaluate(() =>
      [...document.querySelectorAll("#board .cell.legal")]
        .map((e) => e.getAttribute("aria-label")));
    return labels.map(parseLabel);
  };
  const clickDest = async (d) => {
    await page.click(`#board .cell.legal[aria-label="${d.label}"]`);
  };
  const settle = async () => {
    await page.waitForFunction(
      () => /Your move|You win|computer wins/.test(
        document.getElementById("status")?.textContent || ""),
      null, { timeout: 5000 }).catch(() => {});
  };
  // A destination the player can move to that is a cold square. Prefer
  // the corner when winning at once is the point; otherwise prefer a
  // non-corner cold square so the computer gets a reply.
  const coldDest = (dests, preferCorner) => {
    const cold = dests.filter((d) => isCold(d.i, d.j));
    if (!cold.length) return null;
    const corner = cold.find((d) => d.i === 0 && d.j === 0);
    const nonCorner = cold.find((d) => !(d.i === 0 && d.j === 0));
    return preferCorner ? (corner || nonCorner) : (nonCorner || corner);
  };

  // Smallest board, hint on.
  await page.selectOption("#sizeInput", "4");
  await page.check("#hintInput");
  log("start (4 by 4):", await text("#status"), "|", await text("#posLine"));

  // Keyboard: focus the marker, arrow it onto a cold square, press Enter.
  {
    const from = await pos();
    const dests = await legalDests();
    const target = coldDest(dests, false);
    log("keyboard target:", target ? target.label : "(none)");
    const marker = page.locator("#board .cursor-handle");
    await marker.focus();
    for (let k = 0; k < from.i - target.i; k++) await page.keyboard.press("ArrowLeft");
    for (let k = 0; k < from.j - target.j; k++) await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await settle();
    const focused = await page.evaluate(
      () => document.activeElement?.getAttribute("aria-label") || "");
    log("after keyboard move, focus:", focused);
    log("after keyboard move:", await text("#status"));
    await shot("keyboard");
  }

  // Pointer drag: drag the marker onto a cold square and let go.
  if (!/You win/.test(await text("#status"))) {
    try {
      const from = await pos();
      const target = coldDest(await legalDests(), true);
      const markerBox = await page.locator("#board .cursor-handle").boundingBox();
      const cellBox = await page.locator(
        `#board .cell.legal[aria-label="${target.label}"]`).boundingBox();
      await page.mouse.move(
        markerBox.x + markerBox.width / 2, markerBox.y + markerBox.height / 2);
      await page.mouse.down();
      await page.mouse.move(
        cellBox.x + cellBox.width / 2, cellBox.y + cellBox.height / 2,
        { steps: 12 });
      await page.mouse.up();
      await settle();
      const after = await pos();
      log(`after dragging from (${from.i},${from.j}):`, await text("#status"),
        "| queen at", JSON.stringify(after));
    } catch (err) {
      log("drag attempt failed (mouse clicks continue the game):", err.message.split("\n")[0]);
    }
  }

  // Mouse: keep moving to cold squares until the corner is reached.
  // Moving to a cold square every time wins against every reply,
  // including the computer's occasional random one.
  for (let step = 0; step < 20; step++) {
    if (/You win/.test(await text("#status"))) break;
    const target = coldDest(await legalDests(), true);
    if (!target) break;
    await clickDest(target);
    await settle();
  }
  log("perfect play on 4 by 4:", await text("#status"), "| score:", await text("#scoreLine"));
  await shot("win");

  // Every option the other way and the largest board.
  await page.selectOption("#sizeInput", "40");
  log("largest board:", await text("#status"), "|", await text("#posLine"));
  await page.uncheck("#hintInput");
  log("hint off:", await text("#posLine"));
  await page.check("#hintInput");
  await shot("max");
  await page.selectOption("#sizeInput", "4");
  await page.click("#newBtn");
  log("back on 4 by 4 after Reset:", await text("#status"));

  if (!first) return; // the dark run only needs the screenshots above

  // Try to lose: always move to a non-cold square, preferably one the
  // computer can finish from (an edge or the diagonal). The computer
  // usually takes a safe square or the corner, but about one reply in
  // ten is random, so retry with a fresh game until it wins.
  let lost = false;
  for (let attempt = 0; attempt < 12 && !lost; attempt++) {
    await page.selectOption("#sizeInput", "4");
    await page.click("#newBtn");
    for (let step = 0; step < 12; step++) {
      const status = await text("#status");
      if (/computer wins/.test(status)) { lost = true; break; }
      if (/You win/.test(status)) break;
      const dests = await legalDests();
      const bad = dests.filter((d) => !isCold(d.i, d.j));
      if (!bad.length) break; // only winning moves remain; start again
      const finishable = bad.filter((d) => d.i === 0 || d.j === 0 || d.i === d.j);
      const pool = finishable.length ? finishable : bad;
      pool.sort((x, y) => (x.i + x.j) - (y.i + y.j));
      await clickDest(pool[0]);
      await settle();
    }
    log(`loss attempt ${attempt + 1}:`, await text("#status"));
  }
  log("trying to lose:", await text("#status"), "| score:", await text("#scoreLine"));
  await shot("loss");
};
