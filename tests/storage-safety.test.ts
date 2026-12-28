import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { chromium, expect as browserExpect, type Browser, type BrowserContext, type Page } from '@playwright/test'
import react from '@vitejs/plugin-react'
import { createServer, type ViteDevServer } from 'vite'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { validateDraft } from '../src/components/CastingForm'
import { createCast, exampleCast } from '../src/lib/meihua'
import { DEFAULT_RULES, type CastDraft, type CastRecord, type Category, type RuleSettings } from '../src/lib/types'
import {
  DRAFT_KEY, HISTORY_KEY, MAX_RECORDS, SETTINGS_KEY, exportRecords,
  loadDraft, loadHistory, loadRules, parseImportedRecords, safeLocalStorage, saveDraft, saveHistory,
} from '../src/lib/storage'

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial))
  const gets: string[] = []
  const sets: string[] = []
  return {
    values, gets, sets,
    getItem(key: string) { gets.push(key); return values.get(key) ?? null },
    setItem(key: string, value: string) { sets.push(key); values.set(key, value) },
  }
}

function makeRecord(overrides: { id?: string; question?: string; category?: Category } = {}): CastRecord {
  return createCast(
    { method: 'time', datetime: '2025-01-16T16:00', options: { ...DEFAULT_RULES, dayBoundary: 'midnight' } },
    { id: overrides.id ?? 'safety-1', question: overrides.question ?? '换工作前，我该确认什么？🙂', category: overrides.category ?? '工作', createdAt: '2025-01-16T08:00:00.000Z' },
  )
}

function makeDraft(overrides: Partial<CastDraft> = {}): CastDraft {
  return {
    question: '这次选择要核实哪些事实？', category: '选择', method: 'number',
    datetime: '2025-01-16T16:00', upperNumber: '6', lowerNumber: '8', objectNumber: '',
    options: { ...DEFAULT_RULES, dayBoundary: 'midnight' }, ...overrides,
  }
}

function makeRules(overrides: Partial<RuleSettings> = {}): RuleSettings {
  return { ...DEFAULT_RULES, dayBoundary: 'midnight', leapMonth: 'next', monthBasis: 'solar', solarTime: 'trueSolar', longitude: 116.4, ...overrides }
}

const currentRecord = makeRecord({ id: 'current-1', question: '已有卦记要保留原来的编号和复盘。' })

describe('读取保护与存储键隔离', () => {
  it('历史、草稿与规则分别读写自己的键，不触碰相邻键', () => {
    const original = {
      [HISTORY_KEY]: JSON.stringify([currentRecord]),
      [DRAFT_KEY]: JSON.stringify(makeDraft()),
      [SETTINGS_KEY]: JSON.stringify(makeRules()),
      'unrelated.user-data': 'do not touch',
    }
    const storage = memoryStorage(original)
    expect(loadHistory(storage)).toEqual({ records: [currentRecord], warning: null })
    expect(storage.gets).toEqual([HISTORY_KEY])
    expect(loadDraft(storage)).toEqual(makeDraft())
    expect(loadRules(storage)).toEqual(makeRules())
    expect(storage.sets).toEqual([])
    expect(Object.fromEntries(storage.values)).toEqual(original)

    const nextDraft = makeDraft({ question: '新的草稿' })
    const nextRules = makeRules({ longitude: 121.5 })
    const nextRecord = makeRecord({ id: 'safety-2', question: '新增卦记' })
    saveDraft(storage, nextDraft)
    expect(storage.values.get(HISTORY_KEY)).toBe(original[HISTORY_KEY])
    expect(storage.values.get(SETTINGS_KEY)).toBe(original[SETTINGS_KEY])
    saveHistory(storage, [nextRecord])
    expect(storage.values.get(DRAFT_KEY)).toBe(JSON.stringify(nextDraft))
    expect(storage.values.get(SETTINGS_KEY)).toBe(original[SETTINGS_KEY])
    storage.setItem(SETTINGS_KEY, JSON.stringify(nextRules))
    expect(storage.values.get(DRAFT_KEY)).toBe(JSON.stringify(nextDraft))
    expect(loadHistory(storage).records).toEqual([nextRecord])
    expect(storage.values.get('unrelated.user-data')).toBe('do not touch')
  })

  it.each(['', '{broken', '[] trailing-garbage', 'null', '{"records":[]}', '42', '"文字"'])('损坏或非数组历史 %s 返回警告且原文不写入', (raw) => {
    const storage = memoryStorage({ [HISTORY_KEY]: raw, [DRAFT_KEY]: JSON.stringify(makeDraft()) })
    expect(loadHistory(storage).records).toEqual([])
    expect(loadHistory(storage).warning).toMatch(/原始存储没有被(?:覆盖|改写)/)
    expect(storage.values.get(HISTORY_KEY)).toBe(raw)
    expect(storage.sets).toEqual([])
    expect(storage.gets).toEqual([HISTORY_KEY, HISTORY_KEY])
    expect(loadDraft(storage)).toEqual(makeDraft())
  })

  it.each(['{broken', 'null', '[]', '{"question":42}', '"文字"'])('无效草稿 %s 不覆盖草稿、规则或历史', (raw) => {
    const historyRaw = JSON.stringify([currentRecord])
    const rulesRaw = JSON.stringify(makeRules())
    const storage = memoryStorage({ [DRAFT_KEY]: raw, [SETTINGS_KEY]: rulesRaw, [HISTORY_KEY]: historyRaw })
    expect(loadDraft(storage)).toBeNull()
    expect(loadRules(storage)).toEqual(makeRules())
    expect(loadHistory(storage).records).toEqual([currentRecord])
    expect(storage.values.get(DRAFT_KEY)).toBe(raw)
    expect(storage.values.get(SETTINGS_KEY)).toBe(rulesRaw)
    expect(storage.values.get(HISTORY_KEY)).toBe(historyRaw)
    expect(storage.sets).toEqual([])
  })

  it.each(['{broken', 'null', '[]', '{"dayBoundary":"unknown"}', '{"longitude":"120"}'])('无效规则 %s 不覆盖原设置，也不妨碍草稿与历史', (raw) => {
    const draftRaw = JSON.stringify(makeDraft())
    const historyRaw = JSON.stringify([currentRecord])
    const storage = memoryStorage({ [SETTINGS_KEY]: raw, [DRAFT_KEY]: draftRaw, [HISTORY_KEY]: historyRaw })
    expect(loadRules(storage)).toBeNull()
    expect(loadDraft(storage)).toEqual(makeDraft())
    expect(loadHistory(storage)).toEqual({ records: [currentRecord], warning: null })
    expect(storage.values.get(SETTINGS_KEY)).toBe(raw)
    expect(storage.values.get(DRAFT_KEY)).toBe(draftRaw)
    expect(storage.values.get(HISTORY_KEY)).toBe(historyRaw)
    expect(storage.sets).toEqual([])
  })

  it('读取被禁用与空间不足分开处理，失败写入不删除旧数据', () => {
    const historyRaw = JSON.stringify([currentRecord])
    const draftRaw = JSON.stringify(makeDraft())
    const quota = new DOMException('空间不足', 'QuotaExceededError')
    const writes: string[] = []
    const storage = {
      getItem: (key: string) => key === HISTORY_KEY ? historyRaw : draftRaw,
      setItem: (key: string) => { writes.push(key); throw quota },
    }
    expect(() => saveHistory(storage, [makeRecord({ id: 'new-record' })])).toThrow(quota)
    expect(() => saveDraft(storage, makeDraft({ question: '未保存的新问题' }))).toThrow(quota)
    expect(writes).toEqual([HISTORY_KEY, DRAFT_KEY])
    expect(storage.getItem(HISTORY_KEY)).toBe(historyRaw)
    expect(storage.getItem(DRAFT_KEY)).toBe(draftRaw)
    const denied = { getItem: () => { throw new DOMException('禁止访问', 'SecurityError') } }
    expect(loadHistory(denied).records).toEqual([])
    expect(loadHistory(denied).warning).toMatch(/原始存储没有被(?:覆盖|改写)/)
    expect(loadDraft(denied)).toBeNull()
    expect(loadRules(denied)).toBeNull()
  })

  it('存储探测本身被禁用时返回 null，可用探测不写入用户键', () => {
    const storage = memoryStorage({ 'unrelated.user-data': 'keep' })
    vi.stubGlobal('window', { localStorage: storage })
    expect(safeLocalStorage()).toBe(storage)
    expect(storage.sets).toEqual([])
    expect(storage.values.get('unrelated.user-data')).toBe('keep')
    vi.stubGlobal('window', { get localStorage() { throw new DOMException('禁止访问', 'SecurityError') } })
    expect(safeLocalStorage()).toBeNull()
    vi.stubGlobal('window', { localStorage: { getItem: () => { throw new DOMException('禁止读取', 'SecurityError') } } })
    expect(safeLocalStorage()).toBeNull()
    vi.unstubAllGlobals()
  })

  it('达到与超过历史上限不悄悄截断，仍可导出和删除旧记录', () => {
    const atLimit = Array.from({ length: MAX_RECORDS }, (_, index) => makeRecord({ id: `stored-${index}`, question: `已有卦记 ${index}` }))
    const storage = memoryStorage({ [HISTORY_KEY]: JSON.stringify(atLimit) })
    expect(loadHistory(storage)).toEqual({ records: atLimit, warning: null })
    expect(exportRecords(loadHistory(storage).records)).toContain('stored-199')
    expect(() => saveHistory(storage, [...atLimit, currentRecord])).toThrow(/最多保存 200/)
    expect(storage.sets).toEqual([])
    const overLimit = [...atLimit, currentRecord]
    storage.setItem(HISTORY_KEY, JSON.stringify(overLimit))
    expect(loadHistory(storage)).toEqual({ records: overLimit, warning: expect.stringMatching(/超过 200 条上限.*导出与删除/) })
    saveHistory(storage, atLimit.slice(0, -1))
    expect(loadHistory(storage).records).toHaveLength(MAX_RECORDS - 1)
  })
})

describe('草稿、旧记录与恶意字段', () => {
  it.each([201, 10_000])('超长但可编辑的 %i 字草稿完整恢复，并显示问题修正约束', (length) => {
    const draft = makeDraft({ question: '问'.repeat(length) })
    const storage = memoryStorage()
    saveDraft(storage, draft)
    expect(loadDraft(storage)).toEqual(draft)
    expect(loadDraft(storage)?.question).toHaveLength(length)
    expect(validateDraft(loadDraft(storage)!).question).toContain('最多 200 字')
    expect(storage.sets).toEqual([DRAFT_KEY])
  })

  it('恢复的非法数字与日期仍是可修正草稿，而不是可执行起卦输入', () => {
    // 经度越界属于规则结构损坏，下一项明确拒绝，不把它放宽为“兼容”。
    for (const draft of [
      makeDraft({ upperNumber: '-1', lowerNumber: '9'.repeat(10_000) }),
      makeDraft({ method: 'object', objectNumber: '3e2<script>' }),
      makeDraft({ datetime: '2025-02-30T16:00' }),
    ]) {
      const storage = memoryStorage()
      saveDraft(storage, draft)
      const restored = loadDraft(storage)
      expect(restored).toEqual(draft)
      expect(Object.keys(validateDraft(restored!)).length).toBeGreaterThan(0)
    }
  })

  it('草稿字段类型、枚举与规则结构损坏时拒绝，不把缺字段的数据冒充旧版兼容', () => {
    const invalid: unknown[] = [
      null, [], { ...makeDraft(), question: null },
      { ...makeDraft(), question: '问'.repeat(10_001) },
      { ...makeDraft(), method: '__proto__' },
      { ...makeDraft(), category: '<script>' },
      { ...makeDraft(), datetime: 20250116 },
      { ...makeDraft(), upperNumber: 6 },
      { ...makeDraft(), lowerNumber: null },
      { ...makeDraft(), objectNumber: {} },
      { ...makeDraft(), options: null },
      { ...makeDraft(), options: { ...makeRules(), dayBoundary: 'yesterday' } },
      { ...makeDraft(), options: { ...makeRules(), longitude: '120' } },
      { ...makeDraft(), options: { ...makeRules(), longitude: 181 } },
    ]
    for (const value of invalid) {
      const raw = JSON.stringify(value)
      const storage = memoryStorage({ [DRAFT_KEY]: raw })
      expect(loadDraft(storage), JSON.stringify(value).slice(0, 160)).toBeNull()
      expect(storage.values.get(DRAFT_KEY)).toBe(raw)
      expect(storage.sets).toEqual([])
    }
  })

  it('当前完整记录与 v1 数组/导出格式兼容，不重建编号、笔记、收藏或时间', () => {
    const current: CastRecord = { ...currentRecord, createdAt: '2025-01-16T08:00:00+08:00', note: '已有复盘🙂', reflection: '待观察', bookmarked: true }
    const expected = JSON.parse(JSON.stringify(current)) as CastRecord
    const storage = memoryStorage({ [HISTORY_KEY]: JSON.stringify([current]) })
    expect(loadHistory(storage)).toEqual({ records: [expected], warning: null })
    expect(parseImportedRecords(exportRecords([current]))).toEqual([expected])
    expect(parseImportedRecords(JSON.stringify([current]))).toEqual([expected])
    expect(storage.sets).toEqual([])
    expect(parseImportedRecords(exportRecords([exampleCast('current-example')]))[0].id).toBe('current-example')
  })

  it('合法当前记录缺可选 inquiry 也能载入，并保留原编号、输入与复盘', () => {
    const optional = { ...currentRecord, note: '保留原复盘', reflection: '有帮助' as const, bookmarked: true }
    delete optional.inquiry
    const raw = JSON.stringify([optional])
    const storage = memoryStorage({ [HISTORY_KEY]: raw })
    const loaded = loadHistory(storage)
    expect(loaded.records).toHaveLength(1)
    expect(loaded.records[0]).toMatchObject({ id: optional.id, question: optional.question, input: optional.input, note: optional.note })
    expect(parseImportedRecords(raw)).toHaveLength(1)
    expect(storage.values.get(HISTORY_KEY)).toBe(raw)
    expect(storage.sets).toEqual([])
  })

  it('明确的旧版 meihua-1.0 记录可恢复原编号和复盘，不能因新增版本字段而失联', () => {
    // 本任务协作开始时实际契约：无 readingVersion、inquiry、reading.basis。
    // 原输入与所有既有演算字段保持一致；删去新增结构不是篡改卦象的测试。
    const old = JSON.parse(JSON.stringify(currentRecord)) as CastRecord
    delete old.readingVersion
    delete old.inquiry
    delete (old.reading as unknown as Record<string, unknown>).basis
    old.createdAt = '2025-01-16T08:00:00+08:00'
    old.note = '旧版留下的复盘🙂'
    old.reflection = '待观察'
    old.bookmarked = true
    const raw = JSON.stringify([old])
    const storage = memoryStorage({ [HISTORY_KEY]: raw })
    const restored = loadHistory(storage).records
    expect(restored).toHaveLength(1)
    expect(restored[0].migration?.notice).toContain('原存储没有被改写')
    expect(restored[0].reading.notices.join(' ')).toContain('原存储没有被改写')
    expect(restored[0]).toMatchObject({
      id: old.id, question: old.question, createdAt: old.createdAt,
      input: old.input, calendar: old.calendar, hexagram: old.hexagram,
      nuclear: old.nuclear, changed: old.changed, arithmetic: old.arithmetic,
      note: old.note, reflection: old.reflection, bookmarked: true,
    })
    const imported = parseImportedRecords(exportRecords([old]))
    expect(imported).toHaveLength(1)
    expect(imported[0]).toMatchObject({ id: old.id, question: old.question, note: old.note, bookmarked: true })
    expect(imported[0].migration?.notice).toContain('原存储没有被改写')
    expect(storage.values.get(HISTORY_KEY)).toBe(raw)
    expect(storage.sets).toEqual([])
  })

  it('旧结构也不能掩盖缺原输入、非法日期或篡改卦象', () => {
    const old = JSON.parse(JSON.stringify(currentRecord)) as CastRecord
    delete old.readingVersion
    delete old.inquiry
    delete (old.reading as unknown as Record<string, unknown>).basis
    const missingInput = { ...old, input: undefined }
    const invalidDate = { ...old, createdAt: '2025-02-30T08:00:00Z' }
    const tampered = { ...old, changed: { ...old.changed, fullName: '伪造卦象' } }
    const unknownVersion = { ...old, readingVersion: 'unknown-legacy' }
    for (const invalid of [missingInput, invalidDate, tampered, unknownVersion]) {
      const raw = JSON.stringify([invalid])
      const storage = memoryStorage({ [HISTORY_KEY]: raw })
      expect(loadHistory(storage).records).toEqual([])
      expect(() => parseImportedRecords(raw)).toThrow(/没有可识别|无法验证/)
      expect(storage.values.get(HISTORY_KEY)).toBe(raw)
      expect(storage.sets).toEqual([])
    }
  })

  it('损坏历史中的混合记录不载入，但合法旧记录仍可读且警告说明原文保留', () => {
    const raw = JSON.stringify([currentRecord, { ...currentRecord, id: 'corrupt', question: '  ' }, { ...currentRecord, id: 'tampered', movingLine: 6 }])
    const storage = memoryStorage({ [HISTORY_KEY]: raw })
    expect(loadHistory(storage).records).toEqual([currentRecord])
    expect(loadHistory(storage).warning).toMatch(/未载入.*原始存储仍保留/)
    expect(storage.values.get(HISTORY_KEY)).toBe(raw)
    expect(storage.sets).toEqual([])
  })

  it.each([
    { ...currentRecord, note: null },
    { ...currentRecord, note: '字'.repeat(1001) },
    { ...currentRecord, reflection: '已录取' },
    { ...currentRecord, bookmarked: 'false' },
    { ...currentRecord, id: '' },
    { ...currentRecord, id: 'x'.repeat(129) },
    { ...currentRecord, question: '  ' },
    { ...currentRecord, question: '问'.repeat(201) },
    { ...currentRecord, createdAt: 'not-a-date' },
    { ...currentRecord, createdAt: '2025' },
    { ...currentRecord, category: '管理员' },
    { ...currentRecord, movingLine: 2.5 },
    { ...currentRecord, algorithmVersion: 'unknown' },
  ])('拒绝恶意或损坏的元数据 %#', (invalid) => {
    expect(() => parseImportedRecords(JSON.stringify({ app: '观梅', version: 1, records: [invalid] }))).toThrow(/(?:没有可识别|无法验证).*已有记录未被修改/)
  })

  it.each([
    { ...currentRecord, changingLines: [1, 2] },
    { ...currentRecord, conventions: ['伪造约定'] },
    { ...currentRecord, arithmetic: { ...currentRecord.arithmetic, upper: { ...currentRecord.arithmetic.upper, total: 999 } } },
    { ...currentRecord, reading: { ...currentRecord.reading, actions: null } },
    { ...currentRecord, reading: { ...currentRecord.reading, notices: null } },
    { ...currentRecord, reading: { ...currentRecord.reading, movingText: { label: '初六', text: '伪造经文' } } },
    { ...currentRecord, reading: { ...currentRecord.reading, reflection: '<img src=x onerror=alert(1)>' } },
  ])('不接受以兼容为名的损坏算式、约定或解读 %#', (invalid) => {
    expect(() => parseImportedRecords(JSON.stringify([invalid]))).toThrow(/没有可识别|无法验证/)
    const storage = memoryStorage({ [HISTORY_KEY]: JSON.stringify([invalid]) })
    expect(loadHistory(storage).records).toEqual([])
    expect(storage.sets).toEqual([])
  })

  it('原型字段不污染全局，也不能混入可信草稿与规则的返回对象', () => {
    const marker = 'storageSafetyPolluted'
    const draft = makeDraft()
    const rules = makeRules()
    const polluted = { [marker]: true }
    const draftStorage = memoryStorage({ [DRAFT_KEY]: JSON.stringify({ ...draft, ['__proto__']: polluted, injected: 'untrusted' }) })
    const ruleStorage = memoryStorage({ [SETTINGS_KEY]: JSON.stringify({ ...rules, ['__proto__']: polluted, injected: 'untrusted' }) })
    expect(loadDraft(draftStorage)).toEqual(draft)
    expect(loadRules(ruleStorage)).toEqual(rules)
    expect(Object.hasOwn(loadDraft(draftStorage)!, '__proto__')).toBe(false)
    expect(Object.hasOwn(loadRules(ruleStorage)!, '__proto__')).toBe(false)
    expect(Object.prototype).not.toHaveProperty(marker)
  })
  it('历史根对象的恶意原型字段不应进入可信返回结果', () => {
    const marker = 'storageHistoryPolluted'
    const polluted = { ...currentRecord, ['__proto__']: { [marker]: true }, injected: 'untrusted' }
    const raw = JSON.stringify([polluted])
    const storage = memoryStorage({ [HISTORY_KEY]: raw })
    const loaded = loadHistory(storage)
    // 白名单净化后可读，或带警告明确拒绝，均是安全结果；不能载入恶意扩展字段。
    if (loaded.records.length === 0) {
      expect(loaded.warning).toMatch(/未载入.*原始存储仍保留/)
      expect(() => parseImportedRecords(raw)).toThrow(/没有可识别|无法验证/)
    } else {
      expect(loaded.records).toEqual([currentRecord])
      expect(Object.hasOwn(loaded.records[0], '__proto__')).toBe(false)
      expect(parseImportedRecords(raw)).toEqual([currentRecord])
    }
    expect(Object.prototype).not.toHaveProperty(marker)
    expect(storage.values.get(HISTORY_KEY)).toBe(raw)
    expect(storage.sets).toEqual([])
  })

  it('非法历史载荷不能通过保存接口覆盖已有合法原文', () => {
    const raw = JSON.stringify([currentRecord])
    const storage = memoryStorage({ [HISTORY_KEY]: raw })
    for (const invalid of [{ ...currentRecord, question: '' }, { ...currentRecord, reading: null }, null]) {
      expect(() => saveHistory(storage, [invalid] as unknown as CastRecord[])).toThrow()
      expect(storage.values.get(HISTORY_KEY)).toBe(raw)
    }
    expect(storage.sets).toEqual([])
  })
})

describe('导入格式、数量与大小上限', () => {
  it('错误 JSON、空文件与混合损坏记录都原子拒绝，不调用存储写入', () => {
    expect(() => parseImportedRecords('{broken')).toThrow(/有效的 JSON/)
    expect(() => parseImportedRecords('')).toThrow(/有效的 JSON/)
    for (const text of ['null', '{}', '[]', '{"records":[]}', '{"records":null}']) {
      expect(() => parseImportedRecords(text)).toThrow(/没有可识别|无法验证/)
    }
    const damaged = { ...currentRecord, reading: null }
    expect(() => parseImportedRecords(exportRecords([currentRecord, damaged] as unknown as CastRecord[]))).toThrow(/已有记录未被修改/)
  })

  it('可识别 200 条完整记录，拒绝 201 条而不截断', () => {
    const atLimit = Array.from({ length: MAX_RECORDS }, (_, index) => makeRecord({ id: `import-${index}`, question: `导入记录 ${index}` }))
    expect(parseImportedRecords(exportRecords(atLimit))).toHaveLength(MAX_RECORDS)
    expect(() => parseImportedRecords(exportRecords([...atLimit, currentRecord]))).toThrow(/超过 200 条.*原记录未被修改/)
  })

  it('超大导入在解析前拒绝', () => {
    expect(() => parseImportedRecords(' '.repeat(5_000_001))).toThrow(/文件过大/)
  })

  it('5 MB 上限必须按 UTF-8 实际体积而非字符数计算', () => {
    // 同为 170 万字，这里超过 5_000_000 字节；应兑现错误文案里的 5 MB 上限。
    const text = '汉'.repeat(1_700_000) + exportRecords([currentRecord])
    expect(text.length).toBeLessThan(5_000_000)
    expect(new TextEncoder().encode(text).byteLength).toBeGreaterThan(5_000_000)
    expect(() => parseImportedRecords(text)).toThrow(/文件过大/)
  })
})

// 浏览器测试使用自己的临时服务与独立上下文，只访问回环地址；不连接或覆盖用户 5173 数据。
let server: ViteDevServer
let browser: Browser
let origin: string

beforeAll(async () => {
  server = await createServer({
    root: fileURLToPath(new URL('../', import.meta.url)),
    configFile: false,
    plugins: [react()],
    cacheDir: join(tmpdir(), 'guanmei-storage-safety-vite'),
    logLevel: 'silent',
    server: { host: '127.0.0.1', port: 0, strictPort: false, hmr: false, watch: null },
  })
  await server.listen()
  const address = server.httpServer?.address()
  if (!address || typeof address === 'string') throw new Error('无法创建独立本地测试服务')
  origin = `http://127.0.0.1:${address.port}`
  browser = await chromium.launch({ channel: 'chrome', headless: true })
}, 30_000)

afterAll(async () => {
  await Promise.race([
    Promise.allSettled([server?.close(), browser?.close()]),
    new Promise((resolve) => setTimeout(resolve, 5_000)),
  ])
}, 10_000)

type AppOptions = { seed?: Record<string, string>; path?: string; failure?: 'denied' | 'quota' }

async function openApp(context: BrowserContext, errors: string[], options: AppOptions = {}): Promise<Page> {
  const page = await context.newPage()
  page.setDefaultTimeout(5_000)
  page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript(({ entries, failure }) => {
    if (failure === 'denied') {
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        get: () => { throw new DOMException('测试环境禁止本地存储', 'SecurityError') },
      })
      return
    }
    if (!sessionStorage.getItem('guanmei.storage-safety-seeded')) {
      for (const [key, value] of entries) localStorage.setItem(key, value)
      sessionStorage.setItem('guanmei.storage-safety-seeded', '1')
    }
    if (failure === 'quota') {
      const original = Storage.prototype.setItem
      Storage.prototype.setItem = function (key, value) {
        if (key === 'guanmei.records.v1' || key === 'guanmei.draft.v1') {
          throw new DOMException('测试环境空间不足', 'QuotaExceededError')
        }
        return original.call(this, key, value)
      }
    }
  }, { entries: Object.entries(options.seed ?? {}), failure: options.failure ?? null })
  await page.goto(`${origin}${options.path ?? '/#/cast'}`)
  await browserExpect(page.locator('main h1')).toBeVisible()
  return page
}

async function appContext() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' })
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url())
    return url.origin === origin ? route.continue() : route.abort()
  })
  return context
}

async function withApp(options: AppOptions, run: (page: Page, context: BrowserContext) => Promise<void>) {
  const context = await appContext()
  const errors: string[] = []
  try {
    const page = await openApp(context, errors, options)
    await run(page, context)
    expect(errors, '应用不能因异常存储或导入产生未处理错误').toEqual([])
  } finally { await context.close() }
}

async function rawStored(page: Page, key: string): Promise<string | null> {
  return page.evaluate((name) => localStorage.getItem(name), key)
}

async function uploadRecords(page: Page, records: CastRecord[]) {
  await page.getByLabel('选择要导入的观梅卦记文件').setInputFiles({
    name: 'storage-safety.json', mimeType: 'application/json', buffer: Buffer.from(exportRecords(records)),
  })
}

describe('真实应用中的存储安全', () => {
  it.each([201, 10_000])('真实恢复 %i 字超长草稿，刷新不丢问题且能显示修正提示', async (length) => {
    const draft = makeDraft({ question: '问'.repeat(length) })
    await withApp({ seed: { [DRAFT_KEY]: JSON.stringify(draft) } }, async (page) => {
      await browserExpect(page.locator('#question')).toHaveValue(draft.question)
      await page.reload()
      await browserExpect(page.locator('#question')).toHaveValue(draft.question)
      await page.getByRole('button', { name: '起一卦', exact: true }).click()
      await browserExpect(page.locator('#question-error')).toContainText('最多 200 字')
      expect(await rawStored(page, DRAFT_KEY)).toBe(JSON.stringify(draft))
    })
  }, 30_000)

  it('修改草稿不能先以规则对象覆盖有效整份草稿', async () => {
    const draft = makeDraft({ question: '问'.repeat(201), inquiry: { subject: '本人', academicStage: '未指定' } })
    const question = '修改后的问题仍须保留报数与规则'
    await withApp({ seed: { [DRAFT_KEY]: JSON.stringify(draft) } }, async (page) => {
      await browserExpect(page.locator('#question')).toHaveValue(draft.question)
      await page.locator('#question').fill(question)
      await expect.poll(async () => rawStored(page, DRAFT_KEY), { timeout: 5_000 }).toBe(JSON.stringify({ ...draft, question }))
      const stored = JSON.parse((await rawStored(page, DRAFT_KEY))!) as CastDraft
      expect(stored.method).toBe('number')
      expect(stored.upperNumber).toBe('6')
      expect(stored.lowerNumber).toBe('8')
      expect(stored.options).toEqual(draft.options)
      expect(stored.inquiry).toEqual(draft.inquiry)
      expect(stored.datetime).toBe(draft.datetime)
      expect(stored.category).toBe(draft.category)
      await page.reload()
      await browserExpect(page.locator('#question')).toHaveValue(question)
    })
  }, 30_000)

  it('首次加载无法读取的原草稿也不能静默覆盖原文', async () => {
    await withApp({ seed: { [DRAFT_KEY]: '{broken-draft', [HISTORY_KEY]: JSON.stringify([currentRecord]), 'unrelated.user-data': 'keep' } }, async (page) => {
      await page.waitForTimeout(650)
      expect(await rawStored(page, DRAFT_KEY)).toBe('{broken-draft')
      expect(await rawStored(page, HISTORY_KEY)).toBe(JSON.stringify([currentRecord]))
      expect(await rawStored(page, 'unrelated.user-data')).toBe('keep')
    })
  }, 30_000)

  it('损坏原草稿须备份并明确确认才重置，取消和输入都不能偷换原文', async () => {
    const seed = { [DRAFT_KEY]: '{broken-draft', [HISTORY_KEY]: JSON.stringify([currentRecord]), 'unrelated.user-data': 'keep' }
    await withApp({ seed }, async (page) => {
      await browserExpect(page.locator('.storage-warning')).toContainText('暂不自动覆盖')
      await page.getByRole('button', { name: '确认后重置草稿', exact: true }).click()
      await browserExpect(page.getByRole('dialog')).toBeVisible()
      await page.getByRole('button', { name: '取消', exact: true }).click()
      expect(await rawStored(page, DRAFT_KEY)).toBe(seed[DRAFT_KEY])
      await page.locator('#question').fill('未确认的新问题')
      await page.waitForTimeout(650)
      expect(await rawStored(page, DRAFT_KEY)).toBe(seed[DRAFT_KEY])
      const downloadPromise = page.waitForEvent('download')
      await page.getByRole('button', { name: '备份原草稿', exact: true }).click()
      const backup = await downloadPromise
      expect(backup.suggestedFilename()).toContain('原始草稿备份')
      expect(await backup.failure()).toBeNull()
      expect(await rawStored(page, DRAFT_KEY)).toBe(seed[DRAFT_KEY])
      await page.getByRole('button', { name: '确认后重置草稿', exact: true }).click()
      await page.getByRole('button', { name: '确认替换草稿', exact: true }).click()
      await browserExpect(page.locator('.draft-status')).toHaveText('草稿已保存在此设备')
      expect(JSON.parse((await rawStored(page, DRAFT_KEY))!).question).toBe('未确认的新问题')
      expect(await rawStored(page, HISTORY_KEY)).toBe(seed[HISTORY_KEY])
      expect(await rawStored(page, 'unrelated.user-data')).toBe('keep')
    })
  }, 30_000)

  it('损坏设置不影响合法草稿与历史，也不会被无关操作覆盖', async () => {
    const draft = makeDraft()
    const seed = { [SETTINGS_KEY]: '{broken-rules', [DRAFT_KEY]: JSON.stringify(draft), [HISTORY_KEY]: JSON.stringify([currentRecord]), 'unrelated.user-data': 'keep' }
    await withApp({ seed }, async (page) => {
      await browserExpect(page.locator('#question')).toHaveValue(draft.question)
      await browserExpect(page.locator('#result-title')).toHaveText(currentRecord.question)
      await page.locator('#question').fill('只修改草稿')
      await expect.poll(async () => JSON.parse((await rawStored(page, DRAFT_KEY))!).question).toBe('只修改草稿')
      expect(await rawStored(page, SETTINGS_KEY)).toBe(seed[SETTINGS_KEY])
      expect(await rawStored(page, HISTORY_KEY)).toBe(seed[HISTORY_KEY])
      expect(await rawStored(page, 'unrelated.user-data')).toBe('keep')
    })
  }, 30_000)

  it('损坏原历史在备份、取消重置、导入与新增时始终受保护', async () => {
    const seed = { [HISTORY_KEY]: '{broken-history', [DRAFT_KEY]: JSON.stringify(makeDraft()) }
    await withApp({ seed, path: '/#/history' }, async (page) => {
      await browserExpect(page.locator('.storage-warning')).toContainText(/原始存储没有被(?:覆盖|改写)/)
      await page.getByRole('button', { name: '确认后重置存储' }).click()
      await page.getByRole('button', { name: '取消', exact: true }).click()
      expect(await rawStored(page, HISTORY_KEY)).toBe(seed[HISTORY_KEY])
      await uploadRecords(page, [makeRecord({ id: 'import-protected' })])
      await browserExpect(page.locator('.toast')).toContainText('原记录未被修改')
      expect(await rawStored(page, HISTORY_KEY)).toBe(seed[HISTORY_KEY])
      const downloadPromise = page.waitForEvent('download')
      await page.getByRole('button', { name: '备份原始存储' }).click()
      const backup = await downloadPromise
      expect(backup.suggestedFilename()).toContain('原始存储备份')
      expect(await backup.failure()).toBeNull()
      expect(await rawStored(page, HISTORY_KEY)).toBe(seed[HISTORY_KEY])
      await page.getByRole('link', { name: '日常起卦', exact: true }).click()
      await page.getByRole('button', { name: '查看「观梅占」算例', exact: true }).click()
      await browserExpect(page.locator('#result-title')).toBeVisible()
      await browserExpect(page.locator('.toast')).toContainText('暂未写入本地存储')
      expect(await rawStored(page, HISTORY_KEY)).toBe(seed[HISTORY_KEY])
    })
  }, 30_000)

  it('旧记录迁移候选在复盘、导入与备份时不改写原键，确认后才替换', async () => {
    const old = JSON.parse(JSON.stringify(currentRecord)) as CastRecord
    delete old.readingVersion
    delete old.inquiry
    delete (old.reading as unknown as Record<string, unknown>).basis
    old.note = '旧版原复盘'
    const seed = { [HISTORY_KEY]: JSON.stringify([old]), [DRAFT_KEY]: JSON.stringify(makeDraft()), [SETTINGS_KEY]: JSON.stringify(makeRules()), 'unrelated.user-data': 'keep' }
    await withApp({ seed, path: '/#/history' }, async (page) => {
      await browserExpect(page.locator('.storage-warning')).toContainText('迁移候选')
      await browserExpect(page.locator('.storage-warning')).toContainText('原存储未改写')
      await page.locator('.history-view-button').click()
      await page.locator('.reflection-editor summary').click()
      await page.getByLabel('我的想法').fill('迁移候选上的新复盘')
      await page.getByRole('button', { name: '保存复盘', exact: true }).click()
      await browserExpect(page.locator('.toast')).toContainText('暂未写入本地存储')
      expect(await rawStored(page, HISTORY_KEY)).toBe(seed[HISTORY_KEY])
      await page.getByRole('link', { name: /我的卦记/ }).click()
      await uploadRecords(page, [makeRecord({ id: 'migration-protected-import' })])
      await browserExpect(page.locator('.toast')).toContainText('原记录未被修改')
      expect(await rawStored(page, HISTORY_KEY)).toBe(seed[HISTORY_KEY])
      const downloadPromise = page.waitForEvent('download')
      await page.getByRole('button', { name: '备份原始存储' }).click()
      expect((await downloadPromise).suggestedFilename()).toContain('原始存储备份')
      expect(await rawStored(page, HISTORY_KEY)).toBe(seed[HISTORY_KEY])
      await page.getByRole('button', { name: '确认后重置存储' }).click()
      await page.getByRole('button', { name: '取消', exact: true }).click()
      expect(await rawStored(page, HISTORY_KEY)).toBe(seed[HISTORY_KEY])
      await page.getByRole('button', { name: '确认后重置存储' }).click()
      await page.getByRole('button', { name: '确认替换', exact: true }).click()
      const replaced = JSON.parse((await rawStored(page, HISTORY_KEY))!) as CastRecord[]
      expect(replaced).toHaveLength(1)
      expect(replaced[0].id).toBe(old.id)
      expect(replaced[0].note).toBe('迁移候选上的新复盘')
      expect(replaced[0].migration?.notice).toContain('原存储没有被改写')
      expect(await rawStored(page, DRAFT_KEY)).toBe(seed[DRAFT_KEY])
      expect(await rawStored(page, SETTINGS_KEY)).toBe(seed[SETTINGS_KEY])
      expect(await rawStored(page, 'unrelated.user-data')).toBe('keep')
    })
  }, 30_000)

  it('清空历史只清历史键，草稿、规则与其他本地数据保留', async () => {
    const seed = { [HISTORY_KEY]: JSON.stringify([currentRecord]), [DRAFT_KEY]: JSON.stringify(makeDraft({ question: '清空历史也不能删除当前草稿' })), [SETTINGS_KEY]: JSON.stringify(makeRules()), 'unrelated.user-data': 'keep' }
    await withApp({ seed, path: '/#/history' }, async (page) => {
      await page.getByRole('button', { name: '清空卦记', exact: true }).click()
      await browserExpect(page.getByRole('dialog')).toContainText('当前起卦草稿')
      await page.getByRole('button', { name: '确认清空历史', exact: true }).click()
      expect(await rawStored(page, HISTORY_KEY)).toBe('[]')
      expect(await rawStored(page, DRAFT_KEY)).toBe(seed[DRAFT_KEY])
      expect(await rawStored(page, SETTINGS_KEY)).toBe(seed[SETTINGS_KEY])
      expect(await rawStored(page, 'unrelated.user-data')).toBe('keep')
    })
  }, 30_000)

  it('导入已有编号保留本地笔记，重复导入不再新增', async () => {
    const local: CastRecord = { ...currentRecord, note: '保留本地复盘', reflection: '有帮助', bookmarked: true }
    const imported: CastRecord = { ...makeRecord({ id: local.id, question: '不能覆盖的问题' }), note: '不能覆盖的复盘' }
    const addition = makeRecord({ id: 'new-unique', question: '新增一条' })
    const seed = { [HISTORY_KEY]: JSON.stringify([local]) }
    await withApp({ seed, path: '/#/history' }, async (page) => {
      await uploadRecords(page, [imported, addition])
      await browserExpect(page.locator('.history-row')).toHaveCount(2)
      await browserExpect(page.locator('.toast')).toContainText('已导入 1 条，跳过 1 条重复记录')
      expect(JSON.parse((await rawStored(page, HISTORY_KEY))!)).toEqual([addition, local])
      await uploadRecords(page, [imported, addition])
      await browserExpect(page.locator('.toast')).toContainText('已导入 0 条，跳过 2 条重复记录')
      expect(JSON.parse((await rawStored(page, HISTORY_KEY))!)).toEqual([addition, local])
    })
  }, 30_000)

  it('同一导入文件中的相同重复编号也只合并一条', async () => {
    const first = makeRecord({ id: 'duplicate-in-file', question: '同编号相同内容' })
    const second = { ...first }
    await withApp({ seed: { [HISTORY_KEY]: '[]' }, path: '/#/history' }, async (page) => {
      await uploadRecords(page, [first, second])
      await browserExpect(page.locator('.history-row')).toHaveCount(1)
      await browserExpect(page.locator('.toast')).toContainText('已导入 1 条，跳过 1 条重复记录')
      expect(JSON.parse((await rawStored(page, HISTORY_KEY))!)).toEqual([first])
    })
  }, 30_000)

  it('同一文件同编号内容冲突时原子拒绝，不任选数据冒充兼容', async () => {
    const original = currentRecord
    const raw = JSON.stringify([original])
    const first = makeRecord({ id: 'conflicting-id', question: '同编号第一条' })
    const second = { ...makeRecord({ id: first.id, question: '同编号第二条' }), note: '不同复盘' }
    await withApp({ seed: { [HISTORY_KEY]: raw }, path: '/#/history' }, async (page) => {
      await uploadRecords(page, [first, second])
      await browserExpect(page.locator('.toast')).toContainText('同一编号有不同内容')
      await browserExpect(page.locator('.history-row')).toHaveCount(1)
      expect(await rawStored(page, HISTORY_KEY)).toBe(raw)
    })
  }, 30_000)

  it('合并后超限原子拒绝导入，不截断已有 200 条', async () => {
    const existing = Array.from({ length: MAX_RECORDS }, (_, index) => makeRecord({ id: `existing-${index}`, question: `已有记录 ${index}` }))
    const raw = JSON.stringify(existing)
    await withApp({ seed: { [HISTORY_KEY]: raw }, path: '/#/history' }, async (page) => {
      // 列表首批只渲染20条，但完整记录、导出与上限仍须保留200条。
      await browserExpect(page.locator('.history-row')).toHaveCount(20)
      await browserExpect(page.locator('.history-count-row [role="status"]')).toHaveText('共 200 条')
      await browserExpect(page.locator('.history-insights dd').first()).toHaveText('200')
      await uploadRecords(page, [makeRecord({ id: 'over-limit' })])
      await browserExpect(page.locator('.toast')).toContainText('合并后超过 200 条')
      expect(await rawStored(page, HISTORY_KEY)).toBe(raw)
      await browserExpect(page.locator('.history-row')).toHaveCount(20)
      // 错误提示可能覆盖工具条；按真实用户操作关闭它，不强制点击被遮挡的导出按钮。
      await page.getByRole('button', { name: '关闭提示', exact: true }).click()
      const downloadPromise = page.waitForEvent('download')
      await page.getByRole('button', { name: '导出卦记', exact: true }).click()
      const download = await downloadPromise
      const stream = await download.createReadStream()
      if (!stream) throw new Error('无法读取内存中的导出内容')
      const chunks: Buffer[] = []
      for await (const chunk of stream) chunks.push(Buffer.from(chunk))
      const exported = JSON.parse(Buffer.concat(chunks).toString('utf8')) as { records: CastRecord[] }
      expect(exported.records).toHaveLength(MAX_RECORDS)
      expect(new Set(exported.records.map((record) => record.id)).size).toBe(MAX_RECORDS)
      expect(exported.records.some((record) => record.id === 'existing-199')).toBe(true)
      await page.locator('.history-load-more button').click()
      await browserExpect(page.locator('.history-row')).toHaveCount(40)
      await browserExpect(page.locator('.history-count-row [role="status"]')).toHaveText('共 200 条')
      expect(await rawStored(page, HISTORY_KEY)).toBe(raw)
    })
  }, 30_000)

  it('本地存储被禁用仍可查看结果，并明确说明不会持久化', async () => {
    await withApp({ failure: 'denied' }, async (page) => {
      await browserExpect(page.locator('.global-warning')).toContainText('不允许本地存储')
      await browserExpect(page.locator('.draft-status')).toHaveText('草稿仅留在当前页面')
      await page.getByRole('button', { name: '查看「观梅占」算例', exact: true }).click()
      await browserExpect(page.locator('#result-title')).toBeVisible()
      await browserExpect(page.locator('.toast')).toContainText('暂未写入本地存储')
      await browserExpect(page.locator('.draft-status')).toHaveText('草稿仅留在当前页面')
      await browserExpect(page.locator('.result-actions .button').first()).toHaveText('保存卦记')
      await browserExpect(page.locator('.result-actions .button').first()).toBeEnabled()
    })
  }, 30_000)

  it('空间不足时显示失败，保留原历史与草稿，不假报保存成功', async () => {
    const seed = { [HISTORY_KEY]: JSON.stringify([currentRecord]), [DRAFT_KEY]: JSON.stringify(makeDraft()), 'unrelated.user-data': 'keep' }
    await withApp({ seed, failure: 'quota' }, async (page) => {
      await browserExpect(page.locator('.draft-status')).toHaveText('草稿仅留在当前页面')
      await page.getByRole('button', { name: '重新起卦', exact: true }).click()
      await page.getByRole('button', { name: '查看「观梅占」算例', exact: true }).click()
      await browserExpect(page.locator('#result-title')).toBeVisible()
      await browserExpect(page.locator('.toast')).toContainText('暂未写入本地存储')
      await browserExpect(page.locator('.global-warning')).toContainText('空间不足')
      await browserExpect(page.locator('.result-actions .button').first()).toHaveText('保存卦记')
      await browserExpect(page.locator('.result-actions .button').first()).toBeEnabled()
      for (const [key, value] of Object.entries(seed)) expect(await rawStored(page, key)).toBe(value)
    })
  }, 30_000)

  it('不同基线版本的两个标签页，草稿自动保存不能静默覆盖另一页版本', async () => {
    const context = await appContext()
    const errors: string[] = []
    const baseline = makeDraft({ question: '共同的草稿基线' })
    const seed = { [DRAFT_KEY]: JSON.stringify(baseline), [HISTORY_KEY]: JSON.stringify([currentRecord]), [SETTINGS_KEY]: JSON.stringify(makeRules()), 'unrelated.user-data': 'keep' }
    try {
      const pageB = await openApp(context, errors, { seed })
      const pageA = await openApp(context, errors)
      await browserExpect(pageA.locator('.draft-status')).toHaveText('草稿已保存在此设备')
      await browserExpect(pageB.locator('.draft-status')).toHaveText('草稿已保存在此设备')
      expect(await rawStored(pageA, DRAFT_KEY)).toBe(seed[DRAFT_KEY])
      await pageB.locator('#question').fill('草稿跨页探针-B')
      await browserExpect(pageB.locator('.draft-status')).toHaveText('草稿已保存在此设备')
      await expect.poll(async () => JSON.parse((await rawStored(pageB, DRAFT_KEY))!).question).toBe('草稿跨页探针-B')
      const storedB = (await rawStored(pageB, DRAFT_KEY))!
      await pageA.locator('#question').fill('草稿跨页探针-A')
      await pageA.waitForTimeout(650)
      // 两页都从同一旧基线加载；A 未读取 B 的新版本时，不能自动覆盖 B 已保存的原文。
      expect(JSON.parse((await rawStored(pageA, DRAFT_KEY))!).question).toBe('草稿跨页探针-B')
      expect(await rawStored(pageA, DRAFT_KEY)).toBe(storedB)
      expect(await rawStored(pageA, HISTORY_KEY)).toBe(seed[HISTORY_KEY])
      expect(await rawStored(pageA, SETTINGS_KEY)).toBe(seed[SETTINGS_KEY])
      expect(await rawStored(pageA, 'unrelated.user-data')).toBe('keep')
      expect(errors).toEqual([])
    } finally { await context.close() }
  }, 30_000)

  it('另一页改写已保存草稿后，原页不能继续假报草稿已持久化', async () => {
    const context = await appContext()
    const errors: string[] = []
    const baseline = makeDraft({ question: '共同的草稿基线' })
    const seed = { [DRAFT_KEY]: JSON.stringify(baseline), [HISTORY_KEY]: JSON.stringify([currentRecord]), 'unrelated.user-data': 'keep' }
    try {
      const pageB = await openApp(context, errors, { seed })
      await pageB.locator('#question').fill('草稿跨页探针-B')
      await browserExpect(pageB.locator('.draft-status')).toHaveText('草稿已保存在此设备')
      await expect.poll(async () => JSON.parse((await rawStored(pageB, DRAFT_KEY))!).question).toBe('草稿跨页探针-B')
      // A 从 B 的最新原文加载，再明确写入 A；本项不把这种正常写入误称为原始版本冲突。
      const pageA = await openApp(context, errors)
      await browserExpect(pageA.locator('#question')).toHaveValue('草稿跨页探针-B')
      await pageA.locator('#question').fill('草稿跨页探针-A')
      await browserExpect(pageA.locator('.draft-status')).toHaveText('草稿已保存在此设备')
      await expect.poll(async () => JSON.parse((await rawStored(pageA, DRAFT_KEY))!).question).toBe('草稿跨页探针-A')
      await browserExpect(pageB.locator('#question')).toHaveValue('草稿跨页探针-B')
      await browserExpect(pageB.locator('.draft-status')).toBeVisible()
      // B 的页面文字可留在内存中，但已保存声明必须撤销，并明确提示页面/存储不一致。
      await browserExpect(pageB.locator('.draft-status')).not.toHaveText('草稿已保存在此设备')
      expect(await rawStored(pageB, HISTORY_KEY)).toBe(seed[HISTORY_KEY])
      expect(await rawStored(pageB, 'unrelated.user-data')).toBe('keep')
      expect(errors).toEqual([])
    } finally { await context.close() }
  }, 30_000)

  it('旧标签页保存复盘不能覆盖另一标签页刚新增的卦记', async () => {
    const context = await appContext()
    const errors: string[] = []
    try {
      const original = { ...currentRecord, note: '原复盘' }
      const first = await openApp(context, errors, { seed: { [HISTORY_KEY]: JSON.stringify([original]) } })
      const second = await openApp(context, errors, { path: '/#/history' })
      await first.getByRole('button', { name: '重新起卦', exact: true }).click()
      await first.getByRole('button', { name: '查看「观梅占」算例', exact: true }).click()
      await browserExpect(first.locator('#result-title')).toBeVisible()
      const afterAddition = JSON.parse((await rawStored(first, HISTORY_KEY))!) as CastRecord[]
      expect(afterAddition).toHaveLength(2)
      const addedId = afterAddition[0].id
      await second.locator('.history-view-button').click()
      await second.locator('.reflection-editor summary').click()
      await second.getByLabel('我的想法').fill('旧页面新增的复盘')
      await second.getByRole('button', { name: '保存复盘', exact: true }).click()
      const storedAfterStaleSave = JSON.parse((await rawStored(second, HISTORY_KEY))!) as CastRecord[]
      expect(storedAfterStaleSave).toEqual(afterAddition)
      expect(storedAfterStaleSave.map((record) => record.id)).toContain(addedId)
      // 本实现选择安全拒绝：不丢另一页新增，不把仅页面中的修改假报已保存。
      await browserExpect(second.locator('.global-warning')).toContainText('另一个页面已更新本地卦记')
      await browserExpect(second.locator('.global-warning')).toContainText('本次未写入')
      await browserExpect(second.locator('.toast')).toContainText('暂未写入本地存储')
      await browserExpect(second.locator('.save-reflection')).toHaveText('复盘已记录')
      await browserExpect(second.locator('.result-actions .button').first()).toHaveText('保存卦记')
      await browserExpect(second.locator('.result-actions .button').first()).toBeEnabled()
      expect(errors).toEqual([])
    } finally { await context.close() }
  }, 30_000)

  it('导入问题和复盘中的脚本与 HTML 只显示文字，不执行请求', async () => {
    const question = '<img src="https://invalid.invalid/storage-xss" onerror="window.__storageSafetyXSS=1">'
    const note = '<script>window.__storageSafetyXSS=1</script>纯文本复盘'
    const malicious = { ...makeRecord({ id: 'text-only', question }), note }
    await withApp({ seed: { [HISTORY_KEY]: '[]' }, path: '/#/history' }, async (page) => {
      await uploadRecords(page, [malicious])
      await browserExpect(page.locator('.history-open')).toContainText(question)
      await browserExpect(page.locator('.history-note')).toContainText(note)
      await browserExpect(page.locator('main img[src*="storage-xss"], main script')).toHaveCount(0)
      await page.locator('.history-open').click()
      await browserExpect(page.locator('#result-title')).toHaveText(question)
      expect(await page.evaluate(() => (window as unknown as { __storageSafetyXSS?: number }).__storageSafetyXSS)).toBeUndefined()
      expect(JSON.parse((await rawStored(page, HISTORY_KEY))!)).toEqual([malicious])
    })
  }, 30_000)
})
