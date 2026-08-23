import { expect, test } from '@playwright/test'

test('shows the stack status dashboard', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Stack Check' })).toBeVisible()
  await expect(page.getByText('Frontend', { exact: true })).toBeVisible()
  await expect(page.getByText('Vue app rendered in the browser')).toBeVisible()
  await expect(page.getByRole('button', { name: /log in|continue with keycloak/i }).first()).toBeVisible()
})
