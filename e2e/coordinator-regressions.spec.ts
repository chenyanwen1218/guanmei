import { expect, test } from '@playwright/test'
import { sampleRecord } from './fixtures'

const validDraft = {
  question: '原始草稿问题', category: '日常', method: 'time', datetime: '2025-01-16T16:00',
  upperNumber: '', lowerNumber: '', objectNumber: '',
  options: { dayBoundary: 'zi', leapMonth: 'same', monthBasis: 'lunar', solarTime: 'beijing', longitude: 120 },
}

test('切换类别不会瞬间覆盖问题、方式和时间，整份草稿随后保存', async ({ page }) => {
  await page.addInitScript((draft) => localStorage.setItem('guanmei.draft.v1', JSON.stringify(draft)), validDraft)
  await page.goto('/')
  await expect(page.getByLabel('你的问题')).toHaveValue('原始草稿问题')
  await page.getByRole('button', { name: '学业', exact: true }).click()
  const immediate = await page.evaluate(() => JSON.parse(localStorage.getItem('guanmei.draft.v1') || '{}'))
  expect(immediate.question).toBe('原始草稿问题')
  expect(immediate.method).toBe('time')
  expect(immediate.datetime).toBe('2025-01-16T16:00')
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('guanmei.draft.v1') || '{}').category)).toBe('学业')
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('guanmei.draft.v1') || '{}'))
  expect(saved.question).toBe('原始草稿问题')
  expect(saved.options.dayBoundary).toBe('zi')
})

test('损坏草稿不会自动覆盖，备份与明确确认后才替换', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('guanmei.draft.v1', '{broken-draft'))
  await page.goto('/')
  await expect(page.locator('.storage-warning')).toContainText('原始草稿无法读取')
  await page.getByLabel('你的问题').fill('新的草稿问题')
  await page.waitForTimeout(500)
  expect(await page.evaluate(() => localStorage.getItem('guanmei.draft.v1'))).toBe('{broken-draft')
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: '备份原草稿', exact: true }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toContain('原始草稿备份')
  await page.getByRole('button', { name: '确认后重置草稿', exact: true }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button', { name: '取消', exact: true }).click()
  expect(await page.evaluate(() => localStorage.getItem('guanmei.draft.v1'))).toBe('{broken-draft')
  await page.getByRole('button', { name: '确认后重置草稿', exact: true }).click()
  await page.getByRole('button', { name: '确认替换草稿', exact: true }).click()
  await expect(page.locator('.storage-warning')).toHaveCount(0)
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('guanmei.draft.v1') || '{}').question)).toBe('新的草稿问题')
})

test('长历史列表分批渲染但不截断实际记录', async ({ page }) => {
  const records = Array.from({ length: 25 }, (_, index) => sampleRecord(`paged-${index}`, `历史问题 ${index + 1}`))
  await page.addInitScript((value) => localStorage.setItem('guanmei.records.v1', JSON.stringify(value)), records)
  await page.goto('/#/history')
  await expect(page.locator('.history-row')).toHaveCount(20)
  await expect(page.locator('.history-count-row [role="status"]')).toContainText('共 25 条')
  await page.getByRole('button', { name: '再显示 20 条' }).click()
  await expect(page.locator('.history-row')).toHaveCount(25)
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('guanmei.records.v1') || '[]').length)).toBe(25)
})

test('长结果底部切换页面会回到标题并正确聚焦', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await page.goto('/#/cast')
  await page.getByLabel('你的问题').fill('我想看看我外甥女的中考成绩')
  await page.getByRole('button', { name: '起一卦', exact: true }).click()
  await expect(page.locator('#result-title')).toBeVisible()
  await page.getByRole('link', { name: /我的卦记/ }).click()
  await expect(page.locator('#history-title')).toBeFocused()
  await expect(page.locator('#history-title')).toBeInViewport()
  expect(await page.evaluate(() => scrollY)).toBe(0)
  await page.getByRole('link', { name: '古法说明', exact: true }).click()
  await expect(page.locator('#guide-title')).toBeFocused()
  await expect(page.locator('#guide-title')).toBeInViewport()
  await page.getByRole('link', { name: '日常起卦', exact: true }).click()
  await expect(page.locator('#cast-page-title')).toBeFocused()
  await expect(page.locator('#cast-page-title')).toBeInViewport()
})

test('超长问题首次提交显示并聚焦错误，修正后一次点击即起卦', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')
  await page.getByLabel('你的问题').fill('问'.repeat(201))
  await page.getByRole('button', { name: '起一卦', exact: true }).click()
  await expect(page.locator('#question')).toBeFocused()
  await expect(page.locator('#question-error')).toBeVisible()
  await page.getByLabel('你的问题').fill('这次选择我需要注意什么？')
  await page.getByRole('button', { name: '起一卦', exact: true }).click()
  await expect(page.locator('#result-title')).toBeVisible()
  await expect(page.locator('#result-panel')).toBeFocused()
})

test('未读取另一页新草稿时不能静默覆盖其版本', async ({ page, context }) => {
  await page.goto('/')
  await page.getByLabel('你的问题').fill('草稿基线A')
  await expect(page.locator('.draft-status')).toHaveText('草稿已保存在此设备')
  const other = await context.newPage()
  await other.goto('/')
  await expect(other.getByLabel('你的问题')).toHaveValue('草稿基线A')
  await other.getByLabel('你的问题').fill('草稿跨页版本B')
  await expect(other.locator('.draft-status')).toHaveText('草稿已保存在此设备')
  await page.getByLabel('你的问题').fill('草稿跨页版本A')
  await expect(page.locator('.storage-warning')).toContainText(/另一个页面|其他页面/)
  await expect(page.locator('.draft-status')).toHaveText('草稿仅留在当前页面')
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('guanmei.draft.v1') || '{}').question)).toBe('草稿跨页版本B')
  await other.close()
})

test('另一页合法后写草稿时旧页撤销已保存声明', async ({ page, context }) => {
  await page.goto('/')
  await page.getByLabel('你的问题').fill('草稿已保存版本B')
  await expect(page.locator('.draft-status')).toHaveText('草稿已保存在此设备')
  const other = await context.newPage()
  await other.goto('/')
  await expect(other.getByLabel('你的问题')).toHaveValue('草稿已保存版本B')
  await other.getByLabel('你的问题').fill('草稿合法后写版本A')
  await expect(other.locator('.draft-status')).toHaveText('草稿已保存在此设备')
  await expect(page.locator('.draft-status')).toHaveText('草稿仅留在当前页面')
  await expect(page.locator('.storage-warning')).toContainText(/另一个页面|其他页面/)
  await other.close()
})

test('从历史打开旧记录时结果标题实际进入视口', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 })
  const records = [sampleRecord('visible-history-1', '旧记录打开后必须实际可见')]
  await page.addInitScript((value) => localStorage.setItem('guanmei.records.v1', JSON.stringify(value)), records)
  await page.goto('/#/history')
  await page.getByRole('button', { name: /^查看卦记：/ }).click()
  await expect(page.locator('#result-title')).toBeInViewport()
  await expect(page.locator('#result-panel')).toBeFocused()
  await page.getByRole('link', { name: /我的卦记/ }).click()
  await page.getByRole('button', { name: /^查看卦记：/ }).click()
  await expect(page.locator('#result-title')).toBeInViewport()
  await expect(page.locator('#result-panel')).toBeFocused()
})

test('导航到历史后旧通知被清除且标题可见', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 })
  await page.goto('/')
  await page.getByLabel('你的问题').fill('生成结果后旧提示不应留在历史页')
  await page.getByRole('button', { name: '起一卦', exact: true }).click()
  await expect(page.locator('.toast')).toBeVisible()
  await page.getByRole('link', { name: /我的卦记/ }).click()
  await expect(page.locator('.toast')).toHaveCount(0)
  await expect(page.locator('#history-title')).toBeInViewport()
  await expect(page.locator('#history-title')).toBeFocused()
})

test('解读标签在真实DOM与视觉顺序中都位于体用之前', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 })
  await page.goto('/')
  await page.getByLabel('你的问题').fill('这次选择我该先确认什么？')
  await page.getByRole('button', { name: '起一卦', exact: true }).click()
  await expect(page.locator('#result-title')).toBeVisible()
  await expect(page.locator('.tabs')).toBeVisible()
  const order = await page.evaluate(() => {
    const tabs = document.querySelector('.tabs')!
    const bodyUse = document.querySelector('.body-use-section')!
    return {
      dom: Boolean(tabs.compareDocumentPosition(bodyUse) & Node.DOCUMENT_POSITION_FOLLOWING),
      visual: tabs.getBoundingClientRect().top < bodyUse.getBoundingClientRect().top,
    }
  })
  expect(order).toEqual({ dom: true, visual: true })
})
