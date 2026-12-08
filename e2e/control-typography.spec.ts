import { expect, test } from '@playwright/test';

for (const theme of ['light', 'dark']) {
  for (const width of [320, 768, 1280]) {
    test(`${theme} controls remain readable without overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 850 });
      await page.routeWebSocket(/botc-companion-/, () => {});
      await page.route(/botc-companion-/, route => route.fulfill({ status: 200, body: '{}' }));
      await page.addInitScript(theme => {
        localStorage.setItem('theme', theme);
        const players = ['washerwoman', 'librarian', 'investigator', 'chef', 'empath', 'butler', 'poisoner', 'imp'].map((roleId, index) => ({
          id: `p${index}`, name: `Player ${index + 1}`, roleId, isDead: false,
          preferences: { townsfolk: [], outsider: [], minion: [], demon: [], traveler: [] },
        }));
        for (const key of ['standard-botc-game', 'whale-bucket-game', 'player-tracker-botc-game']) {
          localStorage.setItem(key, JSON.stringify({ phase: 'game', players, timeOfDay: 'night', dayNumber: 1 }));
        }
      }, theme);

      for (const route of ['standard', 'whale-bucket', 'tracker']) {
        await page.goto(`/#/${route}`);
        await page.evaluate(() => document.fonts.ready);
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await expect(page.locator('h1')).toHaveCSS('font-family', /Cinzel/);
        const distribution = page.getByRole('heading', { name: 'Base distribution' });
        await expect(distribution).toHaveCSS('text-transform', 'none');
        await expect.poll(() => distribution.locator('../..').locator('.font-sans').evaluateAll(labels => labels.every(label => (
          parseFloat(getComputedStyle(label).fontSize) >= 12 && label.scrollWidth <= label.clientWidth + 1
        )))).toBe(true);
        const nightOrder = page.locator('#night-order-widget');
        if (await nightOrder.count()) {
          for (const name of ['First night', 'Other nights']) {
            const tab = nightOrder.getByRole('button', { name, exact: true });
            await expect(tab).toHaveCSS('text-transform', 'none');
            expect(await tab.evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
          }
        }
      }

      await page.goto('/#/join');
      const code = page.getByPlaceholder('e.g. KVTQ');
      await code.fill('abcd');
      await expect(code).toHaveValue('ABCD');
      await expect(code).toHaveCSS('text-transform', 'uppercase');
      await expect(page.getByText('Room code', { exact: true })).toHaveCSS('text-transform', 'none');
    });
  }
}
