import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await expect
    .poll(async () => (await (await page.request.get('/api/v1/matriculas')).json()).length, {
      timeout: 20000,
    })
    .toBeGreaterThanOrEqual(84)
  await page.goto('/')
})

test('painel, busca por RA, gráfico e atividades', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Visão geral' })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: 'test-results/painel.png', fullPage: true })
  await page.getByLabel('Período do gráfico').selectOption('3')
  await expect(page.locator('.point')).toHaveCount(3)
  await page.getByRole('button', { name: /Busca rápida/ }).click()
  await page.getByPlaceholder('Nome, RA, curso ou turma').fill('RM10421')
  await page.getByRole('button', { name: /Camila Torres/ }).click()
  await expect(page.getByLabel('Nome completo')).toHaveValue('Camila Torres')
  await page.keyboard.press('Escape')
  await page.getByRole('link', { name: 'Atividades' }).click()
  await expect(page.getByText('Entregue').first()).toBeVisible({ timeout: 15000 })
})

test('CRUD de aluno com proteção de duplicidade', async ({ page }) => {
  await page.getByRole('navigation').getByText('Alunos').click()
  const save = page.getByRole('button', { name: 'Salvar' })
  await page.getByRole('button', { name: 'Novo aluno' }).click()
  await page.getByLabel('Nome completo').fill('Tereza Teste')
  await page.getByLabel('E-mail').fill('tereza@example.org')
  await page.getByLabel('Registro acadêmico').fill('RM10421')
  await save.click()
  await expect(page.getByRole('alert')).toContainText('RA já está')
  await page.getByLabel('Registro acadêmico').fill('RM90000')
  await save.click()
  await page.getByRole('button', { name: 'Editar Tereza Teste' }).click()
  await page.getByLabel('Nome completo').fill('Tereza Editada')
  await save.click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.reload()
  await page.getByPlaceholder('Buscar alunos').fill('Tereza')
  await page.getByRole('button', { name: 'Excluir Tereza Editada' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Excluir', exact: true }).click()
  await expect(page.getByText('Nenhum resultado para este filtro.')).toBeVisible()
})

test('celular permite navegar e matricular', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: 'test-results/celular.png', fullPage: true })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  await page.getByRole('button', { name: 'Nova matrícula' }).click()
  await page
    .getByRole('combobox', { name: 'Aluno', exact: true })
    .selectOption({ label: 'Camila Torres · RM10421' })
  await page
    .getByRole('combobox', { name: 'Turma', exact: true })
    .selectOption({ label: 'DS-01 · Data Science · Noite' })
  await page.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.locator('.stat strong').last()).toHaveText('85')
  await page.getByRole('button', { name: 'Abrir menu' }).click()
  await page.getByRole('navigation').getByText('Matrículas').click()
  await expect(page.getByRole('row').nth(1)).toContainText('Camila Torres')
})

test('Swagger apresenta operações das quatro APIs', async ({ page }) => {
  await page.goto('/docs/')
  await expect(page.getByText('Pátio • Gestão acadêmica')).toBeVisible()
  await expect(page.locator('.opblock-tag')).toHaveCount(5)
})
