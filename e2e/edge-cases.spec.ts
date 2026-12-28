import { expect, test as base } from '@playwright/test'
import type { Page } from '@playwright/test'
import { exportRecords, DRAFT_KEY, HISTORY_KEY, SETTINGS_KEY } from '../src/lib/storage'
import type { CastRecord, Category } from '../src/lib/types'

// 每个测试使用 Playwright 新浏览器上下文。故障注入也只作用于该上下文，
// 不连接用户的 Chrome 配置、不清空既有站点数据，也不启动或替换用户的 5173 服务。
const test = base.extend<{ pageErrors: string[] }>({
  pageErrors: async ({ page }, use) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await use(errors)
  },
})

test.afterEach(async ({ pageErrors }) => {
  expect(pageErrors, '边界路径不应出现未捕获的页面异常').toEqual([])
})

test.use({
  // 生产验收可传 GUA_TEST_URL；未传时保留配置中的 baseURL，
  // 包括 GUA_TEST_PORT 指定的独立服务，绝不把协调者拉回默认 5173。
  baseURL: process.env.GUA_TEST_URL || process.env.GUANMEI_EDGE_BASE_URL || undefined,
  channel: 'chrome',
  actionTimeout: 10_000,
  headless: true,
  viewport: { width: 1280, height: 900 },
  trace: 'retain-on-failure',
  screenshot: 'only-on-failure',
})

async function seedHistory(page: Page, value: string) {
  await page.addInitScript(({ key, raw }) => {
    localStorage.setItem(key, raw)
  }, { key: HISTORY_KEY, raw: value })
}

async function storedRecords(page: Page): Promise<CastRecord[]> {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '[]'), HISTORY_KEY)
}

async function latestRecord(page: Page): Promise<CastRecord> {
  await expect(page.locator('#result-title')).toBeVisible()
  const records = await storedRecords(page)
  expect(records.length, '本地应有刚生成的有效卦记').toBeGreaterThan(0)
  return records[0]
}

async function waitForDraft(page: Page, question: string) {
  await expect.poll(async () => page.evaluate((key) => {
    try { return JSON.parse(localStorage.getItem(key) || 'null')?.question } catch { return null }
  }, DRAFT_KEY)).toBe(question)
}

async function cast(page: Page) {
  const question = await page.getByLabel('你的问题').inputValue()
  const toast = page.locator('.toast')
  if (await toast.isVisible()) await toast.getByRole('button', { name: '关闭提示', exact: true }).click()
  await page.getByRole('button', { name: '起一卦', exact: true }).click()
  // 第二次起卦时旧结果标题也可能已可见。必须等待本次生成的反馈，
  // 不能在 180ms 本地排盘完成前，读取上一份记录冒充本次结果。
  await expect(toast).toContainText('卦象已生成')
  await expect(page.locator('#result-title')).toHaveText(question.trim() || '此刻，有什么值得我留意？')
  await expect(page.locator('.cast-submit')).toBeEnabled()
}

async function openRules(page: Page) {
  const details = page.locator('.rules-details')
  if (!await details.evaluate((element) => (element as HTMLDetailsElement).open)) {
    await details.locator('summary').click()
  }
}

async function useTrueSolar(page: Page, longitude: number) {
  await openRules(page)
  await page.getByLabel('时间换算', { exact: true }).selectOption('trueSolar')
  await page.getByLabel(/当地经度/).fill(String(longitude))
}

async function expectArithmetic(page: Page, upper: number, lower: number, moving: number) {
  // 预期由已知的农历日期、先天八卦数及公开的起卦约定独立给出，
  // 不调用 getCastCalendar、computeCast 或被测组件的内部验算作为预期值。
  await page.getByRole('tab', { name: '演算过程' }).click()
  const rows = page.locator('.arithmetic-row')
  for (const [index, total, divisor] of [[0, upper, 8], [1, lower, 8], [2, moving, 6]]) {
    await expect(rows.nth(index)).toContainText(`${total} ÷ ${divisor} = ${Math.floor(total / divisor)} 余 ${total % divisor}`)
  }
  await expect(page.locator('.yao-moving')).toHaveCount(1)
  await expect(page.locator('.moving-row')).toHaveCount(1)
}

async function setRawHistory(page: Page, raw: string) {
  await page.evaluate(({ key, value }) => localStorage.setItem(key, value), { key: HISTORY_KEY, value: raw })
  // 哈希导航不会再次执行 initScript 或重建 App 的初始状态；显式 reload，
  // 让刚准备的测试历史确实进入页面，而不是把旧的内存卦记拿来断言。
  await page.reload()
}

async function browserRecord(page: Page, options: {
  id: string; question: string; category?: Category; bookmarked?: boolean; note?: string
  reflection?: CastRecord['reflection']; datetime?: string; createdAt?: string
}): Promise<CastRecord> {
  // 用实际浏览器生成本版本可识别的输入与解读，再只设置独立测试的编号、时间、笔记。
  // 不从另一时点的 Node 计算实现复制 fixture，避免并行改版后把版本不兼容误作界面 bug。
  await page.goto('/')
  await page.getByLabel('你的问题').fill(options.question)
  await page.getByRole('button', { name: options.category || '日常', exact: true }).click()
  await page.locator('#cast-time').fill(options.datetime || '2025-01-16T16:00')
  await openRules(page)
  await page.getByLabel('日界约定').selectOption('midnight')
  await cast(page)
  const record = (await storedRecords(page))[0]
  return {
    ...record,
    id: options.id,
    createdAt: options.createdAt || (options.id.endsWith('2') ? '2025-01-16T09:00:00.000Z' : '2025-01-16T08:00:00.000Z'),
    bookmarked: Boolean(options.bookmarked),
    ...(options.note !== undefined ? { note: options.note } : {}),
    ...(options.reflection !== undefined ? { reflection: options.reflection } : {}),
  }
}

async function seedBrowserHistory(page: Page, clean = false) {
  const first = await browserRecord(page, { id: 'history-1', question: '换工作前，我该确认什么？', category: '工作', bookmarked: true })
  const second = await browserRecord(page, { id: 'history-2', question: '最近的关系，需要怎样沟通？', category: '关系' })
  const records: CastRecord[] = clean
    ? [{ ...first, bookmarked: false }, { ...second, bookmarked: false }]
    : [{ ...first, note: '先核实岗位和团队情况。', reflection: '有帮助' }, second]
  const rawHistory = JSON.stringify(records)
  await setRawHistory(page, rawHistory)
  return { records, rawHistory }
}

async function downloadExport(page: Page): Promise<{ records: CastRecord[] }> {
  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出卦记', exact: true }).click()
  const download = await pending
  const stream = await download.createReadStream()
  expect(stream, '导出应产生可读取的 JSON，而不只是成功提示').not.toBeNull()
  const chunks: Buffer[] = []
  for await (const chunk of stream!) chunks.push(Buffer.from(chunk))
  const exported = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  await download.delete()
  return exported
}

// 2024 年春节为公历 2 月 10 日。甲辰年=辰5，正月1，初一1，子时1。
// 先天数：艮7、坤8；艮上坤下为山地剥，二爻变后为山水蒙。
const NEW_YEAR_RULES = {
  dayBoundary: 'midnight', leapMonth: 'same', monthBasis: 'lunar', solarTime: 'trueSolar', longitude: 135,
}

test('真太阳时在自然日模式下先跨午夜，正确进入农历正月初一', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('你的问题').fill('真太阳时校正后应该进入哪一天？')
  await page.locator('#cast-time').fill('2024-02-09T23:30')
  await openRules(page)
  await page.getByLabel('日界约定').selectOption('midnight')
  await useTrueSolar(page, 135)
  await expect(page.locator('.calendar-preview')).toContainText('甲辰年 · 农历正月初一')
  await expect(page.locator('.calendar-preview')).toContainText('辰年 5 · 月 1 · 日 1 · 子时 1')
  await cast(page)

  const record = await latestRecord(page)
  expect(record.input.datetime).toBe('2024-02-09T23:30')
  expect(record.input.options).toEqual(NEW_YEAR_RULES)
  expect(record.calendar.effectiveTime).toMatch(/^2024-02-10T00:15:/)
  expect(record.calendar.dateAssigned).toMatch(/^2024-02-10T00:/)
  expect(record.calendar.solarCorrectionMinutes).toBeGreaterThan(40)
  expect(record.calendar.solarCorrectionMinutes).toBeLessThan(55)
  expect(record.calendar).toMatchObject({ yearBranch: '辰', yearNumber: 5, monthNumber: 1, dayNumber: 1, timeNumber: 1 })
  expect(record.calendar.warnings.join('')).toContain('近似真太阳时')
  expect(record.hexagram.fullName).toBe('山地剥')
  expect(record.changed.fullName).toBe('山水蒙')
  expect(record.changingLines).toEqual([2])
  expect(record.body?.name).toBe('艮')
  expect(record.use?.name).toBe('坤')
  await expect(page.locator('.original-part h3')).toHaveText('山地剥')
  await expect(page.locator('.secondary-part').last().locator('h3')).toHaveText('山水蒙')
  await expectArithmetic(page, 7, 8, 8)
  await expect(page.locator('.process-calendar')).toContainText('换算时间：2024.02.10 00:15')
})

test('真太阳时校正后跨23点子时，不再使用原来的日数', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('你的问题').fill('先校正真太阳时，再判断是否过子时。')
  await page.locator('#cast-time').fill('2024-02-09T22:58')
  await cast(page)
  // 未校正：卯4、十二月30、亥12；46余6坎，58余2兑，动爻58余4。
  const civilRecord = await latestRecord(page)
  expect(civilRecord.calendar).toMatchObject({ yearNumber: 4, monthNumber: 12, dayNumber: 30, timeNumber: 12 })
  expect(civilRecord.calendar.dateAssigned.slice(0, 10)).toBe('2024-02-09')
  expect(civilRecord.hexagram.fullName).toBe('水泽节')
  expect(civilRecord.changed.fullName).toBe('兑为泽')
  expect(civilRecord.changingLines).toEqual([4])

  await useTrueSolar(page, 126)
  await expect(page.locator('.calendar-preview')).toContainText('甲辰年 · 农历正月初一')
  await cast(page)
  const corrected = await latestRecord(page)
  expect(corrected.input.datetime).toBe('2024-02-09T22:58')
  expect(corrected.calendar.effectiveTime).toMatch(/^2024-02-09T23:0/)
  expect(corrected.calendar.dateAssigned.slice(0, 10)).toBe('2024-02-10')
  expect(corrected.calendar.solarCorrectionMinutes).toBeGreaterThan(5)
  expect(corrected.calendar.solarCorrectionMinutes).toBeLessThan(15)
  expect(corrected.calendar).toMatchObject({ yearNumber: 5, monthNumber: 1, dayNumber: 1, timeNumber: 1 })
  expect(corrected.hexagram.fullName).toBe('山地剥')
  expect(corrected.changed.fullName).toBe('山水蒙')
  expect(corrected.changingLines).toEqual([2])
  await expectArithmetic(page, 7, 8, 8)
})

test('23点子时与00点自然日在跨年时使用不同的农历取数', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('你的问题').fill('同一个除夕子时，两种日界如何计算？')
  await page.locator('#cast-time').fill('2024-02-09T23:30')
  await cast(page)
  const zi = await latestRecord(page)
  expect(zi.calendar).toMatchObject({ yearBranch: '辰', yearNumber: 5, monthNumber: 1, dayNumber: 1, timeNumber: 1 })
  expect(zi.hexagram.fullName).toBe('山地剥')
  expect(zi.changingLines).toEqual([2])
  await expect(page.locator('.reading-notices')).toContainText('23:00 起按次日农历日数计算')

  await openRules(page)
  await page.getByLabel('日界约定').selectOption('midnight')
  await cast(page)
  const natural = await latestRecord(page)
  // 卯4+12+30=46→坎6；加子时1为47→艮7、五爻动；变地山谦。
  expect(natural.calendar).toMatchObject({ yearBranch: '卯', yearNumber: 4, monthNumber: 12, dayNumber: 30, timeNumber: 1 })
  expect(natural.calendar.dateAssigned.slice(0, 10)).toBe('2024-02-09')
  expect(natural.hexagram.fullName).toBe('水山蹇')
  expect(natural.changed.fullName).toBe('地山谦')
  expect(natural.changingLines).toEqual([5])
  expect(natural.body?.name).toBe('艮')
  expect(natural.use?.name).toBe('坎')
  await expectArithmetic(page, 46, 47, 47)
})

test('闰月同月与加一改变真实算式，普通月份不受加一选项影响', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('你的问题').fill('闰二月应该怎样取月数？')
  // 2023-03-22 为癸卯年闰二月初一，巳时6；卯4、二月1日。
  await page.locator('#cast-time').fill('2023-03-22T10:00')
  await expect(page.locator('.calendar-preview')).toContainText('癸卯年 · 农历闰二月初一')
  await cast(page)
  const same = await latestRecord(page)
  expect(same.calendar).toMatchObject({ isLeapMonth: true, yearNumber: 4, monthNumber: 2, dayNumber: 1, timeNumber: 6 })
  expect(same.hexagram.fullName).toBe('山风蛊')
  // 巽下卦[0,1,1]初爻变为乾[1,1,1]，艮上不变，因此变山天大畜。
  expect(same.changed.fullName).toBe('山天大畜')
  expect(same.changingLines).toEqual([1])
  expect(same.calendar.warnings.join('')).toContain('按同月数计算')

  await openRules(page)
  await page.getByLabel('闰月计数').selectOption('next')
  await expect(page.locator('.calendar-preview')).toContainText('卯年 4 · 月 3 · 日 1 · 巳时 6')
  await cast(page)
  const next = await latestRecord(page)
  // 月数由2改为3，上卦总数7→8；下卦13→14；动爻由1变为2。
  expect(next.calendar).toMatchObject({ isLeapMonth: true, yearNumber: 4, monthNumber: 3, dayNumber: 1, timeNumber: 6, monthBranch: '辰' })
  expect(next.calendar.monthElement).toBe('土')
  expect(next.hexagram.fullName).toBe('地水师')
  expect(next.changed.fullName).toBe('坤为地')
  expect(next.changingLines).toEqual([2])
  expect(next.calendar.warnings.join('')).toContain('自定义')
  await expectArithmetic(page, 8, 14, 14)

  await page.locator('#cast-time').fill('2024-03-09T10:00')
  await cast(page)
  const ordinaryMonth = await latestRecord(page)
  expect(ordinaryMonth.calendar).toMatchObject({ isLeapMonth: false, monthNumber: 1, dayNumber: 29, timeNumber: 6 })
  expect(ordinaryMonth.input.options.leapMonth).toBe('next')
  expect(ordinaryMonth.calendar.warnings.join('')).not.toContain('当前为农历闰月')
  await page.getByRole('button', { name: '恢复默认规则' }).click()
  await expect(page.getByLabel('闰月计数')).toHaveValue('same')
  await expect(page.getByLabel('日界约定')).toHaveValue('zi')
})

test('非法时间提交后应聚焦错误字段，而不是丢失焦点', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('你的问题').fill('错误提示应帮助我回到要修正的字段。')
  await page.locator('#cast-time').fill('')
  await page.getByRole('button', { name: '起一卦', exact: true }).click()
  await expect(page.locator('#cast-time-error')).toContainText('请填写完整的起卦日期与时间')
  await expect(page.locator('#cast-time')).toBeFocused()
  expect(await page.evaluate(() => document.activeElement?.id)).toBe('cast-time')
  await useTrueSolar(page, 116.4)
  // 先修复上一半用例的空时间；时间也非法时优先定位时间字段才是正确行为。
  await page.locator('#cast-time').fill('2025-01-16T16:00')
  await page.getByLabel(/当地经度/).fill('')
  await page.getByRole('button', { name: '起一卦', exact: true }).click()
  await expect(page.locator('#longitude-error')).toContainText('-180 至 180')
  await expect(page.locator('#longitude')).toBeFocused()
  expect(await page.evaluate(() => document.activeElement?.id)).toBe('longitude')
})

test('修正经度错误后第一次点击应起卦，错误消失不能移走按钮', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('你的问题').fill('修正经度后，一次点击应能起卦。')
  await page.locator('#cast-time').fill('2025-01-16T16:00')
  await useTrueSolar(page, 116.4)
  await page.getByLabel(/当地经度/).fill('')
  await page.getByRole('button', { name: '起一卦', exact: true }).click()
  await expect(page.locator('#longitude-error')).toContainText('-180 至 180')
  await page.getByLabel(/当地经度/).fill('116.4')
  await cast(page)
  const record = await latestRecord(page)
  expect(record.input.options).toMatchObject({ solarTime: 'trueSolar', longitude: 116.4 })
  expect(record.calendar.effectiveTime.slice(0, 10)).toBe('2025-01-16')
  await expect(page.locator('#longitude-error')).toHaveCount(0)
})

test('不存在的日期、空时间与越界经度阻止生成，修正后可用闰年日期起卦', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('你的问题').fill('错误输入不能留下虚假的卦记。')
  const time = page.locator('#cast-time')
  // Chrome 的 datetime-local 编辑会把不存在的日期、24:00规范化为空值；
  // 此处明确检查真实浏览器行为，不把“缺时间”提示冒充应用已收到了非法公历日期。
  const invalidTimes = [
    { typed: '', value: '', message: '请填写完整的起卦日期与时间' },
    { typed: '2025-02-29T12:00', value: '', message: '请填写完整的起卦日期与时间' },
    { typed: '2025-01-16T24:00', value: '', message: '请填写完整的起卦日期与时间' },
    { typed: '1900-12-31T23:59', value: '1900-12-31T23:59', message: '本版历法核对范围为 1901 至 2099 年' },
    { typed: '2100-01-01T00:00', value: '2100-01-01T00:00', message: '本版历法核对范围为 1901 至 2099 年' },
  ]
  for (const invalid of invalidTimes) {
    await time.fill(invalid.typed)
    await page.getByRole('button', { name: '起一卦', exact: true }).click()
    await expect(time).toHaveValue(invalid.value)
    await expect(page.locator('#cast-time-error')).toContainText(invalid.message)
    await expect(time).toHaveAttribute('aria-invalid', 'true')
    await expect(page.locator('#result-title')).toHaveCount(0)
    expect(await storedRecords(page)).toEqual([])
  }

  // 防御性输入路径：历史/损坏草稿可能含 datetime-local 编辑无法保留的非法日期。
  // 恢复该真实草稿后再提交，检查应用自身确实拒绝它，不能只靠浏览器把输入规范化为空。
  const invalidDateDraft = {
    question: '草稿中的非法日期也应被明确拒绝。', category: '日常', method: 'time', datetime: '2025-02-29T12:00',
    upperNumber: '', lowerNumber: '', objectNumber: '',
    options: { dayBoundary: 'zi', leapMonth: 'same', monthBasis: 'lunar', solarTime: 'beijing', longitude: 120 },
  }
  await page.evaluate(({ key, draft }) => localStorage.setItem(key, JSON.stringify(draft)), { key: DRAFT_KEY, draft: invalidDateDraft })
  await page.reload()
  await expect(page.getByLabel('你的问题')).toHaveValue(invalidDateDraft.question)
  await expect(time).toHaveValue('')
  await page.getByRole('button', { name: '起一卦', exact: true }).click()
  await expect(page.locator('#cast-time-error')).toContainText('这个日期或时间不存在')
  await expect(time).toHaveAttribute('aria-invalid', 'true')
  await expect(page.locator('#result-title')).toHaveCount(0)
  expect(await storedRecords(page)).toEqual([])

  await time.fill('2024-02-29T12:00')
  await useTrueSolar(page, 116.4)
  for (const value of ['', '181', '-181']) {
    await page.getByLabel(/当地经度/).fill(value)
    await page.getByRole('button', { name: '起一卦', exact: true }).click()
    await expect(page.locator('#longitude-error')).toContainText('-180 至 180')
    await expect(page.locator('.calendar-preview')).toHaveCount(0)
    await expect(page.locator('#result-title')).toHaveCount(0)
    expect(await storedRecords(page)).toEqual([])
  }

  await page.getByLabel(/当地经度/).fill('116.4')
  await cast(page)
  const recovered = await latestRecord(page)
  expect(recovered.input.datetime).toBe('2024-02-29T12:00')
  expect(recovered.input.options.longitude).toBe(116.4)
  expect(recovered.calendar.effectiveTime.slice(0, 10)).toBe('2024-02-29')
  expect(recovered.calendar).toMatchObject({ yearBranch: '辰', monthNumber: 1, dayNumber: 20, timeNumber: 7 })
})

test('真太阳时把输入推到历法范围外时，不生成越界记录', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('你的问题').fill('经度校正不能绕过本版历法范围。')
  await useTrueSolar(page, -180)
  for (const [datetime, longitude] of [['1901-01-01T00:00', '-180'], ['2099-12-31T23:59', '180']] as const) {
    await page.locator('#cast-time').fill(datetime)
    await page.getByLabel(/当地经度/).fill(longitude)
    await page.getByRole('button', { name: '起一卦', exact: true }).click()
    await expect(page.locator('#cast-time-error')).toContainText('换算后的日期超出 1901 至 2099 年')
    await expect(page.locator('#cast-time')).toBeFocused()
    await expect(page.locator('#result-title')).toHaveCount(0)
    expect(await storedRecords(page)).toEqual([])
  }
})

test('刷新恢复完整报数草稿与历法选项，不伪造卦记', async ({ page }) => {
  await page.goto('/')
  const question = '恢复我的两数草稿，但不自动生成历史卦记。'
  await page.getByLabel('你的问题').fill(question)
  await page.getByRole('button', { name: '关系', exact: true }).click()
  await page.getByRole('button', { name: '两数起卦', exact: true }).click()
  await page.getByLabel('第一个数').fill('8')
  await page.getByLabel('第二个数').fill('16')
  await page.locator('#cast-time').fill('2023-03-22T10:00')
  await openRules(page)
  await page.getByLabel('日界约定').selectOption('midnight')
  await page.getByLabel('闰月计数').selectOption('next')
  await useTrueSolar(page, 116.4)
  await waitForDraft(page, question)
  await expect(page.locator('.draft-status')).toHaveText('草稿已保存在此设备')
  expect(await storedRecords(page)).toEqual([])
  expect(await page.evaluate((key) => localStorage.getItem(key), SETTINGS_KEY)).toBeNull()

  await page.reload()
  await expect(page.getByLabel('你的问题')).toHaveValue(question)
  await expect(page.getByRole('button', { name: '关系', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: '两数起卦', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByLabel('第一个数')).toHaveValue('8')
  await expect(page.getByLabel('第二个数')).toHaveValue('16')
  await expect(page.locator('#cast-time')).toHaveValue('2023-03-22T10:00')
  await expect(page.getByLabel('日界约定')).toHaveValue('midnight')
  await expect(page.getByLabel('闰月计数')).toHaveValue('next')
  await expect(page.getByLabel('时间换算', { exact: true })).toHaveValue('trueSolar')
  await expect(page.getByLabel(/当地经度/)).toHaveValue('116.4')
  await expect(page.locator('.calendar-preview')).toContainText('卯年 4 · 月 3 · 日 1 · 巳时 6')
  await expect(page.locator('#result-title')).toHaveCount(0)
  expect(await storedRecords(page)).toEqual([])
})

test('刚改动的问题刷新后应恢复最新草稿，而不是恢复旧文本', async ({ page }) => {
  await page.goto('/')
  const first = '已经保存的第一版问题'
  const latest = '刚刚修改的问题，立即刷新也不能丢失'
  await page.getByLabel('你的问题').fill(first)
  await waitForDraft(page, first)
  await expect(page.locator('.draft-status')).toHaveText('草稿已保存在此设备')
  await page.getByLabel('你的问题').fill(latest)
  await page.reload()
  await expect(page.getByLabel('你的问题'), '本地自动保存的草稿在立即刷新后必须保留最新问题，不能退回旧文本').toHaveValue(latest)
  await waitForDraft(page, latest)
})

test('损坏草稿原样保护、可备份，确认后重置不影响有效历史与独立规则', async ({ page }) => {
  const { records, rawHistory } = await seedBrowserHistory(page)
  const rulesSentinel = '{"untouched":true}'
  await seedHistory(page, rawHistory)
  await page.addInitScript(({ draftKey, settingsKey, rules }) => {
    localStorage.setItem(draftKey, '{broken-draft')
    localStorage.setItem(settingsKey, rules)
  }, { draftKey: DRAFT_KEY, settingsKey: SETTINGS_KEY, rules: rulesSentinel })
  await page.goto('/')
  await expect(page.getByLabel('你的问题')).toHaveValue('')
  await expect(page.getByRole('button', { name: '年月日时', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#result-title')).toHaveText(records[0].question)
  await expect(page.getByRole('alert')).toContainText('原始草稿无法读取')
  expect(await page.evaluate((key) => localStorage.getItem(key), DRAFT_KEY)).toBe('{broken-draft')
  expect(await page.evaluate((key) => localStorage.getItem(key), HISTORY_KEY)).toBe(rawHistory)
  expect(await page.evaluate((key) => localStorage.getItem(key), SETTINGS_KEY)).toBe(rulesSentinel)

  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: '备份原草稿', exact: true }).click()
  const download = await pending
  const stream = await download.createReadStream()
  const chunks: Buffer[] = []
  for await (const chunk of stream!) chunks.push(Buffer.from(chunk))
  expect(Buffer.concat(chunks).toString('utf8')).toBe('{broken-draft')
  expect(download.suggestedFilename()).toContain('原始草稿备份')
  await download.delete()

  await page.getByLabel('你的问题').fill('损坏草稿回退后，可以正常重新开始。')
  await page.locator('#cast-time').fill('2025-01-16T16:00')
  await cast(page)
  await expect(page.locator('.draft-status')).toHaveText('草稿仅留在当前页面')
  expect(await page.evaluate((key) => localStorage.getItem(key), DRAFT_KEY)).toBe('{broken-draft')
  expect(await page.evaluate((key) => localStorage.getItem(key), SETTINGS_KEY)).toBe(rulesSentinel)
  expect((await storedRecords(page)).map((record) => record.id)).toHaveLength(3)
  expect((await storedRecords(page)).slice(1)).toEqual(records)

  await page.getByRole('button', { name: '确认后重置草稿', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: '取消', exact: true }).click()
  expect(await page.evaluate((key) => localStorage.getItem(key), DRAFT_KEY)).toBe('{broken-draft')
  await page.getByRole('button', { name: '确认后重置草稿', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: '确认替换草稿', exact: true }).click()
  await expect(page.locator('.draft-status')).toHaveText('草稿已保存在此设备')
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).question, DRAFT_KEY)).toBe('损坏草稿回退后，可以正常重新开始。')
  expect(await page.evaluate((key) => localStorage.getItem(key), SETTINGS_KEY)).toBe(rulesSentinel)
})

test('浏览器禁用存储时仍能起卦、收藏复盘并导出当前记录', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() { throw new DOMException('隔离测试：禁用本地存储', 'SecurityError') },
    })
  })
  await page.goto('/')
  await expect(page.locator('.global-warning')).toContainText('当前浏览器不允许本地存储')
  await expect(page.locator('.draft-status')).toHaveText('草稿仅留在当前页面')
  const question = '存储被禁用时，本次提问仍应清楚可见。'
  await page.getByLabel('你的问题').fill(question)
  await page.locator('#cast-time').fill('2025-01-16T16:00')
  await cast(page)
  await expect(page.getByRole('button', { name: '已存卦记', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: '保存卦记', exact: true })).toBeEnabled()
  await expect(page.locator('.toast-error')).toContainText('暂未写入本地存储')
  await page.getByRole('button', { name: '收藏', exact: true }).click()
  await expect(page.getByRole('button', { name: '已收藏', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.toast')).toContainText('收藏状态已更新当前页面')
  await page.locator('.reflection-editor summary').click()
  await page.getByLabel('我的想法').fill('无存储时保留在页面，先导出一份备份。')
  await page.getByRole('button', { name: '待观察', exact: true }).click()
  await page.getByRole('button', { name: '保存复盘', exact: true }).click()
  await expect(page.locator('.toast')).toContainText('复盘已更新当前页面，但暂未写入本地存储')
  await expect(page.locator('.save-reflection')).toHaveText('复盘已记录')
  await page.getByRole('link', { name: /我的卦记/ }).click()
  await expect(page.locator('.history-row')).toHaveCount(1)
  await expect(page.locator('.history-note')).toContainText('无存储时保留在页面')
  const exported = await downloadExport(page)
  expect(exported.records).toHaveLength(1)
  expect(exported.records[0]).toMatchObject({ question, bookmarked: true, reflection: '待观察', note: '无存储时保留在页面，先导出一份备份。' })
  expect(await page.evaluate(() => {
    try { void window.localStorage; return false } catch (error) { return error instanceof DOMException && error.name === 'SecurityError' }
  })).toBe(true)
})

test('历史写入配额失败时明确提示，删除或导入不能假报成功', async ({ page }) => {
  const { records: original, rawHistory } = await seedBrowserHistory(page)
  const addition = await browserRecord(page, { id: 'edge-quota-import', question: '配额失败时不可假报已导入。' })
  await setRawHistory(page, rawHistory)
  // 使用浏览器实际抛出的 QuotaExceededError，只对历史写入注入故障；
  // 正常草稿保存仍可工作，避免把“历史写失败”与“整个浏览器不可用”混为一谈。
  await page.addInitScript(({ key }) => {
    const nativeSetItem = Storage.prototype.setItem
    Storage.prototype.setItem = function (name, value) {
      if (name === key) throw new DOMException('隔离测试：历史配额耗尽', 'QuotaExceededError')
      return nativeSetItem.call(this, name, value)
    }
  }, { key: HISTORY_KEY })
  await page.goto('/')
  expect(await page.evaluate((key) => localStorage.getItem(key), HISTORY_KEY)).toBe(rawHistory)
  await page.getByLabel('你的问题').fill('空间不足时，不能丢失原来的卦记。')
  await page.locator('#cast-time').fill('2025-01-16T16:00')
  await cast(page)
  await expect(page.locator('.global-warning')).toContainText('本地存储写入失败，可能是空间不足')
  await expect(page.locator('.toast-error')).toContainText('暂未写入本地存储')
  await expect(page.locator('.draft-status')).toHaveText('草稿已保存在此设备')
  await expect(page.getByRole('button', { name: '已存卦记', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: '保存卦记', exact: true })).toBeEnabled()
  await page.getByRole('button', { name: '保存卦记', exact: true }).click()
  await expect(page.locator('.toast-error')).toContainText('暂未写入本地存储，请先查看提示')
  expect(await page.evaluate((key) => localStorage.getItem(key), HISTORY_KEY)).toBe(rawHistory)
  await page.getByRole('link', { name: /我的卦记/ }).click()
  await expect(page.locator('.history-row')).toHaveCount(3)

  await page.getByRole('button', { name: `删除卦记：${original[0].question}`, exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: '删除卦记', exact: true }).click()
  await expect(page.locator('.toast-error')).toContainText('未能删除本地卦记，原记录未被修改')
  await expect(page.locator('.history-row')).toHaveCount(3)
  expect(await page.evaluate((key) => localStorage.getItem(key), HISTORY_KEY)).toBe(rawHistory)

  await page.getByLabel('选择要导入的观梅卦记文件').setInputFiles({ name: 'valid.json', mimeType: 'application/json', buffer: Buffer.from(exportRecords([addition])) })
  await expect(page.locator('.toast-error')).toContainText('文件可读取，但本地保存未成功，原记录未被修改')
  await expect(page.locator('.history-row')).toHaveCount(3)
  expect((await storedRecords(page)).map((record) => record.id)).toEqual(['history-1', 'history-2'])
  expect(await page.evaluate((key) => localStorage.getItem(key), HISTORY_KEY)).toBe(rawHistory)
})

test('畸形、篡改或混入坏记录的导入整批拒绝，原卦记逐字不变', async ({ page }) => {
  const { records: original, rawHistory } = await seedBrowserHistory(page)
  const addition = await browserRecord(page, { id: 'edge-import-new', question: '导入批次中的合法记录。' })
  await setRawHistory(page, rawHistory)
  await page.goto('/#/history')
  await expect(page.locator('.history-row')).toHaveCount(2)
  const tampered = { ...addition, id: 'edge-import-bad', changed: { ...addition.changed, fullName: '伪造的乾为天' } }
  const cases = [
    { name: 'records-null.json', content: '{"records":null}', message: '没有可识别' },
    { name: 'empty.json', content: '{"records":[]}', message: '没有可识别' },
    { name: 'null-record.json', content: '{"records":[null]}', message: '没有可识别' },
    { name: 'mixed-tampered.json', content: exportRecords([addition, tampered]), message: '没有可识别' },
    { name: 'oversize.json', content: ' '.repeat(5_000_001), message: '文件过大' },
  ]
  for (const item of cases) {
    await page.getByLabel('选择要导入的观梅卦记文件').setInputFiles({ name: item.name, mimeType: 'application/json', buffer: Buffer.from(item.content) })
    await expect(page.locator('.toast-error')).toContainText(item.message)
    await expect(page.locator('.history-row')).toHaveCount(2)
    expect(await page.evaluate((key) => localStorage.getItem(key), HISTORY_KEY)).toBe(rawHistory)
  }
  expect(await storedRecords(page)).toEqual(original)
})

test('重复编号保留本地收藏与复盘，只合并新的有效记录', async ({ page }) => {
  const { records: original, rawHistory } = await seedBrowserHistory(page)
  const conflicting = await browserRecord(page, { id: 'history-1', question: '不能替换本地问题的新标题。', category: '工作', bookmarked: false, note: '不能覆盖本地复盘。' })
  const addition = await browserRecord(page, { id: 'edge-merge-new', question: '真正需要新增的一条卦记。', category: '选择', bookmarked: true, note: '新记录自己的复盘。' })
  await setRawHistory(page, rawHistory)
  await page.goto('/#/history')
  await page.getByLabel('选择要导入的观梅卦记文件').setInputFiles({ name: 'merge.json', mimeType: 'application/json', buffer: Buffer.from(exportRecords([conflicting, addition])) })
  await expect(page.locator('.toast')).toContainText('已导入 1 条，跳过 1 条重复记录')
  await expect(page.locator('.history-row')).toHaveCount(3)
  const stored = await storedRecords(page)
  expect(stored.find((record) => record.id === 'history-1')).toEqual(original[0])
  expect(stored.find((record) => record.id === 'history-2')).toEqual(original[1])
  expect(stored.find((record) => record.id === addition.id)).toEqual(addition)
})

test('同一文件重复编号只保留一份，不产生重复键历史', async ({ page }) => {
  const { rawHistory } = await seedBrowserHistory(page)
  const addition = await browserRecord(page, { id: 'edge-duplicate-in-file', question: '同一导入批次的相同编号应合并。', note: '保留这份有效复盘。' })
  await setRawHistory(page, rawHistory)
  await page.goto('/#/history')
  await page.getByLabel('选择要导入的观梅卦记文件').setInputFiles({
    name: 'duplicate-ids.json', mimeType: 'application/json', buffer: Buffer.from(exportRecords([addition, { ...addition }])),
  })
  await expect(page.locator('.history-row')).toHaveCount(3)
  const records = await storedRecords(page)
  expect(records.filter((record) => record.id === addition.id)).toEqual([addition])
  expect(new Set(records.map((record) => record.id)).size).toBe(records.length)
})

for (const kind of ['非数组JSON', '混入篡改项'] as const) {
  test(`结构损坏的历史不会被新起卦或导入静默覆盖（${kind}）`, async ({ page }) => {
    const { records } = await seedBrowserHistory(page)
    const addition = await browserRecord(page, { id: 'edge-protected-import', question: '不能覆盖损坏的原始存储。' })
    const malformedRaw = kind === '非数组JSON'
      ? JSON.stringify({ app: '观梅', records })
      : JSON.stringify([records[0], { ...records[1], hexagram: { ...records[1].hexagram, fullName: '伪造的卦象' } }])
    await seedHistory(page, malformedRaw)
    await page.reload()
    await page.goto('/#/history')
    await expect(page.locator('.storage-warning')).toContainText('原始存储')
    expect(await page.evaluate((key) => localStorage.getItem(key), HISTORY_KEY)).toBe(malformedRaw)
    await page.getByLabel('选择要导入的观梅卦记文件').setInputFiles({ name: 'valid.json', mimeType: 'application/json', buffer: Buffer.from(exportRecords([addition])) })
    await expect(page.locator('.toast-error')).toContainText('文件可读取，但本地保存未成功，原记录未被修改')
    expect(await page.evaluate((key) => localStorage.getItem(key), HISTORY_KEY)).toBe(malformedRaw)
    await page.getByRole('link', { name: '日常起卦', exact: true }).click()
    await page.getByLabel('你的问题').fill('原数据受保护，新结果暂留页面。')
    await page.locator('#cast-time').fill('2025-01-16T16:00')
    await cast(page)
    await expect(page.getByRole('button', { name: '已存卦记', exact: true })).toHaveCount(0)
    await expect(page.getByRole('button', { name: '保存卦记', exact: true })).toBeVisible()
    await expect(page.locator('.global-warning')).toContainText('原始卦记')
    await expect(page.locator('.global-warning')).toContainText(/受保护|无法读取/)
    await expect(page.locator('.global-warning')).toContainText('暂不覆盖')
    expect(await page.evaluate((key) => localStorage.getItem(key), HISTORY_KEY)).toBe(malformedRaw)
    await page.getByRole('link', { name: /我的卦记/ }).click()
    await page.getByRole('button', { name: '确认后重置存储', exact: true }).click()
    await page.getByRole('dialog').getByRole('button', { name: '取消', exact: true }).click()
    expect(await page.evaluate((key) => localStorage.getItem(key), HISTORY_KEY)).toBe(malformedRaw)
  })
}

test('收藏后的复盘在收藏筛选与重新打开中保留，且不串写其他卦记', async ({ page }) => {
  const { records: [first, second] } = await seedBrowserHistory(page, true)
  await page.goto('/#/history')
  await page.locator('.history-row').filter({ hasText: first.question }).getByRole('button', { name: /^查看卦记：/ }).click()
  await page.getByRole('button', { name: '收藏', exact: true }).click()
  await expect(page.getByRole('button', { name: '已收藏', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.locator('.reflection-editor summary').click()
  await page.getByLabel('我的想法').fill('  先核实事实，三天后复盘。  ')
  await page.getByRole('button', { name: '待观察', exact: true }).click()
  await page.getByRole('button', { name: '保存复盘', exact: true }).click()
  await expect(page.locator('.save-reflection')).toHaveText('复盘已保存')
  let stored = await storedRecords(page)
  expect(stored.find((record) => record.id === first.id)).toMatchObject({ bookmarked: true, note: '先核实事实，三天后复盘。', reflection: '待观察' })
  expect(stored.find((record) => record.id === second.id)).toEqual(second)

  await page.getByRole('link', { name: /我的卦记/ }).click()
  await page.getByRole('button', { name: '只看收藏', exact: true }).click()
  await expect(page.locator('.history-row')).toHaveCount(1)
  await expect(page.locator('.history-row')).toContainText(first.question)
  await expect(page.locator('.history-note')).toContainText('先核实事实，三天后复盘')
  await expect(page.locator('.bookmark-label')).toHaveText('已收藏')
  await page.locator('.history-row').getByRole('button', { name: /^查看卦记：/ }).click()
  await page.locator('.reflection-editor summary').click()
  await expect(page.getByLabel('我的想法')).toHaveValue('先核实事实，三天后复盘。')
  await expect(page.getByRole('button', { name: '待观察', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByLabel('我的想法').fill('事实已复核，继续观察。')
  await page.getByRole('button', { name: '不适用', exact: true }).click()
  await page.getByRole('button', { name: '保存复盘', exact: true }).click()
  stored = await storedRecords(page)
  expect(stored.find((record) => record.id === first.id)).toMatchObject({ note: '事实已复核，继续观察。', reflection: '不适用', bookmarked: true })
  expect(stored.find((record) => record.id === second.id)).toEqual(second)

  await page.getByRole('button', { name: '已收藏', exact: true }).click()
  await expect(page.getByRole('button', { name: '收藏', exact: true })).toHaveAttribute('aria-pressed', 'false')
  await page.getByRole('link', { name: /我的卦记/ }).click()
  await page.getByRole('button', { name: '只看收藏', exact: true }).click()
  await expect(page.getByRole('heading', { name: '没有匹配的卦记', exact: true })).toBeVisible()
  await page.getByRole('button', { name: '清除筛选', exact: true }).click()
  await expect(page.locator('.history-row')).toHaveCount(2)
  await page.locator('.history-row').filter({ hasText: second.question }).getByRole('button', { name: /^查看卦记：/ }).click()
  await page.locator('.reflection-editor summary').click()
  await expect(page.getByLabel('我的想法')).toHaveValue('')
  await expect(page.getByRole('button', { name: '待观察', exact: true })).toHaveAttribute('aria-pressed', 'false')
  expect((await storedRecords(page)).find((record) => record.id === first.id)?.note).toBe('事实已复核，继续观察。')
  expect((await storedRecords(page)).find((record) => record.id === second.id)).toEqual(second)
})

test('配额耗尽时确认重置也失败，原损坏存储仍逐字保留', async ({ page }) => {
  await page.addInitScript((key) => {
    const nativeSetItem = Storage.prototype.setItem
    localStorage.setItem(key, '{original-broken-storage')
    Storage.prototype.setItem = function (name, value) {
      if (name === key) throw new DOMException('隔离测试：重置也遇到配额耗尽', 'QuotaExceededError')
      return nativeSetItem.call(this, name, value)
    }
  }, HISTORY_KEY)
  await page.goto('/#/history')
  await expect(page.locator('.storage-warning')).toBeVisible()
  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: '备份原始存储', exact: true }).click()
  const download = await pending
  const stream = await download.createReadStream()
  const chunks: Buffer[] = []
  for await (const chunk of stream!) chunks.push(Buffer.from(chunk))
  expect(Buffer.concat(chunks).toString('utf8')).toBe('{original-broken-storage')
  await download.delete()
  await page.getByRole('button', { name: '确认后重置存储', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: '确认替换', exact: true }).click()
  await expect(page.locator('.toast-error')).toContainText('重置未成功，原始存储仍未被修改')
  expect(await page.evaluate((key) => localStorage.getItem(key), HISTORY_KEY)).toBe('{original-broken-storage')
  await expect(page.locator('.storage-warning')).toBeVisible()
})
