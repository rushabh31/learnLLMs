import { expect, test } from '@playwright/test';

const url = '/papers/attention-is-all-you-need/';

test('walks the Transformer from words to a completed translation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('llm-depth', '1'));
  await page.goto(url);
  await page.getByRole('link', { name: 'Watch a translation' }).first().click();
  const figure = page.locator('[data-fig="aiayn-architecture"]');
  const stages = figure.getByRole('combobox', { name: 'Translation stage' });
  await expect(figure).toBeVisible();
  await expect(figure.getByRole('button', { name: 'Play translation' })).toBeHidden();
  await figure.getByRole('button', { name: 'Next stage' }).click();
  await expect(stages).toHaveValue('1');
  await stages.selectOption('2');
  await figure.getByRole('button', { name: 'Head 2' }).click();
  await expect(figure.getByRole('button', { name: 'Head 2' })).toHaveAttribute('aria-pressed', 'true');
  await stages.selectOption('6');
  await figure.getByRole('button', { name: 'Training view' }).click();
  await expect(figure.getByText('→ Katze', { exact: true })).toBeVisible();
  await stages.selectOption('8');
  await expect(figure.getByText('70%', { exact: true })).toBeVisible();
  await stages.selectOption('9');
  for (let i = 0; i < 3; i++) await figure.getByRole('button', { name: 'Write next' }).click();
  await expect(figure.getByText('Die Katze schläft', { exact: true }).first()).toBeVisible();
  await figure.getByRole('button', { name: 'Replay translation' }).click();
  await expect(stages).toHaveValue('0');
});

test('plays from the opener and pauses at the current stage', async ({ page }) => {
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => localStorage.setItem('llm-depth', '1'));
  await page.goto(url);
  await page.getByRole('link', { name: 'Watch a translation' }).first().click();
  const figure = page.locator('[data-fig="aiayn-architecture"]');
  const stages = figure.getByRole('combobox', { name: 'Translation stage' });
  await figure.getByRole('button', { name: 'Play translation' }).click();
  await page.clock.runFor(2000);
  await expect(stages).toHaveValue('1');
  await figure.getByRole('button', { name: 'Pause', exact: true }).click();
  await page.clock.runFor(3000);
  await expect(stages).toHaveValue('1');
});

test('replays the completed translation in full at 320 × 568', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('llm-depth', '3'));
  await page.goto(url);
  await page.getByRole('link', { name: 'Watch a translation' }).first().click();
  const figure = page.locator('[data-fig="aiayn-architecture"]');
  const stages = figure.getByRole('combobox', { name: 'Translation stage' });
  await stages.selectOption('9');
  for (let i = 0; i < 3; i++) await figure.getByRole('button', { name: 'Write next' }).click();
  await expect(figure.getByText('The fourth choice was stop.', { exact: false })).toBeVisible();
  await figure.getByRole('button', { name: 'Replay translation' }).click({ timeout: 2000 });
  await expect(stages).toHaveValue('0');
});

test('keeps the same source rows and active choice through depth and stage changes', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('llm-depth', '1'));
  await page.goto(url);
  await page.getByRole('link', { name: 'Watch a translation' }).first().click();
  const figure = page.locator('[data-fig="aiayn-architecture"]');
  const stages = figure.getByRole('combobox', { name: 'Translation stage' });
  const englishRows = figure.locator('.arch-stored');
  await figure.getByRole('button', { name: 'The', exact: true }).click();
  await expect(figure.getByText('The lookup')).toBeVisible();
  await stages.selectOption('2');
  const visibleOperands = () =>
    figure.locator('.arch-stage text').evaluateAll((labels) =>
      labels
        .filter((label) => label.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
        .map((label) => label.textContent)
        .filter((text) => /^(?:\d+%|value \d+)$/.test(text ?? '')),
    );
  expect(await visibleOperands()).toEqual([]);
  await figure.getByRole('button', { name: 'Head 2' }).click();
  for (const depth of [2, 3]) {
    await page.locator('.view.on .pg-depth').click();
    await page.locator(`#depth [data-depth="${depth}"]`).click();
    await expect(stages).toHaveValue('2');
    expect(await visibleOperands()).toEqual(['45%', '15%', '40%', ...(depth === 3 ? ['value 0', 'value 8', 'value 4'] : [])]);
    await expect(figure.getByRole('button', { name: 'Head 2' })).toHaveAttribute('aria-pressed', 'true');
  }
  await expect(figure.getByText('0.45×0 + 0.15×8 + 0.40×4 = 2.8')).toBeVisible();

  await stages.selectOption('5');
  const rows = await englishRows.evaluateAll((nodes) => nodes.map((node) => node.outerHTML));
  await expect(englishRows).toHaveCount(3);
  for (const stage of [6, 7, 8, 9]) {
    await stages.selectOption(String(stage));
    expect(await englishRows.evaluateAll((nodes) => nodes.map((node) => node.outerHTML))).toEqual(rows);
  }
  for (let i = 0; i < 3; i++) await figure.getByRole('button', { name: 'Write next' }).click();
  await stages.selectOption('5');
  await expect(figure.getByText('Die Katze schläft')).toBeHidden();
  await stages.selectOption('6');
  await figure.getByRole('button', { name: 'Training view' }).click();
  await expect(figure.locator('.arch-future')).toHaveCount(2);
  await expect(figure.getByText('→ Katze', { exact: true })).toBeVisible();
});
