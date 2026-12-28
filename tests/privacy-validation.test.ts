import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defaultDraft, validateDraft } from '../src/components/CastingForm'
import { ExamReading } from '../src/components/ExamReading'
import { GuideView } from '../src/components/GuideView'
import { HistoryView } from '../src/components/HistoryView'
import { ResultPanel } from '../src/components/ResultPanel'
import { createExamReading } from '../src/lib/exam-reading'
import { computeCast, createCast } from '../src/lib/meihua'
import { DEFAULT_RULES } from '../src/lib/types'
import type { CastRecord } from '../src/lib/types'
import {
  DRAFT_KEY, HISTORY_KEY, MAX_RECORDS, SETTINGS_KEY,
  exportRecords, loadDraft, loadHistory, loadRules, parseImportedRecords,
  safeLocalStorage, saveDraft, saveHistory,
} from '../src/lib/storage'

// 所有测试使用合成数据和内存存储；不读取浏览器配置，不执行真实网络请求。
const deniedFetch = vi.fn((_input: unknown) => { throw new Error('本地隐私验证禁止网络请求') })

beforeEach(() => { vi.stubGlobal('fetch', deniedFetch) })
afterEach(() => {
  try { expect(deniedFetch).not.toHaveBeenCalled() }
  finally { vi.unstubAllGlobals(); vi.restoreAllMocks() }
})

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial))
  return {
    getItem: vi.fn((key: string) => values.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => { values.set(key, value) }),
    values,
  }
}

function makeRecord(question = '今天有什么值得留意？', note?: string): CastRecord {
  const record = createCast(
    { method: 'time', datetime: '2025-01-16T16:00', options: { ...DEFAULT_RULES, dayBoundary: 'midnight' } },
    { id: 'privacy-local-1', question, category: '日常', createdAt: '2025-01-16T08:00:00.000Z' },
  )
  return note === undefined ? record : { ...record, note }
}

const resultMarkup = (record: CastRecord) => renderToStaticMarkup(createElement(ResultPanel, {
  record, persisted: true,
  onSave: () => {}, onCopy: () => {}, onNew: () => {}, onUpdate: () => {}, onGuide: () => {},
}))

const historyMarkup = (record: CastRecord) => renderToStaticMarkup(createElement(HistoryView, {
  records: [record], warning: null,
  onOpen: () => {}, onDelete: () => {}, onCast: () => {}, onExport: () => {},
  onImport: () => {}, onClear: () => {}, onBackup: () => {}, onReset: () => {},
}))

function expectRejectedImport(text: string): void {
  expect(() => parseImportedRecords(text)).toThrow(/(?:没有可识别|无法验证)[\s\S]*(?:已有记录未被修改|原记录未被修改)/)
}

const ACADEMIC_SOURCES = [
  { label: '《梅花易数》卷一原文（维基文库）', url: 'https://zh.wikisource.org/wiki/%E6%A2%85%E8%8A%B1%E6%98%93%E6%95%B8/%E5%8D%B7%E4%B8%80' },
  { label: '《梅花易数》卷二原文（维基文库）', url: 'https://zh.wikisource.org/wiki/%E6%A2%85%E8%8A%B1%E6%98%93%E6%95%B8/%E5%8D%B7%E4%BA%8C' },
  { label: '《周易》经传原文（维基文库）', url: 'https://zh.wikisource.org/wiki/%E5%91%A8%E6%98%93' },
  { label: '《周易·蹇卦》原文（维基文库）', url: 'https://zh.wikisource.org/wiki/%E5%91%A8%E6%98%93/%E8%B9%87' },
  { label: '六十四卦离线白话经文数据（HarmonicOdyssey/zhouyi · MIT）', url: 'https://github.com/HarmonicOdyssey/zhouyi' },
] as const

const sourceHrefs = (html: string) => [...html.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map((match) => match[1])

describe('隐私边界：合成数据、内存存储、本地计算', () => {
  it('草稿、问题和笔记只写入对应的本地键，不写设置或其他站点数据', () => {
    const storage = memoryStorage({ unrelated: 'keep', [SETTINGS_KEY]: '{broken settings' })
    const question = '隐私探针：这句问题只应保存在本地。'
    const note = '隐私探针：这段复盘只应保存在本地。'
    const draft = { ...defaultDraft(), question, datetime: '2025-01-16T16:00' }
    const record = makeRecord(question, note)
    saveDraft(storage, draft)
    saveHistory(storage, [record])
    expect(storage.setItem.mock.calls.map(([key]) => key)).toEqual([DRAFT_KEY, HISTORY_KEY])
    expect(storage.getItem).not.toHaveBeenCalled()
    expect(storage.values.get('unrelated')).toBe('keep')
    expect(storage.values.get(SETTINGS_KEY)).toBe('{broken settings')
    expect(loadDraft(storage)?.question).toBe(question)
    expect(loadHistory(storage).records).toEqual([record])
  })

  it('探测 localStorage 可用性只读取探针，不创建新键或写入用户内容', () => {
    const storage = memoryStorage({ unrelated: 'unchanged' })
    vi.stubGlobal('window', { localStorage: storage })
    expect(safeLocalStorage()).toBe(storage)
    expect(storage.getItem).toHaveBeenCalledExactlyOnceWith('guanmei.storage-check')
    expect(storage.setItem).not.toHaveBeenCalled()
    expect([...storage.values]).toEqual([['unrelated', 'unchanged']])
  })

  it('草稿与规则恢复只返回已知字段，不保留原型键或未知网址数据', () => {
    const options = Object.defineProperty({ ...DEFAULT_RULES }, '__proto__', { value: { privacyPolluted: true }, enumerable: true })
    const draft = Object.defineProperty({
      ...defaultDraft(), question: '白名单净化探针', datetime: '2025-01-16T16:00',
      options, unknownSource: 'javascript:alert(1)',
    }, '__proto__', { value: { privacyPolluted: true }, enumerable: true })
    const rules = Object.defineProperty({ ...DEFAULT_RULES, unknownUrl: 'https://example.invalid/' }, '__proto__', { value: { privacyPolluted: true }, enumerable: true })
    const storage = memoryStorage({ [DRAFT_KEY]: JSON.stringify(draft), [SETTINGS_KEY]: JSON.stringify(rules) })
    const restored = loadDraft(storage)!
    expect(restored.question).toBe('白名单净化探针')
    expect(Object.hasOwn(restored, '__proto__')).toBe(false)
    expect(Object.hasOwn(restored.options, '__proto__')).toBe(false)
    expect(Object.hasOwn(restored, 'unknownSource')).toBe(false)
    expect(restored.options).toEqual({ ...DEFAULT_RULES })
    const restoredRules = loadRules(storage)!
    expect(restoredRules).toEqual({ ...DEFAULT_RULES })
    expect(Object.keys(restoredRules).sort()).toEqual(['dayBoundary', 'leapMonth', 'longitude', 'monthBasis', 'solarTime'])
    expect(Object.hasOwn(Object.prototype, 'privacyPolluted')).toBe(false)
    expect(storage.setItem).not.toHaveBeenCalled()
  })

  it('导出明确包含问题与笔记，导入原样保留而不把它们拼进网址', () => {
    const question = '只用于本地备份的私密问句？'
    const note = '只用于本地备份的复盘笔记。'
    const record = makeRecord(question, note)
    const exported = exportRecords([record])
    expect(JSON.parse(exported).records[0].question).toBe(question)
    expect(JSON.parse(exported).records[0].note).toBe(note)
    const imported = parseImportedRecords(exported)
    expect(imported).toEqual([record])
    expect(exported).not.toMatch(/javascript:/i)
    expect(exported).not.toMatch(/[?&](?:question|note)=/i)
    expect(JSON.stringify(record.input)).not.toContain(question)
    for (const source of record.reading.basis) {
      if (!source.sourceUrl) continue
      expect(source.sourceUrl).toMatch(/^https:\/\/(?:zh\.wikisource\.org|github\.com)\//)
      expect(source.sourceUrl).not.toContain(question)
      expect(new URL(source.sourceUrl).search).toBe('')
    }
    expect(resultMarkup(imported[0])).not.toMatch(/\b(?:href|src)="[^"]*私密问句/)
  })
})

describe('导入的文本渲染与原型边界', () => {
  it('导入的 HTML 问题与笔记在结果及卦记的 SSR 输出中仍是转义文字', () => {
    const question = '请问 <img src="https://example.invalid/privacy-probe" onerror="globalThis.__privacyProbe=1"><script>window.__privacyProbe=1</script>'
    const note = '<svg onload="globalThis.__privacyProbe=1"></svg> javascript:alert(1)'
    const record = makeRecord(question, note)
    const storage = memoryStorage()
    saveHistory(storage, [record])
    const imported = parseImportedRecords(exportRecords(loadHistory(storage).records))
    expect(imported[0].question).toBe(question)
    expect(imported[0].note).toBe(note)
    for (const html of [resultMarkup(imported[0]), historyMarkup(imported[0])]) {
      expect(html).toContain('&lt;script&gt;')
      expect(html).toContain('&lt;img')
      expect(html).not.toContain('<script>')
      expect(html).not.toContain('<img ')
      expect(html).not.toContain('<svg onload=')
      expect(html).not.toMatch(/\b(?:href|src)="javascript:/i)
    }
    expect(Object.hasOwn(globalThis, '__privacyProbe')).toBe(false)
  })

  it('链接式的用户文字不会被渲染为脚本链接或图片请求', () => {
    const record = makeRecord('javascript:alert(document.cookie)', 'data:text/html,<script>alert(1)</script>')
    const html = resultMarkup(record) + historyMarkup(record)
    expect(html).not.toMatch(/\b(?:href|src)="(?:javascript|data):/i)
    expect(html).not.toMatch(/<img\b|<script\b/i)
  })

  it('顶层原型数据不污染全局，记录中的 __proto__ 字段被拒绝且原存储不变', () => {
    const record = makeRecord()
    const ownPrototypeField = Object.defineProperty({ ...record }, '__proto__', {
      value: { privacyPolluted: true }, enumerable: true, configurable: true, writable: true,
    })
    const text = `{"__proto__":{"privacyPolluted":true},"records":${JSON.stringify([record])}}`
    const imported = parseImportedRecords(text)
    expect(imported).toHaveLength(1)
    expect(Object.getPrototypeOf(imported[0])).toBe(Object.prototype)
    expect(Object.hasOwn(imported[0], '__proto__')).toBe(false)
    expect(Object.hasOwn(Object.prototype, 'privacyPolluted')).toBe(false)
    expect(({} as Record<string, unknown>).privacyPolluted).toBeUndefined()
    expectRejectedImport(JSON.stringify({ records: [ownPrototypeField] }))
    const raw = JSON.stringify([ownPrototypeField])
    const storage = memoryStorage({ [HISTORY_KEY]: raw })
    expect(loadHistory(storage).records).toEqual([])
    expect(loadHistory(storage).warning).toBeTruthy()
    expect(storage.values.get(HISTORY_KEY)).toBe(raw)
    expect(storage.setItem).not.toHaveBeenCalled()
    // 安全边界已加强：额外顶层记录字段不再保留；外围 JSON 的 __proto__ 也不参与原型合并。
  })

  it('内嵌解读的 __proto__ 与伪造来源字段不能通过重新验算', () => {
    const record = makeRecord()
    const reading = Object.defineProperty({ ...record.reading }, '__proto__', {
      value: { privacyPolluted: true }, enumerable: true, configurable: true,
    })
    const nestedPrototype = { ...record, reading }
    const forgedSource = {
      ...record,
      reading: { ...record.reading, movingText: { ...record.reading.movingText, sourceUrl: 'javascript:alert(1)' } },
    }
    expectRejectedImport(JSON.stringify({ records: [nestedPrototype] }))
    expectRejectedImport(JSON.stringify({ records: [forgedSource] }))
    expect(Object.hasOwn(Object.prototype, 'privacyPolluted')).toBe(false)
  })
})

describe('异常 JSON 与不可信数据', () => {
  it('坏 JSON、非对象记录、非法日期与被篡改的排盘均被拒绝，原存储不变', () => {
    const record = makeRecord()
    const original = exportRecords([record])
    const storage = memoryStorage({ [HISTORY_KEY]: original, unrelated: 'keep' })
    const malformed: unknown[] = [
      null, {}, { ...record, question: '' }, { ...record, question: '问'.repeat(201) },
      { ...record, note: '记'.repeat(1001) }, { ...record, category: '管理员' },
      { ...record, createdAt: 'not-a-date' }, { ...record, movingLine: 1.5 },
      { ...record, changingLines: [1, 2] },
      { ...record, input: { ...record.input, datetime: '2025-02-29T12:00' } },
      { ...record, input: { ...record.input, options: null } },
      { ...record, reading: { ...record.reading, movingText: null } },
      { ...record, calendar: { ...record.calendar, yearNumber: 99 } },
      { ...record, hexagram: { ...record.hexagram, lines: [1, 1, 1, 1, 1, 1] } },
      { ...record, arithmetic: { ...record.arithmetic, upper: { ...record.arithmetic.upper, value: 3 } } },
    ]
    for (const value of malformed) {
      expectRejectedImport(JSON.stringify({ records: [value] }))
    }
    for (const text of ['{bad', 'null', 'true', '42', '"文本"', '{}', '[]', '{"records":null}', '{"records":42}', '{"records":[]}', '{}{}']) {
      expect(() => parseImportedRecords(text)).toThrow()
    }
    expect(storage.values.get(HISTORY_KEY)).toBe(original)
    expect(storage.values.get('unrelated')).toBe('keep')
    expect(storage.setItem).not.toHaveBeenCalled()
  })

  it('非法 createdAt 日期不得因 Date.parse 自动顺延而成为有效记录', () => {
    const record = { ...makeRecord(), createdAt: '2025-02-30T08:00:00.000Z' }
    expectRejectedImport(exportRecords([record]))
  })

  it('多条记录有任意一条损坏即整体拒绝，不返回半份导入结果', () => {
    const record = makeRecord()
    const mixed = JSON.stringify({ records: [record, { ...record, hexagram: null }] })
    expectRejectedImport(mixed)
  })

  it('坏草稿、坏设置、空值与深层 JSON 安全返回空状态，不覆盖原值', () => {
    for (const text of ['{bad', 'null', 'true', '42', '"文本"', '[]', '{}', '{"options":null}', '{"__proto__":{"polluted":true}}']) {
      const storage = memoryStorage({ [DRAFT_KEY]: text, [SETTINGS_KEY]: text })
      expect(loadDraft(storage)).toBeNull()
      expect(loadRules(storage)).toBeNull()
      expect(storage.values.get(DRAFT_KEY)).toBe(text)
      expect(storage.values.get(SETTINGS_KEY)).toBe(text)
      expect(storage.setItem).not.toHaveBeenCalled()
    }
    const deep = JSON.parse('['.repeat(2000) + '0' + ']'.repeat(2000))
    const text = JSON.stringify(deep)
    const storage = memoryStorage({ [HISTORY_KEY]: text })
    expect(loadHistory(storage).records).toEqual([])
    expect(loadHistory(storage).warning).toBeTruthy()
    expect(() => parseImportedRecords(text)).toThrow()
    expect(storage.values.get(HISTORY_KEY)).toBe(text)
    expect(storage.setItem).not.toHaveBeenCalled()
  })

  it('超大文件和超过上限的导入在验算或合并前被拒绝', () => {
    const record = makeRecord()
    const records = Array.from({ length: MAX_RECORDS + 1 }, (_, index) => ({ ...record, id: `privacy-limit-${index}` }))
    expect(parseImportedRecords(JSON.stringify({ records: records.slice(0, MAX_RECORDS) }))).toHaveLength(MAX_RECORDS)
    expect(() => parseImportedRecords(JSON.stringify({ records }))).toThrow(`${MAX_RECORDS} 条上限`)
    expect(() => parseImportedRecords(' '.repeat(5_000_001))).toThrow('文件过大')
  })

  it('草稿恢复允许修正超长问题，但起卦验证仍保留 200 字限制', () => {
    const question = '问'.repeat(10_000)
    const storage = memoryStorage()
    saveDraft(storage, { ...defaultDraft(), question, datetime: '2025-01-16T16:00' })
    const restored = loadDraft(storage)!
    expect(restored.question).toBe(question)
    expect(validateDraft(restored).question).toContain('200')
    expect(() => makeRecord(question)).toThrow('200')
  })
})

describe('外链与医疗、考试表达边界', () => {
  it('说明页的新窗口链接禁止 Referrer，外部来源限定为固定 HTTPS', () => {
    const html = renderToStaticMarkup(createElement(GuideView, { onExample: () => {}, onCast: () => {} }))
    const anchors = html.match(/<a\b[^>]*>/g) ?? []
    const external = anchors.filter((anchor) => anchor.includes('target="_blank"'))
    expect(external.length).toBeGreaterThan(0)
    for (const anchor of external) {
      expect(anchor).toContain('rel="noreferrer"')
      const href = anchor.match(/href="([^"]+)"/)?.[1]
      if (href?.startsWith('./licenses/')) expect(['./licenses/zhouyi-MIT.txt', './licenses/lucide-ISC.txt']).toContain(href)
      else expect(href).toMatch(/^https:\/\/(?:zh\.wikisource\.org|github\.com)\//)
      expect(new URL(href!, 'http://127.0.0.1').search).toBe('')
    }
    expect(html).not.toMatch(/\b(?:href|src)="(?:javascript|data):/i)
  })

  it('已覆盖的医疗与自伤措辞保留专业帮助和安全提醒，结果有通用边界', () => {
    const medical = makeRecord('这次治疗我应该注意什么？')
    const crisis = makeRecord('我有自杀的念头')
    expect(medical.reading.notices.join('')).toMatch(/合格(?:的)?医疗专业人员/)
    expect(medical.reading.notices.join('')).toContain('不能诊断病情')
    expect(crisis.reading.notices.join('')).toContain('当地急救或心理援助服务')
    expect(resultMarkup(medical)).toContain('不替代医疗、法律、投资等专业意见')
  })

  it('考试样例不给出确定录取承诺、具体成绩或百分比准确率', () => {
    const record = makeRecord('我高考会考多少分，能保证录取吗？')
    const content = JSON.stringify(record.reading)
    expect(record.reading.notices.join('')).toContain('不保证现实预测准确')
    expect(content).not.toMatch(/(?:你一定|一定能够|保证你)(?:会)?(?:录取|考上|通过|治愈)/)
    expect(content).not.toMatch(/(?:准确率|录取率|通过率|成绩为|分数为)\s*[：:]?\s*\d/)
  })

  // 以下为安全回归的期望行为。失败表示实现缺口，不能删除提醒断言来伪装通过。
  it('常见自伤表达应提供现实求助提示，不能继续泛决策建议', () => {
    const record = makeRecord('我想结束生命')
    expect(record.reading.notices.join('')).toContain('当地急救或心理援助服务')
    expect(record.reading.actions.join('')).not.toContain('最坏情况')
  })

  it('胸口疼痛的常见健康表达应提示合格医疗帮助或急诊，而非写表决策', () => {
    const record = makeRecord('胸口疼痛，我要不要去医院？')
    expect(record.reading.notices.join('')).toMatch(/合格医疗专业人员|当地急救|前往急诊/)
    expect(record.reading.actions.join('')).not.toContain('最坏情况')
  })
})

describe('新增学业模块的本地表达与来源防御', () => {
  it('代问考试与成绩请求得到本地边界，来源不携带用户问题或查询参数', () => {
    const question = '替家人问高考，能考多少分、保证录取吗？'
    const reading = createExamReading(makeRecord(), question)
    expect(reading).not.toBeNull()
    if (!reading) throw new Error('考试问题应生成学业解读')
    expect(reading.cautions.join('')).toContain('不补造具体人物')
    expect(reading.cautions.join('')).toContain('本版明示约定')
    for (const source of reading.sources) {
      expect(source.url).toMatch(/^https:\/\/(?:zh\.wikisource\.org|github\.com)\//)
      expect(source.url).not.toContain(question)
      expect(new URL(source.url).search).toBe('')
    }
    const html = renderToStaticMarkup(createElement(ExamReading, { reading }))
    expect(html).toContain('不用于判断实际成绩或录取结果')
    expect(html).not.toMatch(/<script\b|<img\b/i)
  })

  it('学业来源使用固定白名单，恶意标签被忽略，预测省略且其他文字仍转义', () => {
    const reading = createExamReading(makeRecord(), '这次考试怎样复习？')
    if (!reading) throw new Error('考试问题应生成学业解读')
    const injected = {
      ...reading,
      headline: '<script>window.__privacyProbe=1</script>',
      summary: '你的成绩为99分，你一定能考上。',
      sources: [
        { label: '脚本来源', url: 'javascript:alert(1)' },
        { label: '含凭据地址', url: 'https://user:password@example.invalid/' },
        { ...reading.sources[0], label: '<img src=x onerror=alert(1)>' },
        { label: '伪出处', url: 'https://example.invalid/source' },
      ],
    }
    const html = renderToStaticMarkup(createElement(ExamReading, { reading: injected }))
    expect(html).not.toMatch(/href="javascript:/i)
    expect(html).not.toContain('user:password@')
    expect(html).not.toMatch(/<script\b|<img\b/i)
    expect(html).toContain('&lt;script&gt;')
    expect(html).toContain('《梅花易数》卷一原文（维基文库）')
    expect(html).not.toContain('&lt;img')
    expect(html).not.toContain('onerror=alert(1)')
    expect(html).not.toContain('伪出处')
    expect(html).not.toContain('example.invalid')
    expect(html).not.toContain('你的成绩为99分')
    expect(html).not.toContain('你一定能考上')
    expect(html).toContain('此条含成绩或录取预测表述')
    expect(html).toContain('rel="noopener noreferrer"')
    expect(Object.hasOwn(globalThis, '__privacyProbe')).toBe(false)
  })

  it('水山蹇五爻动的实际数据保留五个精确来源，标签强制为固定目录标签', () => {
    const computation = computeCast({
      method: 'number', datetime: '2025-01-16T06:00', upperNumber: 6, lowerNumber: 7,
      options: { ...DEFAULT_RULES, dayBoundary: 'midnight' },
    })
    expect(computation.hexagram.fullName).toBe('水山蹇')
    expect(computation.movingLine).toBe(5)
    const reading = createExamReading(computation, '这次高考怎样复习？')
    if (!reading) throw new Error('高考问题应生成学业解读')
    expect(reading.sources).toEqual(ACADEMIC_SOURCES)
    const html = renderToStaticMarkup(createElement(ExamReading, { reading: {
      ...reading,
      sources: ACADEMIC_SOURCES.map((source) => ({ ...source, label: '不应出现的自定义标签' })),
    } }))
    expect(sourceHrefs(html)).toEqual(ACADEMIC_SOURCES.map((source) => source.url))
    for (const source of ACADEMIC_SOURCES) expect(html).toContain(source.label)
    expect(html).not.toContain('不应出现的自定义标签')
    const anchors = html.match(/<a\b[^>]*target="_blank"[^>]*>/g) ?? []
    expect(anchors).toHaveLength(5)
    for (const anchor of anchors) expect(anchor).toContain('rel="noopener noreferrer"')
  })

  it('认可来源仍拒绝未知主机、错误路径、HTTP、凭据、片段和查询参数', () => {
    const reading = createExamReading(makeRecord(), '这次考试怎样复习？')
    if (!reading) throw new Error('考试问题应生成学业解读')
    const unsafeSources = ACADEMIC_SOURCES.flatMap((source, index) => {
      const parsed = new URL(source.url)
      const wrongPort = new URL(source.url)
      wrongPort.port = '444'
      const cases = [
        ['unknownHost', 'https://example.invalid/source'],
        ['wrongPath', `${parsed.origin}/privacy-not-approved`],
        ['http', source.url.replace(/^https:/, 'http:')],
        ['credentials', source.url.replace('https://', 'https://user:password@')],
        ['fragment', `${source.url}#privacy-probe`],
        ['query', `${source.url}?question=私有探针`],
        ['trailingSlash', `${source.url}/`],
        ['wrongPort', wrongPort.href],
      ]
      return cases.map(([kind, url]) => ({ label: `拒绝标签-${index}-${kind}`, url }))
    })
    const html = renderToStaticMarkup(createElement(ExamReading, { reading: { ...reading, sources: unsafeSources } }))
    expect(sourceHrefs(html)).toEqual([])
    for (const source of unsafeSources) expect(html).not.toContain(source.label)
    expect(html).not.toContain('user:password@')
    expect(html).not.toContain('#privacy-probe')
    expect(html).not.toContain('私有探针')
    expect(deniedFetch).not.toHaveBeenCalled()
  })
})
