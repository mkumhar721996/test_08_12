import { test, expect } from '@playwright/test'

test('home page shows the organizations heading', async ({ page }) => {
  await page.route('**/organizations', (route) => route.fulfill({ json: [] }))
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Organizations' })).toBeVisible()
})
