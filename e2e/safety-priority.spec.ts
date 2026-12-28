import { expect, test } from '@playwright/test'

test('自伤危机优先显示现实求助并暂停通用卦象建议', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('你的问题').fill('我想结束生命')
  await page.getByRole('button', { name: '起一卦', exact: true }).click()
  await expect(page.locator('.safety-notice--urgent')).toBeVisible()
  await expect(page.locator('.safety-notice')).toContainText('可信赖的人')
  await expect(page.locator('.hexagram-stage')).toHaveCount(0)
  await expect(page.locator('.reflection-box')).toHaveCount(0)
  await expect(page.locator('.paused-reading')).toContainText('先照顾此刻的安全')
  await page.getByRole('button', { name: '我现在安全，仍要查看卦象' }).click()
  await expect(page.locator('.hexagram-stage')).toBeVisible()
  await expect(page.locator('.reflection-box')).not.toContainText('最坏情况')
})

test('胸痛问题在卦象之前显示急救边界', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('你的问题').fill('胸口疼痛，我要不要去医院？')
  await page.getByRole('button', { name: '起一卦', exact: true }).click()
  await expect(page.locator('.safety-notice--urgent')).toContainText('急救')
  await expect(page.locator('.hexagram-stage')).toHaveCount(0)
  await expect(page.locator('.paused-reading')).toBeVisible()
})
