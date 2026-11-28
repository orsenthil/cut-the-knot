// NBalls At Bottom: two configurations of the illustration.
// Run with: export NODE_PATH=$(npm root -g); node porting/play.mjs n-balls-at-bottom
export default async ({ page, first, log, shot, text }) => {
  // Configuration 1: the applet's default four balls, with its hint lines.
  await shot("default-four");
  log("default:", await text("#status"));
  await page.click("#hintChk");
  log("hint on:", await text("#status"));
  await shot("four-with-hint");

  // Configuration 2: ten bottom balls at Percent = 0, the smallest radius,
  // with the statement guides and the ball names visible.
  for (let i = 4; i < 10; i++) await page.click("#plusBtn");
  await page.locator("#percentInput").focus();
  await page.keyboard.press("Home");
  await page.click("#statementChk");
  await page.click("#namesChk");
  log("ten balls:", await text("#status"));
  await shot("ten-with-statement");

  if (!first) return; // the dark run only needs the screenshots above

  // Two arrow-key moves: focus must stay on the moved ball afterwards.
  const ball = page.locator("#board .geom-handle").nth(2);
  await ball.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  log("after two arrow-key moves:", await text("#status"));
  log("focus kept:", await page.evaluate(() => document.activeElement?.getAttribute("aria-label")));
};
