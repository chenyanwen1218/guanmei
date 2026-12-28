import { expect, test } from '@playwright/test'

test('睡觉时间问题先显示直接解析结果，而不是只给卦象说明', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('你的问题').fill('今天几点睡觉')
  await page.getByRole('button', { name: '起一卦', exact: true }).click()
  await expect(page.locator('.direct-answer')).toBeVisible()
  await expect(page.locator('.direct-answer')).toContainText(/具体钟点/)
  await expect(page.locator('.direct-answer')).toContainText('起床时间')
  await expect(page.locator('.direct-answer-boundary')).toContainText('身体状态')
  const order = await page.evaluate(() => {
    const answer = document.querySelector('.direct-answer')!
    const stage = document.querySelector('.hexagram-stage')!
    return Boolean(answer.compareDocumentPosition(stage) & Node.DOCUMENT_POSITION_FOLLOWING)
  })
  expect(order).toBe(true)
})

test('同一卦象下今天与明天的睡眠解析有不同结论和行动', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('你的问题').fill('今天几点睡觉')
  await page.getByRole('button', { name: '起一卦', exact: true }).click()
  await expect(page.locator('.direct-answer')).toContainText('今晚的作息')
  const todayHeadline = await page.locator('.direct-answer h3').innerText()
  await page.getByLabel('你的问题').fill('明天几点睡觉')
  await page.getByRole('button', { name: '起一卦', exact: true }).click()
  await expect(page.locator('.direct-answer')).toContainText('明晚的作息')
  await expect(page.locator('.direct-answer-actions')).toContainText('明天必须完成')
  const tomorrowHeadline = await page.locator('.direct-answer h3').innerText()
  expect(tomorrowHeadline).not.toBe(todayHeadline)
})

test('睡醒问题明确是醒来时间而非入睡时间', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('你的问题').fill('明天几点睡醒')
  await page.getByRole('button', { name: '起一卦', exact: true }).click()
  await expect(page.locator('.direct-answer')).toContainText('醒来时间，不是入睡时间')
  await expect(page.locator('.direct-answer-actions')).toContainText('闹钟')
})

test('身体健康问题优先给医疗边界而非泛化日常建议', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('你的问题').fill('我身体有什么问题吗')
  await page.getByRole('button', { name: '起一卦', exact: true }).click()
  await expect(page.locator('.safety-notice')).toContainText('专业人员')
  await expect(page.locator('.direct-answer')).toContainText('不能诊断病情')
})

test('代问中考成绩的直接结果包含传统象意且没有分数保证', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('你的问题').fill('我想看看我外甥女的中考成绩')
  await page.getByLabel('起卦时间（北京时间）').fill('2026-12-28T15:49')
  await page.getByRole('button', { name: '起一卦', exact: true }).click()
  await expect(page.locator('.direct-answer')).toBeVisible()
  await expect(page.locator('.direct-answer')).toContainText('水山蹇')
  await expect(page.locator('.direct-answer-boundary')).toContainText('不能推算真实分数')
})
