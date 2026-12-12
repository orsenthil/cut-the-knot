// Make An Identity: show the Help solutions, type them into the rows until all
// ten are identities, then press every button and change every option both ways.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs make-up-identity
async function cellsOf(page, row) {
  return page.$$eval(
    `.problem[data-row="${row}"] .digit, .problem[data-row="${row}"] .gap`,
    (els) => els.map((el) => ({
      gap: el.classList.contains("gap"),
      index: el.dataset.index === undefined ? null : Number(el.dataset.index),
      text: el.textContent,
    })),
  );
}

// Enough gaps for the solution, then the solution typed into the row.
async function fillRow(page, row, solution) {
  const nonDigits = solution.replace(/[0-9]/g, "").length;
  for (let guard = 0; guard < 6; guard++) {
    const cells = await cellsOf(page, row);
    if (cells.filter((c) => c.gap).length >= nonDigits) break;
    await page.click("#expandBtn");
  }
  const cells = await cellsOf(page, row);
  const actions = [];
  let at = 0;
  for (const ch of solution) {
    if (ch >= "0" && ch <= "9") {
      while (at < cells.length && (cells[at].gap || cells[at].text !== ch)) at++;
      if (at >= cells.length) throw new Error(`digit ${ch} not found in row ${row}`);
    } else {
      while (at < cells.length && !cells[at].gap) at++;
      if (at >= cells.length) throw new Error(`no gap for ${ch} in row ${row}`);
      actions.push({ index: cells[at].index, ch });
    }
    at++;
  }
  for (const { index, ch } of actions) {
    await page.click(`.gap[data-row="${row}"][data-index="${index}"]`);
    await page.click(`.chooser[data-row="${row}"] [data-symbol="${ch}"]`);
  }
}

export default async ({ page, first, log, shot, text }) => {
  // Every symbol is allowed, so any solution can be typed. This resets the rows.
  await page.selectOption("#selectionInput", "0");

  // The applet's Help checkbox shows one solution per row.
  await page.check("#helpInput");
  const solutions = await page.$$eval(".problem .help", (els) => els.map((e) => e.textContent));
  log("ten rows, solutions:", solutions.length, "|", solutions[0]);
  await shot("help");
  await page.uncheck("#helpInput");

  await fillRow(page, 0, solutions[0]);
  await page.click("#shrinkBtn");
  log("after typing row 1:", await text("#status"));
  await shot("one-row");

  if (!first) return; // the dark run only needs the screenshots above

  for (let row = 1; row < solutions.length; row++) await fillRow(page, row, solutions[row]);
  await page.click("#shrinkBtn");
  log("after Shrink:", await text("#status"));
  await shot("all-ten");

  // Where to click, then off again.
  await page.check("#underlineInput");
  await shot("where-to-click");
  await page.uncheck("#underlineInput");

  // Every option, both directions.
  await page.selectOption("#digitsInput", "9");
  await page.selectOption("#digitsInput", "3");
  await page.click("#resetBtn");
  log("3 digits, target", await page.$eval("#minInput", (e) => e.value), "to", await page.$eval("#maxInput", (e) => e.value), ":", await text("#status"));
  await page.fill("#minInput", "30");
  await page.fill("#maxInput", "10");
  await page.dispatchEvent("#maxInput", "change");
  log("min above max, the range the rows use:", await page.$eval("#problems", (e) => e.dataset.options));
  await page.uncheck("#opsInput");
  await page.check("#opsInput");
  await page.selectOption("#selectionInput", "4");
  await page.selectOption("#selectionInput", "1");
  await page.selectOption("#selectionInput", "2");
  await page.click("#expandBtn");
  await page.click("#shrinkBtn");
  await page.click("#resetBtn");
  log("after the last Reset:", await text("#status"));
  await shot("reset");
};
