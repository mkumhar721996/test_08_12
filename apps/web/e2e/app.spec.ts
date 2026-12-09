import { test, expect } from '@playwright/test'

test('home page opens the employee list', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Employees' })).toBeVisible()
})
