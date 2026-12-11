// Jess Sticks: a win and a loss, two moves by keyboard alone, both extremes of
// the pile size (6 and 39) and the largest take (1 and 10), every button
// pressed, and the applet's "play again" answered both ways.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs jess-sticks
export default async ({ page, first, log, shot, text }) => {
  const status = () => text("#status");
  const lastLines = async (n) => (await text("#log")).split("\n").slice(-n).join(" / ");
  const over = async () => /win|lose/i.test(await status());

  const press = async (name) => {
    await page.getByRole("button", { name }).focus();
    await page.keyboard.press("Enter");
  };

  await shot("start");

  // ---- Win, with the keyboard alone: you first, pile 6, max 5, take 5.
  await press("You go first");
  await page.selectOption("#pileSelect", "6");
  await press("Deal");
  await page.selectOption("#maxSelect", "5");
  await press("Start");
  log("asked:", await status(), "| pile:", await text("#count"));
  await page.locator('.take[data-take="5"]').focus();
  await page.keyboard.press("Enter");
  log("after the winning take:", await status(), "|", await lastLines(4));
  await shot("win");

  // No: the applet's parting line, and the result stays on the status.
  await press("No thanks");
  log("after No:", await status(), "|", await lastLines(1));

  // ---- Loss: the computer goes first from 6 with max 5 and leaves one.
  await page.click("#newBtn");
  await press("Computer goes first");
  await page.selectOption("#pileSelect", "6");
  await press("Deal");
  await page.selectOption("#maxSelect", "5");
  await press("Start");
  log("loss:", await status(), "|", await lastLines(4));
  await shot("loss");

  // Yes, play again: back to choosing who starts.
  await press("Yes, play again");
  log("after Yes:", await status());

  // ---- The largest board: pile 39, max 10; the computer answers.
  await press("You go first");
  await page.selectOption("#pileSelect", "39");
  await press("Deal");
  await page.selectOption("#maxSelect", "10");
  await press("Start");
  log("largest board: take buttons shown:", await page.locator(".take:not([hidden])").count(), "| pile:", await text("#count"));
  await page.locator('.take[data-take="10"]').click();
  log("after taking 10:", await lastLines(2), "|", await text("#count"));
  await shot("largest");

  // ---- The smallest take: max 1, so every move is one stick.
  await page.click("#newBtn");
  await press("You go first");
  await page.selectOption("#pileSelect", "6");
  await press("Deal");
  await page.selectOption("#maxSelect", "6");
  await page.selectOption("#maxSelect", "1");
  log("max select changed 6 then 1:", await page.inputValue("#maxSelect"));
  await press("Start");
  log("max 1: take buttons shown:", await page.locator(".take:not([hidden])").count());
  for (let i = 0; i < 5 && !(await over()); i++) {
    await page.locator('.take[data-take="1"]').focus();
    await page.keyboard.press("Enter");
    log("after keyboard take:", await status(), "| focus:", await page.evaluate(() => document.activeElement.getAttribute("aria-label") || document.activeElement.id || document.activeElement.tagName));
  }
  log("forced game at max 1:", await status(), "|", await lastLines(2));
  await shot("smallest");

  // The pile size the other way round: 39 then 6 in one session.
  await page.click("#newBtn");
  await press("You go first");
  await page.selectOption("#pileSelect", "39");
  log("pile chosen 39, then:", await page.inputValue("#pileSelect"));
  await page.selectOption("#pileSelect", "6");
  log("changed to 6:", await page.inputValue("#pileSelect"));
  await press("Deal");
  log("max select for a pile of 6:", await page.locator("#maxSelect option").count(), "options");
};
