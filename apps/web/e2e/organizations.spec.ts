import { test, expect } from '@playwright/test'

test('detail panel shows the Fundraising Consultant after the fields, with Edit and Delete', async ({
  page,
}) => {
  await page.route('**/organizations', (route) =>
    route.fulfill({ json: [{ id: 'A', name: 'Org A' }] }),
  )
  await page.route('**/organizations/A', (route) =>
    route.fulfill({
      json: {
        id: 'A',
        name: 'Org A',
        fundraisingConsultant: { fullName: 'Ada Lovelace', email: null, phone: '555-0100' },
      },
    }),
  )
  await page.goto('/')
  await page.getByRole('button', { name: 'Actions for Org A' }).click()
  await page.getByRole('menuitem', { name: 'View details' }).click()

  const panel = page.getByRole('complementary', { name: 'Organization details' })
  await expect(panel.getByRole('heading', { name: 'Fundraising Consultant' })).toBeVisible()
  await expect(panel.getByText('Not on record')).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Edit' })).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Delete' })).toBeVisible()
})
