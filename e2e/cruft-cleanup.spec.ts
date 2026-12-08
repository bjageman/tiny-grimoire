import { expect, test, type WebSocketRoute } from '@playwright/test';

test('a saved spectator restores the standalone tracker without replacing local notes', async ({ page }) => {
  await page.routeWebSocket(/botc-companion-/, () => {});
  await page.route(/botc-companion-/, route => route.fulfill({ status: 200, body: '{}' }));
  await page.addInitScript(() => {
    sessionStorage.setItem('joined-code', 'SPEC');
    sessionStorage.setItem('joined-name', 'Viewer');
    sessionStorage.setItem('botc-player-id', 'viewer');
    sessionStorage.setItem('joined-spectator', 'true');
    localStorage.setItem('player-tracker-botc-game', JSON.stringify({
      phase: 'game', players: [{ id: 'alice', name: 'Alice', notes: 'Keep these deductions' }],
    }));
  });
  await page.goto('/#/join');
  await expect(page).toHaveURL(/#\/tracker$/);
  await expect(page.getByRole('button', { name: 'Enter fullscreen grimoire' })).toBeVisible();
  await expect(page.getByText('Players Status List')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('player-tracker-botc-game')!).players[0].notes)).toBe('Keep these deductions');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Enter fullscreen grimoire' })).toBeVisible();
});

test('the simulator locator reads a revealed character and the tracker button still navigates', async ({ page }) => {
  let socket: WebSocketRoute | undefined;
  await page.routeWebSocket(/botc-companion-/, route => { socket = route; });
  await page.route(/botc-companion-/, route => route.fulfill({ status: 200, body: '{}' }));
  await page.addInitScript(() => {
    sessionStorage.setItem('joined-code', 'PLAY');
    sessionStorage.setItem('joined-name', 'Alice');
    sessionStorage.setItem('botc-player-id', 'alice');
  });
  await page.goto('/#/join');
  await expect.poll(() => !!socket).toBe(true);
  socket!.send(JSON.stringify({ message: JSON.stringify({ type: 'code_valid', phase: 'setup', gameType: 'standard', playerId: 'alice' }) }));
  await expect(page.locator('#waiting-screen')).toBeVisible();
  socket!.send(JSON.stringify({ message: JSON.stringify({ type: 'game_started', players: [{ id: 'alice', name: 'Alice', roleId: 'imp' }] }) }));
  const character = page.locator('#player-character');
  await expect(character.getByRole('heading')).toHaveText('Imp');
  await expect(character.locator('span').first()).toHaveText('demon');
  await character.getByRole('button', { name: 'Open Player Game Tracker' }).click();
  await expect(page).toHaveURL(/#\/tracker$/);
  await expect(page.getByRole('button', { name: 'Enter fullscreen grimoire' })).toBeVisible();
});

for (const mode of ['standard', 'whale-bucket'] as const) {
  test(`${mode} keeps one editable Notes panel while resizing between mobile and desktop`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.routeWebSocket(/botc-companion-/, () => {});
    await page.route(/botc-companion-/, route => route.fulfill({ status: 200, body: '{}' }));
    await page.addInitScript(mode => {
      localStorage.setItem(mode === 'standard' ? 'standard-botc-game' : 'whale-bucket-game', JSON.stringify({
        phase: 'game', gameNotes: 'Original note',
        players: [{ id: 'alice', name: 'Alice', roleId: 'chef', isDead: false }],
      }));
    }, mode);
    await page.goto(`/#/${mode}`);
    const notes = page.locator('#game-notes');
    await expect(notes).toHaveCount(1);
    await notes.locator('textarea').fill('Updated note\nMore deductions');
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(notes).toBeVisible();
    await expect(notes.locator('textarea')).toHaveValue('Updated note\nMore deductions');
    await expect.poll(() => page.evaluate(mode => JSON.parse(localStorage.getItem(mode === 'standard' ? 'standard-botc-game' : 'whale-bucket-game')!).gameNotes, mode)).toBe('Updated note\nMore deductions');
    await notes.getByRole('button', { name: 'Notes' }).click();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(notes.locator('textarea')).toHaveCount(0);
    await notes.getByRole('button', { name: 'Notes' }).click();
    await expect(notes.locator('textarea')).toHaveValue('Updated note\nMore deductions');
    expect(await notes.locator('textarea').evaluate(element => element.scrollHeight <= element.clientHeight + 2)).toBe(true);
  });
}
