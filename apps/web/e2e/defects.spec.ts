import { test, expect } from '@playwright/test'

// Needs the HR Payroll API running against a migrated test database (API_URL, default http://127.0.0.1:3000).
test('create a defect then reload and find it', async ({ page }) => {
  await page.goto('/defects/new')
  await page.getByLabel(/^Title/).fill('Payslip PDF wrong total')
  await page.getByLabel(/^Description/).fill('Steps...')
  await page.getByLabel(/^Project \/ component/).selectOption({ index: 1 })
  await page.getByLabel('Severity').selectOption('Major')
  await page.getByLabel('Priority').selectOption('High')
  await page.getByRole('button', { name: 'Create defect' }).click()
  await expect(page).toHaveURL(/\/defects\/[0-9a-f-]{36}$/)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Payslip PDF wrong total' })).toBeVisible()
  await expect(page.getByText('Major')).toBeVisible()
  await expect(page.getByText('High')).toBeVisible()
})

test('empty submit shows the summary', async ({ page }) => {
  await page.goto('/defects/new')
  await page.getByRole('button', { name: 'Create defect' }).click()
  await expect(page.getByRole('alert')).toContainText('3 required fields are empty')
})
