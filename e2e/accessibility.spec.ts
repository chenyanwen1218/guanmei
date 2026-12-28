import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'
import { DRAFT_KEY, HISTORY_KEY } from '../src/lib/storage'
import { fixtureRecords } from './fixtures'

// 每次测试由 Playwright 创建隔离的浏览器上下文，不使用用户的浏览器配置。
// 独立临时服务用 GUA_TEST_URL 指定；未指定时沿用项目配置，兼容 GUANMEI_A11Y_BASE_URL。
// 严格保留焦点、APG 模态键盘模式与 WCAG 断言，不跳过已知缺陷或排除扫描区域。
const isolatedBaseURL = process.env.GUA_TEST_URL || process.env.GUANMEI_A11Y_BASE_URL
test.use({
  channel: 'chrome',
  headless: true,
  ...(isolatedBaseURL ? { baseURL: isolatedBaseURL } : {}),
  viewport: { width: 1280, height: 900 },
  // 仅改变调试 trace 的采集时机；保留失败截图及所有无障碍断言，避免 screencast 清理 ENOENT 干扰结果。
  trace: 'on-first-retry',
  screenshot: 'only-on-failure',
})
test.setTimeout(60_000)

const KNOWN_QUESTION = '换工作前，我该确认什么？'
const KNOWN_DATETIME = '2025-01-16T16:00'
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
const literalPattern = (text: string) => new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))

async function visit(page: Page, route: 'cast' | 'history' | 'guide' = 'cast') {
  await page.goto(`/#/${route}`)
  await expect(page.locator('main h1')).toBeVisible()
}

async function expectKeyboardFocus(locator: Locator) {
  await expect(locator).toBeFocused()
  await expect(locator).toBeVisible()
  const indicator = await locator.evaluate((element) => {
    const style = getComputedStyle(element)
    return {
      outline: style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0,
      shadow: style.boxShadow !== 'none',
      width: element.getBoundingClientRect().width,
      height: element.getBoundingClientRect().height,
    }
  })
  expect(indicator.width, '键盘焦点不能位于隐藏的零尺寸元素').toBeGreaterThan(0)
  expect(indicator.height, '键盘焦点不能位于隐藏的零尺寸元素').toBeGreaterThan(0)
  expect(indicator.outline || indicator.shadow, '键盘焦点必须有可见轮廓或焦点阴影').toBe(true)
  await expect.poll(() => locator.evaluate((element) => {
    const rect = element.getBoundingClientRect()
    const left = Math.max(0, rect.left)
    const right = Math.min(innerWidth, rect.right)
    const top = Math.max(0, rect.top)
    const bottom = Math.min(innerHeight, rect.bottom)
    const point = { x: left + Math.min((right - left) / 2, 24), y: (top + bottom) / 2 }
    const hit = bottom > top && right > left ? document.elementFromPoint(point.x, point.y) : null
    return {
      visible: bottom > top && right > left,
      unobscured: hit === element || Boolean(hit && element.contains(hit)),
    }
  }), { message: '等待浏览器焦点滚动完成后，控件必须实际可见且不被页头、行动栏等遮挡' }).toEqual({ visible: true, unobscured: true })
}

async function expectContentDestination(page: Page, heading?: string) {
  const destination = heading ? page.getByRole('heading', { name: heading, exact: true }) : page.locator('main h1')
  await expect(destination).toBeVisible()
  await expect.poll(() => destination.evaluate((element) => {
    const active = document.activeElement
    return active === element || active?.id === 'main-content'
  }), { message: `切换页面后焦点应交给「${heading || '当前页面标题'}」或主要内容，而不是留在旧导航链接` }).toBe(true)
  await expect.poll(() => destination.evaluate((element) => {
    const rect = element.getBoundingClientRect()
    const top = Math.max(0, rect.top)
    const bottom = Math.min(innerHeight, rect.bottom)
    const hit = bottom > top ? document.elementFromPoint(Math.max(0, rect.left) + Math.min(rect.width / 2, 24), (top + bottom) / 2) : null
    return Boolean(hit && (hit === element || element.contains(hit)))
  }), { message: '路由切换不仅应移动焦点，也应让当前页面标题实际可见' }).toBe(true)
}

async function expectDestructiveDestination(page: Page, empty: boolean) {
  const emptyCast = empty ? page.getByRole('button', { name: '去起第一卦', exact: true }) : null
  await expect.poll(async () => {
    const id = await page.evaluate(() => document.activeElement?.id)
    return id === 'history-title' || id === 'main-content' || (emptyCast
      ? await emptyCast.evaluate((element) => element === document.activeElement)
      : await page.locator('.delete-button').evaluateAll((elements) => elements.some((element) => element === document.activeElement)))
  }, { message: '破坏性操作后必须等待并返回仍存在的标题、主内容或操作，而非 BODY' }).toBe(true)
  const active = page.locator(':focus')
  await expect(active).toBeVisible()
  if (await active.evaluate((element) => element.id !== 'main-content')) await expectKeyboardFocus(active)
}

async function generateCast(page: Page, question = KNOWN_QUESTION) {
  await page.getByRole('textbox', { name: /你的问题/ }).fill(question)
  await page.locator('#cast-time').fill(KNOWN_DATETIME)
  const submit = page.getByRole('button', { name: '起一卦', exact: true })
  await submit.focus()
  await submit.press('Enter')
  await expect(page.locator('#result-panel')).toBeFocused()
  await expect(page.locator('#result-title')).toHaveText(question)
}

async function seedHistory(page: Page) {
  await page.addInitScript(({ key, records }) => {
    if (localStorage.getItem(key) === null) localStorage.setItem(key, JSON.stringify(records))
  }, { key: HISTORY_KEY, records: fixtureRecords() })
}

async function expectAssociatedError(page: Page, field: Locator, errorId: string, message: RegExp) {
  await expect(field).toHaveAttribute('aria-invalid', 'true')
  const descriptionIds = (await field.getAttribute('aria-describedby'))?.split(/\s+/) || []
  expect(descriptionIds, '错误字段必须关联实际存在的错误文字').toContain(errorId)
  const error = page.locator(`#${errorId}`)
  await expect(error).toBeVisible()
  await expect(error).toHaveText(message)
  for (const id of descriptionIds) {
    await expect(page.locator(`[id="${id}"]`), `aria-describedby 不能指向不存在或重复的元素：${id}`).toHaveCount(1)
    await expect(page.locator(`[id="${id}"]`)).toBeVisible()
  }
  await expect(page.getByRole('alert')).toBeVisible()
}

async function expectErrorCleared(field: Locator, helpId?: string) {
  const isDateTime = await field.evaluate((element) => element.getAttribute('type') === 'datetime-local')
  if (isDateTime) {
    // 原生日期输入的 Tab 先经过年、月、日、时分；只有真正离开控件才会触发 blur。
    for (let index = 0; index < 8 && await field.evaluate((element) => element === document.activeElement); index += 1) {
      await field.page().keyboard.press('Tab')
    }
    await expect(field).not.toBeFocused()
  } else await field.press('Tab')
  await expect.poll(async () => ['false', null].includes(await field.getAttribute('aria-invalid')), { message: '错误修正后 aria-invalid 必须变为 false 或移除，不能保留 true' }).toBe(true)
  await expect.poll(async () => (await field.getAttribute('aria-describedby'))?.split(/\s+/) || []).not.toContainEqual(expect.stringMatching(/-error$/))
  const descriptionIds = (await field.getAttribute('aria-describedby'))?.split(/\s+/) || []
  if (helpId) await expect.poll(async () => (await field.getAttribute('aria-describedby'))?.split(/\s+/) || []).toContain(helpId)
  for (const id of descriptionIds) {
    await expect(field.page().locator(`[id="${id}"]`)).toHaveCount(1)
    await expect(field.page().locator(`[id="${id}"]`)).toBeVisible()
  }
}

async function expectNoMotion(page: Page) {
  const animated = await page.evaluate(() => {
    const offenders: { element: string; animation: string; animationDuration: string; transitionDuration: string; scrollBehavior: string }[] = []
    for (const element of [document.documentElement, document.body, ...document.querySelectorAll('*')]) {
      if (!element.getClientRects().length && element !== document.documentElement) continue
      for (const pseudo of [null, '::before', '::after'] as const) {
        const computed = getComputedStyle(element, pseudo)
        const animationRunning = computed.animationName !== 'none' && computed.animationDuration.split(',').some((duration) => parseFloat(duration) > 0)
        const transitionRunning = computed.transitionDuration.split(',').some((duration) => parseFloat(duration) > 0)
        if (animationRunning || transitionRunning || computed.scrollBehavior === 'smooth') {
          offenders.push({
            element: `${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ''}${pseudo || ''}`,
            animation: computed.animationName,
            animationDuration: computed.animationDuration,
            transitionDuration: computed.transitionDuration,
            scrollBehavior: computed.scrollBehavior,
          })
        }
      }
    }
    return offenders
  })
  expect(animated, '减少动画偏好必须覆盖当前页面的元素与伪元素，而不只移除一个结果动画').toEqual([])
}

async function expectStableLayout(page: Page) {
  // smooth 滚动与反馈动画允许存在，但不能把中间帧误判为布局/目标尺寸缺陷。
  await page.evaluate(async () => {
    let previous = ''
    let stableFrames = 0
    for (let frame = 0; frame < 180; frame += 1) {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      const main = document.querySelector('main')
      const rect = main?.getBoundingClientRect()
      const runningAnimations = document.getAnimations().filter((animation) =>
        animation.playState === 'running'
        && animation.effect?.getComputedTiming().iterations !== Infinity,
      ).length
      const signature = [scrollY, document.documentElement.scrollHeight, rect?.top, rect?.height, runningAnimations].join('|')
      stableFrames = signature === previous && runningAnimations === 0 ? stableFrames + 1 : 0
      previous = signature
      if (stableFrames >= 4) return
    }
    throw new Error('页面滚动、尺寸或有限动画在 180 帧内尚未稳定，不能将中间布局当作 WCAG 结果')
  })
}

async function expectWcagClean(page: Page, state: string) {
  // 不使用 disableRules、exclude 或隐藏违规区域；原生模态背景也由扫描器自行判断。
  await expectStableLayout(page)
  const result = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
  const violations = result.violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    help: violation.help,
    nodes: violation.nodes.map((node) => ({
      target: node.target,
      failure: node.failureSummary,
      relatedNodes: [...node.any, ...node.all, ...node.none].flatMap((check) => (check.relatedNodes || []).map((related) => ({ target: related.target, html: related.html }))),
    })),
  }))
  expect(violations, `${state}：WCAG 2.1/2.2 A、AA 自动扫描`).toEqual([])
  if (result.incomplete.length) {
    test.info().annotations.push({
      type: 'axe-manual-review',
      description: `${state} 仍需人工复核：${result.incomplete.map((item) => `${item.id} (${item.nodes.length})`).join(', ')}`,
    })
  }
}

async function expectModalFocusCycle(dialog: Locator) {
  const names = new Set<string>()
  for (let index = 0; index < 8; index += 1) {
    await dialog.page().keyboard.press('Tab')
    const active = await dialog.evaluate((element) => {
      const focused = document.activeElement as HTMLElement | null
      return {
        inside: element.contains(focused),
        name: focused?.getAttribute('aria-label') || focused?.textContent?.trim() || '',
      }
    })
    expect(active.inside, 'APG 模态键盘模式要求 Tab 留在对话框内，而非交给浏览器 UI 或背景').toBe(true)
    expect(active.name, '模态窗口中的每个键盘焦点都应有可读名称').not.toBe('')
    names.add(active.name)
  }
  expect(names.size, 'Tab 应循环经过窗口内实际操作，而不是固定在同一个元素').toBeGreaterThanOrEqual(3)
}

test('键盘顺序遵循表单结构，跳过链接与折叠规则不会隐藏焦点', async ({ page }) => {
  await visit(page)
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: '跳到主要内容', exact: true })
  await expectKeyboardFocus(skip)
  const originalUrl = page.url()
  await page.keyboard.press('Enter')
  await expect(page.locator('#main-content')).toBeFocused()
  expect(page.url(), '跳过内容不应被当成 SPA 页面路由').toBe(originalUrl)

  for (const name of ['日常', '工作', '关系', '选择', '学业']) {
    await page.keyboard.press('Tab')
    await expectKeyboardFocus(page.getByRole('button', { name, exact: true }))
  }
  await page.keyboard.press('Tab')
  await expectKeyboardFocus(page.getByRole('textbox', { name: /你的问题/ }))
  for (const name of ['年月日时', '两数起卦', '物数起卦']) {
    await page.keyboard.press('Tab')
    await expectKeyboardFocus(page.getByRole('button', { name, exact: true }))
  }
  await page.keyboard.press('Tab')
  await expectKeyboardFocus(page.locator('#cast-time'))
  await page.getByRole('button', { name: '此刻', exact: true }).focus()
  await page.keyboard.press('Tab')
  const rules = page.locator('.rules-details summary')
  await expectKeyboardFocus(rules)
  await page.keyboard.press('Tab')
  await expectKeyboardFocus(page.getByRole('button', { name: '起一卦', exact: true }))

  await page.keyboard.press('Shift+Tab')
  await expectKeyboardFocus(rules)
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('日界约定', { exact: true })).toBeVisible()
  for (const selector of ['#day-boundary', '#leap-month', '#month-basis', '#solar-time']) {
    await page.keyboard.press('Tab')
    await expectKeyboardFocus(page.locator(selector))
  }
  await page.keyboard.press('Tab')
  await expectKeyboardFocus(page.getByRole('button', { name: '恢复默认规则', exact: true }))
  await page.keyboard.press('Tab')
  await expectKeyboardFocus(page.getByRole('button', { name: '起一卦', exact: true }))
})

test('键盘切换类别和起卦方式保留状态，隐藏输入退出 Tab 顺序', async ({ page }) => {
  await visit(page)
  const work = page.getByRole('button', { name: '工作', exact: true })
  const daily = page.getByRole('button', { name: '日常', exact: true })
  await daily.focus()
  await page.keyboard.press('Tab')
  await expectKeyboardFocus(work)
  await page.keyboard.press('Enter')
  await expect(work).toHaveAttribute('aria-pressed', 'true')
  await expect(daily).toHaveAttribute('aria-pressed', 'false')
  await page.getByRole('textbox', { name: /你的问题/ }).fill('这次选择要注意什么？')

  const numberMethod = page.getByRole('button', { name: '两数起卦', exact: true })
  await numberMethod.focus()
  await page.keyboard.press('Enter')
  await expect(numberMethod).toHaveAttribute('aria-pressed', 'true')
  const upper = page.getByRole('textbox', { name: /第一个数.*上卦/ })
  const lower = page.getByRole('textbox', { name: /第二个数.*下卦/ })
  await expect(upper).toBeVisible()
  await expect(lower).toBeVisible()
  await upper.focus()
  await page.keyboard.press('Tab')
  await expectKeyboardFocus(lower)
  await page.keyboard.press('Tab')
  await expectKeyboardFocus(page.getByRole('button', { name: '查看报数约定', exact: true }))
  await page.keyboard.press('Tab')
  await expectKeyboardFocus(page.locator('#cast-time'))

  const objectMethod = page.getByRole('button', { name: '物数起卦', exact: true })
  await objectMethod.focus()
  await page.keyboard.press('Enter')
  await expect(numberMethod).toHaveAttribute('aria-pressed', 'false')
  await expect(objectMethod).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#upper-number')).toHaveCount(0)
  await expect(page.locator('#lower-number')).toHaveCount(0)
  await expect(page.getByRole('textbox', { name: /你的问题/ })).toHaveValue('这次选择要注意什么？')
  await page.locator('#object-number').focus()
  await page.keyboard.press('Tab')
  await expectKeyboardFocus(page.locator('#cast-time'))
  await expect(page.getByLabel('起卦时间（用于时数与月令）', { exact: true })).toHaveAccessibleName(/北京时间|时数与月令/)
})

test('学业代问上下文有可读标签，键盘进入退出与类别切换不丢输入', async ({ page }) => {
  await visit(page)
  const question = page.getByRole('textbox', { name: /你的问题/ })
  await question.fill('替外甥女问中考，应先核实什么？')
  const subject = page.getByLabel('问的是谁', { exact: true })
  const stage = page.getByLabel('考试或学习阶段', { exact: true })
  await expect(subject).toBeVisible()
  await expect(stage).toBeVisible()
  await question.focus()
  await page.keyboard.press('Tab')
  await expectKeyboardFocus(subject)
  await page.keyboard.press('Tab')
  await expectKeyboardFocus(stage)
  await page.keyboard.press('Tab')
  await expectKeyboardFocus(page.getByRole('button', { name: '年月日时', exact: true }))
  await subject.selectOption('本人')
  await stage.selectOption('高考')
  const academic = page.getByRole('button', { name: '学业', exact: true })
  await academic.focus()
  await academic.press('Enter')
  await expect(academic).toHaveAttribute('aria-pressed', 'true')
  await expect(question).toHaveValue('替外甥女问中考，应先核实什么？')
  await expect(subject).toHaveValue('本人')
  await expect(stage).toHaveValue('高考')
  const daily = page.getByRole('button', { name: '日常', exact: true })
  await daily.focus()
  await daily.press('Enter')
  await expect(daily).toHaveAttribute('aria-pressed', 'true')
  await expect(question).toHaveValue('替外甥女问中考，应先核实什么？')
  await expect(subject).toHaveValue('本人')
  await expect(stage).toHaveValue('高考')
  await question.fill('这次选择要注意什么？')
  await expect(subject).toHaveCount(0)
  await expect(stage).toHaveCount(0)
  await question.focus()
  await page.keyboard.press('Tab')
  await expectKeyboardFocus(page.getByRole('button', { name: '年月日时', exact: true }))
})

test('问题、物数与双数错误双向关联，失败提交定位首个错误且修正后可继续', async ({ page }) => {
  await visit(page)
  const question = page.getByRole('textbox', { name: /你的问题/ })
  const submit = page.getByRole('button', { name: '起一卦', exact: true })
  await question.fill('问'.repeat(201))
  await submit.focus()
  await submit.press('Enter')
  await expect(question).toBeFocused()
  await expectAssociatedError(page, question, 'question-error', /200/)
  await expect(page.locator('#result-title')).toHaveCount(0)
  await question.fill('这次选择要注意什么？')
  await expectErrorCleared(question, 'question-help')

  const objectMethod = page.getByRole('button', { name: '物数起卦', exact: true })
  await objectMethod.focus()
  await objectMethod.press('Enter')
  const objectNumber = page.getByLabel('所见之物的数量', { exact: true })
  await objectNumber.fill('0')
  await submit.focus()
  await submit.press('Enter')
  await expect(objectNumber).toBeFocused()
  await expectAssociatedError(page, objectNumber, 'object-number-error', /1.*999999999/)
  await objectNumber.fill('3')
  await expectErrorCleared(objectNumber, 'object-number-help')

  await numberMethod(page)
  const upper = page.locator('#upper-number')
  const lower = page.locator('#lower-number')
  await upper.fill('')
  await lower.fill('0')
  await submit.focus()
  await submit.press('Enter')
  await expect(upper).toBeFocused()
  await expectAssociatedError(page, upper, 'upper-number-error', /整数/)
  await expectAssociatedError(page, lower, 'lower-number-error', /1.*999999999/)
  await upper.fill('6')
  await submit.focus()
  await submit.press('Enter')
  await expect(lower, '首个错误修正后再次提交应定位下一个错误').toBeFocused()
  await lower.fill('8')
  await expectErrorCleared(lower)
  await expect(page.getByRole('alert')).toHaveCount(0)
  await submit.focus()
  await submit.press('Enter')
  await expect(page.locator('#result-panel')).toBeFocused()
  await expect(page.locator('#result-title')).toHaveText('这次选择要注意什么？')
})

async function numberMethod(page: Page) {
  const method = page.getByRole('button', { name: '两数起卦', exact: true })
  await method.focus()
  await method.press('Enter')
}

async function observeFirstPointerSubmit(page: Page) {
  await page.locator('.casting-panel form').evaluate((element) => {
    const form = element as HTMLFormElement
    form.dataset.a11ySubmitCount = '0'
    document.addEventListener('submit', (event) => {
      if (event.target === form) form.dataset.a11ySubmitCount = String(Number(form.dataset.a11ySubmitCount) + 1)
    }, true)
    document.addEventListener('pointerdown', (event) => {
      if (form.dataset.a11yPointerDownY) return
      if (event.target instanceof Element && event.target.closest('.cast-submit')) {
        form.dataset.a11yPointerDownY = String(document.querySelector('.cast-submit')?.getBoundingClientRect().y ?? '')
      }
    }, true)
    document.addEventListener('pointerup', (event) => {
      if (!form.dataset.a11yPointerDownY || form.dataset.a11yPointerUpY) return
      form.dataset.a11yPointerUpY = String(document.querySelector('.cast-submit')?.getBoundingClientRect().y ?? '')
      form.dataset.a11yPointerUpTag = event.target instanceof Element ? event.target.tagName : ''
    }, true)
    document.addEventListener('click', (event) => {
      if (!form.dataset.a11yPointerDownY || form.dataset.a11yClickTag) return
      form.dataset.a11yClickTag = event.target instanceof Element ? event.target.tagName : ''
    }, true)
  })
}

for (const scenario of ['question', 'upper'] as const) {
  test(`${scenario === 'question' ? '201字问题' : '空首个数'}的首次鼠标点击必须提交，错误不改变按下与松开间的按钮位置`, async ({ page }) => {
    await visit(page)
    const question = page.locator('#question')
    if (scenario === 'question') await question.fill('问'.repeat(201))
    else {
      await numberMethod(page)
      await page.locator('#lower-number').fill('8')
      await page.locator('#upper-number').fill('')
    }
    await observeFirstPointerSubmit(page)
    await page.locator('#cast-time').fill(KNOWN_DATETIME)
    // 显式聚焦无效字段，确保接下来点击按钮时确实发生 blur，而不是用等待掩盖布局移位。
    const field = scenario === 'question' ? question : page.locator('#upper-number')
    await field.focus()
    const submit = page.getByRole('button', { name: '起一卦', exact: true })
    await submit.click()
    const first = await page.locator('.casting-panel form').evaluate((element) => ({ ...(element as HTMLFormElement).dataset }))
    expect(first.a11yPointerDownY, '首次点击必须确实按在起卦按钮上').toBeTruthy()
    expect(first.a11yPointerUpY, '首次点击的 pointerup 必须被记录').toBeTruthy()
    expect(Math.abs(Number(first.a11yPointerDownY) - Number(first.a11yPointerUpY)), 'blur 与错误插入不能在 pointerdown/pointerup 之间移动按钮').toBeLessThanOrEqual(1.5)
    expect(first.a11yPointerUpTag).toBe('BUTTON')
    expect(first.a11yClickTag, 'click 必须命中起卦按钮，而不能落到 FORM 或摘要').toBe('BUTTON')
    expect(Number(first.a11ySubmitCount), '第一次点击必须真正触发原生 submit，不能靠第二次点击或延长等待').toBe(1)
    await expectAssociatedError(page, field, scenario === 'question' ? 'question-error' : 'upper-number-error', scenario === 'question' ? /200/ : /整数/)
    await expect(field).toBeFocused()
    await expectKeyboardFocus(field)
    await expect(page.locator('#result-title')).toHaveCount(0)

    if (scenario === 'question') await question.fill('这次选择要注意什么？')
    else await page.locator('#upper-number').fill('6')
    await expectErrorCleared(field, scenario === 'question' ? 'question-help' : undefined)
    await submit.click()
    await expect(page.locator('#result-panel')).toBeFocused()
    await expect(page.locator('#result-title')).toBeVisible()
    await expect(page.locator('.casting-panel form')).toHaveAttribute('data-a11y-submit-count', '2')
  })
}

test('时间与经度错误可被读屏关联，展开规则中的错误也能定位与撤销', async ({ page }) => {
  await visit(page)
  await page.getByRole('textbox', { name: /你的问题/ }).fill('日常的一个小提醒')
  const time = page.locator('#cast-time')
  const submit = page.getByRole('button', { name: '起一卦', exact: true })
  await time.fill('')
  await submit.focus()
  await submit.press('Enter')
  await expect(time).toBeFocused()
  await expectAssociatedError(page, time, 'cast-time-error', /时间|日期|年份/)
  await time.fill(KNOWN_DATETIME)
  await expectErrorCleared(time, 'cast-time-help')

  const rules = page.locator('.rules-details summary')
  await rules.focus()
  await rules.press('Enter')
  await page.getByLabel('时间换算', { exact: true }).selectOption('trueSolar')
  const longitude = page.locator('#longitude')
  await longitude.fill('181')
  await submit.focus()
  await submit.press('Enter')
  await expect(longitude).toBeFocused()
  await expectAssociatedError(page, longitude, 'longitude-error', /180/)
  await longitude.fill('120')
  await expectErrorCleared(longitude, 'longitude-help')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(longitude).toHaveAccessibleName(/当地经度.*东经为正/)
})

test('生成结果聚焦可感知，标签页循环、Home/End 与 Tab 不丢失方向', async ({ page }) => {
  await visit(page)
  await generateCast(page, '今天的一个小提醒，我该注意什么？')
  const first = page.getByRole('tab', { name: '卦意解读', exact: true })
  const second = page.getByRole('tab', { name: '卦辞爻辞', exact: true })
  const third = page.getByRole('tab', { name: '演算过程', exact: true })
  const tabs = page.getByRole('tablist', { name: '卦象详情', exact: true })
  await expect(tabs.getByRole('tab')).toHaveCount(3)
  await expect(page.getByRole('tab', { selected: true })).toHaveCount(1)
  await expect(page.getByRole('tabpanel')).toHaveAccessibleName('卦意解读')

  async function expectSelected(tab: Locator, label: string) {
    await expectKeyboardFocus(tab)
    await expect(tab).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByRole('tab', { selected: true })).toHaveCount(1)
    await expect(page.getByRole('tabpanel')).toHaveAccessibleName(label)
    const panelId = await page.getByRole('tabpanel').getAttribute('id')
    await expect(tab).toHaveAttribute('aria-controls', panelId!)
    await expect(page.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', (await tab.getAttribute('id'))!)
  }
  await first.focus()
  await page.keyboard.press('ArrowRight')
  await expectSelected(second, '卦辞爻辞')
  await expect(page.locator('.scripture-content')).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expectSelected(third, '演算过程')
  await expect(page.getByRole('table')).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expectSelected(first, '卦意解读')
  await page.keyboard.press('ArrowLeft')
  await expectSelected(third, '演算过程')
  await page.keyboard.press('Home')
  await expectSelected(first, '卦意解读')
  await page.keyboard.press('End')
  await expectSelected(third, '演算过程')
  await expect(first).toHaveAttribute('tabindex', '-1')
  await expect(second).toHaveAttribute('tabindex', '-1')

  await page.keyboard.press('Home')
  await page.keyboard.press('Tab')
  const panel = page.getByRole('tabpanel')
  await expectKeyboardFocus(panel)
  await page.keyboard.press('Shift+Tab')
  await expectKeyboardFocus(first)
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expectKeyboardFocus(page.getByRole('button', { name: '复制卦记', exact: true }))
  await expect(second, '离开标签列表后不能回到非当前页签').not.toBeFocused()

  const newCast = page.getByRole('button', { name: '重新起卦', exact: true })
  await newCast.focus()
  await newCast.press('Enter')
  await expect(page.getByRole('textbox', { name: /你的问题/ })).toBeFocused()
  await expect(page.getByRole('region', { name: '尚未起卦', exact: true })).toBeVisible()
})

test('删除与清空确认有可读标题说明，Escape、取消与 Tab 循环均返回触发器且不改数据', async ({ page }) => {
  await seedHistory(page)
  await visit(page, 'history')
  const originalStorage = await page.evaluate((key) => localStorage.getItem(key), HISTORY_KEY)
  const cases = [
    {
      trigger: page.getByRole('button', { name: '删除卦记：最近的关系，需要怎样沟通？', exact: true }),
      title: '删除这条卦记？',
      description: /最近的关系，需要怎样沟通？.*无法撤销/,
      action: '删除卦记',
    },
    {
      trigger: page.getByRole('button', { name: '清空卦记', exact: true }),
      title: /清空全部\s*2\s*条(?:历史)?卦记？/,
      description: /历史卦记.*无法撤销/,
      action: /^确认清空(?:历史)?$/,
    },
  ]
  for (const item of cases) {
    await item.trigger.focus()
    await item.trigger.press('Enter')
    const dialog = page.getByRole('dialog', { name: item.title, exact: typeof item.title === 'string' })
    await expect(dialog).toBeVisible()
    await expect(dialog).toHaveAccessibleName(item.title)
    await expect(dialog).toHaveAccessibleDescription(item.description)
    const cancel = dialog.getByRole('button', { name: '取消', exact: true })
    await expectKeyboardFocus(cancel)
    await expectModalFocusCycle(dialog)
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expectKeyboardFocus(item.trigger)

    await item.trigger.press('Enter')
    await cancel.focus()
    await cancel.press('Enter')
    await expect(dialog).toHaveCount(0)
    await expectKeyboardFocus(item.trigger)
    expect(await page.evaluate((key) => localStorage.getItem(key), HISTORY_KEY)).toBe(originalStorage)
    await expect(page.locator('.history-row')).toHaveCount(2)
    await expect(page.getByRole('button', { name: item.action, exact: true })).toHaveCount(0)
  }
})

test('损坏草稿保护明确可见，自动保存与取消不覆盖，确认后焦点和通知可用', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.install({ time: new Date('2025-01-16T08:00:00Z') })
  await page.clock.pauseAt(new Date('2025-01-16T08:00:01Z'))
  await page.addInitScript(({ draftKey, historyKey }) => {
    localStorage.setItem(draftKey, '{broken draft')
    localStorage.setItem(historyKey, '[]')
  }, { draftKey: DRAFT_KEY, historyKey: HISTORY_KEY })
  await visit(page)
  const warning = page.getByRole('alert').filter({ hasText: /原始草稿.*(?:不(?:会|能|自动)覆盖|没有被覆盖|未被覆盖)/ })
  await expect(warning).toBeVisible()
  await expect(page.getByRole('button', { name: '备份原草稿', exact: true })).toBeVisible()
  const question = page.getByRole('textbox', { name: /你的问题/ })
  await question.fill('先保留当前的新观察。')
  const work = page.getByRole('button', { name: '工作', exact: true })
  await work.focus()
  await work.press('Enter')
  await page.clock.runFor(800)
  expect(await page.evaluate((key) => localStorage.getItem(key), DRAFT_KEY), '不能因输入或等待自动保存而覆盖原始草稿').toBe('{broken draft')
  await expect(question).toHaveValue('先保留当前的新观察。')
  await expect(work).toHaveAttribute('aria-pressed', 'true')

  const reset = page.getByRole('button', { name: '确认后重置草稿', exact: true })
  await reset.focus()
  await reset.press('Enter')
  const dialog = page.getByRole('dialog', { name: /替换.*(?:原始草稿|当前草稿存储)？/ })
  await expect(dialog).toBeVisible()
  await expect(dialog).toHaveAccessibleName(/替换.*草稿/)
  await expect(dialog).toHaveAccessibleDescription(/草稿/)
  await expect(dialog).toHaveAccessibleDescription(/替换.*无法撤销|无法撤销.*替换/)
  await expect(dialog).toHaveAccessibleDescription(/备份原草稿/)
  await expectKeyboardFocus(dialog.getByRole('button', { name: '取消', exact: true }))
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await page.clock.runFor(64)
  await expectKeyboardFocus(reset)
  await expect(warning).toBeVisible()
  expect(await page.evaluate((key) => localStorage.getItem(key), DRAFT_KEY)).toBe('{broken draft')

  await reset.press('Enter')
  const confirm = page.getByRole('button', { name: '确认替换草稿', exact: true })
  await confirm.focus()
  await confirm.press('Enter')
  await page.clock.runFor(64)
  await expect(dialog).toHaveCount(0)
  await expect(warning).toHaveCount(0)
  await expect(page.locator('.toast[role="status"]')).toContainText(/草稿.*已重置.*已保存/)
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '{}').question, DRAFT_KEY)).toBe('先保留当前的新观察。')
  await expect(question).toHaveValue('先保留当前的新观察。')
  await expect.poll(() => page.evaluate(() => ['question', 'main-content', 'cast-page-title'].includes(document.activeElement?.id || '')), { message: '重置草稿后警告按钮已消失，焦点应回到当前问题、页面标题或主内容' }).toBe(true)
  const active = page.locator(':focus')
  await expect(active).toBeVisible()
  if (await active.evaluate((element) => element.id !== 'main-content')) await expectKeyboardFocus(active)
})

test('损坏存储的替换窗口 Escape 回焦，取消不能暗中覆盖原始数据', async ({ page }) => {
  await page.addInitScript((key) => localStorage.setItem(key, '{broken original storage'), HISTORY_KEY)
  await visit(page, 'history')
  await expect(page.locator('.storage-warning')).toContainText(/暂不覆盖|没有被覆盖|未被覆盖|没有被改写|未被改写|不(?:会|能|自动)覆盖/)
  const trigger = page.getByRole('button', { name: '确认后重置存储', exact: true })
  await trigger.focus()
  await trigger.press('Enter')
  const dialog = page.getByRole('dialog', { name: /替换.*原始存储？/ })
  await expect(dialog).toBeVisible()
  await expect(dialog).toHaveAccessibleName(/替换.*原始存储？/)
  await expect(dialog).toHaveAccessibleDescription(/原始存储.*替换.*无法撤销/)
  await expectKeyboardFocus(dialog.getByRole('button', { name: '取消', exact: true }))
  await expectModalFocusCycle(dialog)
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expectKeyboardFocus(trigger)
  await expect(page.locator('.storage-warning')).toBeVisible()
  expect(await page.evaluate((key) => localStorage.getItem(key), HISTORY_KEY)).toBe('{broken original storage')
})

test('确认删除与清空后焦点回到仍存在的内容，不落在已卸载按钮或 BODY', async ({ page }) => {
  await seedHistory(page)
  await visit(page, 'history')
  const trigger = page.getByRole('button', { name: '删除卦记：最近的关系，需要怎样沟通？', exact: true })
  await trigger.focus()
  await trigger.press('Enter')
  const confirmDelete = page.getByRole('button', { name: '删除卦记', exact: true })
  await confirmDelete.focus()
  await confirmDelete.press('Enter')
  await expect(page.locator('.history-row')).toHaveCount(1)
  await expect(page.locator('.toast[role="status"]')).toContainText('这条卦记已删除')
  await expectDestructiveDestination(page, false)

  const clear = page.getByRole('button', { name: '清空卦记', exact: true })
  await clear.focus()
  await clear.press('Enter')
  const confirmClear = page.getByRole('button', { name: /^确认清空(?:历史)?$/ })
  await confirmClear.focus()
  await confirmClear.press('Enter')
  await expect(page.getByRole('heading', { name: '还没有卦记', exact: true })).toBeVisible()
  await expect(page.locator('.toast[role="status"]')).toContainText('卦记已清空')
  await expectDestructiveDestination(page, true)
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), HISTORY_KEY)).toEqual([])
})

test('图形和图标有真实可读名称，重复查看动作可区分，筛选结果会播报', async ({ page }) => {
  await seedHistory(page)
  await visit(page)
  const brand = page.getByRole('link', { name: /观梅.*古梅花易数/ })
  await expect(brand).toBeVisible()
  const visibleBrandText = (await brand.evaluate((element) => (element as HTMLElement).innerText.replace(/\s+/g, '')))
  await expect(brand, '可访问名称必须包含品牌实际可见文字，不能只给不同的覆盖名称').toHaveAccessibleName(new RegExp([...visibleBrandText].map((character) => literalPattern(character).source).join('\\s*')))
  await expect(page.getByRole('navigation', { name: '主要导航', exact: true }).getByRole('link', { name: '日常起卦', exact: true })).toHaveAttribute('aria-current', 'page')
  await generateCast(page, '今天的一个小提醒，我该注意什么？')
  const diagram = page.locator('.original-part').getByRole('img')
  await expect(diagram).toHaveCount(1)
  await expect(diagram).toHaveAccessibleName(/泽火革/)
  // 图形信息可在名称或关联说明中完整给出，不要求固定的一句实现文案。
  await expect.poll(() => diagram.evaluate((element) => {
    const descriptions = (element.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean)
      .map((id) => document.getElementById(id)?.textContent || '')
    return [element.getAttribute('aria-label') || '', ...descriptions].join(' ')
  })).toMatch(/初爻.*动|动.*初爻/)
  await expect.poll(() => diagram.evaluate((element) => {
    const descriptions = (element.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean)
      .map((id) => document.getElementById(id)?.textContent || '')
    return [element.getAttribute('aria-label') || '', ...descriptions].join(' ')
  })).toMatch(/阴.*阳.*阳.*阳.*阴.*阳/)
  const decorationHidden = await page.locator('.original-part .yao-row').evaluateAll((elements) => elements.map((element) => Boolean(element.closest('[aria-hidden="true"]'))))
  expect(decorationHidden, '六条视觉爻线可保留，但必须在 aria-hidden 祖先下，不能重复朗读').toEqual([true, true, true, true, true, true])
  await expect(page.getByRole('button', { name: '收藏', exact: true })).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByRole('tablist', { name: '卦象详情', exact: true })).toBeVisible()
  await expect(page.locator('.reflection-editor summary')).toHaveAccessibleName(/留一条复盘.*可选/)

  await page.getByRole('link', { name: /^我的卦记/ }).focus()
  await page.keyboard.press('Enter')
  const recordCount = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '[]').length, HISTORY_KEY)
  await expect(page.locator('.history-row')).toHaveCount(recordCount)
  const questions = ['换工作前，我该确认什么？', '最近的关系，需要怎样沟通？']
  for (const question of questions) {
    const row = page.getByRole('article').filter({ has: page.getByRole('heading', { name: question, exact: true }) })
    await expect(row.locator('.history-view-button'), '同一列表中的查看按钮必须包含各自记录的问题，不能都仅叫「查看」').toHaveAccessibleName(literalPattern(question))
    await expect(row.getByRole('button', { name: `删除卦记：${question}`, exact: true })).toBeVisible()
  }
  const count = page.locator('.history-count-row').getByText(new RegExp(`共 ${recordCount} 条`))
  await expect(count).toHaveText(`共 ${recordCount} 条`)
  await page.getByRole('searchbox', { name: '搜索卦记', exact: true }).fill('换工作')
  await expect(page.locator('.history-row')).toHaveCount(1)
  await expect(count).toHaveText(`共 ${recordCount} 条 · 找到 1 条`)
  const isLive = await count.evaluate((element) => {
    const live = element.closest('[aria-live]')?.getAttribute('aria-live')
    return element.getAttribute('role') === 'status' || live === 'polite' || live === 'assertive'
  })
  expect(isLive, '搜索或筛选改变记录数量时，数量文字应使用 role=status 或 aria-live').toBe(true)
  const clearSearch = page.getByRole('button', { name: '清空搜索', exact: true })
  await clearSearch.focus()
  await clearSearch.press('Enter')
  await expect(page.getByRole('searchbox', { name: '搜索卦记', exact: true })).toHaveValue('')
  await expect(page.locator('.history-row')).toHaveCount(recordCount)
  const onlyBookmarks = page.getByRole('button', { name: '只看收藏', exact: true })
  await onlyBookmarks.focus()
  await onlyBookmarks.press('Enter')
  await expect(onlyBookmarks).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.history-row')).toHaveCount(1)
  await expect(page.getByRole('heading', { name: questions[0], exact: true })).toBeVisible()
  // 非空的收藏筛选没有“清除筛选”按钮；同一 aria-pressed 切换操作应能用键盘撤销。
  await onlyBookmarks.focus()
  await onlyBookmarks.press('Enter')
  await expect(onlyBookmarks).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.history-row')).toHaveCount(recordCount)
})

test('小屏键盘导航把焦点交给新页面内容，而不是留在旧导航链接', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await visit(page)
  await page.getByRole('link', { name: '我的卦记', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expectContentDestination(page, '我的卦记')
  await expect(page.getByRole('navigation', { name: '主要导航', exact: true }).getByRole('link', { name: '我的卦记', exact: true })).toHaveAttribute('aria-current', 'page')
  await page.keyboard.press('Tab')
  await expectKeyboardFocus(page.getByRole('button', { name: '导入卦记', exact: true }))

  await page.getByRole('link', { name: '古法说明', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expectContentDestination(page, '古法说明')
  await page.keyboard.press('Tab')
  await expectKeyboardFocus(page.getByRole('button', { name: '起卦的三个算式', exact: true }))
  await page.getByRole('link', { name: '日常起卦', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expectContentDestination(page)
  await page.keyboard.press('Tab')
  await expectKeyboardFocus(page.getByRole('button', { name: '日常', exact: true }))
})

test('古法说明目录以键盘定位具名章节，内容和焦点轮廓保持可见', async ({ page }) => {
  await visit(page, 'guide')
  for (const [buttonName, heading] of [
    ['本版明确约定', '本版明确约定'],
    ['准确性与边界', '准确性与边界'],
    ['来源与本地隐私', '来源与本地隐私'],
  ]) {
    const jump = page.getByRole('button', { name: buttonName, exact: true })
    await jump.focus()
    await jump.press('Enter')
    const section = page.getByRole('region', { name: heading, exact: true })
    await expectKeyboardFocus(section)
    await expect(section.getByRole('heading', { name: heading, exact: true })).toBeVisible()
  }
  await page.keyboard.press('Tab')
  await expectKeyboardFocus(page.getByRole('link', { name: '《梅花易数》卷一原文', exact: true }))
  await page.keyboard.press('Shift+Tab')
  // 非顺序聚焦的章节目标不应劫持 Shift+Tab；浏览器按正常文档顺序返回上一个操作。
  await expectKeyboardFocus(page.locator('.classical-example').nth(1).getByRole('button', { name: '载入算例', exact: true }))
})

test('减少动画覆盖真实加载、结果、通知和焦点，而非只检查媒体查询', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.install({ time: new Date('2025-01-16T08:00:00Z') })
  await page.clock.pauseAt(new Date('2025-01-16T08:00:01Z'))
  await visit(page)
  await expect.poll(() => page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true)
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe('auto')
  await expectNoMotion(page)

  await page.getByRole('textbox', { name: /你的问题/ }).fill(KNOWN_QUESTION)
  await page.locator('#cast-time').fill(KNOWN_DATETIME)
  const submit = page.getByRole('button', { name: '起一卦', exact: true })
  await submit.focus()
  await submit.press('Enter')
  const loading = page.getByRole('button', { name: '正在排盘', exact: true })
  await expect(loading).toBeVisible()
  await expect(loading).toBeDisabled()
  await expect(loading.locator('.spinner')).toBeVisible()
  await expectNoMotion(page)
  await page.clock.runFor(250)
  const result = page.locator('#result-panel')
  await expect(page.locator('#result-title')).toHaveText(KNOWN_QUESTION)
  for (let index = 0; index < 8 && !await result.evaluate((element) => element === document.activeElement); index += 1) {
    // 结果提交与 passive effect 可能分属不同批次；在受控时钟内推进真实帧，不用睡眠。
    await page.clock.runFor(32)
  }
  await expect(result).toBeFocused()
  await expect(page.locator('.toast[role="status"]')).toContainText(/已保存|已生成/)
  await expectNoMotion(page)
  const bounds = await result.boundingBox()
  const header = await page.locator('.app-header').boundingBox()
  expect(bounds!.y, '小屏生成结果后焦点目标不应完全藏在固定页头后面').toBeGreaterThanOrEqual(header!.height)
  expect(bounds!.y, '生成结果后键盘用户应能看到获得焦点的区域').toBeLessThan(812)

  const normalTab = page.getByRole('tab', { name: '卦意解读', exact: true })
  await normalTab.focus()
  await normalTab.press('ArrowRight')
  await expectKeyboardFocus(page.getByRole('tab', { name: '卦辞爻辞', exact: true }))
  await expectNoMotion(page)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect.poll(() => page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(false)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expectNoMotion(page)
})

for (const viewport of [{ width: 1280, height: 900 }, { width: 375, height: 812 }]) {
  test(`WCAG AA 自动扫描覆盖 ${viewport.width}px 起卦、历法展开与错误状态`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.setViewportSize(viewport)
    await visit(page)
    await expect(page.locator('#result-title')).toHaveCount(0)
    await expectWcagClean(page, `${viewport.width}px 起卦初始态`)
    const rules = page.locator('.rules-details summary')
    await rules.focus()
    await rules.press('Enter')
    await page.getByLabel('时间换算', { exact: true }).selectOption('trueSolar')
    const longitude = page.locator('#longitude')
    const submit = page.getByRole('button', { name: '起一卦', exact: true })
    await longitude.fill('181')
    await submit.focus()
    await submit.press('Enter')
    await expectAssociatedError(page, longitude, 'longitude-error', /180/)
    await expectWcagClean(page, `${viewport.width}px 真太阳时错误与规则展开态`)
    await longitude.fill('120')
    await expectErrorCleared(longitude, 'longitude-help')

    const objectMethod = page.getByRole('button', { name: '物数起卦', exact: true })
    await objectMethod.focus()
    await objectMethod.press('Enter')
    await page.locator('#object-number').fill('0')
    await submit.focus()
    await submit.press('Enter')
    await expectAssociatedError(page, page.locator('#object-number'), 'object-number-error', /1.*999999999/)
    await expectWcagClean(page, `${viewport.width}px 物数错误态`)
    await page.locator('#object-number').fill('3')
    await expectErrorCleared(page.locator('#object-number'), 'object-number-help')
  })
}

test('WCAG AA 自动扫描覆盖结果三种页签、复盘、筛选空态与确认窗口', async ({ page }) => {
  test.setTimeout(120_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await visit(page)
  await generateCast(page, '今天的一个小提醒，我该注意什么？')
  for (const label of ['卦意解读', '卦辞爻辞', '演算过程']) {
    const tab = page.getByRole('tab', { name: label, exact: true })
    await tab.focus()
    await tab.press('Enter')
    await expect(page.getByRole('tabpanel')).toHaveAccessibleName(label)
    await expectWcagClean(page, `生成结果：${label}`)
  }
  const reflection = page.locator('.reflection-editor summary')
  await reflection.focus()
  await reflection.press('Enter')
  await page.getByRole('textbox', { name: '我的想法', exact: true }).fill('先核实信息，再做选择。')
  const helpful = page.getByRole('button', { name: '有帮助', exact: true })
  await helpful.focus()
  await helpful.press('Enter')
  await expect(helpful).toHaveAttribute('aria-pressed', 'true')
  await expectWcagClean(page, '复盘编辑状态')
  const save = page.getByRole('button', { name: '保存复盘', exact: true })
  await save.focus()
  await save.press('Enter')
  await expect(page.getByRole('button', { name: '复盘已保存', exact: true })).toBeDisabled()
  await expect(page.locator('.toast[role="status"]')).toContainText('复盘已保存')
  await expectWcagClean(page, '复盘保存与通知状态')

  await visit(page, 'history')
  await expect(page.locator('.history-row')).toHaveCount(1)
  await expectWcagClean(page, '有记录的卦记页')
  await page.getByRole('searchbox', { name: '搜索卦记', exact: true }).fill('绝不匹配的观梅记录')
  await expect(page.getByRole('heading', { name: '没有匹配的卦记', exact: true })).toBeVisible()
  await expectWcagClean(page, '搜索无匹配状态')
  const reset = page.getByRole('button', { name: '清除筛选', exact: true })
  await reset.focus()
  await reset.press('Enter')
  const clear = page.getByRole('button', { name: '清空卦记', exact: true })
  await clear.focus()
  await clear.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await expectWcagClean(page, '清空确认窗口打开状态')
  await page.keyboard.press('Escape')
  await expectKeyboardFocus(clear)
  await visit(page, 'guide')
  await expectWcagClean(page, '古法说明完整页面')
})

test('WCAG AA 自动扫描覆盖小屏空卦记、损坏存储及多宽度主要页面', async ({ page }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 375, height: 812 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await visit(page, 'history')
  await expect(page.getByRole('heading', { name: '还没有卦记', exact: true })).toBeVisible()
  await expectWcagClean(page, '375px 空卦记状态')
  await page.evaluate((key) => localStorage.setItem(key, '{broken'), HISTORY_KEY)
  await page.reload()
  await expect(page.locator('.storage-warning')).toContainText(/暂不覆盖|没有被覆盖|未被覆盖|没有被改写|未被改写|不(?:会|能|自动)覆盖/)
  await expectWcagClean(page, '375px 损坏存储保护状态')
  const replace = page.getByRole('button', { name: '确认后重置存储', exact: true })
  await replace.focus()
  await replace.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await expectWcagClean(page, '375px 替换存储确认窗口')
  await page.keyboard.press('Escape')
  await expectKeyboardFocus(replace)
  expect(await page.evaluate((key) => localStorage.getItem(key), HISTORY_KEY)).toBe('{broken')

  await visit(page, 'guide')
  await expectWcagClean(page, '375px 古法说明页面')
  const privacy = page.getByRole('button', { name: '来源与本地隐私', exact: true })
  await privacy.focus()
  await privacy.press('Enter')
  await expect(page.getByRole('region', { name: '来源与本地隐私', exact: true })).toBeFocused()
  await expectWcagClean(page, '375px 键盘定位隐私章节状态')
  for (const width of [320, 414, 768]) {
    await page.setViewportSize({ width, height: 900 })
    for (const route of ['cast', 'history', 'guide'] as const) {
      await visit(page, route)
      await expectWcagClean(page, `${width}px ${route}，含损坏存储提示`)
    }
  }
})
