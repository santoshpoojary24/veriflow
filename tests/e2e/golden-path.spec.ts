import { test, expect } from '@playwright/test';

test.describe('VeriFlow Golden Path', () => {
  test('renders landing page and navigates to signup', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.getByRole('link', { name: /create free workspace/i }).click();
    await expect(page).toHaveURL(/\/signup$/);
    await expect(page.getByLabel(/full name/i)).toBeVisible();
  });

  test('redirects unauthenticated visitors away from /dashboard', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);
  });
});
