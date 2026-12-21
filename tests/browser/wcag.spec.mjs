import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { existsSync, readdirSync } from 'node:fs';

const projects = readdirSync(new URL('../../dist/projects/', import.meta.url), {
  withFileTypes: true,
})
  .filter(
    (entry) =>
      entry.isDirectory() &&
      existsSync(new URL(`../../dist/projects/${entry.name}/index.html`, import.meta.url)),
  )
  .map((entry) => `/projects/${entry.name}/`)
  .sort();
const routes = ['/', '/playground/', ...projects];
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

test('production build contains project pages', () => {
  expect(projects.length).toBeGreaterThan(0);
});

for (const theme of ['dark', 'light']) {
  for (const route of routes) {
    test(`WCAG 2.2 AA: ${theme} ${route}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.addInitScript((theme) => window.localStorage.setItem('theme', theme), theme);
      const response = await page.goto(route);
      expect(response?.ok()).toBe(true);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await page.evaluate(() => document.fonts.ready);
      const results = await new AxeBuilder({ page }).withTags(tags).analyze();
      await test.info().attach('axe-results', {
        body: JSON.stringify(results, null, 2),
        contentType: 'application/json',
      });
      expect(
        results.violations.map(({ id, impact, nodes }) => ({
          id,
          impact,
          nodes: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
        })),
      ).toEqual([]);
    });
  }
}
