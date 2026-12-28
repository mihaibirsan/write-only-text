import { test, expect } from '@playwright/test';

test('undo removes the entire paste after backspaces and later typing', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium');
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], {
    origin: 'http://localhost:3000',
  });
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  const input = page.locator('#cursor');
  await input.focus();
  const textBeforePaste = 'Type\n';
  await input.pressSequentially(textBeforePaste);
  await page.evaluate(() =>
    navigator.clipboard.writeText('Two lines\n\nCopied together\n'),
  );
  await input.press('Control+V');
  for (let i = 0; i < 5; i += 1) {
    await input.press('Backspace');
  }
  await input.pressSequentially('Type\n');

  await expect(page.locator('#text')).toContainText('Two lines');
  await expect(page.locator('#text')).toContainText('Type');

  let undonePaste = false;
  for (let i = 0; i < 30; i += 1) {
    await input.press('Control+Z');
    if ((await input.inputValue()) === textBeforePaste) {
      undonePaste = true;
      break;
    }
  }

  expect(undonePaste).toBe(true);
  await expect(page.locator('#text')).toHaveText(textBeforePaste);
  await expect(page.locator('#text')).not.toContainText('Two lines');
  await expect(page.locator('#text')).not.toContainText('Copied together');
});
