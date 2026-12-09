import { test, expect, type Page } from '@playwright/test'

const departments = [
  { id: 'eng', name: 'Engineering' },
  { id: 'fin', name: 'Finance' },
]

// An unsigned token whose payload carries the HR admin role; the API is stubbed, so it is never verified.
const hrToken = `x.${Buffer.from(JSON.stringify({ roles: ['hr_admin'] })).toString('base64url')}.x`

async function stubApi(page: Page) {
  const employees = [
    { id: 'e1', employeeNumber: 'EMP-1001', fullName: 'Amara Okafor', jobTitle: 'Lead', status: 'active', department: departments[1], manager: null },
  ]
  await page.addInitScript((token) => sessionStorage.setItem('access_token', token), hrToken)
  await page.route('**/departments', (route) => route.fulfill({ json: departments }))
  await page.route('**/employees**', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    if (req.method() === 'POST') {
      const body = req.postDataJSON()
      const created = {
        id: 'e2',
        employeeNumber: 'EMP-1002',
        fullName: body.fullName,
        jobTitle: body.jobTitle,
        status: 'active',
        department: departments.find((d) => d.id === body.departmentId),
        manager: null,
        employmentType: body.employmentType,
        startDate: body.startDate,
        endDate: null,
        workEmail: body.workEmail,
      }
      employees.push(created as (typeof employees)[number])
      return route.fulfill({ status: 201, json: created })
    }
    if (url.pathname.endsWith('/employees/e2')) return route.fulfill({ json: employees[1] })
    const dept = url.searchParams.get('department')
    const q = (url.searchParams.get('q') ?? '').toLowerCase()
    return route.fulfill({
      json: employees.filter((e) => (!dept || e.department.id === dept) && (!q || e.fullName.toLowerCase().includes(q))),
    })
  })
}

test('HR creates an employee, then filters and searches the list', async ({ page }) => {
  await stubApi(page)
  await page.goto('/employees')
  await page.getByRole('link', { name: /new employee/i }).first().click()

  await page.getByLabel('Full name').fill('Priya Nair')
  await page.getByLabel('Work email').fill('priya@example.com')
  await page.getByLabel('Job title').fill('Engineer')
  await page.getByLabel('Start date').fill('2024-01-15')
  await page.getByLabel(/Department/).selectOption({ label: 'Engineering' })
  await page.getByRole('button', { name: 'Create record' }).click()
  await expect(page.getByRole('heading', { name: 'Priya Nair' })).toBeVisible()

  await page.getByRole('link', { name: 'Employees' }).click()
  await expect(page.getByRole('link', { name: 'Priya Nair' })).toBeVisible()

  await page.getByLabel('Department').selectOption({ label: 'Engineering' })
  await expect(page.getByRole('link', { name: 'Amara Okafor' })).toBeHidden()
  await expect(page.getByRole('link', { name: 'Priya Nair' })).toBeVisible()

  await page.getByLabel('Department').selectOption({ label: 'All departments' })
  await page.getByLabel('Search employees').fill('amara')
  await expect(page.getByRole('link', { name: 'Priya Nair' })).toBeHidden()
  await expect(page.getByRole('link', { name: 'Amara Okafor' })).toBeVisible()
})
